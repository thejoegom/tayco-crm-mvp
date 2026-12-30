import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Send, Paperclip, Search, MessageCircle, Bot, Clock, ExternalLink, Sparkles } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Avatar, ChannelIcon, EmptyState, relTime, timeOnly, cx, errText, useToast } from '../components/ui';

const TEMPLATES = [
  { id: 'brochure', label: 'Enviar brochure', text: '¡Hola! Gracias por tu interés en El Condado. Te comparto el brochure oficial con precios y modelos disponibles. ¿Lo buscas para vivir o para invertir?' },
  { id: 'visita', label: 'Invitar a visita', text: '¡Hola! Tengo disponibilidad esta semana para una visita a El Condado. ¿Te acomoda jueves o sábado por la mañana?' },
  { id: 'credito', label: 'Preguntar crédito', text: 'Con gusto. ¿Piensas usar crédito bancario o pagar de contado? Así te comparto las opciones que mejor te acomoden.' },
  { id: 'seguimiento', label: 'Seguimiento', text: '¡Hola! Quería dar seguimiento a tu interés en El Condado. ¿Sigues buscando opción o te comparto otras alternativas?' },
];

export default function Conversaciones() {
  const { perms, user } = useAuth(); const toast = useToast(); const navigate = useNavigate();
  const [searchParams] = useSearchParams(); const location = useLocation();
  const [convs, setConvs] = useState([]); const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null); const [lead, setLead] = useState(null); const [loadingLead, setLoadingLead] = useState(false);
  const [text, setText] = useState(''); const [fileId, setFileId] = useState(''); const [files, setFiles] = useState([]); const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const endRef = useRef(null);

  const loadConvs = useCallback(async () => {
    try { const r = await api.get('/conversations'); setConvs(r.conversations || []); return r.conversations || []; }
    catch (e) { toast.error(errText(e)); return []; } finally { setLoading(false); }
  }, [toast]);
  const openLead = useCallback(async (leadId) => {
    setSelected(leadId); setLoadingLead(true); setText(''); setFileId('');
    try { const r = await api.get('/leads/' + leadId); setLead(r.lead); } catch (e) { toast.error(errText(e)); } finally { setLoadingLead(false); }
  }, [toast]);
  useEffect(() => {
    (async () => {
      const list = await loadConvs();
      const wanted = Number(searchParams.get('lead'));
      const first = wanted || (list[0] && list[0].leadId);
      if (first) openLead(first);
    })();
  }, [loadConvs, openLead, searchParams, location.key]);
  useEffect(() => { api.get('/files').then(r => setFiles(r.files || [])).catch(() => {}); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [lead?.messages?.length]);

  const canReply = ['admin', 'gerencia'].includes(user.role) || (user.role === 'vendedor' && lead?.owner?.id === user.id);
  const send = async (e) => {
    e?.preventDefault(); if (!lead || (!text.trim() && !fileId)) return;
    setBusy(true);
    try {
      const r = await api.post(`/leads/${lead.id}/messages`, { body: text.trim(), file_id: fileId ? Number(fileId) : null });
      setLead(r.lead); setText(''); setFileId(''); loadConvs(); window.dispatchEvent(new Event('tayco:leads-changed'));
    } catch (err) { toast.error(errText(err)); } finally { setBusy(false); }
  };
  const applyTemplate = (t) => { if (!canReply) { toast.warn('Tu rol es de solo lectura.'); return; } setText(t.text); };
  const filtered = convs.filter(c => !q.trim() || c.name.toLowerCase().includes(q.toLowerCase()) || (c.lastMessage || '').toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="page-wrap">
      <div className="page-head">
        <div><h1 className="page-title">Conversaciones</h1><p className="page-sub">WhatsApp y puntos de contacto del lead, con autor, hora y estado en la cronología. La IA responde; tú tomas el relevo cuando hace falta.</p></div>
      </div>
      <div className="chat-layout">
        <div className="chat-list">
          <div style={{ padding: 12, borderBottom: '1px solid #E9EFF2', position: 'sticky', top: 0, background: '#fff', zIndex: 2 }}>
            <div style={{ position: 'relative' }}><Search size={15} style={{ position: 'absolute', left: 11, top: 15, color: '#7E929E' }} /><input className="input" style={{ paddingLeft: 34 }} placeholder="Buscar conversación…" value={q} onChange={e => setQ(e.target.value)} /></div>
          </div>
          {loading && <div className="small muted" style={{ padding: 16 }}>Cargando…</div>}
          {!loading && filtered.length === 0 && <EmptyState icon={<MessageCircle size={24} />} title="Sin conversaciones" text="Cuando un lead escriba o la IA inicie el saludo, aparecerá aquí." />}
          {filtered.map(c => (
            <button key={c.leadId} className={cx('chat-item', selected === c.leadId && 'on')} onClick={() => openLead(c.leadId)}>
              <Avatar name={c.name} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="ci-nm"><ChannelIcon code={c.channel.iconKey} size="sm" /> <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span></div>
                <div className="ci-msg">{c.lastMessage || 'Sin mensajes'}</div>
                <div className="row wrap" style={{ gap: 5, marginTop: 4 }}>
                  <span className="tiny muted">{c.msgCount ?? 0} mensaje{(c.msgCount ?? 0) === 1 ? '' : 's'}</span>
                  {c.iaActive && <span className="chip teal sm" title="La IA responde automáticamente este hilo">IA activa</span>}
                </div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}><div className="ci-time">{relTime(c.lastAt)}</div><div className="tiny muted" style={{ marginTop: 4 }}>{c.stage}</div></div>
            </button>
          ))}
        </div>

        <div className="chat-panel">
          {!selected || (!lead && !loadingLead) ? <EmptyState icon={<MessageCircle size={26} />} title="Elige una conversación" text="Selecciona un lead de la lista para ver su historial completo." /> : loadingLead || !lead ? <div style={{ padding: 20 }}><div className="skeleton" style={{ height: 48, marginBottom: 12 }} /><div className="skeleton" style={{ height: 220 }} /></div> : (
            <>
              <div className="chat-head">
                <div className="chat-head-peer">
                  <Avatar name={lead.name} />
                  <div className="chat-head-info">
                    <div className="chat-head-name"><b title={lead.name}>{lead.name}</b><ChannelIcon code={lead.channel.iconKey} size="sm" /><span className="chip teal sm">{lead.stage.name}</span></div>
                    <div className="small muted chat-head-sub">{lead.phone || lead.email} · {lead.owner ? `Asesor: ${lead.owner.name}` : 'Sin asignar'} · IA {lead.aiActive ? 'activa' : 'pausada'}</div>
                  </div>
                </div>
                <div className="chat-head-actions">
                  <span className="window-note"><Clock size={13} /> Ventana 24 h</span>
                  <button className="btn ghost sm" onClick={() => navigate('/leads/' + lead.id)}><ExternalLink size={14} /> Abrir Lead 360</button>
                </div>
              </div>

              <div className="chat-messages">
                {lead.messages.length === 0 && <div className="small muted" style={{ textAlign: 'center', padding: 20 }}>Aún no hay mensajes en este hilo.</div>}
                {lead.messages.map(m => (
                  <div key={m.id} className={cx('bubble', m.direction === 'out' ? (m.author_type === 'ia' ? 'ia' : 'out') : 'in')}>
                    <div className="who"><span>{m.author_type === 'ia' ? '✦ IA' : m.author_type === 'human' ? `${m.author_name?.split(' ')[0] || 'Asesor'} · Asesor` : lead.name}</span><span className="when">{timeOnly(m.created_at)}</span></div>
                    <div style={{ whiteSpace: 'pre-wrap' }}>{m.body}</div>
                  </div>
                ))}
                <div ref={endRef} />
              </div>

              {canReply ? (
                <>
                  <div style={{ padding: '8px 14px 0 14px', display: 'flex', gap: 6, flexWrap: 'wrap', background: '#fff' }}>
                    <span className="tiny muted" style={{ alignSelf: 'center' }}><Sparkles size={13} style={{ verticalAlign: '-2px' }} /> Plantillas:</span>
                    {TEMPLATES.map(t => <button key={t.id} className="fchip chat-tpl" onClick={() => applyTemplate(t)} type="button">{t.label}</button>)}
                  </div>
                  <form className="chat-compose" onSubmit={send}>
                    <select className="select chat-file-select" value={fileId} onChange={e => setFileId(e.target.value)} title="Adjuntar archivo de Biblioteca"><option value="">📎 Archivo…</option>{files.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
                    <textarea className="textarea" rows={1} placeholder="Escribe un mensaje o elige una plantilla…" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
                    <button className="btn primary icon" type="submit" disabled={busy || (!text.trim() && !fileId)} aria-label="Enviar"><Send size={17} /></button>
                  </form>
                </>
              ) : <div style={{ padding: '12px 16px', borderTop: '1px solid #E9EFF2', background: '#FAFCFC' }}><span className="chip outline">Solo lectura · tu rol no responde desde esta bandeja</span></div>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
