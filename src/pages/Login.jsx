import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, ShieldCheck, Mail, Lock, AlertCircle, Sparkles, KeyRound, Smartphone, BarChart3 } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { cx, errText, ChannelIcon, useToast } from '../components/ui';

const SLIDES = [
  { k: '01 · Captación', t: 'El canal es un icono.', d: 'La “f” de Facebook cuenta la historia. El origen vive una sola vez en el lead: sin etiquetas de texto repetidas ni ruido visual.', mini: ['Un icono por lead', 'Campaña en el tooltip', 'Dedupe por teléfono y correo'], icon: <ChannelIcon code="fb" size="xl" /> },
  { k: '02 · Vendedor', t: 'Mi día, en tres toques.', d: 'El vendedor abre el celular y sabe a quién atender ahora: guardia activa, leads nuevos, pendientes y citas. Llamar, etiquetar y mover etapa sin buscar.', mini: ['PWA mobile-first', 'Llamar · WhatsApp · Etapa', 'Alertas de leads sin tocar'], icon: <Smartphone size={22} /> },
  { k: '03 · Marketing', t: 'Reportes sin pedir Excel.', d: 'Mariana y su equipo ven origen, captación mensual, CPL contra presupuesto, embudo y etiquetas como dimensión. Export en un clic.', mini: ['CPL por canal y campaña', 'Vivir / Invertir como dimensión', 'Export Excel · CSV · PDF'], icon: <BarChart3 size={22} /> },
];

const DEMO_ROLES = [
  { role: 'admin', label: 'Administrador', name: 'Xavier Portas', sub: 'Nodo · configura todo', email: 'admin@tayco.mx' },
  { role: 'marketing', label: 'Marketing', name: 'Mariana Ruiz', sub: 'Dashboards y campañas', email: 'marketing@tayco.mx' },
  { role: 'gerencia', label: 'Gerencia', name: 'Gaby Ceballos', sub: 'Guardias y ventas', email: 'gerencia@tayco.mx' },
  { role: 'direccion', label: 'Dirección', name: 'Dirección Tayco', sub: 'Salud del negocio', email: 'direccion@tayco.mx' },
  { role: 'vendedor', label: 'Vendedor', name: 'Jorge Luis León', sub: 'Mi día · móvil primero', email: 'vendedor@tayco.mx' },
];
const DEMO_PASS = 'Tayco2026!';

