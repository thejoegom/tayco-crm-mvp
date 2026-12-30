import React, { useEffect, useState, useCallback } from 'react';
import { Workflow, Clock, MessageCircle, CheckCircle2, ShieldCheck, UserCheck, Bell, Save, Sparkles, Timer } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { cx, errText, useToast } from '../components/ui';

export default function Automatizaciones() {
  const { meta, perms } = useAuth(); const toast = useToast();
  const [data, setData] = useState(null); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [dirty, setDirty] = useState(false);
  const load = useCallback(async () => { try { const r = await api.get('/automations'); setData(r.automations); } catch (e) { toast.error(errText(e)); } finally { setLoading(false); } }, [toast]);
  useEffect(() => { load(); }, [load]);
  const editable = perms.editAutomations;
  const update = (patch) => { setData(d => ({ ...d, ...patch })); setDirty(true); };
  const toggleStep = (id) => { if (!editable) return; update({ sequence: data.sequence.map(s => s.id === id ? { ...s, enabled: !s.enabled } : s) }); };
  const setRule = (k, v) => { if (!editable) return; update({ rules: { ...data.rules, [k]: v } }); };
  const save = async () => {
    setBusy(true);
    try { const r = await api.put('/automations', { automations: data }); setData(r.automations); setDirty(false); toast.success('Automatizaciones guardadas. Los cambios aplican a los nuevos leads.'); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };
  if (loading || !data) return <div className="page-wrap"><div className="skeleton" style={{ height: 260 }} /></div>;
  const r = data.rules;
  return (
    <div className="page-wrap">
      <div className="page-head">
        <div><h1 className="page-title">Automatizaciones</h1><p className="page-sub">La secuencia de seguimiento y las reglas de asignación que hoy funcionan en Tayco. En Fase 1 se configuran aquí (sin constructor visual); el flujo se corta en cuanto el lead responde.</p></div>
        {editable && <div className="page-actions"><button className="btn primary" onClick={save} disabled={busy || !dirty}><Save size={16} /> {busy ? 'Guardando…' : dirty ? 'Guardar cambios' : 'Sin cambios'}</button></div>}
      </div>

      <div className="grid-60">
        <div className="card">
          <div className="card-title"><span><Workflow size={17} style={{ verticalAlign: '-3px', marginRight: 7, color: '#0B7A75' }} /> Secuencia de seguimiento · nuevos leads</span><span className="chip teal sm">{data.sequence.filter(s => s.enabled).length} de {data.sequence.length} activos</span></div>
          <div className="stack" style={{ gap: 0 }}>
            {data.sequence.map((s, i) => (
              <div key={s.id} style={{ display: 'flex', gap: 14 }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 34, flexShrink: 0 }}>
                  <div style={{ width: 34, height: 34, borderRadius: 11, background: s.enabled ? '#0B7A75' : '#DCE6EA', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{i === 0 ? <MessageCircle size={17} /> : i === 1 ? <Sparkles size={17} /> : <Timer size={17} />}</div>
                  {i < data.sequence.length - 1 && <div style={{ width: 2, flex: 1, minHeight: 26, background: '#D7E4E8', margin: '4px 0' }} />}
                </div>
                <div className={cx('card', s.enabled ? '' : 'soft')} style={{ flex: 1, marginBottom: 12, padding: '13px 15px', opacity: s.enabled ? 1 : .75 }}>
                  <div className="row between wrap" style={{ gap: 8 }}>
                    <div><span className="pill-tag f1" style={{ marginRight: 8 }}>{s.timing}</span><b style={{ fontSize: 14 }}>{s.label}</b></div>
                    <label className="row" style={{ gap: 7, cursor: editable ? 'pointer' : 'default', fontSize: 12.5, fontWeight: 650, color: s.enabled ? '#0A5B56' : '#7D909C' }}>
                      <input type="checkbox" checked={s.enabled} onChange={() => toggleStep(s.id)} disabled={!editable} /> {s.enabled ? 'Activo' : 'Pausado'}
                    </label>
                  </div>
                  <p className="small muted" style={{ marginTop: 6 }}>{s.description}</p>
                  <div className="row wrap mt8" style={{ gap: 6 }}><span className="chip outline sm">WhatsApp · plantilla utility</span><span className="chip outline sm">Adjunta archivo de Biblioteca</span>{s.id === 't10' && <span className="chip amber sm">Se cancela si el lead responde</span>}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="card teal mt8" style={{ boxShadow: 'none', padding: '12px 14px' }}><div className="row" style={{ gap: 9, alignItems: 'flex-start' }}><CheckCircle2 size={18} color="#0B7A75" style={{ flexShrink: 0, marginTop: 1 }} /><div className="small" style={{ color: '#2D4C4A' }}><b>Regla de oro:</b> si el lead contesta en cualquier paso, la secuencia se cancela y se notifica al vendedor: “tienes 24 h para escribirle”. El brochure y los precios se envían siempre desde la Biblioteca, nunca se promete y se olvida.</div></div></div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-title"><span><UserCheck size={17} style={{ verticalAlign: '-3px', marginRight: 7, color: '#0B7A75' }} /> Reglas de asignación y seguimiento</span></div>
            <div className="stack" style={{ gap: 13 }}>
              <div className="field"><label>Modo de asignación (Tayco)</label><select className="select" value={r.assignMode} disabled={!editable} onChange={e => setRule('assignMode', e.target.value)}><option value="guardia_titular">Guardia titular · un vendedor por turno</option><option value="ruleta_tiempo">Ruleta por tiempo (otros clientes)</option><option value="manual">Manual</option></select><span className="help">Los turnos 00:00–14:29 y 14:30–23:59 se editan en Equipo → Guardias y ruleta.</span></div>
              <div className="field"><label>Asignar desde</label><select className="select" value={r.assignFrom} disabled={!editable} onChange={e => setRule('assignFrom', e.target.value)}><option value="primer_mensaje">Desde el primer mensaje (recomendado Tayco)</option><option value="hasta_que_reaccione">Hasta que el lead reaccione</option><option value="final_si_no_contesta">Al final si no contesta</option></select></div>
              <label className="row between card soft" style={{ padding: '10px 12px', boxShadow: 'none', cursor: editable ? 'pointer' : 'default' }}><span><b className="small">Cortar secuencia si el lead responde</b><div className="tiny muted">Se notifica al vendedor con ventana de 24 h</div></span><input type="checkbox" checked={!!r.stopOnReply} disabled={!editable} onChange={e => setRule('stopOnReply', e.target.checked)} /></label>
              <label className="row between card soft" style={{ padding: '10px 12px', boxShadow: 'none', cursor: editable ? 'pointer' : 'default' }}><span><b className="small">La IA responde y etiqueta</b><div className="tiny muted">Si se apaga, el lead espera al vendedor</div></span><input type="checkbox" checked={!!r.aiReplies} disabled={!editable} onChange={e => setRule('aiReplies', e.target.checked)} /></label>
              <div className="form-grid" style={{ gap: 10 }}>
                <div className="field"><label>Umbral de auto-etiqueta IA</label><input className="input" type="number" step="0.05" min="0.5" max="1" value={r.aiAutoTagThreshold} disabled={!editable} onChange={e => setRule('aiAutoTagThreshold', Number(e.target.value))} /></div>
                <div className="field"><label>Alerta “sin tocar” (horas)</label><input className="input" type="number" min="1" max="48" value={r.staleHours} disabled={!editable} onChange={e => setRule('staleHours', Number(e.target.value))} /></div>
              </div>
              <div className="field"><label>Notificar al vendedor por</label><div className="row wrap" style={{ gap: 7 }}>{[['whatsapp', 'WhatsApp'], ['inapp', 'In-app']].map(([k, lab]) => { const on = r.notifySeller.includes(k); return <button key={k} type="button" disabled={!editable} className={cx('fchip', on && 'on')} onClick={() => { const parts = new Set(r.notifySeller.split('+').filter(Boolean)); on ? parts.delete(k) : parts.add(k); setRule('notifySeller', [...parts].join('+') || 'inapp'); }}>{on ? <CheckCircle2 size={13} /> : <Bell size={13} />} {lab}</button>; })}</div></div>
            </div>
          </div>
          <div className="card amber">
            <div className="card-title" style={{ marginBottom: 6 }}><span><ShieldCheck size={17} style={{ verticalAlign: '-3px', marginRight: 7, color: '#8A5300' }} /> Qué se configura por backend en Fase 1</span></div>
            <p className="small" style={{ color: '#6F4A08' }}>Los textos exactos de las plantillas de WhatsApp se aprueban en Meta Business Manager y viven en Configuración → Integraciones. El constructor visual de recetas queda para Fase 2; hoy las reglas son estas y se aplican a todos los leads nuevos.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
