import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, TouchEvent } from 'react'
import { showToast, ToastType } from '@lcmtop/modules/toast'
import HomePage from './pages/HomePage'
import StudyPage from './pages/StudyPage'
import ImportPage from './pages/ImportPage'
import WeakPage from './pages/WeakPage'
import StatsPage from './pages/StatsPage'
import type {
  Entry,
  Page,
  PendingImport,
  Progress,
  QueueItem,
  Settings,
  StudyMode,
  WeakWord,
  Wordbook,
} from './types'
import { version } from '../package.json'
import './App.scss'
type RatingSnapshot = {
  key: string
  progress: Progress | undefined
  weak: WeakWord | undefined
  queue: QueueItem[]
  index: number
  flipped: boolean
  todayLearned: number
  weakReview: boolean
}

const KEYS = {
  wordbooks: 'wordbooks_v2',
  active: 'wordbooks_v2_active',
  progress: 'progress_v2',
  settings: 'wm_settings_v2',
  weak: 'weak_words_v1',
  studyDays: 'study_days_v1',
  dailyMemory: 'daily_memory_v1',
}
const intervals = [1, 2, 4, 7, 15]
const titles: Record<Page, string> = {
  home: 'Word Mountain',
  study: '学习',
  import: '词库管理',
  stats: '统计',
  weak: '生词本',
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeStorage(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (error) {
    console.error(`无法保存本地数据 (${key})`, error)
  }
}

function todayString() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function todayTimestamp() {
  const date = new Date()
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

function dateOffset(day: string, offset: number) {
  const [year, month, date] = day.split('-').map(Number)
  const result = new Date(year, month - 1, date + offset)
  return `${result.getFullYear()}-${String(result.getMonth() + 1).padStart(2, '0')}-${String(result.getDate()).padStart(2, '0')}`
}

function createId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

function parseWordbook(text: string) {
  const entries: Entry[] = []
  const positions = new Map<string, number>()
  let failCount = 0
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const parts = line.split('|').map((part) => part.trim())
    const word = parts[0] ?? ''
    const meaning = parts[2] ?? ''
    if (!word || !meaning) {
      failCount++
      continue
    }
    const entry = {
      word,
      phonetic: parts[1] ?? '',
      meaning,
      example: parts[3] ?? '',
      exampleCn: parts[4] ?? '',
    }
    const key = word.toLowerCase()
    const existing = positions.get(key)
    if (existing === undefined) {
      positions.set(key, entries.length)
      entries.push(entry)
    } else {
      entries[existing] = entry
    }
  }
  return { entries, failCount }
}

async function readWordbookFile(file: File) {
  const buffer = await file.arrayBuffer()
  let decoded = new TextDecoder('utf-8').decode(buffer)
  const replacements = decoded.match(/\uFFFD/g)?.length ?? 0
  if (decoded.length > 0 && replacements > decoded.length * 0.1) {
    try {
      decoded = new TextDecoder('gbk').decode(buffer)
    } catch (error) {
      console.error('无法使用 GBK 解码文件', error)
    }
  }
  return decoded
}

export default function App() {
  const [wordbooks, setWordbooks] = useState<Wordbook[]>(() => readStorage(KEYS.wordbooks, []))
  const [activeIds, setActiveIds] = useState<string[]>(() => {
    const savedBooks = readStorage<Wordbook[]>(KEYS.wordbooks, [])
    const savedIds = readStorage<string[]>(KEYS.active, [])
    const validIds = savedIds.filter((id) => savedBooks.some((book) => book.id === id))
    return validIds.length || !savedBooks.length ? validIds : [savedBooks[0].id]
  })
  const [progress, setProgress] = useState<Record<string, Progress>>(() => readStorage(KEYS.progress, {}))
  const [weakWords, setWeakWords] = useState<Record<string, WeakWord>>(() => readStorage(KEYS.weak, {}))
  const [dailyMemory, setDailyMemory] = useState<{ date: string; completed: string[] }>(() => {
    const saved = readStorage<{ date?: string; completed?: string[] }>(KEYS.dailyMemory, {})
    return {
      date: saved.date ?? '',
      completed: Array.isArray(saved.completed) ? saved.completed : [],
    }
  })
  const [studyDays, setStudyDays] = useState<string[]>(() => {
    const savedDays = readStorage<string[]>(KEYS.studyDays, [])
    if (savedDays.length) return savedDays
    return [...new Set(Object.values(readStorage<Record<string, Progress>>(KEYS.progress, {})).map((item) => item.lastSeen).filter(Boolean))]
  })
  const [settings, setSettings] = useState<Settings>(() => {
    const saved = readStorage<Partial<Settings>>(KEYS.settings, {})
    return {
      dailyNewLimit: typeof saved.dailyNewLimit === 'number' ? saved.dailyNewLimit : 20,
      theme: saved.theme === 'light' ? 'light' : 'dark',
    }
  })
  const [page, setPage] = useState<Page>('home')
  const [studyMode, setStudyMode] = useState<StudyMode>('card')
  const [queue, setQueue] = useState<QueueItem[]>([])
  const [cardIndex, setCardIndex] = useState(-1)
  const [flipped, setFlipped] = useState(false)
  const [todayLearned, setTodayLearned] = useState(0)
  const [weakReview, setWeakReview] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [appBarOpen, setAppBarOpen] = useState(false)
  const [splashActive, setSplashActive] = useState(true)
  const [pendingImports, setPendingImports] = useState<PendingImport[] | null>(null)
  const [fileInputKey, setFileInputKey] = useState(0)
  const [confirmation, setConfirmation] = useState<{ title: string; message: string; confirmLabel: string; onConfirm: () => void } | null>(null)
  const [spellInput, setSpellInput] = useState('')
  const [completionInput, setCompletionInput] = useState('')
  const [completionBlanks, setCompletionBlanks] = useState<number[]>([])
  const [attemptFeedback, setAttemptFeedback] = useState<{ mode: StudyMode; text: string; result: 'correct' | 'wrong' } | null>(null)
  const [undoStack, setUndoStack] = useState<RatingSnapshot[]>([])
  const splashTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const touchStartY = useRef<number | null>(null)
  const confirmationRef = useRef<HTMLDialogElement>(null)

  const activeEntries = useMemo(() => {
    const seen = new Set<string>()
    const entries: Entry[] = []
    for (const book of wordbooks) {
      if (!activeIds.includes(book.id)) continue
      for (const entry of book.entries) {
        const key = entry.word.toLowerCase()
        if (!seen.has(key)) {
          seen.add(key)
          entries.push(entry)
        }
      }
    }
    return entries
  }, [wordbooks, activeIds])
  const entriesByKey = useMemo(() => {
    const map = new Map<string, Entry>()
    for (const entry of activeEntries) map.set(entry.word.toLowerCase(), entry)
    for (const book of wordbooks) {
      for (const entry of book.entries) {
        const key = entry.word.toLowerCase()
        if (!map.has(key)) map.set(key, entry)
      }
    }
    return map
  }, [activeEntries, wordbooks])
  const dueWords = useMemo(
    () => Object.keys(progress).filter((key) => progress[key].nextReview <= todayTimestamp() && activeEntries.some((entry) => entry.word.toLowerCase() === key)),
    [activeEntries, progress],
  )
  const newWords = useMemo(
    () => activeEntries.filter((entry) => !progress[entry.word.toLowerCase()]).map((entry) => entry.word.toLowerCase()),
    [activeEntries, progress],
  )
  const weakList = useMemo(
    () => Object.entries(weakWords).sort((a, b) => (b[1].wrongCount + b[1].fuzzyCount) - (a[1].wrongCount + a[1].fuzzyCount)),
    [weakWords],
  )
  const dailyWords = useMemo(() => {
    const keys = new Set<string>()
    for (const [key] of weakList) {
      if (entriesByKey.has(key)) keys.add(key)
    }
    Object.keys(progress).forEach((key) => {
      if (entriesByKey.has(key)) keys.add(key)
    })
    return [...keys].slice(0, 10)
  }, [weakList, progress, entriesByKey])
  const dailyCompleted = dailyMemory.date === todayString() ? dailyMemory.completed.length : 0
  const currentItem = cardIndex >= 0 ? queue[cardIndex] : undefined
  const currentEntry = currentItem ? entriesByKey.get(currentItem.key) : undefined
  const hasCurrentCard = Boolean(currentItem && currentEntry)
  const dailyMemoryActive = currentItem?.type === 'daily'

  useEffect(() => {
    writeStorage(KEYS.wordbooks, wordbooks)
  }, [wordbooks])
  useEffect(() => {
    writeStorage(KEYS.active, activeIds)
  }, [activeIds])
  useEffect(() => {
    writeStorage(KEYS.progress, progress)
  }, [progress])
  useEffect(() => {
    writeStorage(KEYS.weak, weakWords)
  }, [weakWords])
  useEffect(() => {
    writeStorage(KEYS.studyDays, studyDays)
  }, [studyDays])
  useEffect(() => {
    writeStorage(KEYS.dailyMemory, dailyMemory)
  }, [dailyMemory])
  useEffect(() => {
    const dialog = confirmationRef.current
    if (!dialog) return
    if (confirmation && !dialog.open) dialog.showModal()
    else if (!confirmation && dialog.open) dialog.close()
  }, [confirmation])
  useEffect(() => {
    writeStorage(KEYS.settings, settings)
    document.body.classList.toggle('light-theme', settings.theme === 'light')
  }, [settings])

  useEffect(() => {
    const hide = () => {
      setSplashActive(false)
      splashTimer.current = setTimeout(() => setPage(activeEntries.length === 0 ? 'import' : 'home'), 300)
    }
    splashTimer.current = setTimeout(hide, 3000)
    return () => {
      if (splashTimer.current) clearTimeout(splashTimer.current)
    }
  }, [activeEntries.length])

  function resetAttempt() {
    setSpellInput('')
    setCompletionInput('')
    setAttemptFeedback(null)
  }

  function createCompletionBlanks(word: string) {
    const available = Array.from({ length: word.length }, (_, index) => index)
    const count = Math.max(1, Math.floor(word.length / 2))
    const selected: number[] = []
    for (let index = 0; index < count && available.length; index++) {
      const randomIndex = Math.floor(Math.random() * available.length)
      selected.push(available.splice(randomIndex, 1)[0])
    }
    setCompletionBlanks(selected.sort((a, b) => a - b))
    setCompletionInput('')
    setAttemptFeedback(null)
  }

  function startStudy() {
    if (activeEntries.length === 0) {
      showToast.nohook('请先导入词库并至少选择一个词库！', {type: ToastType.Error})
      setPage('import')
      return
    }
    const today = todayString()
    const todayNewCount = Object.values(progress).filter((item) => item.lastSeen === today && item.correct + item.wrong <= 1).length
    const availableNew = Math.max(0, settings.dailyNewLimit - todayNewCount)
    const nextQueue: QueueItem[] = [
      ...dueWords.map((key) => ({ key, type: 'review' as const })),
      ...newWords.slice(0, availableNew).map((key) => ({ key, type: 'new' as const })),
    ]
    setQueue(nextQueue)
    setCardIndex(nextQueue.length ? 0 : -1)
    setTodayLearned(0)
    setFlipped(false)
    setWeakReview(false)
    resetAttempt()
    if (studyMode === 'completion' && nextQueue[0]) {
      const entry = entriesByKey.get(nextQueue[0].key)
      if (entry) createCompletionBlanks(entry.word)
    }
    setPage('study')
  }

  function startWeakReview() {
    if (!weakList.length) return
    const nextQueue = weakList.map(([key]) => ({ key, type: 'weak' as const }))
    setQueue(nextQueue)
    setCardIndex(0)
    setTodayLearned(0)
    setFlipped(false)
    setWeakReview(true)
    resetAttempt()
    if (studyMode === 'completion' && entriesByKey.get(nextQueue[0].key)) createCompletionBlanks(entriesByKey.get(nextQueue[0].key)!.word)
    setPage('study')
  }

  function startDailyMemory() {
    if (!dailyWords.length) {
      showToast.nohook('还没有已学习的单词，请先学习一些单词。', {type: ToastType.Info})
      return
    }
    const shuffled = [...dailyWords]
    for (let index = shuffled.length - 1; index > 0; index--) {
      const swapIndex = Math.floor(Math.random() * (index + 1))
      ;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]]
    }
    const nextQueue = shuffled.map((key) => ({ key, type: 'daily' as const }))
    setQueue(nextQueue)
    setCardIndex(0)
    setTodayLearned(0)
    setFlipped(false)
    setWeakReview(false)
    resetAttempt()
    setPage('study')
  }

  function rateCurrent(rating: 0 | 1 | 2) {
    if (!currentItem) return
    const key = currentItem.key
    setUndoStack((stack) => [...stack, {
      key,
      progress: progress[key] ? { ...progress[key] } : undefined,
      weak: weakWords[key] ? { ...weakWords[key] } : undefined,
      queue: [...queue],
      index: cardIndex,
      flipped,
      todayLearned,
      weakReview,
    }])
    const old = progress[key] ?? { box: 0, nextReview: todayTimestamp(), correct: 0, wrong: 0, lastSeen: '' }
    let updated: Progress
    if (rating === 2) {
      const box = Math.min(old.box + 1, intervals.length - 1)
      updated = { ...old, box, correct: old.correct + 1, nextReview: todayTimestamp() + intervals[box] * 86400000 }
    } else if (rating === 1) {
      updated = { ...old, nextReview: todayTimestamp() + intervals[old.box] * 86400000 }
    } else {
      updated = { ...old, box: 0, wrong: old.wrong + 1, nextReview: todayTimestamp() + intervals[0] * 86400000 }
    }
    updated.lastSeen = todayString()
    setProgress((value) => ({ ...value, [key]: updated }))
    setStudyDays((days) => days.includes(todayString()) ? days : [...days, todayString()])
    if (currentItem.type === 'daily') {
      setDailyMemory((value) => {
        const today = todayString()
        const completed = value.date === today ? value.completed : []
        return {
          date: today,
          completed: completed.includes(key) ? completed : [...completed, key],
        }
      })
    }
    const entry = entriesByKey.get(key)
    if (rating === 2) {
      setWeakWords((value) => {
        if (!value[key]) return value
        const next = { ...value }
        delete next[key]
        return next
      })
    } else if (entry) {
      setWeakWords((value) => {
        const prior = value[key] ?? { word: entry.word, meaning: entry.meaning, fuzzyCount: 0, wrongCount: 0, lastSeen: todayString() }
        return {
          ...value,
          [key]: {
            ...prior,
            fuzzyCount: prior.fuzzyCount + (rating === 1 ? 1 : 0),
            wrongCount: prior.wrongCount + (rating === 0 ? 1 : 0),
            lastSeen: todayString(),
          },
        }
      })
    }
    const nextIndex = cardIndex + 1
    setCardIndex(nextIndex >= queue.length ? -1 : nextIndex)
    setTodayLearned((count) => count + 1)
    setFlipped(false)
    resetAttempt()
    if (studyMode === 'completion' && nextIndex < queue.length) {
      const nextEntry = entriesByKey.get(queue[nextIndex].key)
      if (nextEntry) createCompletionBlanks(nextEntry.word)
    }
  }

  function undoRating() {
    const snapshot = undoStack.at(-1)
    if (!snapshot) {
      showToast.nohook('没有可撤销的操作', {type: ToastType.Warn})
      return
    }
    setUndoStack((stack) => stack.slice(0, -1))
    setProgress((value) => {
      const next = { ...value }
      if (snapshot.progress) next[snapshot.key] = snapshot.progress
      else delete next[snapshot.key]
      return next
    })
    setWeakWords((value) => {
      const next = { ...value }
      if (snapshot.weak) next[snapshot.key] = snapshot.weak
      else delete next[snapshot.key]
      return next
    })
    setQueue(snapshot.queue)
    setCardIndex(snapshot.index)
    setFlipped(snapshot.flipped)
    setTodayLearned(snapshot.todayLearned)
    setWeakReview(snapshot.weakReview)
    resetAttempt()
  }

  function navigate(nextPage: Page) {
    setPage(nextPage)
  }

  function parseFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? [])
    if (!files.length) return
    setFileInputKey((key) => key + 1)
    void Promise.all(files.map(async (file) => {
      const result = parseWordbook(await readWordbookFile(file))
      return result.entries.length
        ? { ...result, fileName: file.name, importTime: new Date().toLocaleString() }
        : null
    })).then((results) => {
      const imports = results.filter((item): item is PendingImport => item !== null)
      if (!imports.length) {
        showToast.nohook('没有有效的词条可导入。', {type: ToastType.Error})
        setPendingImports(null)
      } else {
        setPendingImports(imports)
        console.log(imports)
      }
    }).catch((error: unknown) => {
      console.error('读取词库文件失败', error)
      showToast.nohook('读取文件失败，请检查文件后重试。', {type: ToastType.Error})
    })
  }

  function confirmImport() {
    if (!pendingImports) return
    const imported = pendingImports.map((item) => ({
      id: createId(),
      fileName: item.fileName,
      importTime: item.importTime,
      entries: item.entries,
    }))
    setWordbooks((books) => [...books, ...imported])
    setActiveIds((ids) => [...ids, ...imported.map((book) => book.id)])
    setPendingImports(null)
    showToast.nohook('导入成功！', {type: ToastType.Success})
    setPage('home')
  }

  function toggleWordbook(id: string) {
    setActiveIds((ids) => ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id])
  }

  function deleteWordbook(id: string) {
    const book = wordbooks.find((item) => item.id === id)
    if (!book) return
    setConfirmation({
      title: '删除词库',
      message: `确定删除“${book.fileName}”吗？此操作不可撤销。`,
      confirmLabel: '删除',
      onConfirm: () => {
        const remaining = wordbooks.filter((item) => item.id !== id)
        setWordbooks(remaining)
        setActiveIds((ids) => {
          const active = ids.filter((value) => value !== id)
          return active.length || !remaining.length ? active : [remaining[0].id]
        })
      },
    })
  }

  function deleteSelectedWordbooks() {
    if (!activeIds.length) {
      showToast.nohook('请先选择要删除的词库。', {type: ToastType.Info})
      return
    }
    setConfirmation({
      title: '删除选中的词库',
      message: `确定删除选中的 ${activeIds.length} 个词库吗？此操作不可撤销。`,
      confirmLabel: '删除',
      onConfirm: () => {
        const remaining = wordbooks.filter((book) => !activeIds.includes(book.id))
        setWordbooks(remaining)
        setActiveIds(remaining.length ? [remaining[0].id] : [])
      },
    })
  }

  function clearWeakList() {
    if (!weakList.length) {
      showToast.nohook('生词本已经是空的。', {type: ToastType.Info})
      return
    }
    setConfirmation({
      title: '清空生词本',
      message: '确定移除生词本中的所有单词吗？此操作不可撤销。',
      confirmLabel: '清空',
      onConfirm: () => setWeakWords({}),
    })
  }

  function submitAttempt(mode: 'spell' | 'completion') {
    if (!currentEntry || attemptFeedback) return
    const correct = mode === 'spell'
      ? spellInput.toLowerCase() === currentEntry.word.toLowerCase()
      : completionBlanks.every((index, position) => (completionInput[position] ?? '').toLowerCase() === currentEntry.word[index].toLowerCase())
    setAttemptFeedback({
      mode,
      text: correct ? '正确！' : `错误，正确答案：${currentEntry.word}`,
      result: correct ? 'correct' : 'wrong',
    })
    setTimeout(() => rateCurrent(correct ? 2 : 0), correct ? 600 : 1200)
  }

  function inputKey(key: string) {
    if (attemptFeedback) return
    if (key === 'BACKSPACE') {
      if (studyMode === 'spell') setSpellInput((value) => value.slice(0, -1))
      else setCompletionInput((value) => value.slice(0, -1))
      return
    }
    if (!/^[a-z]$/i.test(key)) return
    if (studyMode === 'spell' && currentEntry && spellInput.length < currentEntry.word.length) {
      setSpellInput((value) => value + key.toLowerCase())
    } else if (studyMode === 'completion' && completionInput.length < completionBlanks.length) {
      setCompletionInput((value) => value + key.toLowerCase())
    }
  }

  function handleGlobalKey(event: KeyboardEvent) {
    if (splashActive) {
      event.preventDefault()
      setSplashActive(false)
      if (splashTimer.current) clearTimeout(splashTimer.current)
      splashTimer.current = setTimeout(() => setPage(activeEntries.length ? 'home' : 'import'), 300)
      return
    }
    if (sidebarOpen && event.key === 'Escape') {
      setSidebarOpen(false)
      return
    }
    if (confirmation) return
    if (page !== 'study' || !hasCurrentCard) return
    if (dailyMemoryActive) {
      if (event.key.toLowerCase() === 'y') rateCurrent(2)
      else if (event.key.toLowerCase() === 'n') rateCurrent(0)
      else if ((event.key === 'z' || event.key === 'Z') && (event.ctrlKey || event.metaKey)) {
        event.preventDefault()
        undoRating()
      }
    } else if (studyMode === 'card') {
      if (event.key === ' ' || event.key === 'Space') {
        event.preventDefault()
        setFlipped((value) => !value)
      } else if (event.key === '1') rateCurrent(0)
      else if (event.key === '2') rateCurrent(1)
      else if (event.key === '3') rateCurrent(2)
      else if ((event.key === 'z' || event.key === 'Z') && (event.ctrlKey || event.metaKey)) {
        event.preventDefault()
        undoRating()
      }
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      submitAttempt(studyMode)
    } else if (event.key === 'Backspace') {
      event.preventDefault()
      inputKey('BACKSPACE')
    } else if (/^[a-z]$/i.test(event.key)) {
      event.preventDefault()
      inputKey(event.key)
    }
  }

  useEffect(() => {
    window.addEventListener('keydown', handleGlobalKey)
    return () => window.removeEventListener('keydown', handleGlobalKey)
  })

  function setStudyModeAndReset(mode: StudyMode) {
    setStudyMode(mode)
    resetAttempt()
    if (mode === 'completion' && currentEntry) createCompletionBlanks(currentEntry.word)
  }

  function setDailyLimit(value: string) {
    const number = Number.parseInt(value, 10)
    setSettings((current) => ({ ...current, dailyNewLimit: Math.min(200, Math.max(1, Number.isNaN(number) ? 1 : number)) }))
  }

  const totalCorrect = Object.values(progress).reduce((total, item) => total + (item.correct || 0), 0)
  const totalWrong = Object.values(progress).reduce((total, item) => total + (item.wrong || 0), 0)
  const boxCounts = [0, 0, 0, 0, 0]
  Object.values(progress).forEach((item) => { boxCounts[Math.min(item.box, 4)]++ })
  const studyDaySet = new Set(studyDays)
  const streakAnchor = studyDaySet.has(todayString()) ? todayString() : dateOffset(todayString(), -1)
  let studyStreak = 0
  for (let day = streakAnchor; studyDaySet.has(day); day = dateOffset(day, -1)) studyStreak++

  function handleTouchStart(event: TouchEvent) {
    touchStartY.current = event.touches[0]?.clientY ?? null
  }

  function handleTouchEnd(event: TouchEvent) {
    const start = touchStartY.current
    const end = event.changedTouches[0]?.clientY
    if (start !== null && end !== undefined && start - end > 80 && !appBarOpen && page === 'study') setAppBarOpen(true)
    touchStartY.current = null
  }

  function dismissSplash() {
    if (splashTimer.current) clearTimeout(splashTimer.current)
    setSplashActive(false)
    splashTimer.current = setTimeout(() => setPage(activeEntries.length ? 'home' : 'import'), 300)
  }

  const wordbookInfo = wordbooks.length
    ? `${wordbooks.length} 个词库，已选 ${activeIds.length} 个，共 ${activeEntries.length} 词`
    : '暂无词库'

  return (
    <div id="app" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
      {splashActive && (
        <div id="splash" onClick={dismissSplash}>
          <div className="splash-title">Word Mountain</div>
          <div className="splash-subtitle">背单词</div>
          <div className="loading-dots">{Array.from({ length: 5 }, (_, index) => <span className="dot" key={index} />)}</div>
        </div>
      )}
      <header className="top-bar">
        <span className="title">{titles[page]}</span>
        {page !== 'home' && <button className="back-btn" onClick={() => { if (page === 'study') { writeStorage(KEYS.progress, progress); writeStorage(KEYS.weak, weakWords) } navigate('home') }}>返回</button>}
      </header>

      <main className="page-container">
        <HomePage
          isActive={page === "home"}
          wordbookCount={wordbooks.length}
          dueCount={dueWords.length}
          newCount={newWords.length}
          settings={settings}
          weakCount={weakList.length}
          dailyCount={dailyWords.length}
          dailyCompleted={dailyCompleted}
          onStartStudy={startStudy}
          onStartDailyMemory={startDailyMemory}
          onNavigate={navigate}
          onOpenSettings={() => setSidebarOpen(true)}
        />
        <StudyPage
          isActive={page === "study"}
          todayLearned={todayLearned}
          dailyNewLimit={settings.dailyNewLimit}
          studyMode={studyMode}
          currentItem={currentItem}
          currentEntry={currentEntry}
          hasCurrentCard={hasCurrentCard}
          weakReview={weakReview}
          dailyMemory={dailyMemoryActive}
          flipped={flipped}
          spellInput={spellInput}
          completionInput={completionInput}
          completionBlanks={completionBlanks}
          attemptFeedback={attemptFeedback}
          onSetMode={setStudyModeAndReset}
          onFlip={() => setFlipped((value) => !value)}
          onInputKey={inputKey}
          onSubmitAttempt={submitAttempt}
          onRate={rateCurrent}
        />
        <ImportPage
          isActive={page === "import"}
          wordbooks={wordbooks}
          activeIds={activeIds}
          pendingImports={pendingImports}
          fileInputKey={fileInputKey}
          onParseFiles={parseFiles}
          onConfirmImport={confirmImport}
          onCancelImport={() => setPendingImports(null)}
          onToggleWordbook={toggleWordbook}
          onDeleteWordbook={deleteWordbook}
          onSelectAll={() => setActiveIds(wordbooks.map((book) => book.id))}
          onClearSelection={() => setActiveIds([])}
          onDeleteSelected={deleteSelectedWordbooks}
        />
        <WeakPage isActive={page === "weak"} weakList={weakList} onStartReview={startWeakReview} onClear={clearWeakList} />
        <StatsPage
          isActive={page === "stats"}
          activeEntryCount={activeEntries.length}
          learnedWordCount={Object.keys(progress).length}
          dueCount={dueWords.length}
          weakCount={weakList.length}
          totalCorrect={totalCorrect}
          totalWrong={totalWrong}
          studyStreak={studyStreak}
          studyDayCount={studyDays.length}
          boxCounts={boxCounts}
        />
      </main>

      <div className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`} onClick={() => setSidebarOpen(false)} />
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <button className="close-btn" onClick={() => setSidebarOpen(false)}>关闭</button>
        <h2>设置</h2>
        <div className="setting-item"><label htmlFor="dailyNewLimitInput">每日新词上限</label><input id="dailyNewLimitInput" type="number" min="1" max="200" value={settings.dailyNewLimit} onChange={(event) => setDailyLimit(event.target.value)} /></div>
        <div className="setting-item"><label>主题</label><button className="btn-secondary theme-button" onClick={() => setSettings((value) => ({ ...value, theme: value.theme === 'light' ? 'dark' : 'light' }))}>切换浅色 / 深色</button></div>
        <div className="setting-item"><label>词库信息</label><div className="info-text">{wordbookInfo}</div></div>
        <div className="setting-item"><label>进度数据</label><div className="info-text">已记录 {Object.keys(progress).length} 个单词进度 · 生词本 {weakList.length} 个</div></div>
        <div className="setting-item"><label>关于词山</label><div className="info-text">版本 {version} · 作者: Nobody Landing</div></div>
        <button className="btn-primary btn-danger reset-button" onClick={() => {
          setConfirmation({
            title: '重置全部进度',
            message: '确定重置全部学习进度吗？所有单词的盒子位置和复习记录都将被清除，此操作不可撤销。',
            confirmLabel: '重置进度',
            onConfirm: () => {
              setProgress({})
              setStudyDays([])
              setUndoStack([])
              showToast.nohook('进度已重置。', {type: ToastType.Info})
            },
          })
        }}>重置全部进度</button>
      </aside>

      <button className="app-bar-trigger" aria-label="更多操作" onClick={() => setAppBarOpen((value) => !value)}>更多</button>
      <div className={`app-bar ${appBarOpen ? 'open' : ''}`}>
        <button className="app-bar-btn" onClick={() => { setAppBarOpen(false); undoRating() }}>撤销操作</button>
        <button className="app-bar-btn" onClick={() => {
          setAppBarOpen(false)
          if (page === 'study') setConfirmation({
            title: '清空学习队列',
            message: '确定清空当前学习队列吗？已记录的学习进度不会受影响。',
            confirmLabel: '清空队列',
            onConfirm: () => {
              setQueue([])
              setCardIndex(-1)
            },
          })
        }}>清空</button>
        <button className="app-bar-btn" onClick={() => { setAppBarOpen(false); setSidebarOpen(true) }}>设置</button>
        <button className="app-bar-btn" onClick={() => { setAppBarOpen(false); }}>关闭</button>
      </div>
      <dialog
        className="confirm-dialog"
        ref={confirmationRef}
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
        onCancel={(event) => {
          event.preventDefault()
          setConfirmation(null)
        }}
        onClose={() => setConfirmation(null)}
      >
        {confirmation && <>
          <h2 id="confirm-dialog-title">{confirmation.title}</h2>
          <p id="confirm-dialog-message">{confirmation.message}</p>
          <div className="confirm-dialog-actions">
            <button className="btn-secondary" onClick={() => setConfirmation(null)}>取消</button>
            <button className="btn-primary btn-danger" onClick={() => {
              const action = confirmation.onConfirm
              setConfirmation(null)
              action()
            }}>{confirmation.confirmLabel}</button>
          </div>
        </>}
      </dialog>
      <div id="signature">CISHAN8 REACTED &copy; Nobody Landing</div>
    </div>
  )
}
