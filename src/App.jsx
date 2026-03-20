import { useState, useRef, useEffect } from 'react'
import './App.css'

const COLORS = [
  '#E74C3C', '#3498DB', '#27AE60', '#F39C12', '#8E44AD',
  '#16A085', '#E67E22', '#E91E63', '#0097A7', '#7CB342',
  '#D35400', '#2980B9',
]

let idCounter = 1

export default function App() {
  const [items, setItems] = useState([])
  const [newName, setNewName] = useState('')
  const [dragging, setDragging] = useState(null)
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 })
  const matrixRef = useRef(null)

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
          setItems(prev => prev.map(i =>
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
  }, [dragging])

  const addItem = (e) => {
    e.preventDefault()
    const name = newName.trim()
    if (!name) return
    const color = COLORS[(idCounter - 1) % COLORS.length]
    setItems(prev => [...prev, { id: idCounter++, name, color, x: null, y: null }])
    setNewName('')
  }

  const removeItem = (id) => {
    setItems(prev => prev.filter(i => i.id !== id))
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
        <div className="sidebar-header">
          <h1>Cost-Value Matrix</h1>
          <p className="subtitle">Prioritize ideas by cost vs value</p>
        </div>

        <form onSubmit={addItem} className="add-form">
          <input
            value={newName}
            onChange={e => setNewName(e.target.value)}
            placeholder="New item name..."
            className="add-input"
            autoFocus
          />
          <button type="submit" className="add-btn" disabled={!newName.trim()}>
            Add
          </button>
        </form>

        <div className="item-list">
          {items.length === 0 ? (
            <div className="empty-hint">
              <p>Add items above, then drag</p>
              <p>their circles onto the matrix</p>
            </div>
          ) : (
            items.map(item => (
              <div key={item.id} className="item-row">
                <div
                  className={`item-dot${item.x !== null ? ' placed' : ''}`}
                  style={{ background: item.color }}
                  onMouseDown={e => startDrag(e, item.id)}
                  title="Drag to matrix"
                />
                <span className="item-name" title={item.name}>{item.name}</span>
                {item.x !== null && <span className="placed-check">✓</span>}
                <button className="remove-btn" onClick={() => removeItem(item.id)} title="Remove">
                  ×
                </button>
              </div>
            ))
          )}
        </div>

        {items.some(i => i.x !== null) && (
          <div className="legend">
            <h3>Legend</h3>
            {items.filter(i => i.x !== null).map(item => (
              <div key={item.id} className="legend-row">
                <div className="legend-dot" style={{ background: item.color }} />
                <span>{item.name}</span>
              </div>
            ))}
          </div>
        )}
      </aside>

      <main className="matrix-area">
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
                  style={{
                    left: `${item.x}%`,
                    top: `${item.y}%`,
                    background: item.color,
                  }}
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
      </main>
    </div>
  )
}