export default function Login() {
  const { login, demoLogin } = useAuth();
  const navigate = useNavigate(); const toast = useToast();
  const [slide, setSlide] = useState(0);
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [showPass, setShowPass] = useState(false);
  const [totp, setTotp] = useState(''); const [need2fa, setNeed2fa] = useState(false);
  const [busy, setBusy] = useState(''); const [error, setError] = useState('');
  const [oauthMsg, setOauthMsg] = useState('');

  useEffect(() => {
    const t = setInterval(() => setSlide(s => (s + 1) % SLIDES.length), 5200);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('oauth_error')) { setOauthMsg('No se pudo completar el acceso con Google: ' + params.get('oauth_error')); window.history.replaceState({}, '', window.location.pathname); }
  }, []);

  const doLogin = async (e) => {
    e?.preventDefault(); setError('');
    if (!email.trim() || !password) { setError('Escribe tu correo y contraseña.'); return; }
    setBusy('pass');
    try {
      const res = await login(email.trim(), password, need2fa ? totp.trim() : undefined);
      if (res?.twoFactorRequired) { setNeed2fa(true); setError(''); toast.info('Escribe el código de 6 dígitos de tu app de autenticación.'); return; }
      navigate('/'); toast.success('Bienvenido a Tayco CRM.');
    } catch (err) { setError(errText(err)); }
    finally { setBusy(''); }
  };
  const quick = async (role) => {
    setError(''); setBusy('demo-' + role);
    try { await demoLogin(role); navigate('/'); toast.success('Sesión demo iniciada.'); }
    catch (err) { setError(errText(err)); } finally { setBusy(''); }
  };
  const google = async () => {
    setOauthMsg('');
    try {
      const res = await api.get('/auth/google/start', { allow401: true, raw: false });
      if (res?.url) window.location.href = res.url;
    } catch (err) {
      setOauthMsg(err.message || 'Google OAuth aún no está configurado.');
    }
  };
  const fillDemo = (emailAddr) => { setEmail(emailAddr); setPassword(DEMO_PASS); setNeed2fa(false); setTotp(''); setError(''); };

  return (
    <div className="login-page">
      <section className="login-left">
        <div className="login-glow" /><div className="login-glow g2" />
        <div className="login-brand"><span className="brand-mark">T</span><div><b>Tayco CRM</b><span>Grupo Tayco · Nodo</span></div></div>
        <div className="login-hero">
          <div className="eyebrow">CRM inmobiliario con IA</div>
          <h1>Simple por fuera.<br /><em>Ordenado</em> por dentro.</h1>
          <p>Todo lo que un vendedor, marketing y dirección necesitan para atender leads y cerrar ventas, sin laberintos.</p>
        </div>
        <div className="slideshow" onMouseEnter={() => {}}>
          {SLIDES.map((s, i) => (
            <div key={i} className={cx('slide', i === slide && 'active')}>
              <div className="row" style={{ gap: 12 }}>
                <div style={{ width: 46, height: 46, borderRadius: 13, background: 'rgba(244,184,96,.16)', border: '1px solid rgba(244,184,96,.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#F4B860', flexShrink: 0 }}>{s.icon}</div>
                <div><div className="s-k">{s.k}</div><h3>{s.t}</h3></div>
              </div>
              <p>{s.d}</p>
              <div className="s-mini">{s.mini.map(m => <span key={m}>{m}</span>)}</div>
            </div>
          ))}
        </div>
        <div className="slide-dots">{SLIDES.map((_, i) => <button key={i} className={i === slide ? 'on' : ''} onClick={() => setSlide(i)} aria-label={`Slide ${i + 1}`} />)}</div>
        <div className="login-foot"><span>© 2026 Nodo · Tayco CRM v1.0</span><span>Datos demo · entorno seguro de pruebas</span></div>
      </section>

      <section className="login-right">
        <div className="login-card">
          <h2>Entra a tu CRM</h2>
          <p className="sub">Accesos de prueba listos para cada rol. También puedes usar tu correo y contraseña.</p>

          {(error || oauthMsg) && <div className="login-alert mb12" style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}><AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} /><span>{error || oauthMsg}</span></div>}

          <form className="login-form" onSubmit={doLogin}>
            <div className="field"><label>Correo</label>
              <div style={{ position: 'relative' }}><Mail size={16} style={{ position: 'absolute', left: 12, top: 13, color: '#8093A0' }} /><input className="input" style={{ paddingLeft: 36 }} type="email" placeholder="tucorreo@tayco.mx" value={email} onChange={e => { setEmail(e.target.value); setNeed2fa(false); }} autoComplete="username" /></div>
            </div>
            {!need2fa ? (
              <div className="field"><label>Contraseña</label>
                <div style={{ position: 'relative' }}><Lock size={16} style={{ position: 'absolute', left: 12, top: 13, color: '#8093A0' }} /><input className="input" style={{ paddingLeft: 36, paddingRight: 42 }} type={showPass ? 'text' : 'password'} placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" /><button type="button" className="icon-btn" style={{ position: 'absolute', right: 2, top: 1, border: 'none', background: 'transparent' }} onClick={() => setShowPass(s => !s)} aria-label="Mostrar contraseña">{showPass ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
              </div>
            ) : (
              <div className="field"><label>Código 2FA</label>
                <div style={{ position: 'relative' }}><KeyRound size={16} style={{ position: 'absolute', left: 12, top: 13, color: '#8093A0' }} /><input className="input" style={{ paddingLeft: 36, letterSpacing: 5, fontWeight: 700 }} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" maxLength={6} value={totp} onChange={e => setTotp(e.target.value.replace(/\D/g, '').slice(0, 6))} /></div>
                <span className="help">Ingresa el código de 6 dígitos de tu app de autenticación.</span>
              </div>
            )}
            <button className="btn primary lg block" type="submit" disabled={busy === 'pass'}>{busy === 'pass' ? 'Entrando…' : need2fa ? 'Verificar código' : 'Entrar'} <ArrowRight size={17} /></button>
            {need2fa && <button type="button" className="btn ghost block" onClick={() => { setNeed2fa(false); setTotp(''); }}>Volver</button>}
          </form>

          <div className="row mt12" style={{ gap: 10 }}><div style={{ flex: 1, height: 1, background: '#E1E9ED' }} /><span className="tiny muted">o continúa con</span><div style={{ flex: 1, height: 1, background: '#E1E9ED' }} /></div>
          <button type="button" className="btn ghost block mt12" onClick={google} style={{ justifyContent: 'flex-start', gap: 10 }}>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.6 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
            Continuar con Google <span className="chip sm outline" style={{ marginLeft: 'auto' }}>OAuth listo</span>
          </button>
          <p className="login-hint">El botón de Google está configurado para funcionar en cuanto agregues <code>GOOGLE_CLIENT_ID</code> y <code>GOOGLE_CLIENT_SECRET</code> en las variables de entorno.</p>

          <div className="demo-box">
            <div className="row between" style={{ marginBottom: 9 }}><div className="dt" style={{ margin: 0 }}>Accesos demo · un toque</div><span className="tiny muted">contraseña: <b>{DEMO_PASS}</b></span></div>
            <div className="demo-grid">
              {DEMO_ROLES.map(r => (
                <button key={r.role} className="demo-role" onClick={() => quick(r.role)} disabled={!!busy} title={`${r.email} · ${DEMO_PASS}`}>
                  <span className={cx('avatar', r.role === 'admin' ? 'amber' : r.role === 'marketing' ? 'violet' : r.role === 'gerencia' ? 'blue' : r.role === 'direccion' ? '' : 'green')}>{r.name.split(' ').slice(0, 2).map(w => w[0]).join('')}</span>
                  <div className="grow" style={{ minWidth: 0 }}><div className="dr-n">{r.label}</div><div className="dr-s">{r.name} · {r.sub}</div></div>
                  {busy === 'demo-' + r.role ? <span className="tiny muted">…</span> : <ArrowRight size={15} color="#7B8E9A" style={{ flexShrink: 0 }} />}
                </button>
              ))}
            </div>
            <details className="mt12">
              <summary className="small muted" style={{ cursor: 'pointer', fontWeight: 600 }}>Ver correos y contraseña para probar manualmente</summary>
              <div className="stack mt8" style={{ gap: 4 }}>
                {DEMO_ROLES.map(r => (
                  <button key={r.role} type="button" className="row between" onClick={() => fillDemo(r.email)} style={{ border: '1px solid #E3EBEF', background: '#fff', borderRadius: 8, padding: '6px 9px', textAlign: 'left', width: '100%', cursor: 'pointer' }}>
                    <span className="tiny"><b>{r.label}:</b> {r.email}</span><span className="tiny muted">usar</span>
                  </button>
                ))}
              </div>
            </details>
            <div className="row mt12" style={{ gap: 6, alignItems: 'flex-start' }}><ShieldCheck size={15} color="#0B7A75" style={{ flexShrink: 0, marginTop: 1 }} /><span className="tiny muted">Seguridad: sesiones httpOnly, CSRF, scrypt, bloqueo por intentos, 2FA TOTP y credenciales de integraciones cifradas con AES-256-GCM.</span></div>
          </div>
        </div>
      </section>
    </div>
  );
}
