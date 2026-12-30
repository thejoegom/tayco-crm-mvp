import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Clock, GripVertical, User, ArrowRight } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Avatar, ChannelIcon, EmptyState, relTime, cx, errText, useToast, money } from '../components/ui';
import { openNewLead } from '../components/NewLeadModal';

export default function Pipeline() {
  const { meta, perms, user } = useAuth(); const navigate = useNavigate(); const toast = useToast();
  const [leads, setLeads] = useState([]); const [loading, setLoading] = useState(true);
  const [dragId, setDragId] = useState(null); const [overStage, setOverStage] = useState(null); const [busy, setBusy] = useState(false);
  const [owner, setOwner] = useState('');

  const load = useCallback(async () => {
    try { const r = await api.get('/leads?limit=300' + (owner ? '&owner=' + owner : '')); setLeads(r.leads || []); }
    catch (e) { toast.error(errText(e)); } finally { setLoading(false); }
  }, [owner, toast]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const f = () => load(); window.addEventListener('tayco:leads-changed', f); return () => window.removeEventListener('tayco:leads-changed', f); }, [load]);

  const stages = meta?.stages || [];
  const sellers = (meta?.users || []).filter(u => u.role === 'vendedor');
  const byStage = useMemo(() => { const m = {}; stages.forEach(s => { m[s.id] = []; }); leads.forEach(l => { (m[l.stage.id] ||= []).push(l); }); return m; }, [leads, stages]);

  const canMove = (lead) => ['admin', 'gerencia'].includes(user.role) || (user.role === 'vendedor' && lead.owner?.id === user.id);

  const moveLead = async (lead, stage, reason) => {
    if (!lead || lead.stage.id === stage.id || !canMove(lead)) return;
    setBusy(true);
    try {
      const payload = { stage_id: stage.id }; if (stage.kind === 'lost') payload.lost_reason = reason || lead.lostReason || 'Otro';
      await api.patch('/leads/' + lead.id, payload);
      toast.success(`${lead.name.split(' ')[0]} pasó a ${stage.name}.`);
      window.dispatchEvent(new Event('tayco:leads-changed'));
      await load();
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };
  const onDrop = async (e, stage) => {
    e.preventDefault(); setOverStage(null);
    const lead = leads.find(l => l.id === Number(dragId)); setDragId(null);
    if (!lead) return;
    if (stage.kind === 'lost') {
      const reason = window.prompt('Motivo de pérdida (Presupuesto, Ubicación, Plazo, No contesta, Otro):', lead.lostReason || 'Otro');
      if (!reason) return;
      moveLead(lead, stage, ['Presupuesto', 'Ubicación', 'Plazo', 'No contesta', 'Otro'].includes(reason) ? reason : 'Otro');
    } else moveLead(lead, stage);
  };

  const openTotal = leads.filter(l => l.stage.kind === 'open').length;
  const openValue = leads.filter(l => l.stage.kind === 'open').reduce((s, l) => s + (l.value || 0), 0);

  return (
    <div className="page-wrap">
      <div className="page-head">
        <div><h1 className="page-title">Pipeline</h1><p className="page-sub">La misma data de Leads, agrupada por etapa. Arrastra las tarjetas en escritorio o abre la ficha para mover la etapa en móvil.</p></div>
        <div className="page-actions">
          <select className="select" style={{ width: 'auto' }} value={owner} onChange={e => setOwner(e.target.value)}>
            <option value="">{perms.viewAllLeads ? 'Todos los vendedores' : 'Mi cartera'}</option>
            {perms.viewAllLeads && sellers.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
          <button className="btn primary" onClick={openNewLead}><Plus size={16} /> Nuevo lead</button>
        </div>
      </div>

      <div className="kpi-grid four" style={{ marginBottom: 14 }}>
        <div className="kpi"><div className="lab">Oportunidades abiertas</div><div className="val">{openTotal}</div><div className="delta neutral">en 4 etapas abiertas</div></div>
        <div className="kpi"><div className="lab">Valor del pipeline</div><div className="val">{money(openValue, true)}</div><div className="delta neutral">suma de valor estimado</div></div>
        <div className="kpi"><div className="lab">Ganados</div><div className="val">{leads.filter(l => l.stage.kind === 'won').length}</div><div className="delta neutral">visibles en la carga actual</div></div>
        <div className="kpi"><div className="lab">Sin asignar</div><div className="val" style={{ color: leads.filter(l => !l.owner && l.stage.kind === 'open').length ? '#B46100' : undefined }}>{leads.filter(l => !l.owner && l.stage.kind === 'open').length}</div><div className="delta neutral">cola de guardia</div></div>
      </div>

      {loading ? <div className="kanban">{[1,2,3,4,5,6].map(i => <div key={i} className="skeleton" style={{ height: 280 }} />)}</div> : (
        <div className="kanban">
          {stages.map(stage => {
            const items = byStage[stage.id] || [];
            const shown = items.slice(0, 40);
            return (
              <div key={stage.id} className={cx('kb-col', overStage === stage.id && 'dragover')} onDragOver={e => { if (canMove(leads.find(l => l.id === Number(dragId)) || {})) { e.preventDefault(); setOverStage(stage.id); } }} onDragLeave={() => setOverStage(s => s === stage.id ? null : s)} onDrop={e => onDrop(e, stage)}>
                <div className="kb-head"><span><i className="kb-dot" style={{ background: stage.color }} />{stage.name}</span><span className="cnt">{items.length}</span></div>
                <div className="kb-total">{money(items.reduce((s, l) => s + (l.value || 0), 0), true)} en valor estimado</div>
                {shown.length === 0 && <div className="small muted" style={{ padding: '10px 6px', fontSize: 12 }}>{stage.kind === 'won' ? 'Sin ventas en esta vista.' : stage.kind === 'lost' ? 'Sin perdidos recientes.' : 'Arrastra un lead aquí.'}</div>}
                {shown.map(l => {
                  const stale = l.stage.kind === 'open' && !l.lastContactAt && l.staleHours >= 4;
                  const draggable = canMove(l);
                  return (
                    <div key={l.id} className={cx('kb-card', stale && 'alert', dragId === l.id && 'dragging')} draggable={draggable && !busy} onDragStart={e => { setDragId(l.id); e.dataTransfer.effectAllowed = 'move'; }} onDragEnd={() => { setDragId(null); setOverStage(null); }} onClick={() => navigate('/leads/' + l.id)} title={draggable ? 'Arrastra para mover · clic para abrir' : 'Clic para abrir'}>
                      <div className="k-nm"><ChannelIcon code={l.channel.iconKey} size="sm" /> {l.name}{draggable && <GripVertical size={13} color="#B6C5CD" style={{ marginLeft: 'auto' }} />}</div>
                      <div className="k-meta">{l.owner ? <span><User size={11} style={{ verticalAlign: '-1px' }} /> {l.owner.name.split(' ')[0]} {l.owner.name.split(' ')[1]?.[0] || ''}.</span> : <span className="chip amber sm">Sin asignar</span>}{l.value ? <span>· {money(l.value, true)}</span> : null}</div>
                      {l.lastMessage && <div className="k-msg">{l.lastMessage}</div>}
                      <div className="row wrap mt8" style={{ gap: 4 }}>
                        {l.tags.filter(t => t.confirmed).slice(0, 2).map(t => <span key={t.id} className="chip teal sm">{t.label}</span>)}
                        {stale && <span className="chip amber sm"><Clock size={11} /> {Math.round(l.staleHours)} h sin tocar</span>}
                        {!stale && l.stage.kind === 'open' && !l.lastContactAt && <span className="chip amber sm">Nuevo · {relTime(l.createdAt).replace('hace ', '')}</span>}
                      </div>
                    </div>
                  );
                })}
                {items.length > shown.length && <div className="tiny muted" style={{ padding: '4px 6px' }}>+{items.length - shown.length} más en la lista de Leads</div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
