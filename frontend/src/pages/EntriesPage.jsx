import { useEffect, useState } from 'react';
import { createEntry, getChildren, getEntries, updateEntry } from '../api';

const today = () => new Date().toISOString().slice(0, 10);
const EMPTY = { entryDate: today(), text: '' };
const displayDate = (value) => { const [y,m,d] = value.split('-'); return `${d}.${m}.${y}`; };

export default function EntriesPage({ user }) {
  const [children,setChildren]=useState(null),[childId,setChildId]=useState(null),[entries,setEntries]=useState(null);
  const [form,setForm]=useState(EMPTY),[editingId,setEditingId]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[saving,setSaving]=useState(false);
  const canEdit=user.role==='specialist';
  useEffect(()=>{getChildren().then(list=>{setChildren(list);if(list.length)setChildId(list[0].id)}).catch(e=>setError(e.message))},[]);
  useEffect(()=>{if(childId===null)return;let active=true;getEntries(childId).then(list=>{if(active)setEntries(list)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[childId]);
  function cancel(){setEditingId(null);setForm(EMPTY)}
  function selectChild(e){setChildId(Number(e.target.value));setEntries(null);setError('');setNotice('');cancel()}
  function edit(entry){setEditingId(entry.id);setForm({entryDate:entry.entryDate,text:entry.text});setError('');setNotice('')}
  async function submit(e){e.preventDefault();setSaving(true);setError('');setNotice('');try{if(editingId===null){await createEntry(childId,form);setNotice('Gözlem notu eklendi.')}else{await updateEntry(childId,editingId,form);setNotice('Gözlem notu güncellendi.')}cancel();setEntries(await getEntries(childId))}catch(err){setError(err.message)}finally{setSaving(false)}}
  return <section className="card">
    <h1>Gözlem notları</h1>
    {children&&children.length===0&&<p className="muted">Henüz görüntüleyebileceğiniz bir çocuk yok.</p>}
    {children&&children.length>1&&<><label htmlFor="entries-child">Çocuk</label><select id="entries-child" value={childId??''} onChange={selectChild}>{children.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></>}
    {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="success" role="status">{notice}</p>}
    {canEdit&&childId!==null&&<><h2>{editingId===null?'Yeni gözlem notu':'Gözlem notunu düzenle'}</h2><form className="form" onSubmit={submit}>
      <label htmlFor="entry-date">Tarih</label><input id="entry-date" type="date" required value={form.entryDate} onChange={e=>setForm(p=>({...p,entryDate:e.target.value}))}/>
      <label htmlFor="entry-text">Gözlem</label><textarea id="entry-text" rows={4} maxLength={5000} required value={form.text} onChange={e=>setForm(p=>({...p,text:e.target.value}))} placeholder="Gözleminizi yazın."/>
      <div className="form-actions"><button type="submit" disabled={saving}>{saving?'Kaydediliyor…':editingId===null?'Not ekle':'Değişiklikleri kaydet'}</button>{editingId!==null&&<button type="button" className="secondary" onClick={cancel}>Vazgeç</button>}</div>
    </form></>}
    <h2>Kayıtlı gözlemler</h2>
    {entries===null?<p className="muted">Kayıtlar yükleniyor…</p>:entries.length===0?<p className="muted">Henüz gözlem notu eklenmemiş.</p>:<ul className="list entries-list">{entries.map(entry=><li key={entry.id} className="entry-item"><div><strong>{displayDate(entry.entryDate)}</strong> {entry.edited&&<span className="badge">Düzenlendi</span>}<p>{entry.text}</p><span className="muted small">{entry.specialistName||'Uzman'}</span></div>{canEdit&&<button type="button" className="secondary" onClick={()=>edit(entry)}>Düzenle</button>}</li>)}</ul>}
    {!canEdit&&<p className="muted small">Veli hesabı gözlem notlarını yalnızca görüntüleyebilir.</p>}
  </section>;
}
