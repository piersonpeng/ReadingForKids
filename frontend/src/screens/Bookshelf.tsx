import { useState } from 'react'
import {
  Heart,
  Search,
  Headphones,
  BookOpen,
  LibraryBig,
  Settings,
  ChevronDown,
  Star,
  ArrowRight,
  Check,
  BookMarked,
} from 'lucide-react'
import { type Story } from '../types'
import { label, type Book } from '../catalog'
import { finishedCount, pageReached, storyInProgress, type Progress } from '../progress/progress'
import { Cover } from '../components/Cover'
import { AccountControl, type PublicUser } from './AccountControl'

interface Selection {
  bookId: string
  position: number
  filter: string
  query: string
}
interface Props {
  selection?: Selection
  remember?: (s: Selection) => void
  stories: Story[]
  progress: Progress
  onOpen(id: string): void
  onListen(id: string): void
  books: Book[]
  tab: string
  navigate(tab: string): void
  user?: PublicUser | null
  onAuthChange?(user: PublicUser | null): Promise<void>
}
export function Bookshelf({
  stories,
  progress,
  onOpen,
  onListen,
  books,
  tab,
  navigate,
  selection,
  remember,
  user,
  onAuthChange,
}: Props) {
  const [query, setQuery] = useState(selection?.query ?? '')
  const [filter, setFilter] = useState(selection?.filter ?? '全部故事')
  const [bookId, setBook] = useState(selection?.bookId ?? '')
  const [position, setPosition] = useState(selection?.position ?? 0)
  const [likes, setLikes] = useState<string[]>(() => {
    try {
      const ids = JSON.parse(localStorage.getItem('likes') || '[]')
      return Array.isArray(ids) ? ids : []
    } catch {
      return []
    }
  })
  function open(id: string, action: (id: string) => void) {
    remember?.({ bookId, position, filter, query })
    action(id)
  }
  function like(id: string) {
    const next = likes.includes(id) ? likes.filter((v) => v !== id) : [...likes, id]
    setLikes(next)
    try {
      localStorage.setItem('likes', JSON.stringify(next))
    } catch {
      /* Private browsing */
    }
  }
  const course = tab === 'books'
  const liked = tab === 'likes'
  const current = books.find((b) => b.id === bookId) ?? books[0]
  const unit = current?.units.find((u) => u.position === position)
  const visible = stories.filter((s) => {
    const record = progress.stories[s.id]
    if (
      ![s.title, s.course.title, s.unitTitle, ...s.pages]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    )
      return false
    if (course)
      return current && s.course.title === label(current) && (!unit || s.unitPosition === position)
    if (liked) return likes.includes(s.id)
    return (
      filter === '全部故事' ||
      (filter === '已读完' ? record?.finished : filter === '未读' ? !record : record && !record.finished)
    )
  })
  const recent = storyInProgress(progress, stories)
  const page = recent ? Math.min(recent.pages.length, pageReached(progress, recent.id) + 1) : 0
  const tabs = [
    ['shelf', '故事书架', BookOpen],
    ['books', '同步教材', LibraryBig],
    ['likes', '我的收藏', Heart],
  ] as const
  return (
    <>
      <header className="bar">
        <div className="wrap">
          <a className="logo" href="#home">
            <img src="/sprout.svg" alt="" />
            小芽阅读
          </a>
          <nav>
            {tabs.map(([key, title, Icon]) => (
              <button
                key={key}
                className={tab === key ? 'active' : ''}
                onClick={() => {
                  setQuery('')
                  setFilter('全部故事')
                  navigate(key)
                }}
              >
                <Icon size={20} />
                {title}
              </button>
            ))}
          </nav>
          {user?.role === 'admin' && (
            <a className="admin-link" href="#admin">
              <Settings size={18} />
              管理中心
            </a>
          )}
          <AccountControl user={user ?? null} changed={onAuthChange ?? (async () => {})} />
        </div>
      </header>
      <main className="wrap shelf">
        <div className="headline">
          <div>
            <h1>{course ? '同步教材' : liked ? '我的收藏' : '我的书架'}</h1>
            <span className="read-count">
              <Star size={17} fill="#ffca55" stroke="#edae28" />
              已读 {finishedCount(progress, stories)} 本
            </span>
          </div>
          <label className="search">
            <Search size={20} />
            <input
              type="search"
              aria-label="搜索故事"
              placeholder="搜索故事或单词"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>
        {course && current && (
          <section className="book-filters">
            <label className="select">
              <BookMarked size={18} />
              <select
                aria-label="教材版本"
                value={current.id}
                onChange={(e) => {
                  setBook(e.target.value)
                  setPosition(0)
                }}
              >
                {books.map((b) => (
                  <option value={b.id} key={b.id}>
                    {label(b)}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} />
            </label>
            <div className="tabs">
              {[0, ...current.units.map((u) => u.position).sort((a, b) => a - b)].map((n) => (
                <button
                  key={n}
                  className={position === n ? 'active' : ''}
                  onClick={() => setPosition(n)}
                >
                  {n ? 'Unit ' + n : '全部单元'}
                </button>
              ))}
            </div>
            {unit && (
              <div className="unit-summary">
                <b>{unit.title}</b>
                <span>{unit.words.map((w) => w.word).join(' · ')}</span>
                <span>{unit.patterns.join('　')}</span>
              </div>
            )}
          </section>
        )}
        {!course && !liked && (
          <>
            {recent && !query && filter === '全部故事' && (
              <div className="continue">
                <Cover story={recent} />
                <div>
                  <strong>{recent.title}</strong>
                  <small>
                    读到第 {page} 段，共 {recent.pages.length} 段
                  </small>
                </div>
                <button className="primary" onClick={() => open(recent.id, onOpen)}>
                  继续读
                  <ArrowRight size={17} />
                </button>
              </div>
            )}
            <div className="tabs">
              {['全部故事', '在读', '未读', '已读完'].map((f) => (
                <button key={f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>
                  {f}
                </button>
              ))}
            </div>
          </>
        )}
        <div className="grid">
          {visible.map((s) => {
            const saved = likes.includes(s.id)
            const record = progress.stories[s.id]
            return (
              <article className="story-card" key={s.id}>
                <button className="open" aria-label={s.title} onClick={() => open(s.id, onOpen)}>
                  <Cover story={s} />
                  <span className="description">
                    <strong>{s.title}</strong>
                    <small>
                      {s.course.publisher} {s.course.gradeLevel}
                      {s.course.term} <i /> Unit {s.unitPosition}
                    </small>
                  </span>
                </button>
                {record && (
                  <span className="badge">
                    {record.finished ? (
                      <>
                        <Check size={14} />
                        已读完
                      </>
                    ) : (
                      '在读'
                    )}
                  </span>
                )}
                <button
                  className="like"
                  aria-pressed={saved}
                  aria-label={saved ? '取消收藏' : '收藏'}
                  title={saved ? '取消收藏' : '收藏'}
                  onClick={() => like(s.id)}
                >
                  <Heart size={19} fill={saved ? 'currentColor' : 'none'} />
                </button>
                <button
                  className="listen"
                  title="听故事"
                  aria-label="听故事"
                  onClick={() => open(s.id, onListen)}
                >
                  <Headphones size={21} />
                </button>
              </article>
            )
          })}
        </div>
        {!visible.length && (
          <div className="empty">
            <BookOpen size={36} />
            <p>{query ? '没有找到相关故事' : liked ? '还没有收藏故事' : '这里暂时没有故事'}</p>
            <button
              onClick={() => {
                setQuery('')
                setFilter('全部故事')
                navigate('shelf')
              }}
            >
              查看全部故事
            </button>
          </div>
        )}
      </main>
    </>
  )
}
