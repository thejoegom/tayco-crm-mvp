import React, { useEffect, useState, useCallback } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell, LineChart, Line, Legend, AreaChart, Area } from 'recharts';
import { Download, FileDown, RefreshCw, TrendingUp, TrendingDown, Sparkles, Bot, CircleDollarSign, Target, Clock, Users, Trophy, PhoneCall, MessageCircle, CalendarCheck, Mail, Send, ShieldCheck, Zap, ChevronRight } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { ChannelIcon, money, num, cx, errText, useToast, Avatar } from '../components/ui';

const TABS = [
  { id: 'marketing', label: 'Marketing', roles: ['admin', 'marketing', 'gerencia', 'direccion'] },
  { id: 'ventas', label: 'Ventas', roles: ['admin', 'marketing', 'gerencia', 'direccion'] },
  { id: 'direccion', label: 'Dirección', roles: ['admin', 'marketing', 'gerencia', 'direccion'] },
  { id: 'ia', label: 'IA & Seguimiento', short: 'IA', roles: ['admin', 'marketing', 'gerencia', 'direccion'] },
];
const CH_COLORS = { fb: '#1877F2', ig: '#D6249F', wa: '#25D366', ga: '#F4B860', web: '#64748B', manual: '#94A3B8', tt: '#101828', portal: '#7C3AED' };

function ChartTip({ active, payload, label, moneyKeys = [] }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div style={{ background: '#07252B', color: '#fff', padding: '8px 11px', borderRadius: 10, fontSize: 12, boxShadow: '0 12px 28px -14px rgba(0,0,0,.5)' }}>
      <div style={{ fontWeight: 700, marginBottom: 3 }}>{label}</div>
      {payload.map((p, i) => <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span style={{ width: 8, height: 8, borderRadius: 2, background: p.color || p.fill }} /><span style={{ opacity: .85 }}>{p.name}:</span><b>{moneyKeys.includes(p.dataKey) ? money(p.value) : num(p.value)}</b></div>)}
    </div>
  );
}
const delta = (v) => v === null || v === undefined ? null : v;

