import { realStory } from '../content/realStory'
import { AudioBudget } from './AudioBudget'
import { type Costs, totalCost, yuan } from '../audioCosts'
import { AudioEditor } from './AudioEditor'
import { voices } from '../narration'
import { PromptSettings, LengthReport } from './PromptSettings'
import { gradeIndex, levelFor, lengthLabel, stagePrompts, stages, type StorySettings } from '../storySettings'
import { analyzeStory } from '../storyQuality'
import { glossary, missingWords } from '../content/dictionary'
import { useState, useEffect } from 'react'
import {
  AudioLines,
  ArrowLeft,
  SlidersHorizontal,
  Plus,
  Trash2,
  PenLine,
  Download,
  ClipboardPaste,
  Sparkles,
  BookOpen,
  Library,
  Upload,
  Save,
  ImagePlus,
} from 'lucide-react'
import {
  label,
  lines,
  parseWords,
  passageTranslations,
  bookSchema,
  unitSchema,
  seed,
  type Book,
  type Catalog,
  type Item,
  coversTarget,
  publishedItems,
} from '../catalog'
import { AccountControl, type PublicUser } from './AccountControl'

type ModelProvider = 'minimax' | 'doubao'
type GenerationProviderInfo = { configured: boolean; model: string }
type ImageProviderInfo = { configured: boolean; model: string }

async function request<T>(route: string, payload?: unknown): Promise<T> {
  const response = await fetch('/api/' + route, {
    method: payload ? 'POST' : 'GET',
    headers: {
      'X-Reading-Admin': '1',
      'X-Audio-Costs': '1',
      'X-Story-Generation-Providers': '1',
      'Content-Type': 'application/json',
    },
    body: payload ? JSON.stringify(payload) : undefined,
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || '请求失败')
  return result
}
const message = (e: unknown) => (e instanceof Error ? e.message : '请求失败')
function hasWord(pages: string[], word: string) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return pages.some((page) => new RegExp('\\b' + escaped + '\\b', 'i').test(page))
}
const emptyBook = (): Book => ({
  id: crypto.randomUUID(),
  publisher: '',
  gradeLevel: '三年级',
  term: '上册',
  units: [],
})
const emptyStory = (book?: Book): Item => ({
  id: crypto.randomUUID(),
  title: '',
  bookId: book?.id || '',
  position: book?.units[0]?.position || 0,
  pages: [],
  published: false,
  words: [],
})
const formatWords = (words: Book['units'][number]['words']) =>
  words.map((w) => w.word + '：' + w.meaningZh).join('\n')
type Save = (data: Catalog) => Promise<boolean>

