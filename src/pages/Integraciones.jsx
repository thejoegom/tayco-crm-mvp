import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Plug, KeyRound, Link2, ShieldCheck, CheckCircle2, AlertCircle, Copy, ExternalLink, Bot, Mail, Phone, Code2, RefreshCw, Trash2, Save, Globe, Lock, Info, History, Smartphone, Palette } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { ChannelIcon, Modal, cx, errText, useToast, relTime, dateTime } from '../components/ui';

const STATUS = {
  connected: { label: 'Conectado', cls: 'green' }, configured: { label: 'Configurado', cls: 'teal' }, oauth_ready: { label: 'Listo para OAuth', cls: 'blue' },
  demo: { label: 'Modo demo', cls: 'amber' }, incomplete: { label: 'Incompleto', cls: 'amber' }, not_connected: { label: 'Sin configurar', cls: 'outline' },
};
const CATS = ['Todas', 'Captación', 'Mensajería', 'Telefonía', 'Inteligencia artificial', 'Notificaciones', 'Identidad', 'Integraciones'];

function ProviderIcon({ p }) {
  const icon = p.icon || '';
  if (['fb', 'ig', 'wa', 'ga', 'tt', 'portal'].includes(icon)) return <ChannelIcon code={icon} size="lg" />;
  if (p.provider === 'twilio') return <Phone size={21} color="#B42318" />;
  if (p.provider === 'openrouter') return <Bot size={21} color="#6D4AD8" />;
  if (p.provider === 'email') return <Mail size={21} color="#0B7A75" />;
  if (p.provider === 'webhooks') return <Code2 size={21} color="#0B7A75" />;
  if (p.provider === 'google_oauth') return <span style={{ fontWeight: 900, color: '#1A73E8', fontSize: 20 }}>G</span>;
  return <Plug size={21} color="#0B7A75" />;
}

