import { useState, useRef, useEffect, useCallback } from 'react'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import './App.css'

const COLORS = [
  '#E74C3C', '#3498DB', '#27AE60', '#F39C12', '#8E44AD',
  '#16A085', '#E67E22', '#E91E63', '#0097A7', '#7CB342',
  '#D35400', '#2980B9',
]

const STORAGE_KEY = 'cost-value-matrix-v1'

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw)
  } catch {}
  return null
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {}
}

const DEFAULT_STATE = { projects: [], activeProjectId: null }

export default function App() {
  const saved = loadState() ?? DEFAULT_STATE

  const [projects, setProjects] = useState(saved.projects)
  const [activeProjectId, setActiveProjectId] = useState(saved.activeProjectId)
  const [newProjectName, setNewProjectName] = useState('')
  const [newItemName, setNewItemName] = useState('')
  const [editingProjectId, setEditingProjectId] = useState(null)
  const [editingProjectName, setEditingProjectName] = useState('')
  const [editingItemId, setEditingItemId] = useState(null)
  const [editingItemName, setEditingItemName] = useState('')
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [dragging, setDragging] = useState(null)
  const dropdownRef = useRef(null)
  const settingsRef = useRef(null)
  const fileInputRef = useRef(null)
  const singleFileInputRef = useRef(null)

  // Close dropdown on outside click
  useEffect(() => {
    if (!dropdownOpen) return
    const handle = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [dropdownOpen])

  // Close settings on outside click
  useEffect(() => {
    if (!settingsOpen) return
    const handle = (e) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target)) {
        setSettingsOpen(false)
      }
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [settingsOpen])
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 })
  const matrixRef = useRef(null)

  // Persist to localStorage on every change
  useEffect(() => {
    saveState({ projects, activeProjectId })
  }, [projects, activeProjectId])

  // Drag tracking
  useEffect(() => {
    if (!dragging) return

    const handleMove = (e) => setMousePos({ x: e.clientX, y: e.clientY })

    const handleUp = (e) => {
      if (matrixRef.current) {
        const rect = matrixRef.current.getBoundingClientRect()
        if (
          e.clientX >= rect.left && e.clientX <= rect.right &&
          e.clientY >= rect.top && e.clientY <= rect.bottom
        ) {
          const x = ((e.clientX - rect.left) / rect.width) * 100
          const y = ((e.clientY - rect.top) / rect.height) * 100
          updateItems(items => items.map(i =>
            i.id === dragging
              ? { ...i, x: Math.max(3, Math.min(97, x)), y: Math.max(3, Math.min(97, y)) }
              : i
          ))
        }
      }
      setDragging(null)
    }

    window.addEventListener('mousemove', handleMove)
    window.addEventListener('mouseup', handleUp)
    return () => {
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('mouseup', handleUp)
    }
  }, [dragging, activeProjectId])

  // ── Derived ─────────────────────────────────────────────
  const activeProject = projects.find(p => p.id === activeProjectId) ?? null
  const items = activeProject?.items ?? []

  // ── PDF Export ───────────────────────────────────────
  const exportPDF = async () => {
    if (!matrixRef.current || !activeProject) return

    const placedItems = items.filter(i => i.x !== null)

    // Capture matrix at 2x
    const canvas = await html2canvas(matrixRef.current, { scale: 2, useCORS: true })
    const matrixW = canvas.width / 2
    const matrixH = canvas.height / 2

    const margin = 24
    const headingHeight = 32
    const legendPadding = 16
    const dotSize = 10
    const dotTextGap = 8
    const rowHeight = 20
    const legendTitleHeight = 28

    // Measure longest label to set legend column width
    const probe = new jsPDF({ unit: 'px' })
    probe.setFontSize(11)
    const maxLabelWidth = placedItems.reduce((max, item) => {
      const w = probe.getTextWidth(item.name)
      return w > max ? w : max
    }, probe.getTextWidth('Legend'))
    const legendW = placedItems.length > 0
      ? legendPadding * 2 + dotSize + dotTextGap + maxLabelWidth + 8
      : 0

    // Page dimensions: margins + optional legend + matrix
    const pageW = margin + legendW + matrixW + margin
    const pageH = margin + headingHeight + matrixH + margin
    const pdf2 = new jsPDF({ orientation: 'landscape', unit: 'px', format: [pageW, pageH] })

    // Project title heading
    pdf2.setFontSize(18)
    pdf2.setFont(undefined, 'bold')
    pdf2.setTextColor(30, 30, 30)
    pdf2.text(activeProject.name, margin, margin + 20)

    const contentTop = margin + headingHeight
    const matrixLeft = margin + legendW

    // Draw legend
    if (placedItems.length > 0) {
      pdf2.setFontSize(12)
      pdf2.setFont(undefined, 'bold')
      pdf2.setTextColor(80, 80, 80)
      pdf2.text('Legend', margin + legendPadding, contentTop + 12)

      pdf2.setFontSize(11)
      pdf2.setFont(undefined, 'normal')
      placedItems.forEach((item, i) => {
        const y = contentTop + legendTitleHeight + i * rowHeight
        const [r, g, b] = item.color.match(/\w\w/g).map(h => parseInt(h, 16))
        pdf2.setFillColor(r, g, b)
        pdf2.circle(margin + legendPadding + dotSize / 2, y + dotSize / 2 - 1, dotSize / 2, 'F')
        pdf2.setTextColor(40, 40, 40)
        pdf2.text(item.name, margin + legendPadding + dotSize + dotTextGap, y + dotSize / 2 + 3)
      })
    }

    // Draw matrix image
    const imgData = canvas.toDataURL('image/png')
    pdf2.addImage(imgData, 'PNG', matrixLeft, contentTop, matrixW, matrixH)

    pdf2.save(`${activeProject.name.replace(/\s+/g, '-').toLowerCase()}-matrix.pdf`)
  }

  // ── Import / Export ──────────────────────────────────
  const exportProjects = () => {
    const data = JSON.stringify({ version: 1, projects }, null, 2)
    const blob = new Blob([data], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'cost-value-matrix.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  const importProjects = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result)
        const imported = Array.isArray(parsed) ? parsed : parsed.projects
        if (!Array.isArray(imported)) return
        setProjects(imported)
        setActiveProjectId(imported[0]?.id ?? null)
      } catch {}
      e.target.value = ''
    }
    reader.readAsText(file)
  }

  const exportProject = (e, project) => {
    e.stopPropagation()
    const data = JSON.stringify({ version: 1, project }, null, 2)
    const blob = new Blob([data], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${project.name.replace(/\s+/g, '-').toLowerCase()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const importSingleProject = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result)
        const imported = parsed.project ?? parsed
        if (!imported || typeof imported !== 'object' || !imported.name) return
        const project = { ...imported, id: uid() }
        setProjects(prev => [...prev, project])
        setActiveProjectId(project.id)
        setDropdownOpen(false)
      } catch {}
      e.target.value = ''
    }
    reader.readAsText(file)
  }

  // ── Project helpers ──────────────────────────────────────
  const updateItems = (updater) => {
    setProjects(prev => prev.map(p =>
      p.id === activeProjectId
        ? { ...p, items: updater(p.items) }
        : p
    ))
  }

  const addProject = (e) => {
    e.preventDefault()
    const name = newProjectName.trim()
    if (!name) return
    const project = { id: uid(), name, items: [] }
    setProjects(prev => [...prev, project])
    setActiveProjectId(project.id)
    setNewProjectName('')
  }

  const deleteProject = (id) => {
    setProjects(prev => prev.filter(p => p.id !== id))
    if (activeProjectId === id) {
      const remaining = projects.filter(p => p.id !== id)
      setActiveProjectId(remaining.length > 0 ? remaining[remaining.length - 1].id : null)
    }
  }

  const startEditProject = (project) => {
    setEditingProjectId(project.id)
    setEditingProjectName(project.name)
  }

  const commitEditProject = () => {
    const name = editingProjectName.trim()
    if (name) {
      setProjects(prev => prev.map(p =>
        p.id === editingProjectId ? { ...p, name } : p
      ))
    }
    setEditingProjectId(null)
  }

  // ── Item helpers ─────────────────────────────────────────
  const addItem = (e) => {
    e.preventDefault()
    const name = newItemName.trim()
    if (!name || !activeProjectId) return
    const color = COLORS[items.length % COLORS.length]
    updateItems(prev => [...prev, { id: uid(), name, color, x: 15, y: 85 }])
    setNewItemName('')
  }

  const startEditItem = (item) => {
    setEditingItemId(item.id)
    setEditingItemName(item.name)
  }

  const commitEditItem = () => {
    const name = editingItemName.trim()
    if (name) {
      updateItems(prev => prev.map(i => i.id === editingItemId ? { ...i, name } : i))
    }
    setEditingItemId(null)
  }

  const removeItem = (id) => {
    updateItems(prev => prev.filter(i => i.id !== id))
    if (dragging === id) setDragging(null)
  }

  const startDrag = (e, id) => {
    e.preventDefault()
    setMousePos({ x: e.clientX, y: e.clientY })
    setDragging(id)
  }

  const draggingItem = items.find(i => i.id === dragging)

  return (
    <div className={`app${dragging ? ' is-dragging' : ''}`}>
      {dragging && draggingItem && (
        <div
          className="ghost-circle"
          style={{ left: mousePos.x, top: mousePos.y, background: draggingItem.color }}
        />
      )}

      <aside className="sidebar">
        <div className="sidebar-scroll">
        <div className="sidebar-header">
          <div className="sidebar-title">
            <img src="/favicon.svg" alt="" className="sidebar-logo" />
            <div>
              <h1>Cost-Value Matrix</h1>
              <p className="subtitle">Prioritize ideas by cost vs value</p>
            </div>
          </div>
        </div>

        {/* Projects dropdown */}
        <div className="section">
          <div className="section-label">Project</div>
          <div className="dropdown-wrap" ref={dropdownRef}>
            <button
              className="dropdown-trigger"
              onClick={() => setDropdownOpen(o => !o)}
            >
              <span className="dropdown-trigger-text">
                {activeProject ? activeProject.name : 'Select a project…'}
              </span>
              <span className={`dropdown-arrow${dropdownOpen ? ' open' : ''}`}>▾</span>
            </button>

            {dropdownOpen && (
              <div className="dropdown-panel">
                {projects.length === 0 && (
                  <div className="dropdown-empty">No projects yet</div>
                )}
                {projects.map(project => (
                  <div
                    key={project.id}
                    className={`dropdown-item${project.id === activeProjectId ? ' active' : ''}`}
                    onClick={() => { setActiveProjectId(project.id); setDropdownOpen(false) }}
                  >
                    {editingProjectId === project.id ? (
                      <input
                        className="project-edit-input"
                        value={editingProjectName}
                        onChange={e => setEditingProjectName(e.target.value)}
                        onBlur={commitEditProject}
                        onKeyDown={e => { if (e.key === 'Enter') commitEditProject(); if (e.key === 'Escape') setEditingProjectId(null) }}
                        onClick={e => e.stopPropagation()}
                        autoFocus
                      />
                    ) : (
                      <span
                        className="project-name"
                        onDoubleClick={e => { e.stopPropagation(); startEditProject(project) }}
                        title="Double-click to rename"
                      >
                        {project.name}
                      </span>
                    )}
                    <span className="project-item-count">{project.items.length}</span>
                    <button
                      className="remove-btn export-btn"
                      onClick={e => exportProject(e, project)}
                      title="Export project"
                    >↓</button>
                    <button
                      className="remove-btn"
                      onClick={e => { e.stopPropagation(); deleteProject(project.id) }}
                      title="Delete project"
                    >×</button>
                  </div>
                ))}

                <div className="dropdown-divider" />

                <form onSubmit={(e) => { addProject(e); setDropdownOpen(false) }} className="dropdown-add-form">
                  <input
                    value={newProjectName}
                    onChange={e => setNewProjectName(e.target.value)}
                    placeholder="New project name…"
                    className="add-input"
                    autoFocus
                    onClick={e => e.stopPropagation()}
                  />
                  <button type="submit" className="add-btn" disabled={!newProjectName.trim()}>+</button>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* Items section */}
        {activeProject && (
          <div className="section">
            <div className="section-label project-name-label">
              {editingProjectId === activeProject.id ? (
                <input
                  className="project-edit-input inline"
                  value={editingProjectName}
                  onChange={e => setEditingProjectName(e.target.value)}
                  onBlur={commitEditProject}
                  onKeyDown={e => { if (e.key === 'Enter') commitEditProject(); if (e.key === 'Escape') setEditingProjectId(null) }}
                  autoFocus
                />
              ) : (
                <span
                  onDoubleClick={() => startEditProject(activeProject)}
                  title="Double-click to rename"
                  style={{ cursor: 'pointer' }}
                >
                  {activeProject.name}
                </span>
              )}
            </div>
            <form onSubmit={addItem} className="add-form">
              <input
                value={newItemName}
                onChange={e => setNewItemName(e.target.value)}
                placeholder="New item name..."
                className="add-input"
              />
              <button type="submit" className="add-btn" disabled={!newItemName.trim()}>Add</button>
            </form>

            <div className="item-list">
              {items.length === 0 ? (
                <div className="empty-hint">Add items, then drag their circles onto the matrix</div>
              ) : (
                items.map(item => (
                  <div key={item.id} className="item-row">
                    <div
                      className={`item-dot${item.x !== null ? ' placed' : ''}`}
                      style={{ background: item.color }}
                      onMouseDown={e => startDrag(e, item.id)}
                      title="Drag to matrix"
                    />
                    {editingItemId === item.id ? (
                      <input
                        className="add-input item-edit-input"
                        value={editingItemName}
                        onChange={e => setEditingItemName(e.target.value)}
                        onBlur={commitEditItem}
                        onKeyDown={e => { if (e.key === 'Enter') commitEditItem(); if (e.key === 'Escape') setEditingItemId(null) }}
                        autoFocus
                      />
                    ) : (
                      <span
                        className="item-name"
                        title="Double-click to rename"
                        onDoubleClick={() => startEditItem(item)}
                      >
                        {item.name}
                      </span>
                    )}
                    {item.x !== null && <span className="placed-check">✓</span>}
                    <button className="remove-btn" onClick={() => removeItem(item.id)} title="Remove">×</button>
                  </div>
                ))
              )}
            </div>

            {items.some(i => i.x !== null) && (
              <div className="legend">
                <div className="section-label">Legend</div>
                {items.filter(i => i.x !== null).map(item => (
                  <div key={item.id} className="legend-row">
                    <div className="legend-dot" style={{ background: item.color }} />
                    <span>{item.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        </div>{/* end sidebar-scroll */}

        <div className="sidebar-footer" ref={settingsRef}>
          {settingsOpen && (
            <div className="settings-panel">
              <div className="settings-section-label">All projects</div>
              <button className="settings-item" onClick={exportProjects} disabled={projects.length === 0}>
                Export all projects
              </button>
              <button className="settings-item" onClick={() => fileInputRef.current?.click()}>
                Import all projects
              </button>
              <input ref={fileInputRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={importProjects} />
              <div className="settings-divider" />
              <div className="settings-section-label">Single project</div>
              <button className="settings-item" onClick={exportPDF} disabled={!activeProject}>
                Save matrix as PDF
              </button>
              <button className="settings-item" onClick={() => singleFileInputRef.current?.click()}>
                Import project from file
              </button>
              <input ref={singleFileInputRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={importSingleProject} />
            </div>
          )}
          <button
            className={`settings-btn${settingsOpen ? ' active' : ''}`}
            onClick={() => setSettingsOpen(o => !o)}
          >
            ⚙ Settings
          </button>
        </div>
      </aside>

      <main className="matrix-area">
        {!activeProject ? (
          <div className="no-project">
            <p>Create or select a project to get started</p>
          </div>
        ) : (
          <div className="matrix-layout">
            <div className="y-axis-label">
              <span>Value</span>
            </div>

            <div className="y-axis-ticks">
              <span>High</span>
              <span>Low</span>
            </div>

            <div className="matrix-col">
              <div
                ref={matrixRef}
                className={`matrix${dragging ? ' drop-target' : ''}`}
              >
                <div className="quadrant q-tl">
                  <div className="q-content">
                    <span className="q-title">Quick Wins</span>
                    <span className="q-sub">High value · Low cost</span>
                  </div>
                </div>
                <div className="quadrant q-tr">
                  <div className="q-content">
                    <span className="q-title">Big Bets</span>
                    <span className="q-sub">High value · High cost</span>
                  </div>
                </div>
                <div className="quadrant q-bl">
                  <div className="q-content">
                    <span className="q-title">Fill-ins</span>
                    <span className="q-sub">Low value · Low cost</span>
                  </div>
                </div>
                <div className="quadrant q-br">
                  <div className="q-content">
                    <span className="q-title">Time Wasters</span>
                    <span className="q-sub">Low value · High cost</span>
                  </div>
                </div>

                <div className="divider-h" />
                <div className="divider-v" />

                {items.filter(i => i.x !== null).map(item => (
                  <div
                    key={item.id}
                    className={`matrix-circle${dragging === item.id ? ' is-dragging' : ''}`}
                    style={{ left: `${item.x}%`, top: `${item.y}%`, background: item.color }}
                    onMouseDown={e => startDrag(e, item.id)}
                    title={item.name}
                  >
                    <span className="circle-initials">
                      {item.name.slice(0, 2).toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>

              <div className="x-axis-ticks">
                <span>Low</span>
                <span>High</span>
              </div>

              <div className="x-axis-label">
                <span>Cost →</span>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
