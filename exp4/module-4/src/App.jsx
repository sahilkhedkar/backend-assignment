import { useEffect, useMemo, useState } from 'react'
import './App.css'

const doors = [
  ['none', 'Open/Close Doors'],
  ['glass', 'Glass Doors'],
  ['sliding', 'Sliding Doors'],
  ['lifting', 'Lifting Doors'],
]

const emptyAlter = { userName: '', phoneNumber: '' }

function App() {
  const [rows, setRows] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(null)
  const [alterForm, setAlterForm] = useState(emptyAlter)
  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState(false)

  async function load(preferredId = selectedId) {
    const response = await fetch('/api/change-counts')
    if (!response.ok) throw new Error('Could not load the records.')
    const data = await response.json()
    setRows(data)
    const nextId = data.some(row => row.customerId === preferredId) ? preferredId : data[0]?.customerId || ''
    const next = data.find(row => row.customerId === nextId)
    setSelectedId(nextId)
    if (next) {
      setForm(next)
      setAlterForm({ userName: next.userName, phoneNumber: next.phoneNumber })
    }
    return data
  }

  useEffect(() => {
    // The initial request intentionally runs once when the screen opens.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load().catch(error => setNotice({ type: 'error', text: error.message }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const selected = rows.find(row => row.customerId === selectedId)
  const shown = useMemo(() => rows.filter(row => `${row.customerId} ${row.userName}`.toLowerCase().includes(search.toLowerCase())), [rows, search])
  const total = rows.reduce((sum, row) => sum + row.count, 0)
  const preference = form?.cupboardPreference || selected?.cupboardPreference || {}
  const displayDoor = doors.find(([value]) => value === preference.doorType)?.[1] || 'Door type'

  function select(row) {
    setSelectedId(row.customerId)
    setForm({ ...row, cupboardPreference: { ...row.cupboardPreference } })
    setAlterForm({ userName: row.userName, phoneNumber: row.phoneNumber })
    setNotice(null)
  }

  function setPreference(key, value) {
    setForm(current => ({ ...current, cupboardPreference: { ...current.cupboardPreference, [key]: value } }))
  }

  async function submitUpdate(event) {
    event.preventDefault()
    setBusy(true)
    try {
      const response = await fetch(`/api/customers/${selectedId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userName: form.userName, phoneNumber: form.phoneNumber, cupboardPreference: preference }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message)
      await load(selectedId)
      setNotice({ type: 'success', text: data.message })
    } catch (error) {
      setNotice({ type: 'error', text: error.message })
    } finally { setBusy(false) }
  }

  async function submitAlter(event) {
    event.preventDefault()
    setBusy(true)
    try {
      const response = await fetch(`/api/customers/${selectedId}/alter`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(alterForm),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message)
      await load(selectedId)
      setNotice({ type: 'success', text: data.message })
    } catch (error) {
      setNotice({ type: 'error', text: error.message })
    } finally { setBusy(false) }
  }

  return (
    <main className="app-shell">
      <section className="hero">
        <p className="eyebrow">EXPERIMENT 4</p>
        <h1>Record change<br /><span>counter.</span></h1>
        <p>Track how many times each record of experiment 3 has been updated, altered or changed.</p>
      </section>

      <section className="workspace">
        <aside className="records-card">
          <div className="card-heading"><div><span className="stack-icon">▱</span><h2>Records ({rows.length})</h2></div><strong>Total: {total} changes</strong></div>
          <label className="search"><span>⌕</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Find by customer ID or name..." /></label>
          <div className="record-list">
            {shown.map(row => <button className={`record-row ${row.customerId === selectedId ? 'active' : ''}`} key={row.customerId} onClick={() => select(row)}>
              <span className="record-info"><b>{row.customerId}</b><span>{row.userName}</span></span><em>{row.count} changes</em>
            </button>)}
            {!shown.length && <p className="muted">No matching records.</p>}
          </div>
        </aside>

        {selected && form && <article className="detail-card">
          <div className="profile-head"><div className="avatar">♙</div><div><p className="customer-id">{selected.customerId}</p><h2>{selected.userName}</h2><p>{preference.racks || '—'} racks × {preference.shelvesPerRack || '—'} shelves · {displayDoor}</p></div><div className="change-pill">↻ <b>{selected.count}</b> changes</div></div>
          <div className="summary"><strong>{selected.count}</strong><div><b>Changes to {selected.customerId}, counted from experiment 3 on</b><span>Updated {selected.updateCount} times · Altered {selected.alterCount} time{selected.alterCount === 1 ? '' : 's'} <small>(record details changed)</small></span><small>Last change: {selected.alteredAt ? 'ALTER' : 'UPDATE'} on {(selected.updatedAt || selected.alteredAt || '').slice(0, 10) || 'not yet'}</small></div></div>
          {notice && <div className={`notice ${notice.type}`}>{notice.type === 'success' ? '✓' : '!'} {notice.text}</div>}

          <form className="operation-form" onSubmit={submitUpdate}>
            <div className="form-title"><span>↻</span><h3>Update {selected.customerId}</h3><small>Experiment 2 · updates customers.json</small></div>
            <label>Name<input value={form.userName || ''} onChange={event => setForm({ ...form, userName: event.target.value })} /></label>
            <div className="two-fields"><label>Racks<select value={preference.racks || ''} onChange={event => setPreference('racks', event.target.value)}>{[1, 2, 3, 4, 5, 6, 7, 8].map(value => <option key={value}>{value}</option>)}</select></label><label>Shelves<select value={preference.shelvesPerRack || ''} onChange={event => setPreference('shelvesPerRack', event.target.value)}>{[1, 2, 3, 4, 5, 6, 7, 8].map(value => <option key={value}>{value}</option>)}</select></label></div>
            <label>Doors<select value={preference.doorType || 'none'} onChange={event => setPreference('doorType', event.target.value)}>{doors.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
            <div className="action-row"><button className="primary" disabled={busy}>↻ &nbsp; {busy ? 'Saving...' : 'Update'}</button><button type="button" className="secondary" onClick={() => document.getElementById('alter-panel').scrollIntoView({ behavior: 'smooth' })}>⇄ &nbsp; Alter details</button></div>
          </form>

          <form className="alter-panel" id="alter-panel" onSubmit={submitAlter}>
            <div className="form-title"><span>✎</span><h3>Alter {selected.customerId}</h3><small>Experiment 3 · saves name and phone in customers_altered.json</small></div>
            <div className="two-fields"><label>Name<input value={alterForm.userName} onChange={event => setAlterForm({ ...alterForm, userName: event.target.value })} /></label><label>Phone<input value={alterForm.phoneNumber} onChange={event => setAlterForm({ ...alterForm, phoneNumber: event.target.value })} /></label></div>
            <button className="alter-button" disabled={busy}>✎ &nbsp; {busy ? 'Saving...' : 'Save alter operation'}</button>
          </form>
        </article>}
      </section>
      <footer>⌘ &nbsp; All records together: <b>{total} changes</b>, counted from experiment 3 on.</footer>
    </main>
  )
}

export default App
