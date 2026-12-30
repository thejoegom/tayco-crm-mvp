import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Phone, MessageCircle, CalendarDays, StickyNote, Sparkles, ChevronDown, ChevronUp, Plus, X, Check, Copy, Archive, RotateCcw,
  Clock, Tag, UserCog, Send, Paperclip, Bot, Trophy, XCircle, Flame, MapPin, Megaphone, User
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Avatar, ChannelIcon, Modal, relTime, dateTime, timeOnly, cx, errText, useToast, EmptyState, money } from '../components/ui';

const TAG_CAT = { interes: 'Interés', presupuesto: 'Presupuesto', credito: 'Crédito', terreno: 'Terreno' };

export default function LeadDetail() {
  const { id } = useParams(); const navigate = useNavigate(); const toast = useToast();
  const { meta, perms, user } = useAuth();
  const [lead, setLead] = useState(null); const [loading, setLoading] = useState(true);
  const [files, setFiles] = useState([]);
  const [modal, setModal] = useState(null); // stage | note | appt | ai | tag | reassign
  const [busy, setBusy] = useState('');
  const [noteText, setNoteText] = useState(''); const [msgText, setMsgText] = useState(''); const [fileId, setFileId] = useState('');
  const [lostReason, setLostReason] = useState('Presupuesto'); const [aiSummary, setAiSummary] = useState('');
  const [appt, setAppt] = useState({ title: 'Visita a El Condado', date: '', time: '11:00', notes: '' });
  const [showData, setShowData] = useState(false);
  const [selectedStage, setSelectedStage] = useState(null);
  const chatEndRef = useRef(null);

  const load = useCallback(async () => {
    try { const r = await api.get('/leads/' + id); setLead(r.lead); }
    catch (e) { toast.error(errText(e)); navigate('/leads'); } finally { setLoading(false); }
  }, [id, navigate, toast]);
  useEffect(() => { setLoading(true); load(); api.get('/files').then(r => setFiles(r.files || [])).catch(() => {}); }, [load]);
  useEffect(() => { chatEndRef.current?.scrollIntoView({ block: 'nearest' }); }, [lead?.messages?.length]);

  if (loading) return <div className="page-wrap"><div className="skeleton" style={{ height: 180, marginBottom: 16 }} /><div className="grid-60"><div className="skeleton" style={{ height: 380 }} /><div className="skeleton" style={{ height: 380 }} /></div></div>;
  if (!lead) return null;

  const isSeller = user.role === 'vendedor'; const isOwner = lead.owner?.id === user.id;
  const canEdit = ['admin', 'gerencia'].includes(user.role) || (isSeller && isOwner);
  const canInteract = canEdit; // marketing/direccion solo lectura
  const stages = meta?.stages || []; const tagsCatalog = meta?.tags || []; const sellers = (meta?.users || []).filter(u => u.role === 'vendedor');
  const stale = lead.stage.kind === 'open' && lead.staleHours >= 4 && !lead.lastContactAt;
  const confirmedTags = lead.tags.filter(t => t.confirmed); const suggested = lead.tags.filter(t => !t.confirmed);

  const patch = async (payload, okMsg) => {
    setBusy('patch');
    try { const r = await api.patch('/leads/' + id, payload); setLead(r.lead); if (okMsg) toast.success(okMsg); window.dispatchEvent(new Event('tayco:leads-changed')); return true; }
    catch (e) { toast.error(errText(e)); return false; } finally { setBusy(''); }
  };
  const changeStage = async (stageId) => {
    const st = stages.find(s => s.id === Number(stageId));
    const payload = { stage_id: Number(stageId) };
    if (st?.kind === 'lost') payload.lost_reason = lostReason;
    const ok = await patch(payload, `Etapa actualizada a ${st?.name}.`);
    if (ok) setModal(null);
  };
  const addTag = async (tagId) => {
    setBusy('tag');
    try { const r = await api.post(`/leads/${id}/tags`, { tag_id: tagId, action: 'add' }); setLead(r.lead); window.dispatchEvent(new Event('tayco:leads-changed')); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(''); }
  };
  const tagAction = async (tagId, action) => {
    setBusy('tag');
    try { const r = await api.post(`/leads/${id}/tags`, { tag_id: tagId, action }); setLead(r.lead); toast.success(action === 'remove' ? 'Etiqueta eliminada.' : 'Etiqueta confirmada.'); window.dispatchEvent(new Event('tayco:leads-changed')); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(''); }
  };
  const logCall = async () => {
    setBusy('call');
    try { const r = await api.post(`/leads/${id}/activities`, { type: 'call', note: `Llamada a ${lead.phone || 'teléfono registrado'}` }); setLead(r.lead); toast.success('Llamada registrada en la cronología.'); if (lead.phone) { try { window.location.href = `tel:${lead.phone}`; } catch {} } }
    catch (e) { toast.error(errText(e)); } finally { setBusy(''); }
  };
  const sendMessage = async (e) => {
    e?.preventDefault(); if (!msgText.trim() && !fileId) return;
    setBusy('msg');
    try { const r = await api.post(`/leads/${id}/messages`, { body: msgText.trim(), file_id: fileId ? Number(fileId) : null }); setLead(r.lead); setMsgText(''); setFileId(''); window.dispatchEvent(new Event('tayco:leads-changed')); }
    catch (err) { toast.error(errText(err)); } finally { setBusy(''); }
  };
  const saveNote = async () => {
    if (!noteText.trim()) { toast.warn('Escribe la nota.'); return; }
    setBusy('note');
    try { const r = await api.post(`/leads/${id}/notes`, { body: noteText.trim() }); setLead(r.lead); setNoteText(''); setModal(null); toast.success('Nota guardada en la cronología.'); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(''); }
  };
  const runAiSummary = async () => {
    setBusy('ai'); setModal('ai'); setAiSummary('');
    try { const r = await api.post(`/leads/${id}/ai-summary`); setAiSummary(r.summary); setLead(r.lead); toast.success(r.demo ? 'Resumen IA generado en modo demo (sin costo).' : 'Resumen IA generado.'); }
    catch (e) { toast.error(errText(e)); setModal(null); } finally { setBusy(''); }
  };
  const createAppt = async () => {
    if (!appt.date) { toast.warn('Elige una fecha para la cita.'); return; }
    setBusy('appt');
    try { const start_at = new Date(`${appt.date}T${appt.time || '11:00'}:00`).toISOString(); const r = await api.post(`/leads/${id}/appointments`, { title: appt.title, start_at, notes: appt.notes }); setLead(r.lead); setModal(null); toast.success('Cita agendada y registrada en la cronología.'); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(''); }
  };
  const reassign = async (ownerId) => {
    const ok = await patch({ owner_id: ownerId === '' ? null : Number(ownerId) }, 'Lead reasignado. Se notificó al nuevo asesor.');
    if (ok) setModal(null);
  };
  const copyId = async () => { try { await navigator.clipboard.writeText(String(lead.id)); toast.success('ID copiado'); } catch { toast.error('No se pudo copiar el ID.'); } };
  const toggleArchive = async () => {
    const next = !lead.archived;
    const ok = await patch({ archived: next }, next ? 'Lead archivado.' : 'Lead restaurado.');
    if (ok && next) navigate('/leads');
  };
  const canArchive = ['admin', 'gerencia'].includes(user.role);

  return (
    <div className="page-wrap">
      <div className="row between wrap mb12" style={{ gap: 8 }}>
        <button className="btn ghost sm" onClick={() => navigate('/leads')}><ArrowLeft size={15} /> Volver a Leads</button>
        {canArchive && (
          <button className="btn ghost sm" onClick={toggleArchive} disabled={busy === 'patch'} title={lead.archived ? 'Restaurar lead a la lista activa' : 'Archivar lead (deja de aparecer en la lista activa)'}>
            {lead.archived ? <RotateCcw size={15} /> : <Archive size={15} />} {lead.archived ? 'Restaurar' : 'Archivar'}
          </button>
        )}
      </div>

      <div className="card mb16">
        <div className="lead-header">
          <Avatar name={lead.name} size="xl" />
          <div className="grow" style={{ minWidth: 220 }}>
            <div className="lh-name">{lead.name} <ChannelIcon code={lead.channel.iconKey} title={`${lead.channel.name} · ${lead.sourceDetail || ''}`} /><button type="button" className="chip outline sm" onClick={copyId} title="Copiar ID del lead" style={{ cursor: 'pointer' }}><Copy size={11} /> #{lead.id}</button></div>
            <div className="row wrap mt8" style={{ gap: 8 }}>
              <span className="chip teal">{lead.stage.name}</span>
              <span className="chip outline">Score IA {lead.score}/10</span>
              <span className="chip outline"><Flame size={12} /> {lead.priority}</span>
              {lead.archived && <span className="chip outline"><Archive size={12} /> Archivado</span>}
              {lead.returnedCount > 0 && <span className="chip amber" title={`Regresó por toque duplicado · último: ${dateTime(lead.returnedAt)} (${lead.returnedCount} ${lead.returnedCount === 1 ? 'vez' : 'veces'})`}>Regresó{lead.returnedCount > 1 ? ` ×${lead.returnedCount}` : ''}</span>}
              {stale && <span className="chip amber">⚠ Sin tocar {Math.round(lead.staleHours)} h</span>}
              {lead.value ? <span className="chip outline">{money(lead.value, true)}</span> : null}
            </div>
            <div className="row wrap mt8 small muted" style={{ gap: 12 }}>
              {lead.phone && <span><Phone size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />{lead.phone}</span>}
              {lead.email && <span>{lead.email}</span>}
              <span><MapPin size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />{lead.development?.name || 'El Condado'}</span>
              <span>Creado {relTime(lead.createdAt)}</span>
            </div>
          </div>
          <div style={{ textAlign: 'right', minWidth: 150 }}>
            <div className="tiny muted" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>Vendedor asignado</div>
            {lead.owner ? <div className="row mt8" style={{ justifyContent: 'flex-end', gap: 7 }}><Avatar name={lead.owner.name} /><b style={{ fontSize: 13 }}>{lead.owner.name}</b></div> : <span className="chip amber mt8">Sin asignar · cola</span>}
            {perms.reassignLeads && <button className="btn ghost sm mt8" onClick={() => setModal('reassign')}><UserCog size={14} /> Reasignar</button>}
          </div>
        </div>

        <div className="stage-rail">
          {stages.map(s => {
            const done = s.position < lead.stage.position && lead.stage.kind === 'open';
            const current = s.id === lead.stage.id;
            return <button key={s.id} disabled={!canEdit || busy === 'patch'} onClick={() => { if (s.kind === 'lost') { setLostReason(lead.lostReason || 'Presupuesto'); } changeStage(s.id); }} className={cx('stage-step', done && 'done', current && 'current', s.kind === 'won' && 'won', s.kind === 'lost' && 'lost')} title={canEdit ? `Mover a ${s.name}` : s.name}>{s.name}</button>;
          })}
        </div>
        {lead.stage.kind === 'lost' && lead.lostReason && <p className="small muted mt8">Motivo de pérdida: <b>{lead.lostReason}</b></p>}

        <div className="action-bar">
          {canInteract ? (
            <>
              <button className="btn primary" onClick={logCall} disabled={busy === 'call'}><Phone size={16} /> Llamar</button>
              <button className="btn green" onClick={() => { setModal(null); document.getElementById('lead-chat-input')?.focus(); }}><MessageCircle size={16} /> WhatsApp</button>
              <button className="btn ghost" onClick={() => { setSelectedStage(lead.stage.id); setModal('stage'); }}><Tag size={16} /> Mover etapa</button>
              <button className="btn ghost" onClick={() => { const d = new Date(Date.now() + 86400000); setAppt({ title: 'Visita a El Condado', date: d.toISOString().slice(0, 10), time: '11:00', notes: '' }); setModal('appt'); }}><CalendarDays size={16} /> Agendar</button>
              <button className="btn ghost" onClick={() => { setNoteText(''); setModal('note'); }}><StickyNote size={16} /> + Nota</button>
            </>
          ) : <span className="chip outline">Modo lectura · tu rol no edita leads</span>}
          <button className="btn violet" onClick={runAiSummary} disabled={busy === 'ai'}><Sparkles size={16} /> {busy === 'ai' ? 'Resumiendo…' : 'Resumen IA'}</button>
        </div>

        <div className="tag-row">
          {confirmedTags.map(t => (
            <span key={t.id} className="chip teal x" title={t.origin === 'ia' ? `Sugerida por IA (confianza ${t.confidence ?? '—'})` : 'Etiqueta manual'}>
              {TAG_CAT[t.category] ? TAG_CAT[t.category] + ' · ' : ''}{t.label}
              {canInteract && <button onClick={() => tagAction(t.id, 'remove')} aria-label={`Quitar ${t.label}`} disabled={busy === 'tag'}><X size={12} /></button>}
            </span>
          ))}
          {suggested.map(t => (
            <span key={t.id} className="chip ai" title="Sugerida por la IA · pendiente de confirmar">
              ✦ {TAG_CAT[t.category] ? TAG_CAT[t.category] + ' · ' : ''}{t.label}{t.confidence ? ` (${Math.round(t.confidence * 100)} %)` : ''}
              {canInteract && <><button onClick={() => tagAction(t.id, 'confirm')} title="Confirmar" disabled={busy === 'tag'}><Check size={12} /></button><button onClick={() => tagAction(t.id, 'remove')} title="Descartar" disabled={busy === 'tag'}><X size={12} /></button></>}
            </span>
          ))}
          {confirmedTags.length + suggested.length === 0 && <span className="tiny muted">Sin etiquetas todavía. La IA puede sugerirlas o el vendedor las agrega en un toque.</span>}
          {canInteract && <button className="fchip" onClick={() => setModal('tag')}><Plus size={13} /> Etiqueta</button>}
        </div>
      </div>

      <div className="grid-60">
        <div className="stack">
          <div className="card">
            <div className="card-title"><span><Clock size={17} style={{ verticalAlign: '-3px', marginRight: 7, color: '#0B7A75' }} /> Cronología del lead</span><small>{lead.events.length} eventos · orden: más reciente primero</small></div>
            {lead.events.length === 0 ? <div className="small muted">Sin eventos aún.</div> : (
              <div className="timeline">
                {lead.events.map(e => {
                  const tone = ['ai_replied', 'ai_summary', 'tag_added', 'tag_confirmed'].includes(e.type) ? 'violet' : ['notification', 'duplicate', 'queued'].includes(e.type) ? 'amber' : ['stage_change', 'won', 'assigned', 'tag_removed'].includes(e.type) ? '' : 'gray';
                  return (
                    <div key={e.id} className={cx('tl-item', tone)}>
                      <div className="tl-title">{e.title} {e.description ? <span style={{ fontWeight: 500, color: '#526874' }}>· {e.description}</span> : null}</div>
                      <div className="tl-time">{dateTime(e.created_at)}{e.actor_name ? ` · ${e.actor_name}` : ''}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-title"><span>Más datos <small>· lo que no ensucia la tarjeta</small></span><button className="btn ghost sm" onClick={() => setShowData(s => !s)}>{showData ? <ChevronUp size={15} /> : <ChevronDown size={15} />} {showData ? 'Ocultar' : 'Mostrar'}</button></div>
            <div className="row wrap" style={{ gap: 8 }}>
              <span className="chip outline">Canal · {lead.channel.name}</span>
              {lead.campaign && <span className="chip outline"><Megaphone size={12} /> {lead.campaign.name}</span>}
              {lead.interest && <span className="chip outline">Interés · {lead.interest}</span>}
              {lead.budget && <span className="chip outline">Presupuesto · {lead.budget}</span>}
              {lead.credit && <span className="chip outline">Crédito · {lead.credit}</span>}
            </div>
            {showData && (
              <div className="grid-2 mt12" style={{ gap: 10 }}>
                <div className="card soft" style={{ padding: '10px 12px', boxShadow: 'none' }}><div className="tiny muted">ID / fuente</div><div className="row between" style={{ gap: 6 }}><b className="small">#{lead.id} · {lead.sourceDetail || '—'}</b><button type="button" className="icon-btn copy-id-btn" title="Copiar ID" aria-label="Copiar ID" onClick={copyId}><Copy size={14} /></button></div></div>
                <div className="card soft" style={{ padding: '10px 12px', boxShadow: 'none' }}><div className="tiny muted">Creado / actualizado</div><b className="small">{dateTime(lead.createdAt)} · {relTime(lead.updatedAt)}</b></div>
                <div className="card soft" style={{ padding: '10px 12px', boxShadow: 'none' }}><div className="tiny muted">IA activa</div><b className="small">{lead.aiActive ? 'Sí · respondiendo y etiquetando' : 'No · solo vendedor'}</b></div>
                <div className="card soft" style={{ padding: '10px 12px', boxShadow: 'none' }}><div className="tiny muted">Resumen IA</div><b className="small" style={{ fontWeight: 500 }}>{lead.aiSummary || 'Sin resumen todavía'}</b></div>
              </div>
            )}
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-title"><span><MessageCircle size={17} style={{ verticalAlign: '-3px', marginRight: 7, color: '#25D366' }} /> Conversación WhatsApp</span><span className="window-note"><Check className="hide-mobile" size={12} /> Ventana 24 h abierta</span></div>
            <div className="chat-box" id="lead-chat-box">
              {lead.messages.length === 0 && <div className="small muted" style={{ padding: '10px 2px' }}>Aún no hay mensajes. La IA enviará el saludo inicial si está activa.</div>}
              {lead.messages.map(m => (
                <div key={m.id} className={cx('bubble', m.direction === 'out' ? (m.author_type === 'ia' ? 'ia' : 'out') : 'in')}>
                  <div className="who"><span>{m.author_type === 'ia' ? '✦ IA' : m.author_type === 'human' ? (m.author_name ? m.author_name.split(' ')[0] + ' · Asesor' : 'Asesor') : 'Lead'}</span><span className="when">{timeOnly(m.created_at)}</span></div>
                  <div style={{ whiteSpace: 'pre-wrap' }}>{m.body}</div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            {canInteract ? (
              <form className="chat-compose" onSubmit={sendMessage}>
                <select className="select chat-file-select" value={fileId} onChange={e => setFileId(e.target.value)} title="Adjuntar de Biblioteca">
                  <option value="">📎 Archivo…</option>
                  {files.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
                <textarea id="lead-chat-input" className="textarea" rows={1} placeholder="Escribe un mensaje al lead…" value={msgText} onChange={e => setMsgText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }} />
                <button className="btn primary icon" type="submit" disabled={busy === 'msg'} aria-label="Enviar"><Send size={17} /></button>
              </form>
            ) : <p className="small muted mt8">Solo lectura para tu rol. Los asesores y administradores pueden responder.</p>}
            {canInteract && <p className="tiny muted mt8">Solo se comparten archivos de la Biblioteca · el envío queda auditado en la cronología y el archivo suma envíos.</p>}
          </div>

          <div className="card teal">
            <div className="card-title"><span><StickyNote size={17} style={{ verticalAlign: '-3px', marginRight: 7 }} /> Nota rápida</span></div>
            {canInteract ? (
              <>
                <textarea className="textarea" placeholder="Ej. Prefiere llamada por la tarde. Le interesa el lote 14." value={noteText} onChange={e => setNoteText(e.target.value)} maxLength={1000} />
                <button className="btn primary block mt12" onClick={saveNote} disabled={busy === 'note'}>{busy === 'note' ? 'Guardando…' : 'Guardar nota en cronología'}</button>
              </>
            ) : <p className="small muted">Tu rol es de solo lectura.</p>}
          </div>
        </div>
      </div>

      {/* ---------- Modales ---------- */}
      <Modal open={modal === 'stage'} onClose={() => setModal(null)} title="Mover etapa" sub="Elige la etapa correcta. Si es Perdido, indica el motivo." narrow
        footer={<><button className="btn ghost" onClick={() => setModal(null)}>Cancelar</button><button className="btn primary" onClick={() => changeStage(selectedStage || lead.stage.id)} disabled={busy === 'patch'}>Guardar etapa</button></>}>
        <StagePicker stages={stages} currentId={lead.stage.id} value={selectedStage ?? lead.stage.id} onChange={setSelectedStage} />
        {(stages.find(s => s.id === Number(selectedStage ?? lead.stage.id))?.kind === 'lost') && (
          <div className="field mt12"><label>Motivo de pérdida *</label><select className="select" value={lostReason} onChange={e => setLostReason(e.target.value)}>{['Presupuesto', 'Ubicación', 'Plazo', 'No contesta', 'Otro'].map(r => <option key={r}>{r}</option>)}</select></div>
        )}
      </Modal>

      <Modal open={modal === 'tag'} onClose={() => setModal(null)} title="Agregar etiqueta" sub="Una sola opción por categoría. La IA también puede sugerirlas según la conversación." wide>
        <div className="stack" style={{ gap: 14 }}>
          {['interes', 'presupuesto', 'credito', 'terreno'].map(cat => (
            <div key={cat}><div className="section-label" style={{ margin: '0 0 7px 0' }}>{TAG_CAT[cat]}</div>
              <div className="row wrap" style={{ gap: 7 }}>
                {tagsCatalog.filter(t => t.category === cat).map(t => { const active = lead.tags.some(x => x.id === t.id); return <button key={t.id} className={cx('fchip', active && 'on')} disabled={busy === 'tag'} onClick={() => active ? tagAction(t.id, 'remove') : addTag(t.id)}>{active ? <Check size={13} /> : <Plus size={13} />} {t.label}</button>; })}
              </div>
            </div>
          ))}
        </div>
      </Modal>

      <Modal open={modal === 'note'} onClose={() => setModal(null)} title="Registrar nota" sub="Queda en la cronología con tu nombre y la hora." narrow footer={<><button className="btn ghost" onClick={() => setModal(null)}>Cancelar</button><button className="btn primary" onClick={saveNote} disabled={busy === 'note'}>Guardar nota</button></>}>
        <textarea className="textarea" autoFocus value={noteText} onChange={e => setNoteText(e.target.value)} placeholder="Escribe la nota…" />
      </Modal>

      <Modal open={modal === 'appt'} onClose={() => setModal(null)} title="Agendar cita / visita" sub="Se registra en la cronología y aparece en Mi día." narrow footer={<><button className="btn ghost" onClick={() => setModal(null)}>Cancelar</button><button className="btn primary" onClick={createAppt} disabled={busy === 'appt'}>Agendar cita</button></>}>
        <div className="form-grid">
          <div className="field full"><label>Título</label><input className="input" value={appt.title} onChange={e => setAppt(a => ({ ...a, title: e.target.value }))} /></div>
          <div className="field"><label>Fecha *</label><input className="input" type="date" value={appt.date} onChange={e => setAppt(a => ({ ...a, date: e.target.value }))} /></div>
          <div className="field"><label>Hora</label><input className="input" type="time" value={appt.time} onChange={e => setAppt(a => ({ ...a, time: e.target.value }))} /></div>
          <div className="field full"><label>Notas</label><textarea className="textarea" value={appt.notes} onChange={e => setAppt(a => ({ ...a, notes: e.target.value }))} placeholder="Ej. Llevar brochure impreso y mapa de disponibilidad." /></div>
        </div>
      </Modal>

      <Modal open={modal === 'ai'} onClose={() => setModal(null)} title="Resumen IA del lead" sub="3 bullets accionables para el asesor. Se guarda en la ficha y en la cronología." narrow footer={<button className="btn primary" onClick={() => setModal(null)}>Cerrar</button>}>
        {busy === 'ai' ? <div className="skeleton" style={{ height: 96 }} /> : <div className="ai-answer">{aiSummary || lead.aiSummary || 'Sin resumen.'}</div>}
        <p className="tiny muted mt12">Modo demo: respuesta generada localmente sin costo. Al configurar OpenRouter en Configuración → Integraciones se usa el modelo real y se registra el consumo.</p>
      </Modal>

      <Modal open={modal === 'reassign'} onClose={() => setModal(null)} title="Reasignar lead" sub="Se notifica al nuevo asesor y queda en la cronología." narrow>
        <div className="stack" style={{ gap: 7 }}>
          {sellers.map(u => (
            <button key={u.id} className="pend-row" style={{ width: '100%', textAlign: 'left' }} onClick={() => reassign(u.id)} disabled={busy === 'patch'}>
              <Avatar name={u.name} /><div className="grow"><b>{u.name}</b><div className="small muted">{u.title}</div></div>{lead.owner?.id === u.id ? <span className="chip teal sm">Actual</span> : <span className="chip outline sm">Elegir</span>}
            </button>
          ))}
          {lead.owner && <button className="pend-row" style={{ width: '100%', textAlign: 'left' }} onClick={() => reassign('')}><XCircle size={18} color="#8A5300" /><div className="grow"><b>Devolver a cola</b><div className="small muted">Queda sin asignar · la IA lo atiende</div></div></button>}
        </div>
      </Modal>
    </div>
  );
}

function StagePicker({ stages, currentId, value, onChange }) {
  return (
    <div className="stack" style={{ gap: 7 }}>
      {stages.map(s => (
        <button key={s.id} type="button" className={cx('pend-row', Number(value) === s.id && 'sel')} style={{ width: '100%', textAlign: 'left', borderColor: Number(value) === s.id ? '#0B7A75' : undefined, background: Number(value) === s.id ? '#F0F8F7' : undefined }} onClick={() => onChange(s.id)}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: s.color }} />
          <div className="grow"><b>{s.name}</b><div className="small muted">{s.kind === 'won' ? 'Cierra la oportunidad como ganada' : s.kind === 'lost' ? 'Cierra la oportunidad como perdida' : `Etapa abierta · posición ${s.position}`}</div></div>
          {Number(value) === s.id && <Check size={16} color="#0B7A75" />}
        </button>
      ))}
    </div>
  );
}
