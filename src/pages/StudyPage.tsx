import type { Entry, QueueItem, StudyMode } from '../types'

type StudyPageProps = {
  isActive: boolean
  todayLearned: number
  dailyNewLimit: number
  studyMode: StudyMode
  currentItem: QueueItem | undefined
  currentEntry: Entry | undefined
  hasCurrentCard: boolean
  weakReview: boolean
  dailyMemory: boolean
  flipped: boolean
  spellInput: string
  completionInput: string
  completionBlanks: number[]
  attemptFeedback: { mode: StudyMode; text: string; result: 'correct' | 'wrong' } | null
  onSetMode: (mode: StudyMode) => void
  onFlip: () => void
  onInputKey: (key: string) => void
  onSubmitAttempt: (mode: 'spell' | 'completion') => void
  onRate: (rating: 0 | 1 | 2) => void
}

export default function StudyPage({
  isActive,
  todayLearned,
  dailyNewLimit,
  studyMode,
  currentItem,
  currentEntry,
  hasCurrentCard,
  weakReview,
  dailyMemory,
  flipped,
  spellInput,
  completionInput,
  completionBlanks,
  attemptFeedback,
  onSetMode,
  onFlip,
  onInputKey,
  onSubmitAttempt,
  onRate,
}: StudyPageProps) {
  const keyboardRows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']

  return (
    <section className={`page${isActive?" active" : ""}`}>
      <div className="study-header">
        <span className="progress-text">今日已学 {todayLearned} / 目标 {dailyNewLimit}</span>
        <div className="mode-switch">
          {([['card', '卡片'], ['spell', '整词拼写'], ['completion', '补全']] as const).map(([mode, label]) => (
            <button className={`mode-btn ${studyMode === mode ? 'active' : ''}`} key={mode} onClick={() => onSetMode(mode)}>{label}</button>
          ))}
        </div>
        <span className={`badge ${currentItem?.type === 'review' ? 'review' : ''} ${currentItem?.type === 'weak' ? 'weak' : ''}`}>
          {currentItem?.type === 'new' ? '新词' : currentItem?.type === 'review' ? '复习' : currentItem?.type === 'weak' ? '生词' : currentItem?.type === 'daily' ? '每日复习' : '完成'}
        </span>
      </div>
      <div className="study-card-area">
        {hasCurrentCard && currentEntry && dailyMemory && (
          <div className="flashcard">
            <span className="word-text">{currentEntry.word}</span>
            {currentEntry.phonetic && <span className="phonetic-text">{currentEntry.phonetic}</span>}
          </div>
        )}
        {hasCurrentCard && currentEntry && !dailyMemory && studyMode === 'card' && (
          <button className="flashcard" onClick={onFlip}>
            <span className="word-text">{currentEntry.word}</span>
            {flipped && <>
              {currentEntry.phonetic && <span className="phonetic-text">{currentEntry.phonetic}</span>}
              <span className="meaning-text">{currentEntry.meaning}</span>
              {currentEntry.example && <span className="example-text">{currentEntry.example}</span>}
              {currentEntry.exampleCn && <span className="example-cn">{currentEntry.exampleCn}</span>}
            </>}
          </button>
        )}
        {hasCurrentCard && currentEntry && !dailyMemory && studyMode === 'spell' && (
          <div className="spell-area">
            <div className="spell-hint">{currentEntry.meaning}</div>
            <div className="spell-word-display">
              {Array.from(currentEntry.word, (_, index) => <span className={index < spellInput.length ? 'filled' : index === spellInput.length ? 'cursor' : 'blank'} key={index}>{index < spellInput.length ? spellInput[index] : '_'}</span>)}
            </div>
            <div className={`spell-feedback ${attemptFeedback?.mode === 'spell' ? attemptFeedback.result : ''}`}>{attemptFeedback?.mode === 'spell' ? attemptFeedback.text : ''}</div>
          </div>
        )}
        {hasCurrentCard && currentEntry && !dailyMemory && studyMode === 'completion' && (
          <div className="spell-area">
            <div className="spell-hint">{currentEntry.meaning}</div>
            <div className="completion-display">
              {Array.from(currentEntry.word, (letter, index) => {
                const blankIndex = completionBlanks.indexOf(index)
                const revealed = blankIndex === -1
                const value = revealed ? letter : completionInput[blankIndex] ?? ''
                return <span className={`completion-letter ${revealed ? 'revealed' : value ? 'active' : 'blank'}`} key={index}>{value || '_'}</span>
              })}
            </div>
            <div className={`spell-feedback ${attemptFeedback?.mode === 'completion' ? attemptFeedback.result : ''}`}>{attemptFeedback?.mode === 'completion' ? attemptFeedback.text : ''}</div>
          </div>
        )}
        {!hasCurrentCard && <div className="empty-state"><div className="empty-title">{weakReview ? '生词复习完成' : '今日任务已完成'}</div><div className="empty-sub">{weakReview ? '生词本已清空' : '明天再来吧'}</div></div>}
      </div>
      {hasCurrentCard && dailyMemory && <div className="feedback-buttons">
        <button className="feedback-btn fb-red" onClick={() => onRate(0)}>N / 不记得</button>
        <button className="feedback-btn fb-green" onClick={() => onRate(2)}>Y / 记得</button>
      </div>}
      {hasCurrentCard && !dailyMemory && studyMode !== 'card' && <>
        <div className="touch-keyboard">
          {keyboardRows.map((row, index) => (
            <div className="kb-row" key={row}>
              {index === 2 && <button className="kb-key wide special" onClick={() => onInputKey('BACKSPACE')}>退格</button>}
              {Array.from(row, (letter) => <button className="kb-key" key={letter} onClick={() => onInputKey(letter)}>{letter}</button>)}
              {index === 2 && <button className="kb-key extra-wide special" onClick={() => onSubmitAttempt(studyMode)}>空格</button>}
            </div>
          ))}
        </div>
        <div className="spell-actions">
          <button className="btn-secondary" onClick={() => onInputKey('BACKSPACE')}>退格</button>
          <button className="btn-primary" onClick={() => onSubmitAttempt(studyMode)}>确认</button>
          <button className="btn-secondary" onClick={() => onRate(0)}>跳过</button>
        </div>
      </>}
      {hasCurrentCard && !dailyMemory && studyMode === 'card' && <div className="feedback-buttons">
        <button className="feedback-btn fb-red" onClick={() => onRate(0)}>不认识</button>
        <button className="feedback-btn fb-orange" onClick={() => onRate(1)}>模糊</button>
        <button className="feedback-btn fb-green" onClick={() => onRate(2)}>认识</button>
      </div>}
      <div className="keyboard-hint">{dailyMemory ? 'Y 记得 / N 不记得 / Ctrl+Z 撤销' : '空格 / 1 / 2 / 3 快捷键'}</div>
    </section>
  )
}
