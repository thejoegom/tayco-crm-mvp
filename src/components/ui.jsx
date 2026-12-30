import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { X, Inbox, CheckCircle2, AlertTriangle, Info } from 'lucide-react';

export const cx = (...a) => a.filter(Boolean).join(' ');
export const money = (n, compact = false) => {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
  const v = Number(n);
  if (compact && Math.abs(v) >= 1e6) return `$${(v / 1e6).toFixed(v >= 1e7 ? 1 : 2)}M`;
  if (compact && Math.abs(v) >= 1e3) return `$${Math.round(v / 1000)}k`;
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(v);
};
export const num = (n) => new Intl.NumberFormat('es-MX').format(n ?? 0);
export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const avatarTones = ['', 'amber', 'violet', 'green', 'blue'];
export const avatarTone = (name = '') => avatarTones[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % avatarTones.length];
export const relTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso); const diff = Date.now() - d.getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'ahora'; if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60); if (h < 24) return `hace ${h} h`;
  const days = Math.floor(h / 24); if (days === 1) return 'ayer'; if (days < 7) return `hace ${days} días`;
  return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
};
export const dateTime = (iso) => iso ? new Date(iso).toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
export const timeOnly = (iso) => iso ? new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) : '—';
export const dayLabel = (iso) => iso ? new Date(iso).toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }) : '—';

export function ChannelIcon({ code, size = '' }) {
  let inner = null;
  if (code === 'fb' || code === 'facebook') inner = 'f';
  else if (code === 'ig' || code === 'instagram') inner = <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.3"><rect x="4" y="4" width="16" height="16" rx="5" /><circle cx="12" cy="12" r="3.6" /><circle cx="17.2" cy="6.8" r="1.1" fill="#fff" stroke="none" /></svg>;
  else if (code === 'wa' || code === 'whatsapp') inner = <svg viewBox="0 0 24 24"><path d="M12 3.2a8.8 8.8 0 0 0-7.7 13.2L3.1 21l4.7-1.2A8.8 8.8 0 1 0 12 3.2z" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinejoin="round" /><path d="M8.6 9.1c.3 2.7 3.6 6 6.3 6.3l1-1.5-1.9-1-1 .8c-1-.4-2.3-1.7-2.7-2.7l.8-1-1-1.9z" fill="#fff" /></svg>;
  else if (code === 'ga' || code === 'google_ads') inner = 'G';
  else if (code === 'web') inner = 'W'; else if (code === 'manual') inner = 'M'; else if (code === 'tt' || code === 'tiktok') inner = '♪'; else if (code === 'portal') inner = 'P'; else inner = '•';
  const cls = String(code || '').replace('google_ads', 'ga').replace('facebook', 'fb').replace('instagram', 'ig').replace('whatsapp', 'wa').replace('tiktok', 'tt');
  return <span className={cx('ch', cls, size)} title={code}>{inner}</span>;
}

export function Avatar({ name, size = '', tone }) {
  return <span className={cx('avatar', size, tone || avatarTone(name))} aria-hidden="true">{initials(name)}</span>;
}

export function EmptyState({ icon = <Inbox size={24} />, title, text, action }) {
  return (
    <div className="empty">
      <div className="em-ic">{icon}</div>
      <b>{title}</b>
      {text && <div className="small">{text}</div>}
      {action && <div className="mt12">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, sub, children, footer, size = '', wide = false, narrow = false }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className={cx('modal', wide && 'wide', narrow && 'narrow', size)} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div><h3>{title}</h3>{sub && <p>{sub}</p>}</div>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar"><X size={18} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Drawer({ open, onClose, title, sub, children }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="drawer-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={title}>
        <div className="drawer-head"><div><h3>{title}</h3>{sub && <p className="small muted" style={{ marginTop: 3 }}>{sub}</p>}</div><button className="icon-btn" onClick={onClose} aria-label="Cerrar"><X size={18} /></button></div>
        <div className="drawer-body">{children}</div>
      </aside>
    </div>
  );
}

/* ---------------- Toasts ---------------- */
const ToastCtx = createContext(null);
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((message, type = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts(t => [...t, { id, message, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3800);
  }, []);
  const toast = { success: (m) => push(m, 'success'), error: (m) => push(m, 'error'), warn: (m) => push(m, 'warn'), info: (m) => push(m, 'info') };
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="toast-stack" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className={cx('toast', t.type)}>
            {t.type === 'success' ? <CheckCircle2 size={17} /> : t.type === 'error' || t.type === 'warn' ? <AlertTriangle size={17} /> : <Info size={17} />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx) || { success() {}, error() {}, warn() {}, info() {} };

/** Convierte errores de API en texto legible */
export const errText = (e) => e?.message || 'Ocurrió un error inesperado';