export default function Dashboards() {
  const { perms, refreshMeta, user } = useAuth(); const toast = useToast();
  const allowedTabs = TABS.filter(t => t.roles.includes(user.role));
  const [tab, setTab] = useState(allowedTabs[0]?.id || 'marketing');
  const [data, setData] = useState(null); const [loading, setLoading] = useState(true); const [nonce, setNonce] = useState(0);
  const [aiQ, setAiQ] = useState(''); const [aiA, setAiA] = useState(''); const [aiBusy, setAiBusy] = useState(false);
  const [channelFilter, setChannelFilter] = useState('all');

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get('/dashboard?tab=' + tab); setData(r.data); }
    catch (e) { toast.error(errText(e)); } finally { setLoading(false); }
  }, [tab, toast, nonce]);
  useEffect(() => { load(); }, [load]);

  const exportReport = async () => {
    if (tab === 'marketing' && data?.campaigns) {
      const rows = [['Campaña', 'Canal', 'Desarrollo', 'Presupuesto', 'Leads', 'CPL', 'Visitas', 'Ganados', 'Costo por ganado']];
      data.campaigns.forEach(c => rows.push([c.name, c.channel.name, c.development, c.budget, c.leads, c.cpl ?? '', c.visits, c.won, c.costPerWon ?? '']));
      const csv = '\uFEFF' + rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `tayco-dashboard-${tab}-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(url);
      toast.success('Reporte de campañas exportado.');
    } else if (perms.exportLeads) {
      try { await api.download('/export/leads.csv', `tayco-leads-${tab}.csv`); toast.success('Base de leads exportada en CSV.'); } catch (e) { toast.error(errText(e)); }
    } else toast.warn('Tu rol no tiene exportación.');
  };
  const askAi = async (e) => {
    e?.preventDefault(); if (!aiQ.trim()) return;
    setAiBusy(true); setAiA('');
    try { const r = await api.post('/ai/chat', { message: aiQ.trim() }); setAiA(r.content || r.error || 'Sin respuesta.'); }
    catch (err) { toast.error(errText(err)); } finally { setAiBusy(false); }
  };

  return (
    <div className="page-wrap">
      <div className="page-head">
        <div><h1 className="page-title">Dashboards</h1><p className="page-sub">Una sola definición de cada métrica para marketing, ventas y dirección. Filtros por mes, export en un clic y cero datos inventados: si falta un presupuesto se muestra “—”.</p></div>
        <div className="page-actions">
          <button className="btn ghost" onClick={() => setNonce(n => n + 1)}><RefreshCw size={15} /> Actualizar</button>
          <button className="btn ghost" onClick={() => window.print()}><FileDown size={15} /> PDF</button>
          <button className="btn primary" onClick={exportReport}><Download size={15} /> Exportar</button>
        </div>
      </div>

      <div className="tabs">{allowedTabs.map(t => <button key={t.id} className={cx('tab', tab === t.id && 'active')} onClick={() => { setTab(t.id); setData(null); }}><span className="hide-xs">{t.label}</span><span className="show-xs">{t.short || t.label}</span></button>)}</div>

      {loading || !data ? <div className="stack"><div className="kpi-grid">{[1,2,3,4,5,6].map(i => <div key={i} className="skeleton" style={{ height: 92 }} />)}</div><div className="grid-2"><div className="skeleton" style={{ height: 300 }} /><div className="skeleton" style={{ height: 300 }} /></div></div> : (
        <>
          {tab === 'marketing' && <Marketing data={data} channelFilter={channelFilter} setChannelFilter={setChannelFilter} />}
          {tab === 'ventas' && <Ventas data={data} />}
          {tab === 'direccion' && <Direccion data={data} />}
          {tab === 'ia' && <IA data={data} aiQ={aiQ} setAiQ={setAiQ} aiA={aiA} aiBusy={aiBusy} askAi={askAi} />}
        </>
      )}
    </div>
  );
}

function Kpi({ label, value, sub, tone }) {
  return <div className="kpi"><div className="lab">{label}</div><div className="val">{value}</div>{sub && <div className={cx('delta', tone)}>{sub}</div>}</div>;
}

function Marketing({ data, channelFilter, setChannelFilter }) {
  const k = data.kpis;
  const filteredChannels = data.byChannel.filter(c => channelFilter === 'all' || c.code === channelFilter);
  const totalLeadsCh = filteredChannels.reduce((s, c) => s + c.leads, 0) || 1;
  return (
    <>
      <div className="dash-filters">
        <span className="chip teal">▾ {data.monthLabel}</span>
        <span className="chip outline">El Condado</span>
        <button className={cx('fchip', channelFilter === 'all' && 'on')} onClick={() => setChannelFilter('all')}>Todos los canales</button>
        {data.byChannel.slice(0, 5).map(c => <button key={c.code} className={cx('fchip', channelFilter === c.code && 'on')} onClick={() => setChannelFilter(c.code)}><ChannelIcon code={c.iconKey} size="sm" /> {c.name}</button>)}
        <span className="small muted" style={{ marginLeft: 'auto' }}>Datos del mes en curso · demo con base de Tayco</span>
      </div>
      <div className="kpi-grid">
        <Kpi label="Leads nuevos" value={num(k.leads)} sub={k.leadsDelta !== null ? `${k.leadsDelta >= 0 ? '▲' : '▼'} ${Math.abs(k.leadsDelta)} % vs mes anterior` : 'sin comparativo'} tone={k.leadsDelta < 0 ? 'bad' : ''} />
        <Kpi label="Inversión" value={money(k.investment, true)} sub={k.fixedCosts ? `incluye ${money(k.fixedCosts, true)} fijos · pauta ${money(k.mediaSpend, true)}` : 'presupuesto del mes · solo pauta'} tone="neutral" />
        <Kpi label="CPL promedio" value={k.cpl ? money(k.cpl, true) : '—'} sub={k.cplDelta !== null ? `${k.cplDelta <= 0 ? '▼' : '▲'} ${Math.abs(k.cplDelta)} % vs mes anterior` : 'sin comparativo'} tone={k.cplDelta > 0 ? 'bad' : ''} />
        <Kpi label="Conversión a visita" value={`${k.visitRate} %`} sub="leads que llegan a Visita o más" tone="neutral" />
        <Kpi label="Ganados" value={num(k.won)} sub={`tasa de cierre ${k.conversion} %`} tone="neutral" />
        <Kpi label="1ª respuesta" value={k.firstResponseMin === null ? '—' : `${k.firstResponseMin} min`} sub="mediana · meta < 5 min" tone={k.firstResponseMin > 5 ? 'bad' : ''} />
      </div>

      <div className="grid-2 mb16">
        <div className="card chart-card">
          <div className="card-title"><span>Captación mensual de leads <small>· últimos 12 meses</small></span></div>
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthly} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5EDF0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#738794' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#738794' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={<ChartTip />} cursor={{ fill: 'rgba(11,122,117,.06)' }} />
                <Bar dataKey="leads" name="Leads" radius={[7, 7, 0, 0]} fill="#4FA39D">{data.monthly.map((m, i) => <Cell key={i} fill={i === data.monthly.length - 1 ? '#0B7A75' : '#CBE4E1'} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card chart-card">
          <div className="card-title"><span>Origen del lead <small>· canal primario (first touch)</small></span></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <div style={{ width: 190, height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.byChannel.map(c => ({ name: c.name, value: c.leads, code: c.code, iconKey: c.iconKey, color: c.color }))} dataKey="value" nameKey="name" innerRadius={54} outerRadius={84} paddingAngle={2} strokeWidth={0}>
                    {data.byChannel.map((c, i) => <Cell key={i} fill={CH_COLORS[c.iconKey] || c.color || '#94A3B8'} />)}
                  </Pie>
                  <Tooltip content={<ChartTip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="legend grow" style={{ minWidth: 170 }}>
              {data.byChannel.map(c => <span key={c.code}><ChannelIcon code={c.iconKey} size="sm" /> <span style={{ flex: 1 }}>{c.name}</span><b>{c.share}%</b><span className="muted" style={{ width: 34, textAlign: 'right' }}>{c.leads}</span></span>)}
              <div className="tiny muted mt8">Clic en los filtros superiores para acotar todo el tablero.</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid-3 mb16">
        <div className="card">
          <div className="card-title"><span>Embudo del mes</span></div>
          <div className="funnel">
            {[['Leads', data.funnel.leads, 100, '#0B7A75'], ['Contactados', data.funnel.contactados, Math.max(6, Math.round(data.funnel.contactados / (data.funnel.leads || 1) * 100)), '#2F948E'], ['Visitas', data.funnel.visitas, Math.max(5, Math.round(data.funnel.visitas / (data.funnel.leads || 1) * 100)), '#63B1AA'], ['Cotizaciones', data.funnel.cotizaciones, Math.max(4, Math.round(data.funnel.cotizaciones / (data.funnel.leads || 1) * 100)), '#9ACCC7'], ['Ganados', data.funnel.ganados, Math.max(3, Math.round(data.funnel.ganados / (data.funnel.leads || 1) * 100)), '#D7EBE8']].map(([label, val, pct, color]) => (
              <div key={label} className="funnel-row"><span>{label}</span><div style={{ background: '#EDF3F5', borderRadius: 7, height: 22 }}><div className="funnel-bar" style={{ width: `${pct}%`, background: color }} /></div><b>{val}</b></div>
            ))}
          </div>
          <div className="row wrap mt12" style={{ gap: 6 }}><span className="chip teal sm">Visita/lead {data.funnel.visitRate}%</span><span className="chip outline sm">Conversión global {data.funnel.conversion}%</span></div>
        </div>
        <div className="card">
          <div className="card-title"><span>Etiquetas como dimensión <small>· interés</small></span></div>
          <div className="hbar"><span className="hb-label">Vivir</span><div className="hb-track"><div className="hb-fill" style={{ width: `${data.interests.vivirPct}%` }} /></div><span className="hb-val">{data.interests.vivirPct}%</span></div>
          <div className="hbar"><span className="hb-label">Invertir</span><div className="hb-track"><div className="hb-fill" style={{ width: `${data.interests.invertirPct}%`, background: '#5BA8E8' }} /></div><span className="hb-val">{data.interests.invertirPct}%</span></div>
          <div className="divider" style={{ height: 1, background: '#E6EDF0', margin: '14px 0' }} />
          <div className="card-title" style={{ marginBottom: 8 }}><span>Presupuesto</span></div>
          {data.budgets.map(b => { const total = data.budgets.reduce((s, x) => s + x.count, 0) || 1; return <div key={b.label} className="hbar"><span className="hb-label">{b.label}</span><div className="hb-track"><div className="hb-fill" style={{ width: `${Math.round(b.count / total * 100)}%`, background: '#F4B860' }} /></div><span className="hb-val">{b.count}</span></div>; })}
          <div className="tiny muted">Cada etiqueta se puede usar como filtro o dimensión; exportable a Excel.</div>
        </div>
        <div className="card">
          <div className="card-title"><span>Inversión y CPL por canal</span></div>
          <div className="table-wrap">
            <table className="data" style={{ fontSize: 12.5 }}>
              <thead><tr><th>Canal</th><th className="r">Leads</th><th className="r">Inversión</th><th className="r">CPL</th></tr></thead>
              <tbody>
                {filteredChannels.map(c => (
                  <tr key={c.code} style={{ cursor: 'default' }}><td><div className="row" style={{ gap: 7 }}><ChannelIcon code={c.iconKey} size="sm" />{c.name}</div></td><td className="r">{c.leads}</td><td className="r">{c.investment ? money(c.investment, true) : '—'}</td><td className="r"><b>{c.cpl ? money(c.cpl, true) : '—'}</b></td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="tiny muted mt8">CPL por canal = pauta del canal ÷ leads atribuidos (sin gastos fijos). “—” = sin presupuesto asignado.</div>
        </div>
      </div>

      <div className="card flush">
        <div style={{ padding: '16px 18px 8px 18px' }} className="card-title"><span>Campañas activas <small>· presupuesto vs resultados del mes</small></span><span className="chip outline sm">{data.campaignsActive} activas · {data.sourcesActive} fuentes</span></div>
        <div className="table-wrap">
          <table className="data">
            <thead><tr><th>Campaña</th><th>Canal</th><th>Desarrollo</th><th className="r">Presupuesto</th><th className="r">Leads</th><th className="r">CPL</th><th className="r">Visitas</th><th className="r">Ganados</th><th className="r">Costo / ganado</th></tr></thead>
            <tbody>
              {data.campaigns.map(c => (
                <tr key={c.id} style={{ cursor: 'default' }}>
                  <td><b>{c.name}</b></td><td><div className="row" style={{ gap: 6 }}><ChannelIcon code={c.channel.iconKey} size="sm" /> {c.channel.name}</div></td><td>{c.development}</td>
                  <td className="r">{c.budget ? money(c.budget) : '—'}</td><td className="r">{c.leads}</td><td className="r">{c.cpl ? money(c.cpl) : '—'}</td><td className="r">{c.visits}</td><td className="r">{c.won}</td><td className="r"><b>{c.costPerWon ? money(c.costPerWon) : '—'}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ padding: '10px 18px 16px 18px' }} className="tiny muted">CPL y costo por ganado por campaña = presupuesto de la campaña ÷ resultado (sin gastos fijos). Últimos 90 días: {data.duplicates.last90} leads · {data.duplicates.merged} toques duplicados fusionados. Los presupuestos y gastos fijos se administran en Campañas.</div>
      </div>
    </>
  );
}

function Ventas({ data }) {
  const openPipeline = data.pipeline.filter(p => p.kind === 'open');
  const maxCount = Math.max(1, ...data.pipeline.map(p => p.count));
  const actIcons = { call: PhoneCall, whatsapp: MessageCircle, email: Mail, visit: CalendarCheck };
  const actLabels = { call: 'Llamadas', whatsapp: 'WhatsApp', email: 'Correos', visit: 'Visitas' };
  return (
    <>
      <div className="kpi-grid five">
        <Kpi label="Pipeline abierto" value={money(data.forecast.pipelineValue, true)} sub={`${openPipeline.reduce((s, p) => s + p.count, 0)} oportunidades abiertas`} tone="neutral" />
        <Kpi label="Ventas ganadas" value={money(data.forecast.wonValue, true)} sub="valor acumulado de ganados" tone="neutral" />
        <Kpi label="Conversión global" value={`${data.forecast.conversion} %`} sub="ganados ÷ leads históricos" tone="neutral" />
        <Kpi label="Leads sin tocar" value={num(data.staleTotal)} sub="abiertos sin contacto +4 h" tone={data.staleTotal > 0 ? 'bad' : ''} />
        <Kpi label="Sin asignar" value={num(data.leadsSinAsignar)} sub="cola de guardia / IA" tone={data.leadsSinAsignar > 0 ? 'bad' : ''} />
      </div>
      <div className="grid-60 mb16">
        <div className="card">
          <div className="card-title"><span>Pipeline por etapa</span><span className="small muted">valor estimado</span></div>
          <div className="stack" style={{ gap: 12 }}>
            {data.pipeline.map(p => (
              <div key={p.id}>
                <div className="row between" style={{ fontSize: 12.5, marginBottom: 4 }}><span className="row" style={{ gap: 7 }}><i className="kb-dot" style={{ background: p.color, width: 9, height: 9, borderRadius: '50%', display: 'inline-block' }} /><b>{p.name}</b> <span className="muted">({p.count})</span></span><b>{money(p.value, true)}</b></div>
                <div style={{ height: 12, borderRadius: 8, background: '#EDF3F5', overflow: 'hidden' }}><div style={{ width: `${Math.max(4, p.count / maxCount * 100)}%`, height: '100%', borderRadius: 8, background: p.color }} /></div>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="card-title"><span>Actividad comercial <small>· últimos 30 días</small></span></div>
          <div className="grid-2" style={{ gap: 10 }}>
            {Object.keys(actLabels).map(k => { const Icon = actIcons[k]; return (
              <div key={k} className="card soft" style={{ padding: '12px 13px', boxShadow: 'none' }}>
                <div className="row" style={{ gap: 8 }}><span style={{ width: 32, height: 32, borderRadius: 9, background: '#E4F4F1', color: '#0B7A75', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Icon size={16} /></span><div><div className="tiny muted" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.05em' }}>{actLabels[k]}</div><b style={{ fontSize: 20 }}>{data.activities[k] || 0}</b></div></div>
              </div>
            ); })}
          </div>
          <div className="mt12 card amber" style={{ padding: '11px 13px', boxShadow: 'none' }}><b className="small">Forecast vs venta real</b><p className="small muted" style={{ marginTop: 3 }}>Pipeline abierto {money(data.forecast.pipelineValue, true)} · Ganado {money(data.forecast.wonValue, true)}. El forecast ponderado por etapa se activa cuando el equipo llene probabilidad y fecha de cierre.</p></div>
        </div>
      </div>
      <div className="grid-60">
        <div className="card flush">
          <div style={{ padding: '16px 18px 8px 18px' }} className="card-title"><span>Desempeño por vendedor</span></div>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Vendedor</th><th className="r">Leads</th><th className="r">Abiertos</th><th className="r">Visitas</th><th className="r">Ganados</th><th className="r">Conversión</th><th className="r">Sin tocar</th><th className="r">Actividad 30 d</th></tr></thead>
              <tbody>
                {data.sellers.map(s => (
                  <tr key={s.id} style={{ cursor: 'default' }}>
                    <td><div className="row" style={{ gap: 8 }}><Avatar name={s.name} /><b>{s.name}</b></div></td>
                    <td className="r">{s.leads}</td><td className="r">{s.open}</td><td className="r">{s.visits}</td><td className="r">{s.won}</td><td className="r"><span className="chip teal sm">{s.conversion}%</span></td><td className="r">{s.stale > 0 ? <span className="chip amber sm">{s.stale}</span> : '0'}</td><td className="r">{s.activities}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card">
          <div className="card-title"><span>Motivos de pérdida</span></div>
          {data.lostReasons.map((r, i) => { const max = Math.max(1, ...data.lostReasons.map(x => x.c)); return <div key={r.reason} className="hbar"><span className="hb-label">{r.reason}</span><div className="hb-track"><div className="hb-fill" style={{ width: `${Math.round(r.c / max * 100)}%`, background: '#D08A7F' }} /></div><span className="hb-val">{r.c}</span></div>; })}
          <div className="tiny muted mt12">El motivo es obligatorio al mover un lead a Perdido. Así marketing sabe si el problema es precio, ubicación o seguimiento.</div>
        </div>
      </div>
    </>
  );
}

function Direccion({ data }) {
  const k = data.kpis;
  return (
    <>
      <div className="kpi-grid five">
        <Kpi label="Leads históricos" value={num(k.leads)} sub={`${k.monthLeads} este mes (${k.monthDelta >= 0 ? '+' : ''}${k.monthDelta}%)`} />
        <Kpi label="Conversión global" value={`${k.conversion} %`} sub="ganados ÷ leads" tone="neutral" />
        <Kpi label="Ganados" value={num(k.won)} sub="histórico acumulado" tone="neutral" />
        <Kpi label="Valor del pipeline" value={money(k.pipelineValue, true)} sub="oportunidades abiertas" tone="neutral" />
        <Kpi label="Desarrollos activos" value={num(k.activeDevelopments)} sub="El Condado y Fase 4" tone="neutral" />
      </div>
      <div className="grid-60 mb16">
        <div className="card chart-card">
          <div className="card-title"><span>Tendencia 12 meses <small>· leads y ganados</small></span></div>
          <div className="chart-wrap" style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.trend} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5EDF0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#738794' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#738794' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={<ChartTip />} cursor={{ fill: 'rgba(11,122,117,.05)' }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="leads" name="Leads" fill="#CFE4E1" radius={[6, 6, 0, 0]} />
                <Bar dataKey="won" name="Ganados" fill="#0B7A75" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card">
          <div className="card-title"><span>Top 5 vendedores <small>· por cierres</small></span><Trophy size={17} color="#C2740A" /></div>
          <div className="stack" style={{ gap: 9 }}>
            {data.top5.map((s, i) => (
              <div key={s.id} className="row" style={{ gap: 10, padding: '8px 10px', borderRadius: 12, background: i === 0 ? '#F4FBF9' : '#FAFCFC', border: '1px solid #E5EEF1' }}>
                <span style={{ width: 24, fontWeight: 800, color: i === 0 ? '#0B7A75' : '#8295A1' }}>{i + 1}</span><Avatar name={s.name} /><div className="grow"><b style={{ fontSize: 13 }}>{s.name}</b><div className="tiny muted">{s.won} ganados · {s.visits} visitas</div></div><span className="chip teal sm">{s.conversion}%</span>
              </div>
            ))}
          </div>
          <div className="card soft mt12" style={{ boxShadow: 'none', padding: '11px 13px' }}><b className="small">Resumen ejecutivo</b><div className="row wrap mt8" style={{ gap: 6 }}><span className="chip outline sm">Leads nuevos: {data.executive.newLeads}</span><span className="chip outline sm">Perdidos: {data.executive.lost}</span><span className="chip outline sm">Pipeline activo: {data.executive.activePipeline}</span><span className="chip teal sm">Conversión: {data.executive.conversion}%</span></div></div>
        </div>
      </div>
      <div className="card teal">
        <div className="card-title"><span><Sparkles size={17} style={{ verticalAlign: '-3px', marginRight: 7 }} /> Preguntar a los datos <span className="pill-tag f2" style={{ marginLeft: 6 }}>FASE 2</span></span><span className="small muted">puerto listo · se activa con OpenRouter</span></div>
        <p className="small muted">La dirección podrá preguntar en lenguaje natural sobre el dataset agregado. En el MVP las métricas ya están gobernadas y disponibles en los otros tres tableros; el chat queda listo como conector sin costo en modo demo.</p>
      </div>
    </>
  );
}

function IA({ data, aiQ, setAiQ, aiA, aiBusy, askAi }) {
  const c = data.cost;
  return (
    <>
      <div className="kpi-grid four">
        <Kpi label="Conversaciones activas (24 h)" value={num(data.activeConvos)} sub={`${data.aiActiveLeads} leads con IA activa`} tone="neutral" />
        <Kpi label="Respuestas IA este mes" value={num(data.aiRepliedMonth)} sub={`${num(data.aiOutMonth)} mensajes salientes de IA`} tone="neutral" />
        <Kpi label="Brochure / archivos enviados" value={num(Math.max(data.brochureSendsMonth, 0))} sub="meta: 100 % cuando lo piden" tone="neutral" />
        <Kpi label="Etiquetas IA aceptadas" value={data.tags.acceptance === null ? '—' : `${data.tags.acceptance} %`} sub={`${data.tags.confirmed} confirmadas · ${data.tags.pending} pendientes`} tone="neutral" />
      </div>
      <div className="grid-60 mb16">
        <div className="card">
          <div className="card-title"><span><CircleDollarSign size={17} style={{ verticalAlign: '-3px', marginRight: 7 }} /> Costo de créditos IA del mes <span className="pill-tag demo" style={{ marginLeft: 6 }}>estimado</span></span><span className="small muted">{c.demo ? 'modo demo · sin consumo real' : 'OpenRouter conectado'}</span></div>
          <div className="row wrap" style={{ gap: 18, alignItems: 'flex-end' }}>
            <div><div className="tiny muted" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>Costo estimado</div><div style={{ fontSize: 34, fontWeight: 800, letterSpacing: '-.03em', color: 'var(--ink)', lineHeight: 1.1 }}>${c.estimatedUsd} <span style={{ fontSize: 15, color: 'var(--muted)', fontWeight: 700 }}>USD</span></div><div className="small muted">≈ {money(c.mxn, true)} MXN · ${c.perLead} USD por lead activo</div></div>
            <div className="grow" style={{ minWidth: 200 }}>
              <div className="row between small" style={{ marginBottom: 5 }}><span className="muted">Presupuesto mensual</span><b>${c.budgetUsd} USD · {c.pctBudget}% usado</b></div>
              <div className="hb-track" style={{ height: 11 }}><div className="hb-fill" style={{ width: `${Math.min(100, Math.max(2, c.pctBudget))}%` }} /></div>
              <div className="tiny muted mt8">Tokens estimados del mes: {num(c.tokensIn)} entrada · {num(c.tokensOut)} salida.</div>
            </div>
          </div>
          <div className="grid-3 mt16" style={{ gap: 10 }}>
            <div className="card soft" style={{ boxShadow: 'none', padding: '11px 13px' }}><div className="tiny muted">Modelo económico</div><b className="small">FAQ, saludo, brochure, etiquetas</b></div>
            <div className="card soft" style={{ boxShadow: 'none', padding: '11px 13px' }}><div className="tiny muted">Modelo premium (≤ 10 %)</div><b className="small">Resúmenes largos y casos dudosos</b></div>
            <div className="card soft" style={{ boxShadow: 'none', padding: '11px 13px' }}><div className="tiny muted">Kill switch</div><b className="small">Al 100 % del presupuesto: solo flujo humano</b></div>
          </div>
        </div>
        <div className="card">
          <div className="card-title"><span>Calidad de etiquetado IA</span></div>
          <div className="hbar"><span className="hb-label">Aceptadas</span><div className="hb-track"><div className="hb-fill" style={{ width: `${data.tags.acceptance ?? 0}%`, background: '#6D4AD8' }} /></div><span className="hb-val">{data.tags.confirmed}</span></div>
          <div className="hbar"><span className="hb-label">Pendientes</span><div className="hb-track"><div className="hb-fill" style={{ width: `${100 - (data.tags.acceptance ?? 0)}%`, background: '#F4B860' }} /></div><span className="hb-val">{data.tags.pending}</span></div>
          <div className="divider" style={{ height: 1, background: '#E6EDF0', margin: '12px 0' }} />
          <div className="row between small"><span className="muted">Handoffs a humano este mes</span><b>{data.handoffs}</b></div>
          <div className="row between small mt8"><span className="muted">Ganados con IA en el hilo</span><b>{data.wonWithAI}</b></div>
          <div className="tiny muted mt12">Cada sugerencia guarda confianza y quién la confirmó; si la aceptación baja de 85 %, se revisa el prompt o el catálogo.</div>
        </div>
      </div>
      <div className="card violet">
        <div className="card-title"><span><Bot size={17} style={{ verticalAlign: '-3px', marginRight: 7 }} /> Preguntar al asistente</span><span className="small muted">{c.demo ? 'respuesta demo local · sin costo' : 'OpenRouter conectado'}</span></div>
        <form className="row wrap" onSubmit={askAi} style={{ gap: 8 }}>
          <input className="input grow" style={{ minWidth: 220 }} placeholder="Ej. ¿Cuántos leads de Facebook llegaron este mes y cuántos son para invertir?" value={aiQ} onChange={e => setAiQ(e.target.value)} />
          <button className="btn violet" type="submit" disabled={aiBusy}><Sparkles size={15} /> {aiBusy ? 'Pensando…' : 'Preguntar'}</button>
        </form>
        {aiA && <div className="ai-answer mt12">{aiA}</div>}
      </div>
    </>
  );
}
