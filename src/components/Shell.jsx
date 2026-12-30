import React, { useEffect, useState, useRef, useCallback } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  Sun, Users, KanbanSquare, MessageCircle, FolderOpen, BarChart3, Megaphone, Building2, Workflow, UserCog, Settings2,
  Search, Bell, Plus, Menu, PanelLeftClose, PanelLeftOpen, LogOut, ShieldCheck, MoreHorizontal, Sparkles, Phone,
  CheckCheck, X, QrCode, Copy, LifeBuoy, User, Building, CheckCircle2, Trash2, Download, WifiOff
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Avatar, ChannelIcon, Modal, Drawer, cx, relTime, errText, useToast } from './ui';
import NewLeadModal, { openNewLead } from './NewLeadModal';

const NAV = [
  { group: 'Trabajo', items: [
    { to: '/mi-dia', label: 'Mi día', icon: Sun, all: true },
    { to: '/leads', label: 'Leads', icon: Users, all: true, badgeKey: 'leads' },
    { to: '/pipeline', label: 'Pipeline', icon: KanbanSquare, all: true },
    { to: '/conversaciones', label: 'Conversaciones', icon: MessageCircle, all: true, badgeKey: 'chats' },
  ]},
  { group: 'Recursos', items: [
    { to: '/biblioteca', label: 'Biblioteca', icon: FolderOpen, all: true },
  ]},
  { group: 'Análisis', items: [
    { to: '/dashboards', label: 'Dashboards', icon: BarChart3, roles: ['admin', 'marketing', 'gerencia', 'direccion'] },
    { to: '/mi-rendimiento', label: 'Mi rendimiento', icon: BarChart3, roles: ['vendedor'] },
  ]},
  { group: 'Administración', items: [
    { to: '/campanas', label: 'Campañas', icon: Megaphone, roles: ['admin', 'marketing', 'gerencia'] },
    { to: '/desarrollos', label: 'Desarrollos', icon: Building2, roles: ['admin', 'marketing', 'gerencia', 'direccion'] },
    { to: '/automatizaciones', label: 'Automatizaciones', icon: Workflow, roles: ['admin', 'marketing', 'gerencia'] },
    { to: '/equipo', label: 'Equipo', icon: UserCog, roles: ['admin', 'marketing', 'gerencia'] },
    { to: '/configuracion', label: 'Configuración', icon: Settings2, roles: ['admin'] },
  ]},
];

function navForRole(role) {
  return NAV.map(g => ({ ...g, items: g.items.filter(i => i.all || (i.roles || []).includes(role)) })).filter(g => g.items.length > 0);
}

