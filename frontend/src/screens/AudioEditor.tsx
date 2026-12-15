import { useEffect, useState } from 'react'
import { ArrowLeft, AudioLines, Upload, Trash2 } from 'lucide-react'
import type { Catalog, Item } from '../catalog'
import { audioPath, voices, maxAudioBytes, type Track, type Voice } from '../narration'

function Preview({ track, token }: { track: Track; token: string }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    let objectUrl = ''
    fetch(audioPath(track.id), {
      headers: { 'X-Reading-Admin': '1', Authorization: 'Bearer ' + token },
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error()
        return res.blob()
      })
      .then((blob) => {
        if (controller.signal.aborted) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [track.id, token])
  if (error) return <p role="alert">无法加载录音，请检查存储或重新登录。</p>
  return url ? (
    <audio controls src={url} aria-label="试听录音" onError={() => setError(true)} />
  ) : (
    <small>正在加载录音…</small>
  )
}

export function AudioEditor({
  item,
  revision,
  token,
  close,
  onChange,
  setBusy,
}: {
  item: Item
  revision: number
  token: string
  close: () => void
  onChange: (next: Catalog) => void
  setBusy: (busy: boolean) => void
}) {
  const [voice, setVoice] = useState<Voice>(item.tracks?.[0]?.voice ?? 'female')
  const [speed, setSpeed] = useState(0.9)
  const [file, setFile] = useState<File>()
  const [starts, setStarts] = useState('')
  const [working, setWorking] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const track = item.tracks?.find((t) => t.voice === voice)
  useEffect(() => {
    document.querySelector('.audio-editor')?.scrollIntoView?.({ block: 'start' })
  }, [])
  const chars = item.pages.join('\n').length
  async function submit(action: 'generate' | 'upload' | 'delete') {
    setError('')
    setNotice('')
    const name = voices[voice]
    const params = new URLSearchParams({ storyId: item.id, revision: String(revision), voice })
    if (action === 'upload') {
      if (!file || file.size === 0 || file.size > maxAudioBytes)
        return setError('请选择 16 MiB 以内的 MP3 文件')
      if (starts.trim()) {
        const values = starts
          .trim()
          .split(/[\s,，]+/)
          .map(Number)
        if (
          values.length !== item.pages.length ||
          values.some((v, i) => !Number.isFinite(v) || v < 0 || (i > 0 && v <= values[i - 1]))
        )
          return setError('每段填写一个递增的起始秒数，共 ' + item.pages.length + ' 个')
        for (const v of values) params.append('start', String(v))
      }
    }
    if (
      action === 'generate' &&
      !confirm(
        '将向 MiniMax 发送 ' +
          chars +
          ' 个字符生成' +
          name +
          '录音，可能产生费用。' +
          (track ? '成功后会替换现有录音。' : '') +
          '继续吗？',
      )
    )
      return
    if (action === 'upload' && track && !confirm('用上传的文件替换当前' + name + '录音？')) return
    if (action === 'delete' && !confirm('删除这篇故事的' + name + '录音和时间轴？')) return
    setWorking(action)
    setBusy(true)
    try {
      const upload = action === 'upload'
      const response = await fetch('/api/audio/' + action + (upload ? '?' + params : ''), {
        method: 'POST',
        headers: {
          'X-Reading-Admin': '1',
          Authorization: 'Bearer ' + token,
          'Content-Type': upload ? 'audio/mpeg' : 'application/json',
        },
        body: upload ? file : JSON.stringify({ storyId: item.id, revision, voice, speed }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || '录音操作失败')
      onChange(result)
      setNotice(action === 'delete' ? '已删除' + name + '录音' : '已保存' + name + '录音')
      setFile(undefined)
      setStarts('')
    } catch (e) {
      setError(e instanceof Error ? e.message : '操作失败，请刷新核对录音后再试')
    } finally {
      setWorking('')
      setBusy(false)
    }
  }
  return (
    <div className="editor audio-editor">
      <div className="headline">
        <h1>故事音频</h1>
        <button onClick={close}>
          <ArrowLeft />
          故事列表
        </button>
      </div>
      <div>
        <strong>{item.title}</strong>
        <small>
          {item.pages.length} 段 · {chars} 个字符 ·{' '}
          {item.published ? '已发布，录音保存后立即对读者生效' : '草稿，仅管理员可试听'}
        </small>
        <details className="prompt-preview">
          <summary>核对朗读正文</summary>
          {item.pages.map((p, i) => (
            <p key={i}>
              {i + 1}. {p}
            </p>
          ))}
        </details>
      </div>
      <div className="actions grade-options">
        {(['female', 'male'] as const).map((v) => (
          <button
            key={v}
            aria-pressed={voice === v}
            onClick={() => {
              setVoice(v)
              setError('')
              setNotice('')
              setFile(undefined)
              setStarts('')
            }}
          >
            {voices[v]} · {item.tracks?.some((t) => t.voice === v) ? '已保存' : '未添加'}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {track && (
        <section className="settings-card">
          <div className="headline">
            <h2>{voices[voice]}试听</h2>
            <button className="danger" onClick={() => submit('delete')}>
              <Trash2 />
              删除录音
            </button>
          </div>
          <p>
            {track.source === 'upload' ? '本地上传' : 'MiniMax · ' + track.speed + ' 倍速'} ·{' '}
            {track.duration.toFixed(1)} 秒 · {(track.bytes / 1024 / 1024).toFixed(2)} MiB ·{' '}
            {{ word: '逐词时间轴', paragraph: '分段时间轴', none: '仅全文录音' }[track.timing]}
          </p>
          <Preview key={track.id} track={track} token={token} />
          {track.timing !== 'word' && (
            <small>
              缺少匹配的词级时间轴，单词使用设备发音。
              {track.timing === 'none' ? '分段朗读也使用设备语音。' : ''}
            </small>
          )}
        </section>
      )}
      <section className="settings-card">
        <h2>生成英文朗读</h2>
        <p>每次只生成所选音色，调用 MiniMax 可能产生费用。读者重复收听不会再次调用模型。</p>
        <div className="fields">
          <label>
            合成语速
            <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
              {[0.75, 0.85, 0.9, 1, 1.1].map((v) => (
                <option key={v} value={v}>
                  {v} ×
                </option>
              ))}
            </select>
          </label>
          <button className="primary" disabled={chars >= 10000} onClick={() => submit('generate')}>
            <AudioLines />
            {working === 'generate' ? '正在生成…' : track ? '重新生成音频' : '生成音频'}
          </button>
        </div>
        {chars >= 10000 && <small>正文过长，请缩短至 10000 字符以内或上传录音。</small>}
      </section>
      <section className="settings-card">
        <h2>上传已有录音</h2>
        <label>
          整篇 MP3 · 最大 16 MiB
          <input
            key={voice + revision}
            type="file"
            accept="audio/mpeg,.mp3"
            onChange={(e) => setFile(e.target.files?.[0])}
          />
        </label>
        <label>
          每段起始秒数（可选）
          <input
            placeholder="例如 0, 3.5, 7.2"
            value={starts}
            onChange={(e) => setStarts(e.target.value)}
          />
        </label>
        <small>按正文顺序填写 {item.pages.length} 个数字，用逗号分隔。留空时录音只用于全文播放。</small>
        <div className="actions">
          <button disabled={!file} onClick={() => submit('upload')}>
            <Upload />
            {working === 'upload' ? '正在上传…' : '上传 MP3'}
          </button>
        </div>
      </section>
    </div>
  )
}
