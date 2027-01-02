import type { Settings } from '../types'

type HomePageProps = {
  isActive: boolean
  wordbookCount: number
  dueCount: number
  newCount: number
  settings: Settings
  weakCount: number
  dailyCount: number
  dailyCompleted: number
  onStartStudy: () => void
  onStartDailyMemory: () => void
  onNavigate: (page: 'import' | 'stats' | 'weak') => void
  onOpenSettings: () => void
}

export default function HomePage({
  isActive,
  wordbookCount,
  dueCount,
  newCount,
  settings,
  weakCount,
  dailyCount,
  dailyCompleted,
  onStartStudy,
  onStartDailyMemory,
  onNavigate,
  onOpenSettings,
}: HomePageProps) {
  return (
    <section className={`page${isActive?" active" : ""}`}>
      <div className="content-wrap">
        <div className="tile-grid">
          <button className="tile tile-blue" onClick={onStartStudy}>
            <span className="tile-title">开始学习</span>
            <span className="tile-sub">{wordbookCount ? `复习 ${dueCount} · 新词 ${Math.min(newCount, settings.dailyNewLimit)}` : '请先导入词库'}</span>
          </button>
          <button className="tile tile-green" onClick={() => onNavigate('import')}>
            <span className="tile-title">词库管理</span>
            <span className="tile-sub">{wordbookCount ? `${wordbookCount} 个词库` : '导入词库'}</span>
          </button>
          <button className="tile tile-orange" onClick={() => onNavigate('stats')}><span className="tile-title">统计</span><span className="tile-sub">学习数据</span></button>
          <button className="tile tile-cyan" onClick={onStartDailyMemory}>
            <span className="tile-title">复习</span>
            <span className="tile-sub">{dailyCount ? `今日抽取 ${dailyCount} 词 · 已答 ${dailyCompleted}` : '暂无已学习单词'}</span>
          </button>
          <button className="tile tile-purple" onClick={() => onNavigate('weak')}>
            <span className="tile-title">生词本</span>
            <span className="tile-sub">{weakCount ? `${weakCount} 个生词待复习` : '模糊 / 不认识'}</span>
          </button>
          <button className="tile tile-gray" onClick={onOpenSettings}><span className="tile-title">设置</span><span className="tile-sub">偏好设置</span></button>
        </div>
      </div>
    </section>
  )
}