export function Admin({ onChange, user = { id: 'test-admin', email: 'admin@example.test', role: 'admin' }, onAuthChange = async () => {} }: { onChange: (data: Catalog) => void; user?: PublicUser; onAuthChange?(user: PublicUser | null): Promise<void> }) {
  const [costs, setCosts] = useState<Costs>()
  const [costError, setCostError] = useState('')
  const [generationProviders, setGenerationProviders] = useState<Record<ModelProvider, GenerationProviderInfo>>()
  const [imageProvider, setImageProvider] = useState<ImageProviderInfo>()
  const [library, setLibrary] = useState<Catalog>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (error) document.querySelector('[role=alert]')?.scrollIntoView?.({ block: 'nearest' })
  }, [error])
  const [notice, setNotice] = useState('')
  const [selected, setSelected] = useState('')
  const [mode, setMode] = useState('故事管理')
  const [audioId, setAudioId] = useState('')
  const [story, setStory] = useState<Item>()
  const [book, setBook] = useState<Book>()
  const [theme, setTheme] = useState('')
  const [provider, setProvider] = useState<ModelProvider>('minimax')
  const [reviews, setReviews] = useState<{ position: number; word: string; meaningZh: string }[]>([])
  function loaded(data: Catalog) {
    setLibrary(data)
    onChange({ revision: data.revision, books: data.books, stories: publishedItems(data.stories) })
  }
  async function loadAdmin() {
    try {
      const { costs, generationProviders, imageProvider, ...data } = await request<Catalog & { costs?: Costs; generationProviders?: Record<ModelProvider, GenerationProviderInfo>; imageProvider?: ImageProviderInfo }>('admin')
      setCosts(costs)
      loaded(data)
      if (generationProviders?.minimax?.configured !== undefined && generationProviders?.doubao?.configured !== undefined)
        setGenerationProviders(generationProviders)
      setImageProvider(imageProvider)
      setError('')
    } catch (e) {
      setError(message(e))
    }
  }
  useEffect(() => {
    void loadAdmin()
  }, [])
  async function refreshCosts() {
    try {
      const result = await request<Costs>('audio/costs')
      if (result.entries) setCosts(result)
      setCostError('')
    } catch {
      if (costs) setCostError('费用明细暂时无法更新，请刷新后核对')
    }
  }
  function billingRequest<T>(action: string, payload: object) {
    return request<T>('audio/' + action, { ...payload, revision: library?.revision })
  }
  const preferred = library?.books.find((b) => b.id === selected) ?? library?.books[0]
  const listed = library?.stories.filter((s) => !selected || s.bookId === selected) ?? []
  function change(tab: string) {
    setAudioId('')
    setMode(tab)
    setError('')
    setNotice('')
    setReviews([])
    setBook(undefined)
    setStory(tab === '生成故事' ? emptyStory(preferred) : undefined)
  }
  const save: Save = async (data) => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const updated = await request<Catalog>('admin', data)
      loaded(updated)
      if (costs && costs.drafts.length) await refreshCosts()
      if (!updated.books.some((b) => b.id === selected)) setSelected('')
      setNotice('已保存')
      return true
    } catch (e) {
      setError(message(e))
      return false
    } finally {
      setBusy(false)
    }
  }
  async function generate() {
    if (!library || !story) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await request<{ draft: Item; review: typeof reviews }>('generate', {
        revision: library.revision,
        bookId: story.bookId,
        position: story.position,
        theme,
        provider,
      })
      if (await save({ ...library, stories: [result.draft, ...library.stories] })) {
        setReviews(result.review)
        setStory(result.draft)
        setMode('故事管理')
        setNotice('已保存草稿，请检查内容后发布')
      }
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  const current = library?.books.find((b) => b.id === story?.bookId)
  const unit = current?.units.find((u) => u.position === story?.position)
  const unitStories = library?.stories.filter((s) => s.bookId === current?.id && s.position === unit?.position) ?? []
  const editing = library?.stories.some((s) => s.id === story?.id)
  const audioItem = library?.stories.find((s) => s.id === audioId)
  const tabs = [
    ['教材管理', Library],
    ['生成故事', Sparkles],
    ['故事管理', BookOpen],
    ['提示词设置', SlidersHorizontal],
  ] as const
  return (
    <div className="admin">
      <header className="bar">
        <div className="wrap">
          <a className="logo" href="#shelf">
            <img src="/sprout.svg" alt="" />
            管理中心
          </a>
          <nav>
            {tabs.map(([t, Icon]) => (
              <button
                disabled={!library || busy}
                className={mode === t ? 'active' : ''}
                key={t}
                onClick={() => change(t)}
              >
                <Icon size={18} />
                {t}
              </button>
            ))}
          </nav>
          <a className="admin-link" href="#shelf">
            <ArrowLeft size={18} />
            返回书架
          </a>
          <AccountControl user={user} changed={onAuthChange} />
        </div>
      </header>
      <main className="wrap">
        {error && <p role="alert">{error}</p>}
        {costError && <p role="alert">{costError}</p>}
        {notice && <p role="status">{notice}</p>}
        {!library ? (
          error ? (
            <p>管理员资料加载失败，请刷新页面重试。</p>
          ) : (
            <p>加载中…</p>
          )
        ) : (
          <fieldset disabled={busy}>
            {mode === '提示词设置' ? (
              <PromptSettings
                initial={library.storySettings}
                grade={preferred?.gradeLevel ?? '三年级'}
                onSave={(storySettings) => save({ ...library, storySettings })}
              />
            ) : mode === '教材管理' ? (
              book ? (
                <BookEditor
                  initial={book}
                  library={library}
                  save={save}
                  close={(saved) => {
                    setBook(undefined)
                    if (saved) setSelected(saved.id)
                  }}
                  fail={setError}
                />
              ) : (
                <>
                  <div className="headline">
                    <h1>教材管理</h1>
                    <button
                      className="primary"
                      onClick={() => {
                        setBook(emptyBook())
                        setNotice('')
                      }}
                    >
                      <Plus />
                      新增或导入教材
                    </button>
                  </div>
                  {library.books.map((b) => (
                    <div className="row" key={b.id}>
                      <div>
                        <strong>{label(b)}</strong>
                        <small>
                          {b.units.length} 个单元 ·{' '}
                          {library.stories.filter((s) => s.bookId === b.id).length} 篇故事
                          {seed.books.some((x) => x.id === b.id) ? ' · 示例教材' : ''}
                        </small>
                      </div>
                      <button
                        onClick={() => {
                          setBook(b)
                          setNotice('')
                          setError('')
                        }}
                      >
                        <PenLine />
                        编辑
                      </button>
                      <button
                        title="删除教材"
                        className="danger"
                        onClick={() => {
                          if (confirm('删除 ' + label(b) + ' 和其中的单元？'))
                            void save({ ...library, books: library.books.filter((x) => x.id !== b.id) })
                        }}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  ))}
                </>
              )
            ) : audioItem ? (
              <AudioEditor
                key={audioItem.id}
                costs={costs}
                update={setCosts}
                request={billingRequest}
                refresh={refreshCosts}
                item={audioItem}
                revision={library.revision}
                setBusy={setBusy}
                onChange={loaded}
                close={() => change('故事管理')}
              />
            ) : story ? (
              <div className="editor">
                <div className="headline">
                  <h1>{mode === '生成故事' ? mode : editing ? '编辑故事' : '新建故事'}</h1>
                  <button onClick={() => change('故事管理')}>
                    <ArrowLeft />
                    故事列表
                  </button>
                </div>
                <div className="fields">
                  <label>
                    教材版本
                    <select
                      value={story.bookId}
                      onChange={(e) => {
                        const b = library.books.find((x) => x.id === e.target.value)!
                        setStory({ ...story, bookId: b.id, position: b.units[0]?.position ?? 0 })
                      }}
                    >
                      {library.books.map((b) => (
                        <option key={b.id} value={b.id}>
                          {label(b)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    目标单元
                    <select
                      disabled={!current?.units.length}
                      value={story.position}
                      onChange={(e) => setStory({ ...story, position: Number(e.target.value) })}
                    >
                      {!unit && <option value={0}>暂无单元</option>}
                      {current?.units.map((u) => (
                        <option key={u.position} value={u.position}>
                          Unit {u.position} · {u.title}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {!current ? (
                  <button
                    onClick={() => {
                      change('教材管理')
                      setBook(emptyBook())
                    }}
                  >
                    <Plus />
                    新增教材
                  </button>
                ) : !unit ? (
                  <FirstUnit
                    key={current.id}
                    book={current}
                    submit={async (u) => {
                      if (
                        await save({
                          ...library,
                          books: library.books.map((b) =>
                            b.id === current.id ? { ...b, units: [u] } : b,
                          ),
                        })
                      ) {
                        setStory({ ...story, position: u.position })
                        setSelected(current.id)
                      }
                    }}
                  />
                ) : null}
                {mode === '生成故事' ? (
                  unit &&
                  current && (
                    <>
                      <section className="plan">
                        <h3>{unit.title}</h3>
                        <p>
                          <strong>
                            {gradeIndex(current.gradeLevel) < 0
                              ? '年级未识别，采用三年级'
                              : current.gradeLevel}{' '}
                            · {lengthLabel(levelFor(current.gradeLevel, library.storySettings))}
                          </strong>
                        </p>
                        <p>{levelFor(current.gradeLevel, library.storySettings).guidance}</p>
                        <p>分四步策划、创作、审稿和生成学习资料。策划时安排人物互动与关键对白，正文只接收选定词，句式不要求套用。</p>
                        <p>本单元词汇覆盖　{unit.words.map((w) => {
                          const count = unitStories.filter((s) => coversTarget(s, w.word)).length
                          return w.word + '（' + count + '篇）'
                        }).join(' · ')}</p>
                        <p>参考句式（可选）　{unit.patterns.join('　')}</p>
                        <p>模型最多选择 2 个历史复习词；扩展词按年级限制，允许不使用。</p>
                        <small>故事会保存目标词和复习词的单元引用，后续生成时优先选择覆盖较少的词。</small>
                        <small>模型最多调用四次。审核意见、对白分布和疑似难词会保存在草稿中，发布前请人工检查。</small>
                      </section>
                      <label>
                        故事生成模型
                        <select aria-label="故事生成模型" value={provider} onChange={(event) => setProvider(event.target.value as ModelProvider)}>
                          <option value="minimax">MiniMax 文本模型</option>
                          <option value="doubao">豆包文本模型</option>
                        </select>
                        <small>
                          {generationProviders
                            ? generationProviders[provider].configured
                              ? `已配置 · ${generationProviders[provider].model}`
                              : `未配置密钥 · ${generationProviders[provider].model}`
                            : '密钥和模型由服务端 .env 配置'}
                        </small>
                      </label>
                      <label>
                        故事主题（可选）
                        <input
                          maxLength={200}
                          value={theme}
                          placeholder="例如，生日收到一本书，书里的线索指向另一个惊喜"
                          onChange={(e) => setTheme(e.target.value)}
                        />
                      </label>
                      <details className="prompt-preview">
                        <summary>预览完整提示词</summary>
                        <pre>{stages.map(([key, label]) => `${label}\n${stagePrompts(current.gradeLevel, library.storySettings)[key]}\n`).join('\n')}</pre>
                      </details>
                      <button className="primary" onClick={generate}>
                        <Sparkles />
                        {busy ? '正在生成…' : '生成故事草稿'}
                      </button>
                    </>
                  )
                ) : (
                  <fieldset disabled={!unit} className="editor" hidden={!unit}>
                    {reviews.map((r) => (
                      <div key={r.position}>
                      复习 Unit {r.position} · {r.word}
                      </div>
                    ))}
                    {story.id === 'brush-your-teeth' && (
                      <small>修改原文后将使用设备朗读，恢复原文即可恢复原录音。</small>
                    )}
                    <StoryEditor
                      key={story.id}
                      item={story}
                      settings={library.storySettings}
                        imageProvider={imageProvider}
                        makeImage={(prompt, model) => request<{ url: string }>('images/generate', { revision: library.revision, prompt, model })}
                      book={current}
                      onSave={async (s, openAudio) => {
                        if (
                          await save({
                            ...library,
                            stories: editing
                              ? library.stories.map((v) => (v.id === s.id ? s : v))
                              : [s, ...library.stories],
                          })
                        ) {
                          if (openAudio) {
                            setAudioId(s.id)
                            setNotice('')
                          }
                          if (selected) setSelected(s.bookId)
                          setStory(undefined)
                          setReviews([])
                        }
                      }}
                    />
                  </fieldset>
                )}
              </div>
            ) : (
              <>
                <div className="headline">
                  <h1>故事管理</h1>
                  <button
                    className="primary"
                    onClick={() => {
                      setNotice('')
                      setStory(emptyStory(preferred))
                    }}
                  >
                    <Plus />
                    新建故事
                  </button>
                </div>
                {costs && <AudioBudget costs={costs} update={setCosts} request={billingRequest} setBusy={setBusy} />}
                <label>
                  按教材筛选
                  <select value={selected} onChange={(e) => setSelected(e.target.value)}>
                    <option value="">全部教材</option>
                    {library.books.map((b) => (
                      <option key={b.id} value={b.id}>
                        {label(b)}
                      </option>
                    ))}
                  </select>
                </label>
                {!listed.length && (
                  <p>
                    {preferred && !preferred.units.length
                      ? '这册教材还没有单元。新建故事时可添加首个单元。'
                      : '暂无故事'}
                  </p>
                )}
                {listed.map((s) => (
                  <div className="row" key={s.id}>
                    <div>
                      <strong>{s.title}</strong>
                      {!s.coverUrl && !(s.id === realStory.id && s.pages.join('\n') === realStory.pages.map((p) => p.text).join('\n')) && <small className="missing-cover"> · 缺少封面</small>}
                      <small>
                        {label(library.books.find((b) => b.id === s.bookId)!)} · Unit {s.position} ·{' '}
                        {s.pages.length} 段 ·{' '}
                        {s.tracks?.length
                          ? s.tracks.map((t) => voices[t.voice]).join(' / ') + '录音'
                          : s.id === realStory.id &&
                              s.pages.join('\n') === realStory.pages.map((p) => p.text).join('\n')
                            ? '内置录音'
                            : '设备朗读'}
                        {costs && ' · 配音成本 ' + yuan(totalCost(costs.entries.filter((e) => e.storyId === s.id)).sum)}
                        {s.wordRefs?.length ? (
                          <>
                            <br />
                            <span>目标词：{s.wordRefs.filter((ref) => ref.role === 'target').map((ref) => ref.word).join('、') || '无'}</span>
                            {s.wordRefs.some((ref) => ref.role === 'review') && (
                              <span> · 复习词：{s.wordRefs.filter((ref) => ref.role === 'review').map((ref) => `Unit ${ref.position} ${ref.word}`).join('、')}</span>
                            )}
                          </>
                        ) : null}
                      </small>
                    </div>
                    <span className={s.published ? 'live' : ''}>{s.published ? '已发布' : '草稿'}</span>
                    <button
                      onClick={() => {
                        setError('')
                        setNotice('')
                        setAudioId(s.id)
                      }}
                    >
                      <AudioLines />
                      音频
                    </button>
                    <button
                      onClick={() => {
                        setStory(s)
                        setNotice('')
                        setError('')
                      }}
                    >
                      <PenLine />
                      编辑
                    </button>
                    <button
                      className="danger"
                      title="删除故事"
                      onClick={() => {
                        if (
                          confirm('删除故事 ' + s.title + (s.tracks?.length ? ' 及其录音' : '') + '？')
                        )
                          void save({
                            ...library,
                            stories: library.stories.filter((x) => x.id !== s.id),
                          })
                      }}
                    >
                      <Trash2 />
                    </button>
                  </div>
                ))}
              </>
            )}
          </fieldset>
        )}
      </main>
    </div>
  )
}
function StoryEditor({
  item,
  book,
  settings,
  imageProvider,
  makeImage,
  onSave,
}: {
  item: Item
  book?: Book
  settings?: StorySettings
  imageProvider?: ImageProviderInfo
  makeImage: (prompt: string, model: string) => Promise<{ url: string }>
  onSave: (item: Item, openAudio: boolean) => void
}) {
  const [title, setTitle] = useState(item.title)
  const [body, setBody] = useState(item.pages.join('\n'))
  const pages = lines(body)
  const [translations, setTranslations] = useState(() =>
    new Map(item.translations?.map(({ text, zh }) => [text, zh])),
  )
  const [definitions, setDefinitions] = useState(formatWords(item.words))
  const [hints, setHints] = useState(
    item.words
      .filter((w) => w.kind === 'extension')
      .map((w) => w.word + '：' + w.hintZh)
      .join('\n'),
  )
  const [imageStyle, setImageStyle] = useState(item.imageStyle ?? '温暖明亮的儿童绘本插画，色彩柔和丰富，造型可爱自然，画面清晰，适合小学生阅读。无文字、无字母、无水印。')
  const [imageModel, setImageModel] = useState(imageProvider?.model === 'MiniMax-H3-Image-Highspeed' ? 'MiniMax-H3-Image-Highspeed' : 'MiniMax-H3-Image')
  const [imageBusy, setImageBusy] = useState(false)
  const [imageProgress, setImageProgress] = useState('')
  const [imageCount, setImageCount] = useState(4)
  const [coverUrl, setCoverUrl] = useState(item.coverUrl ?? null)
  const [illustrations, setIllustrations] = useState(item.illustrations ?? [])
  const [error, setError] = useState('')
  const imageCountOptions = [2, 4, 6].filter((count) => count <= pages.length)
  const fallback = book ? [...glossary(book, item.position, []).values()] : []
  const missing = missingWords(pages, [...fallback, ...parseWords(definitions)])
  const quality = book ? analyzeStory(pages, book, item.position, settings, item.generation?.outline) : undefined
  function submit(published: boolean, openAudio = false) {
    const ext = parseWords(hints)
    const words = parseWords(definitions).map((w) => {
      const old = item.words.find((d) => d.word === w.word)
      const hint = ext.find((d) => d.word === w.word)
      return {
        ...w,
        phonetic: old?.phonetic || '',
        kind: hint
          ? ('extension' as const)
          : old?.kind === 'extension'
            ? ('studied' as const)
            : old?.kind || ('glue' as const),
        hintZh: hint?.meaningZh ?? null,
      }
    })
    if (ext.some((e) => !e.meaningZh || !words.some((w) => w.word === e.word)))
      return setError('请在词典中填写扩展词的释义，并补充联想提示')
    if (published && !coverUrl && item.id !== 'brush-your-teeth')
      return setError('发布前请先生成故事封面。可以先保存草稿，生成封面后再发布。')
    if (
      item.tracks?.length &&
      JSON.stringify(item.pages) !== JSON.stringify(pages) &&
      !confirm('正文已修改，保存后会删除原有配音和时间轴。确定保存？')
    )
      return
    onSave({
      ...item,
      title,
      pages,
      translations: passageTranslations(pages, pages.map((text) => translations.get(text) ?? '')),
      words,
      imageStyle,
      coverUrl,
      illustrations,
      published,
    }, openAudio)
  }
  async function createImage(target: 'cover' | number) {
    if (!confirm(`将调用 ${imageModel} 生成 1 张图片，可能产生模型费用。确认继续吗？`)) return
    setImageBusy(true)
    setImageProgress('正在生成图片…')
    setError('')
    try {
      const pageText = typeof target === 'number' ? pages[target] : ''
      const prompt = `${imageStyle}\n\n${typeof target === 'number' ? `为儿童英语故事《${title || item.title}》第 ${target + 1} 段绘制插图。画面内容：${pageText}` : `为儿童英语故事《${title || item.title}》绘制封面插画。故事内容：${pages.slice(0, 4).join(' ')}`}`
      const generated = await makeImage(prompt, imageModel)
      if (target === 'cover') {
        setCoverUrl(generated.url)
      } else {
        setIllustrations((previous) => [...previous.filter((image) => image.page !== target), { page: target, url: generated.url }].sort((a, b) => a.page - b.page))
      }
    } catch (e) {
      setError(message(e))
    } finally {
      setImageBusy(false)
      setImageProgress('')
    }
  }
  async function createMoreIllustrations() {
    const count = Math.min(imageCount, pages.length)
    if (!count) return
    const indexes = Array.from({ length: count }, (_, index) =>
      Math.min(pages.length - 1, Math.floor((index + 0.5) * pages.length / count)),
    )
    if (!confirm(`将调用 ${imageModel} 连续生成 ${count} 张段落插图，可能产生模型费用。确认继续吗？`)) return
    setImageBusy(true)
    setError('')
    let updated = [...illustrations]
    try {
      for (const [index, page] of indexes.entries()) {
        setImageProgress(`正在生成第 ${index + 1} / ${count} 张插图…`)
        const prompt = `${imageStyle}\n\n为儿童英语故事《${title || item.title}》第 ${page + 1} 段绘制插图。画面内容：${pages[page]}`
        const generated = await makeImage(prompt, imageModel)
        updated = [...updated.filter((image) => image.page !== page), { page, url: generated.url }].sort((a, b) => a.page - b.page)
      }
      setIllustrations(updated)
    } catch (e) {
      setIllustrations(updated)
      setError(message(e) + '。已成功生成的插图可以保存后继续使用。')
    } finally {
      setImageBusy(false)
      setImageProgress('')
    }
  }
  return (
    <>
      <label>
        英文标题
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label>
        故事正文（每行一段）
        <textarea rows={8} value={body} onChange={(e) => setBody(e.target.value)} />
      </label>
      <small>
        {item.tracks?.length ? '修改正文会移除已有录音。' : ''}
        保存后可在故事列表中点击「音频」生成或上传录音。
      </small>
      {book && <LengthReport body={body} grade={book.gradeLevel} settings={settings} />}
      {item.generation && quality && (
        <details className="generation-review" open={item.generation.status !== 'passed' && item.generation.status !== 'edited'}>
          <summary>故事策划与质量检查 · {({ passed: '审核通过', edited: '审核后已修订', retained: '保留原稿待检查', unavailable: '审核暂不可用', stale: '正文修改后需重新检查' } as const)[item.generation.status]}</summary>
          <div className="generation-review-card">
            <p><strong>故事创意</strong>　{item.generation.outline.storyIdea}</p>
            <p><strong>场景</strong>　{item.generation.outline.setting}</p>
            <p><strong>人物</strong>　{item.generation.outline.characters.map((character) => `${character.name}：${character.wants}`).join('；')}</p>
            <p><strong>关键对白</strong></p>
            <ul>{item.generation.outline.keyDialogue.map((line, index) => <li key={index}>{line.speaker}：“{line.line}”{line.effect ? ` → ${line.effect}` : ''}</li>)}</ul>
            <p><strong>阅读信号</strong>　{quality.words} 词 · {quality.lines} 行 · 对白 {quality.quotedLines} 行（{Math.round(quality.quotedLines / Math.max(1, quality.lines) * 100)}%）· 最长连续旁白 {quality.longestRun} 行</p>
            {quality.issues.length > 0 && <div><strong>程序提示</strong><ul>{quality.issues.map((issue, index) => <li key={index}>{issue}</li>)}</ul></div>}
            {quality.unknown.length > 0 && <p><strong>疑似难词</strong>　{quality.unknown.join('、')}</p>}
            {item.generation.issues.length > 0 && <div><strong>审稿意见</strong><ul>{item.generation.issues.map((issue, index) => <li key={index}>{issue.line ? `第 ${issue.line} 行 · ` : ''}{issue.message}</li>)}</ul></div>}
            {item.generation.warnings.length > 0 && <div className="generation-warning"><strong>需要人工检查</strong><ul>{item.generation.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul></div>}
            {item.generation.original && <details><summary>查看自动修订前的版本</summary><ol>{item.generation.original.pages.map((page, index) => <li key={index}>{page}</li>)}</ol></details>}
          </div>
        </details>
      )}
      {pages.length > 0 && (
        <details className="translation-editor">
          <summary>中文译文 · {pages.filter((text) => translations.get(text)?.trim()).length} / {pages.length} 段</summary>
          <p>译文可留空。修改某段英文后，请重新核对并填写该段译文。</p>
          {pages.map((text, index) => (
            <label key={index}>
              第 {index + 1} 段中文译文
              <small lang="en">{text}</small>
              <textarea
                rows={2}
                maxLength={800}
                value={translations.get(text) ?? ''}
                onChange={(e) => {
                  const zh = e.target.value
                  setTranslations((previous) => new Map(previous).set(text, zh))
                }}
              />
            </label>
          ))}
        </details>
      )}
      <section className="image-generation-panel">
        <h3>封面与故事插图</h3>
        <p>每篇故事发布前需要封面。插图可以按段落增加，生成成功后会保存在故事中，重复阅读不会再次调用模型。</p>
        <small>生成图片后，请使用下方保存按钮保存故事，图片链接才会写入故事库。</small>
        <label>
          图片生成模型
          <select aria-label="图片生成模型" value={imageModel} onChange={(event) => setImageModel(event.target.value)}>
            <option value="MiniMax-H3-Image">MiniMax H3 Image</option>
            <option value="MiniMax-H3-Image-Highspeed">MiniMax H3 Image Highspeed</option>
          </select>
          <small>{imageProvider?.configured ? `已配置 · 默认模型 ${imageProvider.model}` : '尚未检测到 MiniMax 密钥，请检查服务端 .env'}</small>
        </label>
        <label>
          插画风格提示词
          <textarea rows={2} maxLength={2000} value={imageStyle} onChange={(event) => setImageStyle(event.target.value)} />
        </label>
        <div className="image-generation-actions">
          {coverUrl && <img src={coverUrl} alt="故事封面预览" />}
          <button type="button" disabled={imageBusy || !imageProvider?.configured || !title || !pages.length} onClick={() => void createImage('cover')}>
            <ImagePlus />{imageBusy ? '正在生成…' : coverUrl ? '重新生成封面' : '生成封面'}
          </button>
        </div>
        <div className="image-generation-actions">
          <label>
            自动挑选段落数量
            <select aria-label="自动插图数量" value={imageCountOptions.includes(imageCount) ? imageCount : imageCountOptions.at(-1) ?? 0} onChange={(event) => setImageCount(Number(event.target.value))}>
              {imageCountOptions.map((count) => <option key={count} value={count}>{count} 张</option>)}
            </select>
          </label>
          <button type="button" disabled={imageBusy || !imageProvider?.configured || !title || pages.length < 2} onClick={() => void createMoreIllustrations()}>
            <ImagePlus />批量生成段落插图
          </button>
          {imageProgress && <small role="status">{imageProgress}</small>}
        </div>
        {pages.map((text, index) => {
          const image = illustrations.find((entry) => entry.page === index)
          return <div className="image-generation-page" key={index}>
            <small>第 {index + 1} 段 · {text}</small>
            {image && <img src={image.url} alt={`第 ${index + 1} 段插图预览`} />}
            <button type="button" disabled={imageBusy || !imageProvider?.configured || !title} onClick={() => void createImage(index)}>
              <ImagePlus />{image ? '重新生成此段插图' : '生成此段插图'}
            </button>
          </div>
        })}
      </section>
      {missing.length > 0 && (
        <div role="status">以下单词还没有中文释义，请在发布前补充：{missing.join('、')}</div>
      )}
      <div className="fields">
        <label>
          故事词典（单词：中文释义）
          <textarea
            rows={5}
            value={definitions}
            placeholder="apple：苹果"
            onChange={(e) => setDefinitions(e.target.value)}
          />
        </label>
        <label>
          扩展词（单词：联想提示）
          <textarea
            rows={5}
            value={hints}
            placeholder="apple：和 banana 一样，都是水果。"
            onChange={(e) => setHints(e.target.value)}
          />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button onClick={() => submit(false)}>
          <Save />
          {item.published ? '下架并存为草稿' : '保存草稿'}
        </button>
        <button onClick={() => submit(item.published, true)}>
          <AudioLines /> {item.published ? '更新并管理音频' : '保存草稿并配音'}
        </button>
        <button className="primary" onClick={() => submit(true)}>
          <Upload />
          {item.published ? '更新已发布故事' : '发布故事'}
        </button>
      </div>
    </>
  )
}
function formData(b: Book) {
  return {
    ...b,
    units: b.units.map((u) => ({ ...u, words: formatWords(u.words), patterns: u.patterns.join('\n') })),
  }
}
function BookEditor({
  initial,
  library,
  save,
  close,
  fail,
}: {
  initial: Book
  library: Catalog
  save: Save
  close: (saved?: Book) => void
  fail: (msg: string) => void
}) {
  const [b, setB] = useState(() => formData(initial))
  const [url, setUrl] = useState('')
  const [json, setJson] = useState('')
  const [preview, setPreview] = useState('')
  const [loading, setLoading] = useState(false)
  function patchUnit(i: number, patch: Partial<(typeof b.units)[number]>) {
    setB({ ...b, units: b.units.map((u, j) => (i === j ? { ...u, ...patch } : u)) })
  }
  function importJson(raw: string) {
    setPreview('')
    fail('')
    let value: unknown
    try {
      value = JSON.parse(raw.trim())
      if (typeof value === 'string') value = JSON.parse(value)
    } catch {
      return fail('JSON 语法错误，请检查引号、逗号和括号。')
    }
    const result = bookSchema.safeParse(value)
    if (!result.success) {
      const field = result.error.issues[0].path.join('.')
      return fail(field ? '请检查教材字段 ' + field : '请粘贴单册教材的 JSON 对象。')
    }
    const parsed = result.data
    const existing = library.books.find((x) => label(x) === label(parsed))
    if (existing && !confirm('已存在同册教材。载入新内容并在保存时更新该册？')) return
    setB(formData({ ...parsed, id: existing?.id || crypto.randomUUID() }))
    setPreview('已载入 ' + parsed.units.length + ' 个单元，尚未保存')
  }
  async function pull() {
    setLoading(true)
    setPreview('')
    try {
      const source = new URL(url, location.origin)
      if (!['https:', 'http:'].includes(source.protocol)) throw new Error()
      const res = await fetch(source, { credentials: 'omit', signal: AbortSignal.timeout(15000) })
      if (!res.ok) throw new Error()
      importJson(await res.text())
    } catch {
      fail('读取失败，请检查教材网址或跨域访问权限。')
    } finally {
      setLoading(false)
    }
  }
  async function submit() {
    const result = bookSchema.safeParse({
      ...b,
      units: b.units.map((u) => ({ ...u, words: parseWords(u.words), patterns: lines(u.patterns) })),
    })
    if (!result.success)
      return fail('请检查版本、单元序号、单词释义和句式。每个单元至少需要一个词和一个句式。')
    const book = {
      ...result.data,
      id: b.id,
      units: result.data.units.sort((a, b) => a.position - b.position),
    }
    const books = library.books.some((v) => v.id === book.id)
      ? library.books.map((v) => (v.id === book.id ? book : v))
      : [...library.books, book]
    if (await save({ ...library, books })) close(book)
  }
  return (
    <div className="editor">
      <div className="headline">
        <h1>编辑教材</h1>
        <button onClick={() => close()}>
          <ArrowLeft />
          教材列表
        </button>
      </div>
      <label>
        教材 JSON 字符串
        <textarea
          className="book-json"
          value={json}
          onChange={(e) => {
            setJson(e.target.value)
            setPreview('')
            fail('')
          }}
          spellCheck={false}
          rows={6}
          placeholder='{"publisher":"示例版","gradeLevel":"三年级","term":"上册","units":[]}'
        />
      </label>
      <div className="actions">
        <button className="primary" disabled={loading || !json.trim()} onClick={() => importJson(json)}>
          <ClipboardPaste />
          导入 JSON
        </button>
        <a href="/example.json" target="_blank" rel="noopener noreferrer">
          查看样例
        </a>
      </div>
      <div className="actions">
        <input
          type="url"
          placeholder="教材 JSON 网址"
          aria-label="教材网址"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <button disabled={loading || !url} onClick={() => pull()}>
          <Download />
          {loading ? '读取中' : '拉取教材'}
        </button>
      </div>
      {preview && <small role="status">{preview}</small>}
      <div className="fields">
        {(
          [
            ['publisher', '教材版本'],
            ['gradeLevel', '年级'],
            ['term', '册次'],
          ] as const
        ).map(([key, name]) => (
          <label key={key}>
            {name}
            <input value={b[key]} onChange={(e) => setB({ ...b, [key]: e.target.value })} />
          </label>
        ))}
      </div>
      {b.units.map((u, i) => (
        <section className="unit-form" key={i}>
          <div className="fields">
            <label>
              单元序号
              <input
                type="number"
                min={1}
                value={u.position || ''}
                onChange={(e) => patchUnit(i, { position: Number(e.target.value) })}
              />
            </label>
            <label>
              单元名称
              <input value={u.title} onChange={(e) => patchUnit(i, { title: e.target.value })} />
            </label>
            <button
              className="danger"
              title="删除单元"
              onClick={() => setB({ ...b, units: b.units.filter((_, j) => j !== i) })}
            >
              <Trash2 />
            </button>
          </div>
          <div className="fields">
            <label>
              单词（每行一个，单词：中文释义）
              <textarea
                rows={4}
                placeholder="banana：香蕉"
                value={u.words}
                onChange={(e) => patchUnit(i, { words: e.target.value })}
              />
            </label>
            <label>
              句式（每行一个）
              <textarea
                rows={4}
                placeholder="I like ..."
                value={u.patterns}
                onChange={(e) => patchUnit(i, { patterns: e.target.value })}
              />
            </label>
          </div>
        </section>
      ))}
      <div className="actions">
        <button
          onClick={() =>
            setB({
              ...b,
              units: [
                ...b.units,
                {
                  position: Math.max(0, ...b.units.map((u) => u.position)) + 1,
                  title: '',
                  words: '',
                  patterns: '',
                },
              ],
            })
          }
        >
          <Plus />
          添加单元
        </button>
        <button className="primary" disabled={loading} onClick={submit}>
          <Save />
          保存教材
        </button>
      </div>
    </div>
  )
}

function FirstUnit({
  book,
  submit,
}: {
  book: Book
  submit: (u: Book['units'][number]) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  return (
    <section className="unit-form">
      <strong>{label(book)} 暂无单元</strong>
      {!open ? (
        <button className="primary" onClick={() => setOpen(true)}>
          <Plus />
          添加首个单元
        </button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const form = new FormData(e.currentTarget)
            const parsed = unitSchema.safeParse({
              position: Number(form.get('position')),
              title: form.get('title'),
              words: parseWords(String(form.get('words'))),
              patterns: lines(String(form.get('patterns'))),
            })
            if (!parsed.success) return setError('请补全单元名称、单词释义和句式')
            setError('')
            void submit(parsed.data)
          }}
        >
          <div className="fields">
            <label>
              单元序号
              <input name="position" type="number" min={1} max={999} required defaultValue={1} />
            </label>
            <label>
              单元名称
              <input name="title" required />
            </label>
          </div>
          <div className="fields">
            <label>
              单词（每行一个，单词：中文释义）
              <textarea name="words" required rows={4} placeholder="banana：香蕉" />
            </label>
            <label>
              句式（每行一个）
              <textarea name="patterns" required rows={4} placeholder="I like ..." />
            </label>
          </div>
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            <button type="submit" className="primary">
              <Save />
              保存单元
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
