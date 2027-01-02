type StatsPageProps = {
  isActive: boolean
  activeEntryCount: number
  learnedWordCount: number
  dueCount: number
  weakCount: number
  totalCorrect: number
  totalWrong: number
  studyStreak: number
  studyDayCount: number
  boxCounts: number[]
}

type SingleStatProps = [string, string | number]

export default function StatsPage({
  isActive,
  activeEntryCount,
  learnedWordCount,
  dueCount,
  weakCount,
  totalCorrect,
  totalWrong,
  studyStreak,
  studyDayCount,
  boxCounts,
}: StatsPageProps) {
  const stats: [SingleStatProps, SingleStatProps][] = [
    [
      ['当前学习词数', activeEntryCount],
      ['已学习词数', learnedWordCount]
    ],
    [
      ['今日到期复习', dueCount],
      ['生词本词数', weakCount]
    ],
    [
      ['总正确次数', totalCorrect],
      ['总错误次数', totalWrong]
    ],
    [
      ['连续学习天数', `${studyStreak} 天`],
      ['累计学习天数', `${studyDayCount} 天`]
    ]
  ]

  return (
    <section className={`page${isActive?" active" : ""}`}>
      <div className="stats-area">
        {stats.map(([[label0, value0], [label1, value1]], index: number) => (
          <div className="stat-tile-flex" key={index}>
            <div className="stat-tile">
              <div className="stat-label">{label0}</div>
              <div className="stat-value">{value0}</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">{label1}</div>
              <div className="stat-value">{value1}</div>
            </div>
          </div>
        ))}
        <div className="stat-tile">
          <div className="stat-label">盒子分布</div>
          <div className="stat-value small">
            {boxCounts.map((box: number, index: number) => (
              <div key={index} style={{display: "flex", paddingBottom: "5px"}}>
                <span style={{flex: 1}}>盒{index+1}</span>
                <span>{box}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
