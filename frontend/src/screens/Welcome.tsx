import { ArrowRight, BookOpen, Headphones, Leaf, Sparkles } from 'lucide-react'
import type { PublicUser } from './AccountControl'
import { AccountControl } from './AccountControl'

export function Welcome({ user, onAuthChange }: { user: PublicUser | null; onAuthChange(user: PublicUser | null): Promise<void> }) {
  return (
    <div className="welcome-page">
      <header className="bar welcome-bar">
        <div className="wrap">
          <a className="logo" href="#home"><img src="/sprout.svg" alt="" />小芽阅读</a>
          <nav><a className="welcome-nav-link" href="#shelf">故事书架</a><a className="welcome-nav-link" href="#books">同步教材</a></nav>
          {user?.role === 'admin' && <a className="admin-link" href="#admin">管理中心</a>}
          <AccountControl user={user} changed={onAuthChange} />
        </div>
      </header>

      <main>
        <section className="welcome-hero wrap">
          <div className="welcome-copy">
            <span className="welcome-eyebrow"><Leaf size={16} /> 给孩子的英语阅读小花园</span>
            <h1>每天读一点，<br /><em>英语自然长出来。</em></h1>
            <p>从轻松有趣的小故事开始，在听、读和探索单词中积累英语。按照孩子的学习进度，慢慢读懂更多精彩故事。</p>
            <div className="welcome-actions">
              <a className="welcome-cta" href="#shelf">开始阅读 <ArrowRight size={19} /></a>
              <span>无需登录，也可以马上开始</span>
            </div>
            <div className="welcome-points"><span><BookOpen size={18} /> 分级小故事</span><span><Headphones size={18} /> 听读相结合</span><span><Sparkles size={18} /> 轻松学单词</span></div>
          </div>
          <div className="welcome-art" aria-label="小芽阅读故事插画">
            <div className="welcome-sun" />
            <div className="welcome-cloud cloud-one" /><div className="welcome-cloud cloud-two" />
            <div className="welcome-leaf leaf-one">✦</div><div className="welcome-leaf leaf-two">✿</div>
            <div className="welcome-book book-back"><span>故事时间</span><b>小小的<br />大冒险</b><i>✿</i></div>
            <div className="welcome-book book-front"><span>LET’S READ</span><b>打开故事，<br />发现新世界</b><i>☀</i></div>
            <div className="welcome-art-caption">一页一页，读出好奇心</div>
          </div>
        </section>

        <section className="welcome-guide">
          <div className="wrap">
            <div className="welcome-section-title"><span>HOW TO READ</span><h2>三步，开启阅读时间</h2><p>按照自己的节奏来，每一步都很简单。</p></div>
            <div className="welcome-steps">
              <article><span className="step-number">01</span><div className="step-icon mint"><BookOpen /></div><h3>挑一个喜欢的故事</h3><p>在书架里浏览故事，也可以按教材和单元查找。</p></article>
              <article><span className="step-number">02</span><div className="step-icon peach"><Headphones /></div><h3>边听边读，点词探索</h3><p>播放当前句子，跟着声音阅读。点击单词，看看词义和发音。</p></article>
              <article><span className="step-number">03</span><div className="step-icon yellow"><Sparkles /></div><h3>读到哪里，记到哪里</h3><p>游客进度保存在本机。登录后可同步进度，在其他设备继续读。</p></article>
            </div>
          </div>
        </section>

        <section className="welcome-bottom wrap"><div><span>READY WHEN YOU ARE</span><h2>今天想读哪个故事？</h2><p>选一本喜欢的，开始一段小小的英语冒险。</p></div><a className="welcome-cta" href="#shelf">去故事书架 <ArrowRight size={19} /></a></section>
      </main>
      <footer className="welcome-footer">小芽阅读 <span>陪孩子在故事里，慢慢长大。</span></footer>
    </div>
  )
}
