import { useState } from 'react'
import { RotateCcw, Save } from 'lucide-react'
import {
  defaults,
  grades,
  gradeIndex,
  levelFor,
  lengthLabel,
  measure,
  stages,
  settingsSchema,
  type StorySettings,
} from '../storySettings'

const fields = [
  ['minWords', '最少词数', 1500],
  ['maxWords', '最多词数', 1500],
  ['minSentences', '最少句数', 100],
  ['maxSentences', '最多句数', 100],
] as const

export function PromptSettings({
  initial = defaults,
  grade,
  onSave,
}: {
  initial?: StorySettings
  grade: string
  onSave: (settings: StorySettings) => Promise<boolean>
}) {
  const [draft, setDraft] = useState(initial)
  const [index, setIndex] = useState(() => (gradeIndex(grade) < 0 ? 2 : gradeIndex(grade)))
  const [error, setError] = useState('')
  const row = draft.levels[index]
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial)
  function updateLevel(patch: Partial<typeof row>) {
    setDraft({
      ...draft,
      levels: draft.levels.map((level, i) => (i === index ? { ...level, ...patch } : level)),
    })
    setError('')
  }
  async function submit() {
    const result = settingsSchema.safeParse(draft)
    if (!result.success) {
      const issue = result.error.issues[0]
      if (issue.path[0] === 'prompt') return setError('请填写通用提示词。')
      const i = Number(issue.path[1])
      setIndex(i)
      return setError(
        grades[i] +
          ' · ' +
          (issue.code === 'custom'
            ? issue.message
            : '请填写年级要求，词数须为 1 至 1500 的整数，句数须为 1 至 100 的整数。'),
      )
    }
    setError('')
    if (await onSave(result.data)) setDraft(result.data)
  }
  return (
    <form
      className="prompt-settings"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <div className="headline">
        <h1>提示词设置</h1>
        <div className="actions">
          <button
            type="button"
            onClick={() => {
              if (confirm('将所有年级和四阶段提示词恢复为默认值？保存后生效。')) {
                setDraft(defaults)
                setError('')
              }
            }}
          >
            <RotateCcw />
            恢复默认
          </button>
          <button type="submit" disabled={!dirty} className="primary">
            <Save />
            保存设置
          </button>
        </div>
      </div>
      <section className="settings-card">
        <h2>年级与篇幅</h2>
        <p>生成时按教材年级自动匹配。点击年级可以调整篇幅和写作要求。</p>
        <div className="grade-options">
          {draft.levels.map((level, i) => (
            <button
              type="button"
              key={i}
              aria-pressed={index === i}
              aria-label={grades[i]}
              onClick={() => setIndex(i)}
            >
              <strong>{grades[i]}</strong>
              <span>
                {level.minWords || '–'}–{level.maxWords || '–'} 词
              </span>
            </button>
          ))}
        </div>
        <div className="length-fields">
          {fields.map(([key, name, max]) => (
            <label key={key}>
              {name}
              <input
                type="number"
                required
                min="1"
                max={max}
                value={row[key] || ''}
                onChange={(e) => updateLevel({ [key]: Number(e.target.value) })}
              />
            </label>
          ))}
        </div>
        <label>
          {grades[index]}写作要求
          <textarea
            rows={3}
            maxLength={1000}
            value={row.guidance}
            onChange={(e) => updateLevel({ guidance: e.target.value })}
          />
        </label>
        {error && <div role="alert">{error}</div>}
      </section>
      <section className="settings-card">
        <h2>故事生成提示词</h2>
        <p>
          分开调整故事策划、英文创作、故事审核和学习资料提示词。每篇最多调用四次文本模型。年级篇幅、单元选词和 JSON 格式由系统统一附加。
        </p>
        {stages.map(([key, label]) => (
          <label key={key}>
            {label}
            <textarea
              aria-label={label + '提示词'}
              rows={key === 'prompt' ? 10 : 7}
              maxLength={10000}
              value={draft[key]}
              onChange={(e) => {
                setDraft({ ...draft, [key]: e.target.value })
                setError('')
              }}
            />
          </label>
        ))}
        <small>
          {dirty ? '有未保存的修改' : '设置仅用于新生成的故事'} · 保存后可在生成故事页预览完整提示词
        </small>
      </section>
    </form>
  )
}

export function LengthReport({
  body,
  grade,
  settings,
}: {
  body: string
  grade: string
  settings?: StorySettings
}) {
  const row = levelFor(grade, settings)
  const { words, sentences } = measure(body)
  const outside =
    words < row.minWords ||
    words > row.maxWords ||
    sentences < row.minSentences ||
    sentences > row.maxSentences
  return (
    <small className="length-report">
      正文 {words} 词 · {sentences} 句　目标 {lengthLabel(row)}
      {words > 0 && outside && <strong>篇幅超出目标范围，可继续调整</strong>}
    </small>
  )
}
