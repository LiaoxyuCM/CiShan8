import type { ChangeEvent } from 'react'
import type { PendingImport, Wordbook } from '../types'

type ImportPageProps = {
  isActive: boolean
  wordbooks: Wordbook[]
  activeIds: string[]
  pendingImports: PendingImport[] | null
  fileInputKey: number
  onParseFiles: (event: ChangeEvent<HTMLInputElement>) => void
  onConfirmImport: () => void
  onCancelImport: () => void
  onToggleWordbook: (id: string) => void
  onDeleteWordbook: (id: string) => void
  onSelectAll: () => void
  onClearSelection: () => void
  onDeleteSelected: () => void
}

export default function ImportPage({
  isActive,
  wordbooks,
  activeIds,
  pendingImports,
  fileInputKey,
  onParseFiles,
  onConfirmImport,
  onCancelImport,
  onToggleWordbook,
  onDeleteWordbook,
  onSelectAll,
  onClearSelection,
  onDeleteSelected,
}: ImportPageProps) {
  return (
    <section className={`page${isActive?" active" : ""}`}>
      <div className="import-area">
        <div className="import-tile">
          <h3>导入词库</h3>
          <p>支持 TXT / LOG 文件。每行一个单词，字段用竖线 | 分隔：<br />单词* | 音标 | 释义* | 例句 | 例句翻译<br />带 * 为必填项。</p>
          <label className="file-input-label">选择文件（可多选）<input key={fileInputKey} type="file" accept=".txt,.log,text/plain" multiple onChange={onParseFiles} /></label>
        </div>
        {pendingImports && <div className="preview-area">
          <div className="preview-stat">将导入 {pendingImports.length} 个文件，共 {pendingImports.reduce((total, item) => total + item.entries.length, 0)} 条成功，{pendingImports.reduce((total, item) => total + item.failCount, 0)} 条失败</div>
          {
            pendingImports.map((pendingImport, index: number) => (
              <div key={index}>
                <div className="preview-filename">{pendingImport.fileName}</div>
                {pendingImport.entries.map((entry, index2: number) => (
                  <div key={`${index},${index2}`} className="preview-sample">
                    {[entry.word, entry.phonetic, entry.meaning].filter(Boolean).join(' | ')}
                  </div>
                ))}
              </div>
            ))
          }

          <div className="preview-actions"><button className="btn-primary" onClick={onConfirmImport}>确认导入</button><button className="btn-secondary" onClick={onCancelImport}>取消</button></div>
        </div>}
        <div className="import-tile">
          <h3 className="wordbook-heading">我的词库</h3>
          <div className="wordbook-list">
            {!wordbooks.length && <div className="text-secondary no-wordbooks">暂无词库，请导入。</div>}
            {wordbooks.map((book) => <div className={`wordbook-item ${activeIds.includes(book.id) ? 'selected' : ''}`} key={book.id} onClick={() => onToggleWordbook(book.id)}>
              <span className="wb-check" />
              <span className="wb-info"><span className="wb-name">{book.fileName}</span><span className="wb-meta">{book.entries.length} 词 · {book.importTime}</span></span>
              <button className="wb-delete" onClick={(event) => { event.stopPropagation(); onDeleteWordbook(book.id) }}>删除</button>
            </div>)}
          </div>
          <div className="wordbook-actions">
            <button className="btn-secondary" onClick={onSelectAll}>全选</button>
            <button className="btn-secondary" onClick={onClearSelection}>取消全选</button>
            <button className="btn-secondary btn-danger" onClick={onDeleteSelected}>删除选中</button>
          </div>
        </div>
      </div>
    </section>
  )
}
