import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid, Cell } from 'recharts';
import { Target, Trophy, Clock, TrendingUp, Phone, CalendarDays } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { money, num, errText, useToast, EmptyState } from '../components/ui';

export default function MiRendimiento() {
  const { meta } = useAuth(); const toast = useToast();
  const [leads, setLeads] = useState([]); const [loading, setLoading] = useState(true);
  useEffect(() => { api.get('/leads?limit=200').then(r => setLeads(r.leads || [])).catch(e => toast.error(errText(e))).finally(() => setLoading(false)); }, [toast]);
  const stages = meta?.stages || [];
  const byStage = stages.map(s => ({ name: s.name, count: leads.filter(l => l.stage.id === s.id).length, color: s.color, kind: s.kind }));
  const open = leads.filter(l => l.stage.kind === 'open'); const won = leads.filter(l => l.stage.kind === 'won');
  const value = open.reduce((s, l) => s + (l.value || 0), 0);
  const stale = open.filter(l => !l.lastContactAt && l.staleHours >= 4).length;
  const max = Math.max(1, ...byStage.map(b => b.count));
  return (
    <div className="page-wrap">
      <div className="page-head"><div><h1 className="page-title">Mi rendimiento</h1><p className="page-sub">Tus números, sin compararte con nadie más. Se alimenta de la misma data de tus leads y tu actividad.</p></div></div>
      {loading ? <div className="skeleton" style={{ height: 300 }} /> : (
        <>
          <div className="kpi-grid five">
            <div className="kpi"><div className="lab">Mis leads</div><div className="val">{leads.length}</div><div className="delta neutral">en tu cartera</div></div>
            <div className="kpi"><div className="lab">Oportunidades abiertas</div><div className="val">{open.length}</div><div className="delta neutral">en proceso</div></div>
            <div className="kpi"><div className="lab">Ganados</div><div className="val">{won.length}</div><div className="delta neutral">cierres acumulados</div></div>
            <div className="kpi"><div className="lab">Valor del pipeline</div><div className="val">{money(value, true)}</div><div className="delta neutral">solo oportunidades abiertas</div></div>
            <div className="kpi"><div className="lab">Sin tocar +4 h</div><div className="val" style={{ color: stale ? '#B46100' : undefined }}>{stale}</div><div className="delta neutral">atiéndelos hoy</div></div>
          </div>
          <div className="grid-60">
            <div className="card chart-card">
              <div className="card-title"><span>Tus leads por etapa</span></div>
              <div className="chart-wrap" style={{ height: 270 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byStage} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5EDF0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#738794' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#738794' }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip cursor={{ fill: 'rgba(11,122,117,.05)' }} contentStyle={{ borderRadius: 10, border: '1px solid #DDE6EA', fontSize: 12 }} />
                    <Bar dataKey="count" name="Leads" radius={[7, 7, 0, 0]}>{byStage.map((b, i) => <Cell key={i} fill={b.color || '#0B7A75'} />)}</Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="card teal">
              <div className="card-title"><span><Trophy size={17} style={{ verticalAlign: '-3px', marginRight: 7 }} /> Cómo vas</span></div>
              <div className="stack" style={{ gap: 10 }}>
                {byStage.map(s => <div key={s.name}><div className="row between small" style={{ marginBottom: 4 }}><b>{s.name}</b><span>{s.count}</span></div><div className="hb-track"><div className="hb-fill" style={{ width: `${Math.round(s.count / max * 100)}%`, background: s.color }} /></div></div>)}
              </div>
              <div className="card soft mt16" style={{ boxShadow: 'none', padding: '11px 13px' }}><div className="small" style={{ color: '#365462' }}>💡 <b>Tip:</b> los leads con etiqueta <b>Vivir / Invertir</b> y presupuesto definido cierran más rápido. Confirma las etiquetas que la IA te sugiere.</div></div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
