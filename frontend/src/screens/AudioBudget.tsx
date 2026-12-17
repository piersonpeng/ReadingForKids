import { useState } from 'react'
import { chargeAmount, durationLabel, maxPrompt, promptGroups, totalCost, yuan, type Charge, type Costs } from '../audioCosts'
import type { Catalog, Item } from '../catalog'

type BillingProps = {
  costs: Costs
  request: <T>(action: string, payload: object) => Promise<T>
  update: (data: Costs) => void
  setBusy: (busy: boolean) => void
}

export function AudioBudget({ costs, request, update, setBusy, storyId }: BillingProps & { storyId?: string }) {
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const entries = storyId ? costs.entries.filter((e) => e.storyId === storyId) : costs.entries
  const totals = totalCost(entries)
  async function savePrices(form: HTMLFormElement) {
    const fields = new FormData(form)
    const doubaoRate = Number(fields.get('doubaoRate'))
    const minimaxRate = fields.get('minimaxRate') ? Number(fields.get('minimaxRate')) : null
    setBusy(true)
    setError('')
    try {
      update(await request<Costs>('prices', { doubaoRate, minimaxRate }))
      setSaved(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : '单价设置失败')
    } finally {
      setBusy(false)
    }
  }
  async function reconcile(entry: Charge) {
    const value = prompt('填写这笔调用在平台账单中的实际扣款（元），未扣费填 0', entry.actual?.toString() ?? '')
    if (value === null) return
    if (!/^\d+(\.\d{1,8})?$/.test(value.trim())) return setError('请填写有效的非负金额')
    setBusy(true)
    setError('')
    try {
      update(await request<Costs>('reconcile', { id: entry.id, actual: Number(value) }))
    } catch (e) {
      setError(e instanceof Error ? e.message : '登记失败')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="audio-budget">
      <strong>{storyId ? '本篇' : '全部故事'}配音成本 · {yuan(totals.sum)}</strong>
      <small>
        账单实付 {yuan(totals.actual)} · 未对账测算 {yuan(totals.calculated)}
        {totals.unknown > 0 && ` · 另有 ${totals.unknown} 笔金额待核对`}
      </small>
      {!storyId && (
        <details>
          <summary>配音单价设置</summary>
          <p>按账户实际价格填写。新单价只用于之后的调用，历史费用保持不变。</p>
          <form className="fields" onChange={() => setSaved(false)}
            onSubmit={(event) => { event.preventDefault(); void savePrices(event.currentTarget) }}>
            <label>豆包（元 / 分钟）
              <input type="number" name="doubaoRate" step="any" min="0.000001" required defaultValue={costs.doubaoRate} />
            </label>
            <label>MiniMax（元 / 万字符）
              <input type="number" name="minimaxRate" step="any" min="0.000001" placeholder="按账户价格填写" defaultValue={costs.minimaxRate ?? ''} />
            </label>
            <button>保存单价</button>
          </form>
          {saved && <small>单价已保存</small>}
        </details>
      )}
      {entries.length > 0 && (
        <details>
          <summary>调用明细与对账（{entries.length} 笔）</summary>
          <p>金额按合成时的单价测算。登记实付后，该笔以平台账单为准。超时或未保存的请求也请核对。</p>
          {entries.map((e) => {
            const amount = chargeAmount(e)
            return (
              <div className="cost-entry" key={e.id}>
                <div>
                  <strong>{e.title} · {e.provider === 'doubao' ? '豆包' : 'MiniMax'}</strong>
                  <small>
                    {new Date(e.time).toLocaleString()} · {e.model}
                    {e.requestId && ' · ' + e.requestId}
                    {!e.completed && ' · 未完成，请核对'}
                  </small>
                  <small>
                    {e.quantity !== undefined && (e.provider === 'doubao'
                      ? (e.quantity / 1000).toFixed(3) + ' 秒' : e.quantity + ' 字符')}
                    {e.basis === 'file' ? '（按文件估算）' : e.basis === 'text' ? '（按正文估算）' : ''}
                    {e.rate !== null && ' · ' + yuan(e.rate) + (e.provider === 'doubao' ? '/分钟' : '/万字符')}
                    {' · '}{amount === null ? '待核对' : (e.actual === undefined ? '测算 ' : '实付 ') + yuan(amount)}
                  </small>
                </div>
                <button onClick={() => reconcile(e)}>{e.actual === undefined ? '登记实付' : '更正实付'}</button>
              </div>
            )
          })}
        </details>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}

type Quote = { quote: string; calls: number; seconds: number; amount: number }
export function DoubaoEditor({ item, costs, request, update, setBusy, onChange, refresh }: BillingProps & {
  item: Item
  onChange: (data: Catalog) => void
  refresh: () => Promise<void>
}) {
  const [groups] = useState(() => promptGroups(item.pages))
  const draft = costs.drafts.find((d) => d.storyId === item.id)
  const [prompts, setPrompts] = useState(() => draft?.prompts.length === groups.length
    ? draft.prompts : groups.map((g) => g.prompt))
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [working, setWorking] = useState(false)
  const seconds = groups.reduce((n, g) => n + g.seconds, 0)
  const invalid = prompts.some((p) => !p.trim() || p.length > maxPrompt)
  const existing = item.tracks?.find((t) => t.voice === 'doubao')
  async function submit(action: 'draft' | 'quote' | 'delete') {
    if (action === 'delete' && !confirm('从故事移除豆包录音？本地缓存和费用记录会保留。')) return
    setError('')
    setNotice('')
    setBusy(true)
    let sent = false
    try {
      if (action === 'delete') {
        onChange(await request<Catalog>('delete', { voice: 'doubao' }))
        setNotice('已移除豆包录音')
        return
      }
      if (action === 'draft') {
        update(await request<Costs>('draft', { prompts }))
        setNotice('已保存 Prompt，未调用语音服务')
        return
      }
      const quote = await request<Quote>('quote', { prompts })
      const reuse = prompts.length - quote.calls
      const summary = `复用 ${reuse} 段，新增 ${quote.calls} 次豆包合成。预计新增 ${durationLabel(quote.seconds)}，费用 ${yuan(quote.amount)}。`
      if (quote.calls && !costs.configured) {
        setError(summary + '请先在根目录 .env 配置 ARK_API_KEY 并重启服务。')
        return
      }
      if (!confirm(summary + (quote.calls ? '实际按生成时长计费，可能超出预估。' : '本次不收费。') +
        (existing ? '成功后将替换当前豆包录音。' : '') + '确认继续？')) return
      sent = true
      setWorking(true)
      onChange(await request<Catalog>('doubao', { prompts, quote: quote.quote, confirmed: true }))
      setNotice(quote.calls ? '已保存豆包录音，请试听并核对费用' : '已复用本地录音，未产生新费用')
    } catch (e) {
      setError((e instanceof Error ? e.message : '操作失败') + (sent ? '。请先核对费用明细，避免重复合成。' : ''))
    } finally {
      if (sent) await refresh()
      setWorking(false)
      setBusy(false)
    }
  }
  return (
    <section className="settings-card">
      <h2>豆包故事剧 · Seed-Audio-1.5</h2>
      <p>已根据故事生成 Prompt。可反复修改表演说明和音效，保留要朗读的英文。编辑、保存草稿和重复收听都免费。</p>
      {existing && (
        <div className="actions">
          <strong>已保存 · {durationLabel(existing.duration)} · {existing.timing === 'none' ? '仅全文' : '可分段播放'}</strong>
          <button className="danger" onClick={() => submit('delete')}>移除豆包录音</button>
        </div>
      )}
      {groups.length > 1 && <small>长故事已按原段落拆成 {groups.length} 份，合成后自动拼接。请保持角色描述一致。</small>}
      {prompts.map((value, index) => (
        <label key={index}>
          配音 Prompt {index + 1} · {value.length} / {maxPrompt} 字符
          <textarea rows={10} value={value} onChange={(e) => {
            setPrompts(prompts.map((p, i) => index === i ? e.target.value : p))
            setNotice('')
            setError('')
          }} />
        </label>
      ))}
      {invalid && <p role="alert">每份 Prompt 不能为空或超过 10000 字符。</p>}
      <div className="actions">
        <button onClick={() => {
          if (confirm('恢复自动生成的 Prompt？当前编辑内容将被替换。')) {
            setPrompts(groups.map((g) => g.prompt))
            setNotice('')
            setError('')
          }
        }}>重新生成 Prompt</button>
        <button disabled={invalid} onClick={() => submit('draft')}>保存 Prompt</button>
      </div>
      <div className="audio-budget">
        <strong>预计 {durationLabel(seconds)} · 全部新生成约 {yuan(seconds * costs.doubaoRate / 60)}</strong>
        <small>按原文每分钟 90 词、{yuan(costs.doubaoRate)}/分钟估算。改动语速、台词和停顿会影响实际费用。确认前会扣除可复用的片段。</small>
      </div>
      {!costs.configured && <small>尚未配置 ARK_API_KEY，仍可编辑、保存 Prompt 或复用本地录音。</small>}
      <button className="primary" disabled={invalid || working} onClick={() => submit('quote')}>
        {working ? '正在处理豆包录音…' : '核对费用并生成音频'}
      </button>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </section>
  )
}