export default function Integraciones() {
  const toast = useToast();
  const [tab, setTab] = useState('general'); // general | integraciones
  const [data, setData] = useState(null); const [logs, setLogs] = useState([]); const [loading, setLoading] = useState(true);
  const [cat, setCat] = useState('Todas'); const [active, setActive] = useState(null); // provider object
  const [form, setForm] = useState({}); const [busy, setBusy] = useState(''); const [testResult, setTestResult] = useState(null); const [oauthMsg, setOauthMsg] = useState(null);

  const load = useCallback(async () => {
    try { const r = await api.get('/integrations'); setData(r); } catch (e) { toast.error(errText(e)); } finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { load(); api.get('/audit').then(r => setLogs(r.logs || [])).catch(() => {}); }, [load]);

  const list = data?.integrations || [];
  const filtered = useMemo(() => list.filter(p => cat === 'Todas' || p.category === cat), [list, cat]);
  const counts = { total: list.length, ready: list.filter(p => ['connected', 'configured', 'oauth_ready'].includes(p.effectiveStatus)).length, oauth: list.filter(p => p.oauthEnvConfigured).length, demo: list.filter(p => p.effectiveStatus === 'demo').length };

  const openConfig = (p) => {
    setActive(p); setTestResult(null); setOauthMsg(null);
    const f = {}; (p.fields || []).forEach(fd => { f[fd.key] = p.config?.[fd.key] !== undefined ? p.config[fd.key] : ''; }); setForm(f);
  };
  const setF = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const close = () => { setActive(null); setForm({}); setTestResult(null); setOauthMsg(null); };

  const save = async (andTest = false) => {
    if (!active) return; setBusy('save'); setTestResult(null);
    try {
      const r = await api.put('/integrations/' + active.provider, { config: form });
      toast.success('Credenciales guardadas y cifradas con AES-256-GCM.');
      await load();
      setActive(r.integration);
      const nf = {}; (r.integration.fields || []).forEach(fd => { nf[fd.key] = r.integration.config?.[fd.key] !== undefined ? r.integration.config[fd.key] : ''; }); setForm(nf);
      if (andTest) await test(r.integration);
    } catch (e) { toast.error(errText(e)); } finally { setBusy(''); }
  };
  const test = async (prov) => {
    setBusy('test'); setTestResult(null);
    try { const r = await api.post(`/integrations/${prov.provider}/test`, {}); setTestResult(r); if (r.ok) toast.success(r.mode === 'demo' ? 'Prueba demo correcta.' : 'Conexión verificada.'); else toast.warn('La prueba devolvió un error. Revisa el detalle.'); }
    catch (e) { setTestResult({ ok: false, message: errText(e) }); toast.error(errText(e)); } finally { setBusy(''); }
  };
  const disconnect = async () => {
    if (!active || !window.confirm(`¿Desconectar ${active.name}? Se borrarán sus credenciales guardadas.`)) return;
    setBusy('disconnect');
    try { await api.delete('/integrations/' + active.provider); toast.success('Integración desconectada.'); await load(); close(); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(''); }
  };
  const oauthStart = async () => {
    if (!active) return; setBusy('oauth'); setOauthMsg(null);
    try { const r = await api.get(`/oauth/${active.provider}/start`); if (r?.url) { window.location.href = r.url; } }
    catch (e) { setOauthMsg({ missing: e.data?.missing || [], message: e.message }); toast.warn(e.message); } finally { setBusy(''); }
  };
  const copy = async (text, msg = 'Copiado.') => { try { await navigator.clipboard.writeText(text); toast.success(msg); } catch { toast.error('No se pudo copiar.'); } };

  return (
    <div className="page-wrap">
      <div className="page-head">
        <div>
          <h1 className="page-title">Configuración</h1>
          <p className="page-sub">{tab === 'general' ? 'Datos del negocio y marca: nombre, contacto, logo y colores. Los colores y el nombre se aplican a todo el CRM al guardar.' : 'Puertos de conexión listos para conectar con solo pegar la llave o hacer OAuth. Sin credenciales todo funciona en modo demo; al guardar, cada secreto se cifra con AES-256-GCM y nunca se vuelve a mostrar.'}</p>
        </div>
        {tab === 'integraciones' && <div className="page-actions"><button className="btn ghost" onClick={load}><RefreshCw size={15} /> Recargar</button></div>}
      </div>

      <div className="tabs">
        <button className={cx('tab', tab === 'general' && 'active')} onClick={() => setTab('general')}>General</button>
        <button className={cx('tab', tab === 'integraciones' && 'active')} onClick={() => setTab('integraciones')}>Integraciones</button>
      </div>

      {tab === 'general' && <GeneralSettings />}

      {tab === 'integraciones' && (<>
      <div className="kpi-grid four">
        <div className="kpi"><div className="lab">Conectores disponibles</div><div className="val">{counts.total}</div><div className="delta neutral">captación, mensajería, IA y más</div></div>
        <div className="kpi"><div className="lab">Listos / configurados</div><div className="val">{counts.ready}</div><div className="delta neutral">incluye OAuth listo con env</div></div>
        <div className="kpi"><div className="lab">En modo demo</div><div className="val">{counts.demo}</div><div className="delta neutral">responden sin gastar ni enviar</div></div>
        <div className="kpi"><div className="lab">Seguridad</div><div className="val" style={{ fontSize: 19, marginTop: 10, color: '#0B7A75' }}><ShieldCheck size={20} style={{ verticalAlign: '-4px', marginRight: 5 }} /> Cifrado activo</div><div className="delta neutral">secretos enmascarados · auditoría</div></div>
      </div>

      <div className="card soft mb16" style={{ padding: '13px 16px' }}>
        <div className="row wrap between" style={{ gap: 10 }}>
          <div className="row wrap" style={{ gap: 8 }}><b className="small"><Link2 size={15} style={{ verticalAlign: '-2px', marginRight: 5 }} /> URL base de webhooks:</b><code style={{ fontSize: 12, background: '#fff', padding: '5px 9px', borderRadius: 8, border: '1px solid #D9E3E8' }}>{data?.webhookBase || (typeof window !== 'undefined' ? window.location.origin + '/api/webhooks' : '')}</code><button className="icon-btn" title="Copiar URL base" onClick={() => copy(data?.webhookBase, 'URL de webhooks copiada.')}><Copy size={15} /></button></div>
          <div className="row wrap" style={{ gap: 6 }}><span className="chip outline sm">/api/webhooks/whatsapp</span><span className="chip outline sm">/api/webhooks/meta/lead</span><span className="chip outline sm">/api/webhooks/leads</span><span className="chip outline sm">/api/webhooks/twilio/voice</span></div>
        </div>
      </div>

      <div className="filter-chips">
        {CATS.map(c => <button key={c} className={cx('fchip', cat === c && 'on')} onClick={() => setCat(c)}>{c}</button>)}
      </div>

      {loading ? <div className="integration-grid">{[1,2,3,4].map(i => <div key={i} className="skeleton" style={{ height: 190 }} />)}</div> : (
        <div className="integration-grid stagger">
          {filtered.map(p => {
            const st = STATUS[p.effectiveStatus] || STATUS.not_connected;
            return (
              <div key={p.provider} className="integration-card">
                <div className="row top between" style={{ gap: 10 }}>
                  <div className="row top" style={{ gap: 11 }}>
                    <div className="ic-ico"><ProviderIcon p={p} /></div>
                    <div><div className="ic-name">{p.name}</div><div className="ic-vendor">{p.vendor} · {p.category}</div></div>
                  </div>
                  <span className={cx('chip sm', st.cls)}>{st.label}</span>
                </div>
                <div className="ic-desc">{p.description}</div>
                <div className="row wrap" style={{ gap: 5 }}>
                  {p.mode === 'oauth' && <span className="chip outline sm"><KeyRound size={11} /> OAuth</span>}
                  {p.mode !== 'oauth' && <span className="chip outline sm"><KeyRound size={11} /> API keys</span>}
                  {p.envConfigured && <span className="chip green sm">Variables de entorno detectadas</span>}
                  {p.oauthSupported && !p.oauthEnvConfigured && <span className="chip outline sm">OAuth: faltan variables</span>}
                  {p.accountLabel && <span className="chip teal sm">{p.accountLabel}</span>}
                  {p.updatedAt && <span className="tiny muted">actualizado {relTime(p.updatedAt)}</span>}
                </div>
                <div className="ic-foot">
                  <button className="btn primary sm" onClick={() => openConfig(p)}><KeyRound size={14} /> {p.hasValues || p.oauthEnvConfigured ? 'Configurar / probar' : 'Conectar'}</button>
                  {p.docs && <a className="btn ghost sm" href={p.docs} target="_blank" rel="noreferrer"><ExternalLink size={13} /> Docs</a>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="grid-60 mt16">
        <div className="card">
          <div className="card-title"><span><Lock size={17} style={{ verticalAlign: '-3px', marginRight: 7, color: '#0B7A75' }} /> Cómo funcionan las conexiones</span></div>
          <div className="grid-2" style={{ gap: 12 }}>
            <div className="card teal" style={{ boxShadow: 'none', padding: '13px 14px' }}><b className="small">1 · Modo demo (sin llaves)</b><p className="small muted mt8">Todos los puertos existen y responden con datos simulados: no se envían mensajes reales ni se gastan créditos. Ideal para probar cada rol y el flujo completo.</p></div>
            <div className="card teal" style={{ boxShadow: 'none', padding: '13px 14px' }}><b className="small">2 · Llaves o token</b><p className="small muted mt8">Pega las credenciales en el formulario del conector o define las variables de entorno (<code>.env</code>) equivalentes. Se guardan cifradas y se enmascaran al volver a abrir.</p></div>
            <div className="card teal" style={{ boxShadow: 'none', padding: '13px 14px' }}><b className="small">3 · OAuth (recomendado)</b><p className="small muted mt8">Agrega <code>APP_URL</code> pública y las llaves de la app (Google/Meta/TikTok). El botón “Conectar con OAuth” redirige al proveedor y al volver guarda el token cifrado.</p></div>
            <div className="card amber" style={{ boxShadow: 'none', padding: '13px 14px' }}><b className="small">4 · Probar conexión</b><p className="small muted mt8">Cada conector tiene un botón que llama al API real si hay credenciales (Meta Graph, Twilio, OpenRouter, Resend) o confirma el modo demo si no las hay. El resultado queda en la bitácora.</p></div>
          </div>
        </div>
        <div className="card">
          <div className="card-title"><span><History size={17} style={{ verticalAlign: '-3px', marginRight: 7, color: '#0B7A75' }} /> Actividad reciente</span><small>{logs.length} eventos</small></div>
          {logs.length === 0 ? <div className="small muted">Sin actividad registrada aún.</div> : (
            <div className="stack" style={{ gap: 8 }}>
              {logs.slice(0, 7).map(l => <div key={l.id} className="row top between" style={{ gap: 8 }}><div className="small"><b>{l.action.replace(/_/g, ' ')}</b>{l.entity ? <span className="muted"> · {l.entity}{l.entity_id ? ' #' + l.entity_id : ''}</span> : null}<div className="tiny muted">{l.user_name || 'Sistema'} · {relTime(l.created_at)}</div></div></div>)}
            </div>
          )}
        </div>
      </div>

      <Modal open={!!active} onClose={close} wide title={active ? `Conectar ${active.name}` : ''} sub={active ? `${active.vendor} · ${active.description}` : ''}
        footer={active && <>
          {active.hasSavedConfig && <button className="btn danger" onClick={disconnect} disabled={!!busy}><Trash2 size={15} /> Desconectar</button>}
          <span className="modal-foot-spacer" style={{ flex: 1 }} />
          <button className="btn ghost" onClick={() => test(active)} disabled={!!busy}>{busy === 'test' ? 'Probando…' : 'Probar conexión'}</button>
          <button className="btn primary" onClick={() => save(false)} disabled={!!busy}>{busy === 'save' ? 'Guardando…' : 'Guardar credenciales'}</button>
        </>}>
        {active && (
          <div className="stack" style={{ gap: 15 }}>
            {active.mode === 'oauth' && (
              <div className="card teal" style={{ boxShadow: 'none', padding: '13px 15px' }}>
                <div className="row between wrap" style={{ gap: 8 }}><div><b className="small"><KeyRound size={15} style={{ verticalAlign: '-2px', marginRight: 5 }} /> Conexión OAuth</b><p className="small muted" style={{ marginTop: 4 }}>{active.oauthNote || 'Redirige al proveedor y regresa con el token guardado y cifrado.'}</p></div><button className="btn dark sm" onClick={oauthStart} disabled={busy === 'oauth'}><Link2 size={14} /> {busy === 'oauth' ? 'Abriendo…' : 'Conectar con OAuth'}</button></div>
                <div className="tiny muted mt8">Redirect URI: <code>{typeof window !== 'undefined' ? window.location.origin : ''}/api/oauth/{active.provider}/callback</code></div>
                {oauthMsg && <div className="login-alert mt12"><b>OAuth aún no disponible.</b> {oauthMsg.message}{oauthMsg.missing?.length ? <> Faltan variables: {oauthMsg.missing.map(m => <code key={m} style={{ margin: '0 3px' }}>{m}</code>)}. Puedes guardar tus llaves abajo o agregarlas al entorno del servidor.</> : null}</div>}
              </div>
            )}

            <div className="form-grid">
              {(active.fields || []).map(fd => (
                <div key={fd.key} className={cx('field', (fd.key === 'redirect_uri' || fd.key === 'description') && 'full')}>
                  <label>{fd.label} {fd.required && <span style={{ color: '#B42318' }}>*</span>} {fd.secret && <span className="pill-tag demo" style={{ marginLeft: 4 }}>secreto</span>}</label>
                  <input className="input" type={fd.secret && !form[fd.key]?.startsWith('••') ? 'password' : 'text'} value={form[fd.key] || ''} placeholder={fd.placeholder || (fd.secret ? 'Pega la llave o déjala vacía para conservar la actual' : '')} onChange={e => setF(fd.key, e.target.value)} autoComplete="off" spellCheck={false} />
                  {fd.help && <span className="help">{fd.help}</span>}
                </div>
              ))}
            </div>

            {active.missingRequired?.length > 0 && <div className="small" style={{ color: '#8A5300', background: '#FDF3E1', border: '1px solid #F0DFC2', padding: '9px 12px', borderRadius: 10 }}><AlertCircle size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} /> Falta completar: <b>{active.missingRequired.join(', ')}</b>. Puedes guardar y completar después; mientras tanto el conector sigue en modo demo/incompleto.</div>}

            <div className="card soft" style={{ boxShadow: 'none', padding: '12px 14px' }}>
              <b className="small">Variables de entorno equivalentes <span className="muted" style={{ fontWeight: 400 }}>(alternativa a guardar aquí)</span></b>
              <div className="env-list">
                {active.env.map(v => <div key={v.key} className="env-item"><span className={cx('ch', v.configured ? 'wa' : 'manual')} style={{ width: 16, height: 16, fontSize: 9 }}>{v.configured ? '✓' : '·'}</span><code style={{ background: 'transparent', border: 'none', padding: 0, fontSize: 11.5 }}>{v.key}</code><span style={{ marginLeft: 'auto', fontWeight: 700, color: v.configured ? '#1B6B42' : '#8A9BA6' }}>{v.configured ? 'detectada en entorno' : 'no definida'}</span></div>)}
              </div>
            </div>

            {testResult && (
              <div className="small" style={{ borderRadius: 11, padding: '11px 13px', border: '1px solid ' + (testResult.ok ? '#BFDCC8' : '#EBCBC6'), background: testResult.ok ? '#EAF6EE' : '#FCF0EE', color: testResult.ok ? '#1B5B36' : '#8B2218', display: 'flex', gap: 9, alignItems: 'flex-start' }}>
                {testResult.ok ? <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 1 }} /> : <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />}
                <div><b>{testResult.ok ? (testResult.mode === 'demo' ? 'Prueba demo correcta' : 'Conexión verificada') : 'La prueba falló'}</b><div style={{ marginTop: 2 }}>{testResult.message}</div></div>
              </div>
            )}

            <div className="secret-note"><ShieldCheck size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} /> Los campos marcados como <b>secreto</b> se guardan cifrados con AES-256-GCM; la API solo devuelve <code>••••••••</code>. Nunca se escriben en logs ni en el HTML. Si dejas un secreto vacío o enmascarado, se conserva el valor guardado.</div>
          </div>
        )}
      </Modal>
      </>)}
    </div>
  );
}

function GeneralSettings() {
  const { refreshMeta } = useAuth(); const toast = useToast();
  const [form, setForm] = useState({ businessName: 'Tayco CRM', description: '', contactEmail: '', contactPhone: '', primaryColor: '#0B7A75', accentColor: '#F4B860', logoUrl: '' });
  const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false);
  useEffect(() => {
    let alive = true;
    api.get('/settings/general').then(r => { if (alive && r.general) setForm({ ...r.general }); })
      .catch(e => { if (alive) toast.error(errText(e)); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);
  const setF = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const isHex = (v) => /^#[0-9a-fA-F]{6}$/.test(v || '');
  const save = async (e) => {
    e?.preventDefault();
    if (!form.businessName.trim()) { toast.warn('El nombre del negocio es obligatorio.'); return; }
    if (!isHex(form.primaryColor) || !isHex(form.accentColor)) { toast.warn('Los colores deben ser hex válidos (#RRGGBB).'); return; }
    setSaving(true);
    try {
      const r = await api.put('/settings/general', form);
      if (r.general) setForm({ ...r.general });
      await refreshMeta();
      toast.success('Configuración general guardada. Marca aplicada al CRM.');
    } catch (err) { toast.error(errText(err)); } finally { setSaving(false); }
  };
  if (loading) return <div className="skeleton" style={{ height: 340, borderRadius: 16 }} />;
  const p = isHex(form.primaryColor) ? form.primaryColor : '#0B7A75'; const a = isHex(form.accentColor) ? form.accentColor : '#F4B860';
  return (
    <div className="grid-60" style={{ alignItems: 'start' }}>
      <div className="card">
        <div className="card-title"><span><Palette size={17} style={{ verticalAlign: '-3px', marginRight: 7, color: 'var(--teal)' }} /> Identidad y contacto</span><span className="chip outline sm">Solo admin</span></div>
        <form className="form-grid" onSubmit={save}>
          <div className="field full"><label>Nombre del negocio *</label><input className="input" value={form.businessName} onChange={e => setF('businessName', e.target.value)} placeholder="Tayco CRM" maxLength={80} /></div>
          <div className="field"><label>Correo de contacto</label><input className="input" type="email" value={form.contactEmail} onChange={e => setF('contactEmail', e.target.value)} placeholder="contacto@tayco.mx" /></div>
          <div className="field"><label>Teléfono de contacto</label><input className="input" value={form.contactPhone} onChange={e => setF('contactPhone', e.target.value)} placeholder="+52 55 0000 0000" maxLength={30} /></div>
          <div className="field full"><label>Descripción</label><textarea className="textarea" rows={3} value={form.description} onChange={e => setF('description', e.target.value)} placeholder="CRM inmobiliario con IA…" maxLength={300} style={{ minHeight: 76 }} /></div>
          <div className="field"><label>Color primario (teal)</label>
            <div className="row" style={{ gap: 8 }}>
              <input type="color" className="input config-color" value={p} onChange={e => setF('primaryColor', e.target.value)} aria-label="Color primario" />
              <input className="input" value={form.primaryColor} onChange={e => setF('primaryColor', e.target.value)} placeholder="#0B7A75" maxLength={7} />
            </div>
          </div>
          <div className="field"><label>Color de acento (ámbar)</label>
            <div className="row" style={{ gap: 8 }}>
              <input type="color" className="input config-color" value={a} onChange={e => setF('accentColor', e.target.value)} aria-label="Color de acento" />
              <input className="input" value={form.accentColor} onChange={e => setF('accentColor', e.target.value)} placeholder="#F4B860" maxLength={7} />
            </div>
          </div>
          <div className="field full"><label>URL del logo (opcional)</label><input className="input" value={form.logoUrl} onChange={e => setF('logoUrl', e.target.value)} placeholder="/logo.png o data:image/png;base64,…" />
            <span className="help">Ruta relativa del sitio (ej. /logo.png) o data URI de imagen. Si está vacío se usa la letra de marca.</span>
          </div>
          <div className="field full"><button className="btn primary" type="submit" disabled={saving}><Save size={16} /> {saving ? 'Guardando…' : 'Guardar configuración'}</button></div>
        </form>
      </div>
      <div className="card" style={{ background: 'radial-gradient(120% 90% at 0% 0%, #103940 0%, #08242C 55%, #05191F 100%)', borderColor: '#12323A', color: '#EAF3F2' }}>
        <div className="card-title" style={{ color: '#fff' }}><span>Vista previa de marca</span><span className="chip sm" style={{ background: 'rgba(255,255,255,.1)', color: '#D5EEEA' }}>En vivo</span></div>
        <div className="row" style={{ gap: 12 }}>
          <span style={{ width: 48, height: 48, borderRadius: 14, background: form.logoUrl ? '#fff' : a, color: '#07252B', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: 22, overflow: 'hidden', flexShrink: 0, boxShadow: '0 10px 24px -12px rgba(0,0,0,.6)' }}>
            {form.logoUrl ? <img src={form.logoUrl} alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={e => { e.currentTarget.style.display = 'none'; }} /> : (form.businessName.trim()[0] || 'T').toUpperCase()}
          </span>
          <div style={{ minWidth: 0 }}>
            <b style={{ fontSize: 18, color: '#fff', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{form.businessName || 'Tayco CRM'}</b>
            <span style={{ fontSize: 11.5, color: '#9BB9BC' }}>{form.description || 'Sin descripción capturada'}</span>
          </div>
        </div>
        <div className="stack mt16" style={{ gap: 6 }}>
          {(form.contactEmail || form.contactPhone) ? (
            <div className="small" style={{ color: '#C6DCDF', display: 'flex', flexDirection: 'column', gap: 4 }}>
              {form.contactEmail && <span><Mail size={13} style={{ verticalAlign: '-2px', marginRight: 6 }} />{form.contactEmail}</span>}
              {form.contactPhone && <span><Phone size={13} style={{ verticalAlign: '-2px', marginRight: 6 }} />{form.contactPhone}</span>}
            </div>
          ) : <span className="tiny" style={{ color: '#8FB1B4' }}>Agrega correo o teléfono de contacto para mostrarlos aquí.</span>}
          <div className="row wrap mt8" style={{ gap: 8 }}>
            <span className="chip sm" style={{ background: 'rgba(255,255,255,.1)', color: '#fff' }}><i style={{ width: 10, height: 10, borderRadius: 3, background: p, display: 'inline-block' }} /> Primario {p}</span>
            <span className="chip sm" style={{ background: 'rgba(255,255,255,.1)', color: '#fff' }}><i style={{ width: 10, height: 10, borderRadius: 3, background: a, display: 'inline-block' }} /> Acento {a}</span>
          </div>
          <div className="row wrap mt8" style={{ gap: 8 }}>
            <button type="button" className="btn sm" style={{ background: p, color: '#fff' }}>Botón primario</button>
            <button type="button" className="btn sm" style={{ background: a, color: '#2E2100' }}>Botón acento</button>
            <span className="chip teal sm">Chip teal</span>
          </div>
        </div>
        <p className="tiny mt16" style={{ color: '#8FB1B4', margin: 0 }}>Al guardar, el nombre y los colores se aplican al sidebar y a las variables CSS del CRM. El login conserva los colores por defecto.</p>
      </div>
    </div>
  );
}
