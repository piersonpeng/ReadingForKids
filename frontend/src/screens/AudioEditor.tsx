import { AudioBudget, DoubaoEditor } from './AudioBudget'
import { type Costs, durationLabel, estimateSeconds, yuan } from '../audioCosts'
import { useEffect, useState } from 'react'
import { ArrowLeft, AudioLines, Upload, Trash2 } from 'lucide-react'
import type { Catalog, Item } from '../catalog'
import { type Speaker, audioPath, voices, maxAudioBytes, voicePresets } from '../narration'
import { nextVoice, prepareDialogue, segmentSpeakers } from '../dialogue'

function Preview({ id, token }: { id: string; token: string }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    let objectUrl = ''
    fetch(audioPath(id), {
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
  }, [id, token])
  if (error) return <p role="alert">无法加载录音，请检查存储或重新登录。</p>
  return url ? (
    <audio controls src={url} aria-label="试听录音" onError={() => setError(true)} />
  ) : (
    <small>正在加载录音…</small>
  )
}

export function AudioEditor({
  item,
  costs,
  request,
  update,
  refresh,
  revision,
  token,
  close,
  onChange,
  setBusy,
}: {
  item: Item
  costs?: Costs
  request: <T>(action: string, payload: object) => Promise<T>
  update: (costs: Costs) => void
  refresh: () => Promise<void>
  revision: number
  token: string
  close: () => void
  onChange: (next: Catalog) => void
  setBusy: (busy: boolean) => void
}) {
  const doubaoTrack = item.tracks?.find((t) => t.voice === 'doubao')
  const ensembleTrack = item.tracks?.find((t) => t.voice === 'ensemble')
  const [plan] = useState(() => prepareDialogue(item.pages, ensembleTrack?.segments))
  const [voice, setVoice] = useState<'female' | 'male'>(
    (item.tracks?.find((t) => t.voice === 'female' || t.voice === 'male')?.voice as 'female' | 'male' | undefined) ?? 'female',
  )
  const [speed, setSpeed] = useState(0.9)
  const [file, setFile] = useState<File>()
  const [starts, setStarts] = useState('')
  const [working, setWorking] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [speakers, setSpeakers] = useState(plan.speakers)
  const [assignments, setAssignments] = useState(plan.assignments)
  const track = item.tracks?.find((t) => t.voice === voice)
  const selections = assignments.flat()
  const unresolved = selections.filter((id) => !id).length
  const [multiSpeed, setMultiSpeed] = useState(ensembleTrack?.speed ?? 0.9)
  useEffect(() => {
    document.querySelector('.audio-editor')?.scrollIntoView?.({ block: 'start' })
  }, [])
  const chars = item.pages.join('\n').length
  function miniEstimate(rate: number, count: number) {
    const price = costs?.minimaxRate
    return '预计 ' + durationLabel(estimateSeconds(item.pages, rate)) +
      (price == null ? ' · 未配置 MiniMax 单价' : ' · 约 ' + yuan(count * price / 10000))
  }
  const multiEstimate = miniEstimate(multiSpeed, plan.passages.flat().reduce((n, p) => n + p.text.length, 0))
  async function submitMulti() {
    setError('')
    setNotice('')
    if (unresolved) return setError('请先为待确认的片段选择说话人')
    if (speakers.some((s) => !s.name.trim())) return setError('请填写角色名称')
    const usedSpeakers = new Set(selections)
    if (usedSpeakers.size < 2) return setError('至少为故事中的两个角色分配不同音色')
    const usedVoices = speakers.filter((s) => usedSpeakers.has(s.id)).map((s) => s.voiceId)
    if (new Set(usedVoices).size < 2)
      return setError('至少选择两种不同音色，才能听出角色切换')
    const replace = ensembleTrack ? '成功后会替换已有多人配音。' : ''
    if (!confirm(`将分 ${selections.length} 次向 MiniMax 发送故事片段，${multiEstimate}，可能产生费用。${replace}继续吗？`)) return
    setWorking('multi-generate')
    setBusy(true)
    try {
      const response = await fetch('/api/audio/multi-generate', {
        method: 'POST',
        headers: { 'X-Reading-Admin': '1', Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ storyId: item.id, revision, speed: multiSpeed, speakers, assignments }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || '角色配音失败')
      onChange(result)
      setNotice('多人配音已保存')
    } catch (e) {
      setError((e instanceof Error ? e.message : '配音失败') + '。失败前已完成的片段可能已产生费用，请核对调用记录。')
    } finally {
      if (costs) await refresh()
      setWorking('')
      setBusy(false)
    }
  }
  async function removeMulti() {
    if (!ensembleTrack || !confirm('删除这篇故事的角色配音和所有段落录音？')) return
    setError('')
    setWorking('delete-multi')
    setBusy(true)
    try {
      const response = await fetch('/api/audio/delete', {
        method: 'POST',
        headers: { 'X-Reading-Admin': '1', Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ storyId: item.id, revision, voice: 'ensemble' }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || '删除失败')
      onChange(result)
      setNotice('已删除角色配音')
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败')
    } finally {
      setWorking('')
      setBusy(false)
    }
  }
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
          '录音，' + miniEstimate(speed, chars) + '，可能产生费用。' +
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
      if (costs && action === 'generate') await refresh()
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
      {costs && <>
        <AudioBudget costs={costs} request={request} update={update} setBusy={setBusy} storyId={item.id} />
        {doubaoTrack && <Preview key={doubaoTrack.id} id={doubaoTrack.id} token={token} />}
        <DoubaoEditor item={item} costs={costs} request={(action, data) => request(action, { ...data, storyId: item.id })}
          update={update} refresh={refresh} setBusy={setBusy} onChange={onChange} />
      </>}
      <h2>MiniMax 朗读与本地上传</h2>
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
          <Preview key={track.id} id={track.id} token={token} />
          {track.timing !== 'word' && (
            <small>
              缺少匹配的词级时间轴，单词使用设备发音。
              {track.timing === 'none' ? '分段朗读也使用设备语音。' : ''}
            </small>
          )}
        </section>
      )}
      <section className="settings-card">
        <h2>多人配音 · 按对白切换音色</h2>
        <p>引号外默认由旁白朗读。根据 Mia said、said Ben 等提示分配对白，请核对每个片段，尤其是标为「待确认」的对白。</p>
        {ensembleTrack?.segments && (
          <details className="prompt-preview" open={notice === '多人配音已保存'}>
            <summary>试听已保存的多人配音 · {ensembleTrack.segments.length} 段</summary>
            {ensembleTrack.segments.map((segment) => (
              <div key={segment.id}>
                <p>第 {segment.pageStart + 1} 段 · {segmentSpeakers(segment).map((s) => s.name).join(' → ')}</p>
                <Preview id={segment.id} token={token} />
              </div>
            ))}
            <button className="danger" onClick={removeMulti}><Trash2 />删除角色配音</button>
          </details>
        )}
        <h3>角色音色</h3>
        {speakers.map((speaker) => (
          <div className="fields" key={speaker.id}>
            <label>
              角色名称
              <input maxLength={40} value={speaker.name} onChange={(e) => setSpeakers((items) =>
                items.map((item) => item.id === speaker.id ? { ...item, name: e.target.value } : item)
              )} />
            </label>
            <label>
              音色
              <select value={speaker.voiceId} onChange={(e) => setSpeakers((items) =>
                items.map((item) => item.id === speaker.id ? { ...item, voiceId: e.target.value as Speaker['voiceId'] } : item)
              )}>
                {speaker.voiceId === 'English_Sweet_Girl' && <option value={speaker.voiceId}>English Sweet Girl · 旧音色</option>}
                {voicePresets.map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
              </select>
            </label>
            {speakers.length > 2 && speaker.id !== 'narrator' && <button onClick={() => {
              setSpeakers(speakers.filter((item) => item.id !== speaker.id))
              setAssignments(assignments.map((page) => page.map((id) => id === speaker.id ? '' : id)))
            }}>移除角色</button>}
          </div>
        ))}
        {speakers.length < 12 && <button onClick={() => {
          const id = crypto.randomUUID()
          setSpeakers((items) => [...items, { id, name: '角色' + (items.length + 1), voiceId: nextVoice(items) }])
        }}>添加角色</button>}
        <h3>核对说话人 · {selections.length} 个片段{unresolved > 0 && ` · ${unresolved} 处待确认`}</h3>
        {plan.passages.map((parts, page) => (
          <div className="dialogue-page" key={page}>
            <strong>第 {page + 1} 段</strong>
            {parts.map((part, index) => (
              <label key={index} className="dialogue-part">
                <span>
                  <small>{part.dialogue ? '对白' : '叙述'}</small>
                  {part.text}
                </span>
                <select
                  aria-label={`第 ${page + 1} 段第 ${index + 1} 个片段 · ${part.text}`}
                  aria-invalid={!assignments[page][index]}
                  value={assignments[page][index]}
                  onChange={(e) => setAssignments((items) => items.map((row, i) =>
                    i === page ? row.map((id, j) => j === index ? e.target.value : id) : row
                  ))}
                >
                  <option value="">待确认 · 选择说话人</option>
                  {speakers.map((speaker) => <option key={speaker.id} value={speaker.id}>{speaker.name}</option>)}
                </select>
              </label>
            ))}
          </div>
        ))}
        <div className="fields">
          <label>
            多人配音语速
            <select value={multiSpeed} onChange={(e) => setMultiSpeed(Number(e.target.value))}>
              {[0.75, 0.85, 0.9, 1, 1.1].map((v) => <option key={v} value={v}>{v} ×</option>)}
            </select>
          </label>
          <button className="primary" disabled={!!working || unresolved > 0} onClick={submitMulti}>
            <AudioLines /> {working === 'multi-generate' ? '正在生成角色配音…' : '生成多人配音'}
          </button>
        </div>
        {unresolved > 0 && <small>请先为 {unresolved} 个待确认片段选择说话人。</small>}
        <small>{multiEstimate}。共 {item.pages.length} 段，将调用合成服务 {selections.length} 次。生成前会再次确认，中途失败时已完成的调用仍可能收费。</small>
      </section>
      <section className="settings-card">
        <h2>生成英文朗读</h2>
        <strong>{miniEstimate(speed, chars)}</strong>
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
