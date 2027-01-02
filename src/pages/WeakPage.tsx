import type { WeakWord } from '../types'

type WeakPageProps = {
  isActive: boolean
  weakList: [string, WeakWord][]
  onStartReview: () => void
  onClear: () => void
}

export default function WeakPage({ isActive, weakList, onStartReview, onClear }: WeakPageProps) {
  return (
    <section className={`page${isActive?" active" : ""}`}>
      <div className="weak-area">
        <div className="weak-summary"><div className="weak-count">{weakList.length}</div><div className="weak-label">个生词（模糊 / 不认识）</div></div>
        <div className="weak-list">
          {weakList.map(([key, item]) => <div className="weak-word-item" key={key}>
            <div className="ww-word"><div className="w-main">{item.word}</div><div className="w-meaning">{item.meaning}</div></div>
            <div className="ww-stats">{item.wrongCount > 0 && <span className="wrong-count">错{item.wrongCount}</span>} {item.fuzzyCount > 0 && <span className="fuzzy-count">模{item.fuzzyCount}</span>}</div>
          </div>)}
        </div>
        {!weakList.length && <div className="weak-empty">生词本是空的。在学习中标记“模糊”或“不认识”的单词会自动出现在这里。</div>}
        <div className="weak-actions"><button className="btn-primary" disabled={!weakList.length} onClick={onStartReview}>复习生词</button><button className="btn-secondary" onClick={onClear}>清空生词本</button></div>
      </div>
    </section>
  )
}
