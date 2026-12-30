import React, { useEffect, useState, useCallback } from 'react';
import { Megaphone, Plus, Pencil, TrendingUp, CircleDollarSign, Users, Power, Save, Trash2, Wallet } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Modal, ChannelIcon, money, num, cx, errText, useToast, EmptyState } from '../components/ui';

export default function Campanas() {
  const { meta, perms, user } = useAuth(); const toast = useToast();
  const [items, setItems] = useState([]); const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null); const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: '', channel_id: '', development_id: '', monthly_budget: '', type: 'formulario', active: true });
  const [costs, setCosts] = useState([]); const [newCost, setNewCost] = useState({ concept: '', amount: '' }); const [savingCosts, setSavingCosts] = useState(false);
  const canEditCosts = ['admin', 'marketing'].includes(user?.role) || !!perms.editCampaigns;

  const load = useCallback(async () => { try { const r = await api.get('/campaigns'); setItems(r.campaigns || []); } catch (e) { toast.error(errText(e)); } finally { setLoading(false); } }, [toast]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { let alive = true; api.get('/marketing-costs').then(r => { if (alive) setCosts(r.costs || []); }).catch(e => { if (alive) toast.error(errText(e)); }); return () => { alive = false; }; }, []);

  const addCost = () => {
    const concept = newCost.concept.trim(); const amount = Number(newCost.amount);
    if (!concept) { toast.warn('Escribe el concepto del gasto fijo.'); return; }
    if (!(amount > 0)) { toast.warn('Escribe un monto mayor a 0.'); return; }
    setCosts(c => [...c, { concept, amount: Math.round(amount) }]); setNewCost({ concept: '', amount: '' });
  };
  const removeCost = (idx) => setCosts(c => c.filter((_, i) => i !== idx));
  const saveCosts = async () => {
    if (!canEditCosts) { toast.warn('Solo admin o marketing editan los gastos fijos.'); return; }
    setSavingCosts(true);
    try {
      const clean = costs.filter(c => String(c.concept || '').trim() && Number(c.amount) >= 0).map(c => ({ concept: String(c.concept).trim(), amount: Number(c.amount) || 0 }));
      const r = await api.put('/marketing-costs', { costs: clean });
      setCosts(r.costs || clean); toast.success('Gastos fijos guardados. Ya suman al CPL y a la inversión total.');
    } catch (e) { toast.error(errText(e)); } finally { setSavingCosts(false); }
  };
  const channels = meta?.channels || []; const devs = meta?.developments || [];

  const openNew = () => { setForm({ name: '', channel_id: channels.find(c => c.code === 'facebook')?.id || channels[0]?.id || '', development_id: devs[0]?.id || '', monthly_budget: '', type: 'formulario', active: true }); setModal('new'); };
  const openEdit = (c) => { setForm({ name: c.name, channel_id: c.channel.id, development_id: c.developmentId || devs[0]?.id || '', monthly_budget: c.monthlyBudget, type: c.type || 'formulario', active: c.active }); setModal(c); };
  const save = async (e) => {
    e.preventDefault(); if (!form.name.trim() || !form.channel_id) { toast.warn('Nombre y canal son obligatorios.'); return; }
    setBusy(true);
    try {
      const payload = { name: form.name.trim(), channel_id: Number(form.channel_id), development_id: Number(form.development_id) || 1, monthly_budget: Number(form.monthly_budget) || 0, type: form.type, active: !!form.active };
      if (modal === 'new') await api.post('/campaigns', payload); else await api.patch('/campaigns/' + modal.id, payload);
      toast.success(modal === 'new' ? 'Campaña creada con su presupuesto del mes.' : 'Campaña actualizada.');
      setModal(null); load();
    } catch (err) { toast.error(errText(err)); } finally { setBusy(false); }
  };
  const toggle = async (c) => {
    if (!perms.editCampaigns) { toast.warn('Tu rol no edita campañas.'); return; }
    try { await api.patch('/campaigns/' + c.id, { active: !c.active }); toast.success(c.active ? 'Campaña pausada.' : 'Campaña activada.'); load(); } catch (e) { toast.error(errText(e)); }
  };

  const activeCount = items.filter(c => c.active).length;
  const budgetTotal = items.filter(c => c.active).reduce((s, c) => s + (c.budgetMonth || 0), 0);
  const leadsMonth = items.reduce((s, c) => s + c.leadsMonth, 0);
  const fixedTotal = costs.reduce((s, c) => s + (Number(c.amount) || 0), 0);
  const totalInvestment = budgetTotal + fixedTotal;
  const cpl = leadsMonth && totalInvestment ? Math.round(totalInvestment / leadsMonth) : null;

  return (
    <div className="page-wrap">
      <div className="page-head">
        <div><h1 className="page-title">Campañas</h1><p className="page-sub">Cada campaña tiene canal (icono), desarrollo y presupuesto mensual. De ahí sale el CPL real y la atribución de leads sin preguntarle al vendedor “¿de dónde vienes?”.</p></div>
        {perms.editCampaigns && <div className="page-actions"><button className="btn primary" onClick={openNew}><Plus size={16} /> Nueva campaña</button></div>}
      </div>
      <div className="kpi-grid five">
        <div className="kpi"><div className="lab">Inversión total del mes</div><div className="val">{money(totalInvestment, true)}</div><div className="delta neutral">pauta {money(budgetTotal, true)} + fijos {money(fixedTotal, true)}</div></div>
        <div className="kpi"><div className="lab">Presupuesto en pauta</div><div className="val">{money(budgetTotal, true)}</div><div className="delta neutral">{activeCount} de {items.length} campañas activas</div></div>
        <div className="kpi"><div className="lab">Gastos fijos</div><div className="val">{money(fixedTotal, true)}</div><div className="delta neutral">{costs.length} concepto{costs.length === 1 ? '' : 's'} mensual{costs.length === 1 ? '' : 'es'}</div></div>
        <div className="kpi"><div className="lab">Leads del mes</div><div className="val">{num(leadsMonth)}</div><div className="delta neutral">atribuidos a campañas</div></div>
        <div className="kpi"><div className="lab">CPL promedio</div><div className="val">{cpl ? money(cpl, true) : '—'}</div><div className="delta neutral">(pauta + fijos) ÷ leads del mes</div></div>
      </div>
      <p className="tiny muted" style={{ marginTop: -8, marginBottom: 14 }}>CPL por campaña = presupuesto de la campaña ÷ leads del mes (solo pauta). Los gastos fijos se suman en la inversión total y el CPL promedio.</p>

      <div className="card mb16">
        <div className="card-title">
          <span><Wallet size={17} style={{ verticalAlign: '-3px', marginRight: 7, color: 'var(--teal)' }} /> Gastos fijos de marketing <small>· agencia, CRM, community manager, fotógrafo y similares</small></span>
          <span className="chip teal sm">Total mensual: {money(fixedTotal)}</span>
        </div>
        {costs.length === 0 ? <p className="small muted">Aún no hay gastos fijos capturados. Suman al costo real por lead y a la inversión total del mes.</p> : (
          <div className="stack" style={{ gap: 6 }}>
            {costs.map((c, i) => (
              <div key={i} className="row between" style={{ gap: 8, padding: '7px 10px', border: '1px solid var(--line-2)', borderRadius: 10, background: 'var(--soft)' }}>
                <span className="small"><b>{c.concept}</b></span>
                <div className="row" style={{ gap: 8 }}>
                  {canEditCosts ? (
                    <input className="input cost-amount" type="number" min="0" step="100" value={c.amount} onChange={e => { const v = e.target.value; setCosts(list => list.map((x, j) => j === i ? { ...x, amount: v } : x)); }} aria-label={`Monto de ${c.concept}`} />
                  ) : <b className="small">{money(c.amount)}</b>}
                  {canEditCosts && <button className="icon-btn cost-del" title={`Eliminar ${c.concept}`} onClick={() => removeCost(i)}><Trash2 size={15} /></button>}
                </div>
              </div>
            ))}
          </div>
        )}
        {canEditCosts ? (
          <div className="row wrap mt12" style={{ gap: 8, alignItems: 'flex-end' }}>
            <div className="field grow" style={{ minWidth: 170 }}><label>Concepto</label><input className="input" value={newCost.concept} onChange={e => setNewCost(n => ({ ...n, concept: e.target.value }))} placeholder="Ej. Agencia de marketing" /></div>
            <div className="field" style={{ width: 140 }}><label>Monto mensual (MXN)</label><input className="input" type="number" min="0" step="100" value={newCost.amount} onChange={e => setNewCost(n => ({ ...n, amount: e.target.value }))} placeholder="15000" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCost(); } }} /></div>
            <button type="button" className="btn soft" onClick={addCost}><Plus size={15} /> Agregar</button>
            <button type="button" className="btn primary" onClick={saveCosts} disabled={savingCosts}><Save size={15} /> {savingCosts ? 'Guardando…' : 'Guardar gastos fijos'}</button>
          </div>
        ) : <p className="tiny muted mt12">Solo lectura · admin o marketing edita los gastos fijos.</p>}
        <p className="tiny muted mt12">El CPL por canal y por campaña sigue calculándose solo con la pauta de cada canal/campaña; los gastos fijos se suman a la inversión total y al CPL promedio del mes.</p>
      </div>
      {loading ? <div className="stack">{[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: 84 }} />)}</div> : items.length === 0 ? <div className="card"><EmptyState icon={<Megaphone size={24} />} title="Sin campañas" text="Crea la primera campaña para empezar a medir CPL." /></div> : (
        <div className="grid-2">
          {items.map(c => (
            <div key={c.id} className={cx('card', c.active ? '' : 'soft')} style={{ opacity: c.active ? 1 : .8 }}>
              <div className="row top between" style={{ gap: 10 }}>
                <div className="row top" style={{ gap: 11 }}>
                  <span style={{ width: 42, height: 42, borderRadius: 12, background: '#F1F6F8', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><ChannelIcon code={c.channel.iconKey} size="lg" /></span>
                  <div><b style={{ fontSize: 15.5, color: 'var(--ink)' }}>{c.name}</b><div className="small muted" style={{ marginTop: 3 }}>{c.channel.name} · {c.development || 'General'} · {c.type?.replace(/_/g, ' ')}</div></div>
                </div>
                <span className={cx('chip', c.active ? 'green' : 'outline')}>{c.active ? 'Activa' : 'Pausada'}</span>
              </div>
              <div className="grid-4 mt16" style={{ gap: 9 }}>
                <div className="card soft" style={{ padding: '9px 11px', boxShadow: 'none' }}><div className="tiny muted">Presupuesto / mes</div><b style={{ fontSize: 15 }}>{money(c.monthlyBudget)}</b></div>
                <div className="card soft" style={{ padding: '9px 11px', boxShadow: 'none' }}><div className="tiny muted">Leads del mes</div><b style={{ fontSize: 15 }}>{c.leadsMonth}</b></div>
                <div className="card soft" style={{ padding: '9px 11px', boxShadow: 'none' }}><div className="tiny muted">CPL</div><b style={{ fontSize: 15 }}>{c.cpl ? money(c.cpl) : '—'}</b></div>
                <div className="card soft" style={{ padding: '9px 11px', boxShadow: 'none' }}><div className="tiny muted">Leads totales</div><b style={{ fontSize: 15 }}>{c.leadsTotal}</b></div>
              </div>
              {perms.editCampaigns && <div className="row mt16" style={{ gap: 7 }}><button className="btn ghost sm" onClick={() => openEdit(c)}><Pencil size={14} /> Editar</button><button className="btn soft sm" onClick={() => toggle(c)}><Power size={14} /> {c.active ? 'Pausar' : 'Activar'}</button></div>}
            </div>
          ))}
        </div>
      )}
      <p className="tiny muted mt16">Canales listos en el catálogo: Facebook, Instagram, WhatsApp, Google Ads, Web, Manual, TikTok y portales. Para conectar anuncios en vivo ve a Configuración → Integraciones.</p>

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal === 'new' ? 'Nueva campaña' : 'Editar campaña'} sub="Alta en menos de 5 campos: nombre, canal, desarrollo, presupuesto y estado." narrow
        footer={<><button className="btn ghost" onClick={() => setModal(null)}>Cancelar</button><button className="btn primary" type="submit" form="camp-form" disabled={busy}>{busy ? 'Guardando…' : 'Guardar campaña'}</button></>}>
        <form id="camp-form" className="form-grid" onSubmit={save}>
          <div className="field full"><label>Nombre *</label><input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Ej. Formulario 2611 · FB" /></div>
          <div className="field"><label>Canal *</label><select className="select" value={form.channel_id} onChange={e => setForm(f => ({ ...f, channel_id: e.target.value }))}>{channels.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div className="field"><label>Desarrollo</label><select className="select" value={form.development_id} onChange={e => setForm(f => ({ ...f, development_id: e.target.value }))}>{devs.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
          <div className="field"><label>Presupuesto mensual (MXN)</label><input className="input" type="number" min="0" step="500" value={form.monthly_budget} onChange={e => setForm(f => ({ ...f, monthly_budget: e.target.value }))} placeholder="40000" /></div>
          <div className="field"><label>Tipo de captación</label><select className="select" value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>{['formulario', 'click_to_whatsapp', 'busqueda', 'impreso', 'manual', 'mensajes_libres'].map(t => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}</select></div>
          <div className="field full"><label className="row" style={{ gap: 8, cursor: 'pointer' }}><input type="checkbox" checked={form.active} onChange={e => setForm(f => ({ ...f, active: e.target.checked }))} /> Campaña activa</label></div>
        </form>
      </Modal>
    </div>
  );
}