export default function Shell({ children }) {
  const { user, meta, logout, refreshMeta } = useAuth();
  const navigate = useNavigate(); const location = useLocation();
  const toast = useToast();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('tayco_sidebar') === '1');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [newLeadOpen, setNewLeadOpen] = useState(false);
  const [unread, setUnread] = useState(meta?.unread || 0);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [standalone, setStandalone] = useState(() => typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true));
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  const isIOS = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent || '');

  useEffect(() => { setUnread(meta?.unread || 0); }, [meta?.unread]);
  useEffect(() => {
    const b = meta?.brand || {}; const root = document.documentElement;
    if (/^#[0-9a-f]{6}$/i.test(b.primary || '')) root.style.setProperty('--teal', b.primary);
    if (/^#[0-9a-f]{6}$/i.test(b.accent || '')) root.style.setProperty('--amber', b.accent);
  }, [meta?.brand?.primary, meta?.brand?.accent]);
  useEffect(() => {
    const onBip = (e) => { e.preventDefault(); setDeferredPrompt(e); };
    const onInstalled = () => { setDeferredPrompt(null); setStandalone(true); };
    const onOnline = () => setOnline(true); const onOffline = () => setOnline(false);
    window.addEventListener('beforeinstallprompt', onBip); window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('online', onOnline); window.addEventListener('offline', onOffline);
    return () => { window.removeEventListener('beforeinstallprompt', onBip); window.removeEventListener('appinstalled', onInstalled); window.removeEventListener('online', onOnline); window.removeEventListener('offline', onOffline); };
  }, []);
  const installApp = async () => {
    if (deferredPrompt) {
      try { deferredPrompt.prompt(); await deferredPrompt.userChoice; } catch { /* ignore */ }
      setDeferredPrompt(null);
      return;
    }
    if (isIOS) toast.info('En iPhone: Compartir → Agregar a pantalla de inicio');
    else toast.info('Usa el menú de tu navegador → Instalar app / Agregar a pantalla de inicio.');
  };
  useEffect(() => { setMobileOpen(false); setMoreOpen(false); }, [location.pathname]);
  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname, location.search]);
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') setMobileOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);
  useEffect(() => {
    const onNew = () => setNewLeadOpen(true);
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearchOpen(true); }
    };
    window.addEventListener('tayco:new-lead', onNew);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('tayco:new-lead', onNew); window.removeEventListener('keydown', onKey); };
  }, []);

  const toggleCollapse = () => { setCollapsed(c => { const n = !c; localStorage.setItem('tayco_sidebar', n ? '1' : '0'); return n; }); };
  const groups = navForRole(user.role);
  const flatNav = groups.flatMap(g => g.items);
  const mobileMain = flatNav.slice(0, 4);

  const onLogout = async () => { await logout(); toast.info('Sesión cerrada.'); navigate('/'); };

  return (
    <div className="app-shell">
      {mobileOpen && <div className="modal-backdrop" style={{ zIndex: 44 }} onClick={() => setMobileOpen(false)} />}
      <aside className={cx('sidebar', collapsed && 'collapsed', mobileOpen && 'mobile-open')}>
        <div className="sidebar-head">
          <div className="brand"><span className="brand-mark">{meta?.brand?.logoUrl ? <img src={meta.brand.logoUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 10 }} /> : ((meta?.brand?.name || 'Tayco CRM').trim()[0] || 'T').toUpperCase()}</span><div className="brand-text"><b>{meta?.brand?.name || 'Tayco CRM'}</b><span>Grupo Tayco · Nodo</span></div></div>
          <button className="collapse-btn" onClick={toggleCollapse} title={collapsed ? 'Expandir menú' : 'Colapsar menú'} aria-label={collapsed ? 'Expandir menú' : 'Colapsar menú'}>{collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}</button>
        </div>
        <button className="btn-new-lead" onClick={() => { openNewLead(); setMobileOpen(false); }} title="Nuevo lead"><Plus size={18} /> <span>Nuevo lead</span></button>
        <nav className="side-nav">
          {groups.map(g => (
            <div key={g.group}>
              <div className="nav-group-title">{g.group}</div>
              {g.items.map(item => (
                <NavLink key={item.to} to={item.to} className={({ isActive }) => cx('nav-item', isActive && 'active')} title={item.label}>
                  <item.icon size={18} /><span className="nav-label">{item.label}</span>
                  {item.to === '/mi-dia' && (meta?.myGuardToday?.length > 0) && <span className="pulse-dot" title="En guardia" />}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="side-foot">
          {!standalone && <button className="btn side-install" onClick={installApp} title="Instalar Tayco CRM como app"><Download size={15} /> Instalar app</button>}
          <div className="side-user" onClick={() => setProfileOpen(true)} title="Mi cuenta y seguridad">
            <Avatar name={user.name} tone="green" />
            <div className="side-user-info"><b>{user.name}</b><span>{meta?.roleLabel || user.role}</span></div>
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <button className="icon-btn mobile-only-btn" onClick={() => setMobileOpen(true)} aria-label="Abrir menú"><Menu size={20} /></button>
          <button className="topbar-search" onClick={() => setSearchOpen(true)} aria-label="Buscar">
            <Search size={17} /><span className="search-text" style={{ flex: 1, textAlign: 'left' }}>Buscar lead, teléfono, campaña…</span><span className="kbd">Ctrl K</span>
          </button>
          <div className="topbar-spacer" />
          {!online && <span className="chip amber offline-chip" role="status" title="Sin conexión a internet: mostrando datos en caché"><WifiOff size={13} /> Sin conexión · datos en caché</span>}
          <button className="btn primary sm topbar-desktop-only" onClick={() => openNewLead()}><Plus size={16} /> Nuevo lead</button>
          <button className="icon-btn" onClick={() => setNotifOpen(true)} aria-label="Notificaciones"><Bell size={19} />{unread > 0 && <span className="dot-badge" />}</button>
          <button className="topbar-user" onClick={() => setProfileOpen(true)} aria-label="Cuenta">
            <Avatar name={user.name} />
            <div className="tu-text"><div className="tu-name">{user.name}</div><div className="tu-role">{meta?.roleLabel || user.role}</div></div>
          </button>
        </header>
        <main>{children}</main>
      </div>

      {/* Mobile bottom navigation */}
      <nav className="mobile-nav" aria-label="Navegación móvil">
        {mobileMain.map(item => (
          <button key={item.to} className={cx(location.pathname === item.to || (item.to === '/leads' && location.pathname.startsWith('/leads')) ? 'active' : '')} onClick={() => navigate(item.to)}>
            <item.icon size={20} /><span>{item.label === 'Conversaciones' ? 'Chats' : item.label}</span>
          </button>
        ))}
        <button onClick={() => setMoreOpen(true)}><MoreHorizontal size={20} /><span>Más</span></button>
      </nav>

      <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} groups={groups} onLogout={onLogout} onInstall={standalone ? null : installApp} onProfile={() => { setMoreOpen(false); setProfileOpen(true); }} />

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      <NewLeadModal open={newLeadOpen} onClose={() => setNewLeadOpen(false)} />
      <NotificationsDrawer open={notifOpen} onClose={() => setNotifOpen(false)} onUnreadChange={setUnread} />
      <ProfileDrawer open={profileOpen} onClose={() => setProfileOpen(false)} onLogout={onLogout} />
    </div>
  );
}

function MoreSheet({ open, onClose, groups, onLogout, onProfile, onInstall }) {
  const navigate = useNavigate();
  return (
    <Drawer open={open} onClose={onClose} title="Más opciones" sub="Todo el CRM, según tu rol">
      <div className="stack">
        <button className="row card soft" style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }} onClick={onProfile}><span className="avatar"><User size={16} /></span><div><b>Mi cuenta y seguridad</b><div className="small muted">Contraseña, 2FA, cerrar sesión</div></div></button>
        {onInstall && <button className="pend-row" style={{ width: '100%', textAlign: 'left' }} onClick={() => { onClose(); onInstall(); }}><Download size={17} color="#0B7A75" /><div className="grow"><b>Instalar app</b><div className="small muted">Agrega Tayco CRM a tu pantalla de inicio</div></div></button>}
        {groups.map(g => (
          <div key={g.group}>
            <div className="section-label">{g.group}</div>
            <div className="stack" style={{ gap: 6 }}>
              {g.items.map(i => (
                <button key={i.to} className="pend-row" style={{ width: '100%', textAlign: 'left' }} onClick={() => { onClose(); navigate(i.to); }}>
                  <i.icon size={18} color="#0B7A75" /><b>{i.label}</b>
                </button>
              ))}
            </div>
          </div>
        ))}
        <button className="btn danger block" onClick={onLogout}><LogOut size={17} /> Cerrar sesión</button>
      </div>
    </Drawer>
  );
}

function GlobalSearch({ open, onClose }) {
  const [q, setQ] = useState(''); const [results, setResults] = useState([]); const [loading, setLoading] = useState(false);
  const navigate = useNavigate(); const inputRef = useRef(null);
  useEffect(() => { if (open) { setQ(''); setResults([]); setTimeout(() => inputRef.current?.focus(), 60); } }, [open]);
  useEffect(() => {
    if (!open || q.trim().length < 2) { setResults([]); return; }
    const t = setTimeout(async () => { setLoading(true); try { const r = await api.get('/search?q=' + encodeURIComponent(q.trim())); setResults(r.results || []); } catch { setResults([]); } finally { setLoading(false); } }, 220);
    return () => clearTimeout(t);
  }, [q, open]);
  const go = (res) => {
    onClose();
    if (res.type === 'lead') navigate('/leads/' + res.id);
    else if (res.type === 'campaign') navigate('/campanas');
    else if (res.type === 'development') navigate('/desarrollos');
  };
  const submit = (e) => { if (e.key === 'Enter' && q.trim()) { onClose(); navigate('/leads?search=' + encodeURIComponent(q.trim())); } };
  return (
    <Modal open={open} onClose={onClose} title="Búsqueda global" sub="Leads por nombre, teléfono o correo · campañas y desarrollos">
      <div className="field">
        <div style={{ position: 'relative' }}>
          <Search size={17} style={{ position: 'absolute', left: 12, top: 12, color: '#7D909C' }} />
          <input ref={inputRef} className="input" style={{ paddingLeft: 38 }} placeholder="Escribe al menos 2 letras…" value={q} onChange={e => setQ(e.target.value)} onKeyDown={submit} />
        </div>
      </div>
      <div className="mt12" style={{ minHeight: 120 }}>
        {loading && <div className="small muted">Buscando…</div>}
        {!loading && q.trim().length >= 2 && results.length === 0 && <div className="empty" style={{ padding: '20px 8px' }}><b>Sin resultados</b><div className="small">Prueba con otro nombre, teléfono o campaña.</div></div>}
        {!loading && results.map((r, i) => (
          <button key={r.type + r.id + i} className="pend-row" style={{ width: '100%', textAlign: 'left', marginBottom: 6 }} onClick={() => go(r)}>
            {r.type === 'lead' ? <ChannelIcon code={r.channel?.iconKey || 'web'} /> : r.type === 'campaign' ? <Megaphone size={17} color="#0B7A75" /> : <Building size={17} color="#0B7A75" />}
            <div className="grow"><b style={{ fontSize: 13.5 }}>{r.title}</b><div className="small muted">{r.sub}</div></div>
            <span className="chip outline sm">{r.type === 'lead' ? 'Lead' : r.type === 'campaign' ? 'Campaña' : 'Desarrollo'}</span>
          </button>
        ))}
        {!loading && q.trim().length < 2 && <div className="small muted">Atajo: <b>Ctrl/⌘ + K</b> abre esta búsqueda desde cualquier pantalla. Enter busca en toda la lista de leads.</div>}
      </div>
    </Modal>
  );
}

function NotificationsDrawer({ open, onClose, onUnreadChange }) {
  const [items, setItems] = useState([]); const [loading, setLoading] = useState(false);
  const navigate = useNavigate(); const toast = useToast(); const { refreshMeta } = useAuth();
  const load = useCallback(async () => { setLoading(true); try { const r = await api.get('/notifications'); setItems(r.notifications || []); onUnreadChange?.(r.unread || 0); } catch (e) { toast.error(errText(e)); } finally { setLoading(false); } }, [onUnreadChange, toast]);
  useEffect(() => { if (open) load(); }, [open, load]);
  const markAll = async () => { try { await api.post('/notifications/read-all'); setItems(i => i.map(n => ({ ...n, read: true }))); onUnreadChange?.(0); refreshMeta(); toast.success('Notificaciones marcadas como leídas.'); } catch (e) { toast.error(errText(e)); } };
  return (
    <Drawer open={open} onClose={onClose} title="Notificaciones" sub="Lo que necesita tu atención ahora">
      <div className="row between mb12"><span className="small muted">{items.filter(i => !i.read).length} sin leer</span><button className="btn soft sm" onClick={markAll}><CheckCheck size={15} /> Marcar todas</button></div>
      {loading && <div className="small muted">Cargando…</div>}
      {!loading && items.length === 0 && <div className="empty"><b>Todo al día</b><div className="small">No hay notificaciones nuevas.</div></div>}
      <div className="stack" style={{ gap: 9 }}>
        {items.map(n => (
          <button key={n.id} className="card soft" style={{ textAlign: 'left', cursor: 'pointer', padding: '12px 13px', background: n.read ? '#FAFCFC' : '#F0F8F7', borderColor: n.read ? '#E7EEF1' : '#C8E2DD' }} onClick={() => { onClose(); if (n.lead_id) navigate('/leads/' + n.lead_id); }}>
            <div className="row between"><b style={{ fontSize: 13 }}>{n.title}</b>{!n.read && <span className="pulse-dot" style={{ background: '#0B7A75', boxShadow: 'none' }} />}</div>
            <div className="small muted mt8" style={{ marginTop: 4 }}>{n.body}</div>
            <div className="tiny muted" style={{ marginTop: 5 }}>{relTime(n.created_at)}</div>
          </button>
        ))}
      </div>
    </Drawer>
  );
}

function ProfileDrawer({ open, onClose, onLogout }) {
  const { user, setUser, meta, refreshMeta } = useAuth();
  const toast = useToast();
  const [step, setStep] = useState('idle'); // idle | setup | disable
  const [setup, setSetup] = useState(null); const [code, setCode] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setStep('idle'); setSetup(null); setCode(''); } }, [open]);
  const startSetup = async () => {
    setBusy(true);
    try { const r = await api.post('/auth/2fa/setup'); setSetup(r); setStep('setup'); setCode(''); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };
  const enable2fa = async () => {
    setBusy(true);
    try { await api.post('/auth/2fa/enable', { code }); toast.success('2FA activado. Tu cuenta está más protegida.'); if (user) setUser({ ...user, totpEnabled: true }); refreshMeta(); setStep('idle'); setSetup(null); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };
  const disable2fa = async () => {
    setBusy(true);
    try { await api.post('/auth/2fa/disable', { code }); toast.success('2FA desactivado.'); if (user) setUser({ ...user, totpEnabled: false }); refreshMeta(); setStep('idle'); setCode(''); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };
  const copySecret = async () => { try { await navigator.clipboard.writeText(setup.secret); toast.success('Secreto copiado.'); } catch { toast.error('No se pudo copiar.'); } };
  const [showInfo, setShowInfo] = useState(false);
  return (
    <Drawer open={open} onClose={onClose} title="Mi cuenta" sub="Perfil, seguridad y sesión">
      <div className="card teal mb16">
        <div className="row">
          <Avatar name={user.name} size="lg" tone="green" />
          <div><b style={{ fontSize: 17 }}>{user.name}</b><div className="small muted">{user.title || meta?.roleLabel}</div><div className="small muted">{user.email}</div></div>
        </div>
        <div className="row wrap mt12"><span className="chip teal">{meta?.roleLabel || user.role}</span>{user.totpEnabled ? <span className="chip green"><ShieldCheck size={13} /> 2FA activo</span> : <span className="chip amber">2FA desactivado</span>}</div>
      </div>

      <div className="card mb16">
        <div className="card-title" style={{ marginBottom: 6 }}><span><ShieldCheck size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Autenticación en dos pasos (TOTP)</span></div>
        <p className="small muted">Protege tu acceso con una app de autenticación (Google Authenticator, Authy, 1Password). Cada vez que inicies sesión te pedirá un código de 6 dígitos.</p>
        {step === 'idle' && !user.totpEnabled && <button className="btn primary block mt12" onClick={startSetup} disabled={busy}>{busy ? 'Generando…' : 'Activar 2FA'}</button>}
        {step === 'idle' && user.totpEnabled && <button className="btn ghost block mt12" onClick={() => { setStep('disable'); setCode(''); }}>Desactivar 2FA</button>}
        {step === 'setup' && setup && (
          <div className="mt12">
            <div className="row top" style={{ gap: 14, flexWrap: 'wrap' }}>
              <img src={setup.qr} alt="Código QR 2FA" style={{ width: 148, height: 148, borderRadius: 12, border: '1px solid #D5E1E6' }} />
              <div className="grow" style={{ minWidth: 180 }}>
                <div className="small"><b>1.</b> Escanea el QR con tu app.</div>
                <div className="small mt8"><b>2.</b> O captura este secreto manualmente:</div>
                <div className="row mt8" style={{ gap: 6 }}>
                  <code style={{ flex: 1, fontSize: 11, background: '#F1F6F7', borderRadius: 8, padding: '7px 8px', wordBreak: 'break-all' }}>{setup.secret}</code>
                  <button className="icon-btn" onClick={copySecret} title="Copiar secreto"><Copy size={15} /></button>
                </div>
              </div>
            </div>
            <div className="field mt12"><label>3. Escribe el código de 6 dígitos</label><input className="input" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" inputMode="numeric" autoComplete="one-time-code" style={{ letterSpacing: 4, fontWeight: 700 }} /></div>
            <div className="row mt12"><button className="btn ghost grow" onClick={() => { setStep('idle'); setSetup(null); }}>Cancelar</button><button className="btn primary grow" onClick={enable2fa} disabled={busy || code.length !== 6}>{busy ? 'Verificando…' : 'Verificar y activar'}</button></div>
          </div>
        )}
        {step === 'disable' && (
          <div className="mt12">
            <div className="field"><label>Confirma con tu código actual de 6 dígitos</label><input className="input" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" inputMode="numeric" style={{ letterSpacing: 4, fontWeight: 700 }} /></div>
            <div className="row mt12"><button className="btn ghost grow" onClick={() => { setStep('idle'); setCode(''); }}>Cancelar</button><button className="btn danger grow" onClick={disable2fa} disabled={busy || code.length !== 6}>{busy ? 'Verificando…' : 'Desactivar 2FA'}</button></div>
          </div>
        )}
      </div>

      <div className="card soft mb16">
        <div className="card-title" style={{ marginBottom: 6 }}><span>Seguridad de la sesión</span></div>
        <ul className="small muted" style={{ paddingLeft: 18, margin: 0 }}>
          <li>Contraseña cifrada con scrypt y salt único (nunca se guarda en texto plano).</li>
          <li>Cookie de sesión httpOnly + SameSite=Lax y token CSRF por sesión.</li>
          <li>Bloqueo temporal tras 5 intentos fallidos y límite de peticiones.</li>
          <li>Credenciales de integraciones cifradas con AES-256-GCM.</li>
        </ul>
      </div>

      <button className="btn danger block" onClick={onLogout}><LogOut size={17} /> Cerrar sesión</button>
      <p className="tiny muted mt12">Demo: la contraseña de los accesos de prueba es <b>Tayco2026!</b>. Cámbiala o activa 2FA antes de usar con datos reales.</p>
    </Drawer>
  );
}
