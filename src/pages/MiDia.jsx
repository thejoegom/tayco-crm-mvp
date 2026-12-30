import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Phone, MessageCircle, CalendarDays, Clock, AlertTriangle, ArrowRight, Users, Flame, CheckCircle2, MapPin, UserPlus } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Avatar, ChannelIcon, EmptyState, relTime, dayLabel, timeOnly, cx, errText, useToast, dateTime } from '../components/ui';
import { openNewLead } from '../components/NewLeadModal';

export default function MiDia() {
  const { meta, perms, user } = useAuth();
  const navigate = useNavigate(); const toast = useToast();
  const [data, setData] = useState(null); const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try { const r = await api.get('/my-day'); setData(r); } catch (e) { toast.error(errText(e)); } finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const f = () => load(); window.addEventListener('tayco:leads-changed', f); return () => window.removeEventListener('tayco:leads-changed', f);
  }, [load]);

  const logCall = async (lead) => {
    setBusyId(lead.id);
    try {
      await api.post(`/leads/${lead.id}/activities`, { type: 'call', note: `Llamada a ${lead.phone || 'teléfono registrado'}` });
      toast.success(`Llamada registrada con ${lead.name.split(' ')[0]}.`);
      if (lead.phone) { try { window.location.href = `tel:${lead.phone}`; } catch {} }
      await load();
    } catch (e) { toast.error(errText(e)); } finally { setBusyId(null); }
  };

  if (loading) return <div className="page-wrap"><div className="skeleton" style={{ height: 120, marginBottom: 16 }} /><div className="kpi-grid">{[1,2,3,4].map(i => <div key={i} className="skeleton" style={{ height: 92 }} />)}</div><div className="skeleton" style={{ height: 300 }} /></div>;
  if (!data) return null;
  const guard = data.guardia;
  const isSeller = user.role === 'vendedor';
  const newCount = data.newLeads.length; const staleCount = data.staleLeads.length;
  const appts = data.appointments || [];

  return (
    <div className="page-wrap">
      <div className="page-head">
        <div><h1 className="page-title">Mi día</h1><p className="page-sub">{isSeller ? 'Lo que tienes que atender hoy, en orden de prioridad.' : 'Pulso del equipo: leads nuevos, pendientes y citas.'}</p></div>
        <div className="page-actions"><button className="btn ghost" onClick={() => navigate('/leads')}><Users size={16} /> Ver todos los leads</button><button className="btn primary" onClick={openNewLead}><UserPlus size={16} /> Nuevo lead</button></div>
      </div>

      <div className={cx('guard-banner', !guard && 'off')}>
        <div>
          <div className="g-k">{guard ? (guard.kind === 'full' ? 'En guardia · todo el día' : 'En guardia hoy') : 'Sin guardia asignada hoy'}</div>
          <div className="g-t">{guard ? (guard.kind === 'full' ? '00:00 – 23:59' : `${guard.start} – ${guard.end}`) + ' · El Condado' : 'La IA atiende mientras entra tu turno'}</div>
          <div className="g-s">{guard ? 'Los leads que lleguen en tu turno son tuyos. Atiende primero los nuevos y los que llevan horas sin tocar.' : 'Puedes atender tu cartera; si entra un lead nuevo irá a la cola visible de guardia.'}</div>
        </div>
        <div className="g-right"><b>{newCount} nuevos</b>{staleCount} sin tocar · {appts.length} citas próximas</div>
      </div>

      <div className="kpi-grid five">
        <div className="kpi"><div className="lab">Nuevos hoy</div><div className="val">{data.todayNew}</div><div className="delta neutral">últimas 24 h</div></div>
        <div className="kpi"><div className="lab">Sin contactar</div><div className="val" style={{ color: newCount ? '#B46100' : undefined }}>{data.newLeads.length}</div><div className="delta neutral">en etapa Prospecto</div></div>
        <div className="kpi"><div className="lab">Sin tocar +4 h</div><div className="val" style={{ color: staleCount ? '#B46100' : undefined }}>{staleCount}</div><div className="delta neutral">requieren acción</div></div>
        <div className="kpi"><div className="lab">Oportunidades abiertas</div><div className="val">{data.openCount}</div><div className="delta neutral">{isSeller ? 'en tu cartera' : 'en el equipo'}</div></div>
        <div className="kpi"><div className="lab">Citas próximas</div><div className="val">{appts.length}</div><div className="delta neutral">visitas y llamadas</div></div>
      </div>

      <div className="grid-60">
        <div className="stack">
          <div className="card">
            <div className="card-title"><span><Flame size={17} style={{ verticalAlign: '-3px', marginRight: 7, color: '#C2740A' }} /> Nuevos para atender <small>· {newCount}</small></span><button className="btn soft sm" onClick={() => navigate('/leads?status=new')}>Ver todos <ArrowRight size={14} /></button></div>
            {data.newLeads.length === 0 ? <EmptyState icon={<CheckCircle2 size={24} />} title="Sin leads nuevos" text="Cuando entre un lead a tu turno aparecerá aquí y te llegará la notificación." /> : (
              <div className="grid-2 stagger" style={{ gap: 11 }}>
                {data.newLeads.slice(0, 6).map(l => (
                  <div key={l.id} className="lead-card">
                    <div className="lc-top">
                      <Avatar name={l.name} />
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="lc-name">{l.name} <ChannelIcon code={l.channel.iconKey} size="sm" /></div>
                        <div className="lc-meta"><span className="chip teal sm">{l.stage.name}</span><span>Score IA {l.score}/10</span><span>· {relTime(l.createdAt)}</span></div>
                      </div>
                    </div>
                    {l.lastMessage && <div className="lc-msg">“{l.lastMessage}”</div>}
                    <div className="tag-row mt8">{l.tags.filter(t => t.confirmed).slice(0, 3).map(t => <span key={t.id} className="chip teal sm">{t.category === 'interes' ? '' : ''}{t.label}</span>)}</div>
                    <div className="lc-actions">
                      <button className="btn sm ghost" disabled={busyId === l.id} onClick={() => logCall(l)}><Phone size={14} /> Llamar</button>
                      <button className="btn sm green" onClick={() => navigate('/conversaciones?lead=' + l.id)}><MessageCircle size={14} /> WhatsApp</button>
                      <button className="btn sm primary" onClick={() => navigate('/leads/' + l.id)}>Atender <ArrowRight size={14} /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {data.staleLeads.length > 0 && (
            <div className="card amber">
              <div className="card-title"><span><AlertTriangle size={17} style={{ verticalAlign: '-3px', marginRight: 7, color: '#9A6300' }} /> Sin tocar hace más de 4 horas</span><span className="chip amber sm">{staleCount}</span></div>
              <div className="stack" style={{ gap: 8 }}>
                {data.staleLeads.map(l => (
                  <div key={l.id} className="pend-row" onClick={() => navigate('/leads/' + l.id)} role="button" tabIndex={0}>
                    <ChannelIcon code={l.channel.iconKey} /><div className="grow" style={{ minWidth: 0 }}><b style={{ fontSize: 13.5 }}>{l.name}</b><div className="small muted">{l.stage.name} · {l.lastMessage || 'Sin mensaje aún'}</div></div>
                    <div style={{ textAlign: 'right' }}><div className="chip amber sm">{Math.round(l.staleHours)} h</div><div className="tiny muted" style={{ marginTop: 3 }}>{l.owner?.name?.split(' ')[0] || 'Sin asignar'}</div></div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-title"><span><CalendarDays size={17} style={{ verticalAlign: '-3px', marginRight: 7, color: '#0B7A75' }} /> Próximas citas y llamadas</span></div>
            {appts.length === 0 ? <div className="small muted">Sin citas próximas. Agenda una visita desde el Lead 360.</div> : (
              <div className="stack" style={{ gap: 9 }}>
                {appts.slice(0, 5).map(a => (
                  <div key={a.id} className="pend-row" onClick={() => navigate('/leads/' + a.lead_id)} style={{ cursor: 'pointer' }}>
                    <div style={{ width: 44, height: 44, borderRadius: 12, background: '#E4F4F1', color: '#0A5B56', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><b style={{ fontSize: 13, lineHeight: 1 }}>{new Date(a.start_at).getDate()}</b><span style={{ fontSize: 9.5, textTransform: 'uppercase', fontWeight: 700 }}>{new Date(a.start_at).toLocaleDateString('es-MX', { month: 'short' })}</span></div>
                    <div className="grow" style={{ minWidth: 0 }}><b style={{ fontSize: 13 }}>{a.title}</b><div className="small muted">{a.lead_name} · {dayLabel(a.start_at)} {timeOnly(a.start_at)}</div></div>
                    <span className="chip teal sm">Visita</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {perms.viewAllLeads && data.unassigned.length > 0 && (
            <div className="card">
              <div className="card-title"><span><Clock size={17} style={{ verticalAlign: '-3px', marginRight: 7, color: '#8A5300' }} /> Sin asignar · cola de guardia</span><span className="chip amber sm">{data.unassigned.length}</span></div>
              <p className="small muted mb12">Llegaron sin una guardia activa. La IA ya los está atendiendo; asígnalos a un asesor para que no se enfríen.</p>
              <div className="stack" style={{ gap: 8 }}>
                {data.unassigned.slice(0, 4).map(l => (
                  <div key={l.id} className="pend-row" onClick={() => navigate('/leads/' + l.id)}><ChannelIcon code={l.channel.iconKey} /><div className="grow"><b style={{ fontSize: 13 }}>{l.name}</b><div className="small muted">{l.channel.name} · {relTime(l.createdAt)}</div></div><ArrowRight size={15} color="#7B8E9A" /></div>
                ))}
              </div>
            </div>
          )}

          {meta?.developments?.length > 0 && (
            <div className="card teal">
              <div className="card-title"><span><MapPin size={17} style={{ verticalAlign: '-3px', marginRight: 7 }} /> Tu desarrollo</span></div>
              {meta.developments.slice(0, 1).map(d => (
                <div key={d.id}>
                  <b style={{ fontSize: 16 }}>{d.name}</b>
                  <div className="small muted" style={{ marginTop: 2 }}>{d.location}</div>
                  <p className="small mt8" style={{ color: '#3C5763' }}>{d.description}</p>
                  <div className="row wrap mt12"><span className="chip outline sm">Casas y lotes</span><span className="chip outline sm">Desde 120 m²</span><span className="chip teal sm">Biblioteca lista</span></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
