import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Download, Plus, ArrowRight, Phone, MessageCircle, X, SlidersHorizontal, Users } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Avatar, ChannelIcon, EmptyState, relTime, dateTime, cx, errText, useToast } from '../components/ui';
import { openNewLead } from '../components/NewLeadModal';

export default function Leads() {
  const { meta, perms } = useAuth(); const navigate = useNavigate(); const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const initial = { search: searchParams.get('search') || '', stage: searchParams.get('stage') || '', channel: searchParams.get('channel') || '', status: searchParams.get('status') || '', tag: searchParams.get('tag') || '', owner: searchParams.get('owner') || '', archived: searchParams.get('archived') || '' };
  const [filters, setFilters] = useState(initial);
  const [applied, setApplied] = useState(initial);
  const [data, setData] = useState({ leads: [], total: 0 }); const [loading, setLoading] = useState(true); const [exporting, setExporting] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const query = useMemo(() => {
    const p = new URLSearchParams(); Object.entries(applied).forEach(([k, v]) => { if (v) p.set(k, v); }); return p.toString();
  }, [applied]);

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get('/leads' + (query ? '?' + query : '')); setData(r); }
    catch (e) { toast.error(errText(e)); } finally { setLoading(false); }
  }, [query, toast]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const f = () => load(); window.addEventListener('tayco:leads-changed', f); return () => window.removeEventListener('tayco:leads-changed', f);
  }, [load]);
  useEffect(() => {
    const p = new URLSearchParams(); Object.entries(applied).forEach(([k, v]) => { if (v) p.set(k, v); }); setSearchParams(p, { replace: true });
  }, [applied, setSearchParams]);

  const apply = (patch) => { const next = { ...applied, ...patch }; setFilters(next); setApplied(next); };
  const setF = (k, v) => setFilters(f => ({ ...f, [k]: v }));
  const submitSearch = (e) => { e?.preventDefault(); apply({ search: filters.search.trim() }); };
  const clear = () => { const e = { search: '', stage: '', channel: '', status: '', tag: '', owner: '', archived: '' }; setFilters(e); setApplied(e); };
  const activeCount = Object.entries(applied).filter(([k, v]) => v && k !== 'archived').length;

  const exportCsv = async () => {
    setExporting(true);
    try { await api.download('/export/leads.csv' + (query ? '?' + query : ''), `tayco-leads-${new Date().toISOString().slice(0, 10)}.csv`); toast.success('Export listo: Excel/CSV descargado.'); }
    catch (e) { toast.error(errText(e)); } finally { setExporting(false); }
  };
  const quickLogCall = async (e, lead) => { e.stopPropagation(); try { await api.post(`/leads/${lead.id}/activities`, { type: 'call', note: 'Llamada desde lista de leads' }); toast.success('Llamada registrada.'); load(); } catch (err) { toast.error(errText(err)); } };

  const channels = meta?.channels || []; const stages = meta?.stages || []; const tags = meta?.tags || [];
  const sellers = (meta?.users || []).filter(u => u.role === 'vendedor');

  return (
    <div className="page-wrap">
      <div className="page-head">
        <div><h1 className="page-title">Leads</h1><p className="page-sub">{perms.viewAllLeads ? 'Toda la base de Tayco, normalizada y filtrable. El origen es solo un icono: la campaña vive en el tooltip y en la ficha.' : 'Tu cartera, ordenada para que sepas a quién atender primero.'}</p></div>
        <div className="page-actions">
          {perms.exportLeads && <button className="btn ghost" onClick={exportCsv} disabled={exporting}><Download size={16} /> {exporting ? 'Exportando…' : 'Exportar Excel'}</button>}
          <button className="btn primary" onClick={openNewLead}><Plus size={16} /> Nuevo lead</button>
        </div>
      </div>

      <form className="dash-filters" onSubmit={submitSearch} style={{ marginBottom: 12 }}>
        <div style={{ position: 'relative', flex: '1 1 260px', minWidth: 200 }}>
          <Search size={16} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: '#7E929E' }} />
          <input className="input" style={{ paddingLeft: 35 }} placeholder="Buscar por nombre, teléfono o correo…" value={filters.search} onChange={e => setF('search', e.target.value)} />
        </div>
        <button type="submit" className="btn dark sm">Buscar</button>
        <button type="button" className={cx('fchip', applied.status === 'new' && 'on')} onClick={() => apply({ status: applied.status === 'new' ? '' : 'new' })}>Nuevos</button>
        <button type="button" className={cx('fchip', applied.status === 'stale' && 'on')} onClick={() => apply({ status: applied.status === 'stale' ? '' : 'stale' })}>Sin tocar</button>
        <button type="button" className={cx('fchip', applied.status === 'open' && 'on')} onClick={() => apply({ status: applied.status === 'open' ? '' : 'open' })}>Abiertos</button>
        <button type="button" className={cx('fchip', applied.archived === '1' && 'on')} onClick={() => apply({ archived: applied.archived === '1' ? '' : '1' })} title="Mostrar leads archivados">{applied.archived === '1' ? 'Viendo archivados' : 'Ver archivados'}</button>
        <button type="button" className={cx('fchip', showFilters && 'on')} onClick={() => setShowFilters(s => !s)}><SlidersHorizontal size={14} /> Más filtros {activeCount > 0 && `· ${activeCount}`}</button>
        {activeCount > 0 && <button type="button" className="btn sm ghost" onClick={clear}><X size={14} /> Limpiar</button>}
        <span className="small muted" style={{ marginLeft: 'auto' }}>{loading ? 'Cargando…' : `${data.total} leads`}</span>
      </form>

      {showFilters && (
        <div className="dash-filters" style={{ marginTop: -4 }}>
          <select className="select lead-filter" value={filters.stage} onChange={e => apply({ stage: e.target.value })}><option value="">Todas las etapas</option>{stages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          <select className="select lead-filter" value={filters.channel} onChange={e => apply({ channel: e.target.value })}><option value="">Todos los canales</option>{channels.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select className="select lead-filter" value={filters.tag} onChange={e => apply({ tag: e.target.value })}><option value="">Todas las etiquetas</option>{['interes', 'presupuesto', 'credito', 'terreno'].map(cat => <optgroup key={cat} label={{ interes: 'Interés', presupuesto: 'Presupuesto', credito: 'Crédito', terreno: 'Terreno' }[cat]}>{tags.filter(t => t.category === cat).map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</optgroup>)}</select>
          {perms.viewAllLeads && <select className="select lead-filter" value={filters.owner} onChange={e => apply({ owner: e.target.value })}><option value="">Todos los vendedores</option><option value="none">Sin asignar</option>{sellers.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select>}
        </div>
      )}

      {loading ? (
        <div className="stack">{[1,2,3,4,5].map(i => <div key={i} className="skeleton" style={{ height: 62 }} />)}</div>
      ) : data.leads.length === 0 ? (
        <div className="card"><EmptyState icon={<Users size={24} />} title="No hay leads con esos filtros" text="Prueba limpiar los filtros o crea un lead nuevo." action={<button className="btn primary" onClick={clear}>Limpiar filtros</button>} /></div>
      ) : (
        <>
          <div className="card flush table-desktop" style={{ overflow: 'hidden' }}>
            <div className="table-wrap">
              <table className="data">
                <thead><tr><th>Lead</th><th>Etapa</th><th>Etiquetas</th><th className="hide-mobile">Último mensaje</th>{perms.viewAllLeads && <th className="hide-mobile">Vendedor</th>}<th>Actividad</th><th className="r">Acción</th></tr></thead>
                <tbody>
                  {data.leads.map(l => {
                    const stale = l.stage.kind === 'open' && l.lastContactAt === null && l.staleHours >= 4;
                    return (
                      <tr key={l.id} onClick={() => navigate('/leads/' + l.id)}>
                        <td>
                          <div className="lead-cell">
                            <Avatar name={l.name} />
                            <div style={{ minWidth: 0 }}>
                              <div className="nm"><ChannelIcon code={l.channel.iconKey} size="sm" /><span title={`Campaña: ${l.campaign?.name || 'Sin campaña'} · ${l.sourceDetail || l.channel.name}`}>{l.name}</span>{l.returnedCount > 0 && <span className="chip amber sm" title={`Regresó por toque duplicado · último: ${dateTime(l.returnedAt)} (${l.returnedCount} ${l.returnedCount === 1 ? 'vez' : 'veces'})`}>Regresó{l.returnedCount > 1 ? ` ×${l.returnedCount}` : ''}</span>}</div>
                              <div className="sub">{l.phone || l.email || '—'}</div>
                            </div>
                          </div>
                        </td>
                        <td><span className="chip teal sm">{l.stage.name}</span></td>
                        <td style={{ maxWidth: 190 }}><div className="row wrap" style={{ gap: 4 }}>{l.tags.filter(t => t.confirmed).slice(0, 2).map(t => <span key={t.id} className="chip teal sm">{t.label}</span>)}{l.tags.some(t => !t.confirmed) && <span className="chip ai sm" title="Etiqueta sugerida por IA">✦ IA</span>}{l.tags.length === 0 && <span className="tiny muted">Sin etiquetas</span>}</div></td>
                        <td className="hide-mobile"><div className="msg-cell">{l.lastMessage || '—'}</div></td>
                        {perms.viewAllLeads && <td className="hide-mobile"><div className="row" style={{ gap: 7 }}>{l.owner ? <><Avatar name={l.owner.name} /><span style={{ fontSize: 12.5 }}>{l.owner.name.split(' ').slice(0, 2).join(' ')}</span></> : <span className="chip amber sm">Sin asignar</span>}</div></td>}
                        <td>{l.stage.kind === 'open' ? (stale ? <span className="chip amber sm">⚠ {Math.round(l.staleHours)} h sin tocar</span> : l.lastContactAt === null ? <span className="chip amber sm">Nuevo · {relTime(l.createdAt).replace('hace ', '')}</span> : <span className="chip green sm">Atendido</span>) : l.stage.kind === 'won' ? <span className="chip green sm">Ganado</span> : <span className="chip sm">Perdido</span>}</td>
                        <td className="r"><div className="row" style={{ justifyContent: 'flex-end', gap: 5 }} onClick={e => e.stopPropagation()}><button className="icon-btn" title="Llamar y registrar" onClick={e => quickLogCall(e, l)}><Phone size={15} /></button><button className="icon-btn" title="Abrir chat" onClick={() => navigate('/conversaciones?lead=' + l.id)}><MessageCircle size={15} /></button><button className="btn sm primary" onClick={() => navigate('/leads/' + l.id)}>Abrir</button></div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <div className="lead-list-mobile show-xs">
            {data.leads.map(l => {
              const stale = l.stage.kind === 'open' && l.lastContactAt === null && l.staleHours >= 4;
              return (
                <div key={l.id} className={cx('lead-card', stale && 'stale')} onClick={() => navigate('/leads/' + l.id)}>
                  <div className="lc-top">
                    <Avatar name={l.name} />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="lc-name"><ChannelIcon code={l.channel.iconKey} size="sm" /> {l.name}</div>
                      <div className="lc-meta"><span className="chip teal sm">{l.stage.name}</span>{l.returnedCount > 0 && <span className="chip amber sm" title={`Regresó por toque duplicado · último: ${dateTime(l.returnedAt)}`}>Regresó{l.returnedCount > 1 ? ` ×${l.returnedCount}` : ''}</span>}<span>{relTime(l.createdAt)}</span>{perms.viewAllLeads && <span>· {l.owner?.name?.split(' ')[0] || 'Sin asignar'}</span>}</div>
                    </div>
                  </div>
                  {l.lastMessage && <div className="lc-msg">“{l.lastMessage}”</div>}
                  <div className="tag-row mt8">{l.tags.filter(t => t.confirmed).slice(0, 3).map(t => <span key={t.id} className="chip teal sm">{t.label}</span>)}{l.tags.some(t => !t.confirmed) && <span className="chip ai sm">✦ IA</span>}</div>
                  <div className="lc-actions" onClick={e => e.stopPropagation()}>
                    <button className="btn sm ghost" onClick={e => quickLogCall(e, l)}><Phone size={14} /> Llamar</button>
                    <button className="btn sm green" onClick={() => navigate('/conversaciones?lead=' + l.id)}><MessageCircle size={14} /> WhatsApp</button>
                    <button className="btn sm primary" onClick={() => navigate('/leads/' + l.id)}>Abrir <ArrowRight size={14} /></button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="tiny muted mt12" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}><span>Mostrando {data.leads.length} de {data.total} · orden: abiertos primero, luego más recientes</span><span>Densidad cómoda · 1 icono de canal por lead · campaña en tooltip</span></div>
        </>
      )}
    </div>
  );
}
