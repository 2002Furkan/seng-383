import { useEffect, useState } from 'react'
import { createEntry, getChildren, getEntries, updateEntry } from '../api'

function localToday() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function emptyForm() {
  return { entryDate: localToday(), text: '' }
}

function formatDate(value) {
  const [year, month, day] = value.split('-')
  return `${day}.${month}.${year}`
}

export default function EntriesPage({ user }) {
  const [children, setChildren] = useState(null)
  const [childId, setChildId] = useState(null)
  const [entries, setEntries] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  const canEdit = user.role === 'specialist'

  useEffect(() => {
    let active = true
    getChildren()
      .then((list) => {
        if (!active) return
        setChildren(list)
        if (list.length > 0) setChildId(list[0].id)
      })
      .catch((err) => {
        if (active) setError(err.message)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (childId === null) return undefined
    let active = true
    setEntries(null)
    getEntries(childId)
      .then((list) => {
        if (active) setEntries(list)
      })
      .catch((err) => {
        if (active) setError(err.message)
      })
    return () => {
      active = false
    }
  }, [childId])

  function cancelEdit() {
    setEditingId(null)
    setForm(emptyForm())
  }

  function handleChildChange(event) {
    setChildId(Number(event.target.value))
    setError('')
    setNotice('')
    cancelEdit()
  }

  function startEditing(entry) {
    setEditingId(entry.id)
    setForm({ entryDate: entry.entryDate, text: entry.text })
    setError('')
    setNotice('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (childId === null || saving) return

    setSaving(true)
    setError('')
    setNotice('')
    try {
      if (editingId === null) {
        await createEntry(childId, form)
        setNotice('Gözlem notu eklendi.')
      } else {
        await updateEntry(childId, editingId, form)
        setNotice('Gözlem notu güncellendi.')
      }
      cancelEdit()
      setEntries(await getEntries(childId))
    } catch (err) {
      setError(err.message || 'Gözlem notu kaydedilemedi.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="card">
      <h1>Gözlem notları</h1>

      {children && children.length === 0 && (
        <p className="muted">Henüz görüntüleyebileceğiniz bir çocuk yok.</p>
      )}

      {children && children.length > 1 && (
        <>
          <label htmlFor="entries-child">Çocuk</label>
          <select id="entries-child" value={childId ?? ''} onChange={handleChildChange}>
            {children.map((child) => (
              <option key={child.id} value={child.id}>{child.name}</option>
            ))}
          </select>
        </>
      )}

      {error && <p className="error" role="alert">{error}</p>}
      {notice && <p className="success" role="status">{notice}</p>}

      {canEdit && childId !== null && (
        <>
          <h2>{editingId === null ? 'Yeni gözlem notu' : 'Gözlem notunu düzenle'}</h2>
          <form className="form" onSubmit={handleSubmit}>
            <label htmlFor="entry-date">Tarih</label>
            <input
              id="entry-date"
              type="date"
              required
              value={form.entryDate}
              onChange={(event) => setForm((previous) => ({ ...previous, entryDate: event.target.value }))}
            />

            <label htmlFor="entry-text">Gözlem</label>
            <textarea
              id="entry-text"
              rows={4}
              maxLength={5000}
              required
              value={form.text}
              onChange={(event) => setForm((previous) => ({ ...previous, text: event.target.value }))}
              placeholder="Gözleminizi yazın."
            />

            <div className="form-actions">
              <button type="submit" disabled={saving}>
                {saving ? 'Kaydediliyor…' : editingId === null ? 'Not ekle' : 'Değişiklikleri kaydet'}
              </button>
              {editingId !== null && (
                <button type="button" className="secondary" onClick={cancelEdit}>Vazgeç</button>
              )}
            </div>
          </form>
        </>
      )}

      <h2>Kayıtlı gözlemler</h2>
      {entries === null ? (
        <p className="muted">Kayıtlar yükleniyor…</p>
      ) : entries.length === 0 ? (
        <p className="muted">Henüz gözlem notu eklenmemiş.</p>
      ) : (
        <ul className="list entries-list">
          {entries.map((entry) => (
            <li key={entry.id} className="entry-item">
              <div>
                <strong>{formatDate(entry.entryDate)}</strong>
                {entry.edited && <span className="badge">Düzenlendi</span>}
                <p>{entry.text}</p>
                <span className="muted small">{entry.specialistName || 'Uzman'}</span>
              </div>
              {canEdit && (
                <button type="button" className="secondary" onClick={() => startEditing(entry)}>
                  Düzenle
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {!canEdit && (
        <p className="muted small">Veli hesabı gözlem notlarını yalnızca görüntüleyebilir.</p>
      )}
    </section>
  )
}
