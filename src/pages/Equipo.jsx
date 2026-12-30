import React, { useEffect, useState, useCallback } from 'react';
import { UserCog, Users, ShieldCheck, Plus, Save, ShieldAlert, Copy as CopyIcon, Check, CalendarDays, UserPlus, KeyRound } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Avatar, Modal, EmptyState, cx, errText, useToast, relTime } from '../components/ui';

const WD = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const SHIFT_CYCLE = [null, { start_time: '00:00', end_time: '14:29', kind: 'shift' }, { start_time: '14:30', end_time: '23:59', kind: 'shift' }, { start_time: '00:00', end_time: '23:59', kind: 'full' }];

export default function Equipo() {
  const { meta, perms, user } = useAuth(); const toast = useToast();
  const [tab, setTab] = useState('guardias');
  const [users, setUsers] = useState([]); const [guardias, setGuardias] = useState([]); const [schedule, setSchedule] = useState({}); const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false);
  const [userModal, setUserModal] = useState(null); const [created, setCreated] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', role: 'vendedor', phone: '', title: '', password: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [u, g] = await Promise.all([api.get('/users'), api.get('/guardias')]);
      setUsers(u.users || []); setGuardias(g.guardias || []);
      const map = {}; (g.guardias || []).forEach(x => { map[`${x.user_id}-${x.weekday}`] = { start_time: x.start_time, end_time: x.end_time, kind: x.kind }; });
      setSchedule(map); setDirty(false);
    } catch (e) { toast.error(errText(e)); } finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const sellers = users.filter(u => u.role === 'vendedor' && u.active);
  const cycle = (uid, wd) => {
    if (!perms.editGuardias) { toast.warn('Solo administración o gerencia editan las guardias.'); return; }
    const key = `${uid}-${wd}`; const cur = schedule[key];
    // localizar índice actual por valores
    let idx = 0; if (cur) { idx = cur.kind === 'full' ? 3 : cur.start_time === '00:00' ? 1 : cur.start_time === '14:30' ? 2 : 1; if (cur.start_time === '00:00' && cur.end_time === '14:29') idx = 1; if (cur.start_time === '14:30') idx = 2; if (cur.kind === 'full') idx = 3; }
    const next = SHIFT_CYCLE[(idx + 1) % SHIFT_CYCLE.length];
    setSchedule(s => { if (!next) { const n = { ...s }; delete n[key]; return n; } return { ...s, [key]: next }; }); setDirty(true);
  };
  const saveGuardias = async () => {
    if (!perms.editGuardias) { toast.warn('Solo administración o gerencia editan las guardias.'); return; }
    setBusy(true);
    try {
      const list = Object.entries(schedule).map(([k, v]) => { const [user_id, weekday] = k.split('-').map(Number); return { user_id, weekday, ...v }; });
      const r = await api.put('/guardias', { guardias: list }); setGuardias(r.guardias || []); setDirty(false); toast.success('Guardias guardadas. Aplican desde el siguiente lead que entre.');
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };
  const openNewUser = () => { setForm({ name: '', email: '', role: 'vendedor', phone: '', title: '', password: '' }); setUserModal('new'); };
  const saveUser = async (e) => {
    e.preventDefault(); if (!form.name.trim() || !form.email.trim()) { toast.warn('Nombre y correo son obligatorios.'); return; }
    setBusy(true);
    try { const r = await api.post('/users', form); setUserModal(null); if (r.temporaryPassword) setCreated({ email: form.email.toLowerCase(), password: r.temporaryPassword }); else toast.success('Usuario creado.'); load(); }
    catch (err) { toast.error(errText(err)); } finally { setBusy(false); }
  };
  const patchUser = async (u, payload, msg) => { try { await api.patch('/users/' + u.id, payload); toast.success(msg); load(); } catch (e) { toast.error(errText(e)); } };
  const groups = meta?.groups || [];
  const cellLabel = (v) => !v ? '' : v.kind === 'full' ? 'Todo el día' : `${v.start_time}–${v.end_time}`;

  return (
    <div className="page-wrap">
      <div className="page-head">
        <div><h1 className="page-title">Equipo</h1><p className="page-sub">Usuarios, grupos, guardias y reglas de deduplicación. El admin de Tayco puede editar sus guardias sin pedirle un cambio a Nodo.</p></div>
        {tab === 'usuarios' && perms.editUsers && <div className="page-actions"><button className="btn primary" onClick={openNewUser}><UserPlus size={16} /> Nuevo usuario</button></div>}
        {tab === 'guardias' && perms.editGuardias && <div className="page-actions"><button className="btn primary" onClick={saveGuardias} disabled={busy || !dirty}><Save size={16} /> {busy ? 'Guardando…' : dirty ? 'Guardar guardias' : 'Sin cambios'}</button></div>}
      </div>
      <div className="tabs">
        {[['guardias', 'Guardias y ruleta', 'Guardias'], ['usuarios', 'Usuarios', 'Usuarios'], ['grupos', 'Grupos de asignación', 'Grupos'], ['duplicados', 'Detección de duplicados', 'Duplicados']].map(([k, l, s]) => <button key={k} className={cx('tab', tab === k && 'active')} onClick={() => setTab(k)}><span className="hide-xs">{l}</span><span className="show-xs">{s}</span></button>)}
      </div>

      {tab === 'guardias' && (
        <div className="card">
          <div className="card-title"><span>Quién atiende siempre <small>· todas las semanas, hasta que lo cambies</small></span><span className="chip outline sm">Zona horaria: America/Mexico_City</span></div>
          <p className="small muted mb12">Clic en una celda para rotar: <b>vacío → 00:00–14:29 → 14:30–23:59 → Todo el día → vacío</b>. Un vendedor por turno y por grupo. Tocar una celda en móvil también funciona.</p>
          {loading ? <div className="skeleton" style={{ height: 320 }} /> : (
            <div className="table-wrap">
              <table className="guard-table">
                <thead><tr><th></th>{WD.map(d => <th key={d}>{d}</th>)}</tr></thead>
                <tbody>
                  {sellers.map(u => (
                    <tr key={u.id}>
                      <td className="nm"><div className="row" style={{ gap: 8 }}><Avatar name={u.name} /><div><b style={{ fontSize: 12.5 }}>{u.name}</b><div className="tiny muted" style={{ fontWeight: 400 }}>{u.id === user.id ? 'Tú (demo)' : u.title || 'Asesor'}</div></div></div></td>
                      {[1,2,3,4,5,6,7].map(wd => { const v = schedule[`${u.id}-${wd}`]; return <td key={wd} className={cx(v && (v.kind === 'full' ? 'full' : 'shift'))} onClick={() => cycle(u.id, wd)} title={v ? cellLabel(v) : 'Sin guardia'}>{v ? cellLabel(v) : '+'}</td>; })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="row wrap mt16" style={{ gap: 8 }}>
            <span className="chip teal sm">Turno mañana 00:00–14:29</span><span className="chip green sm">Turno tarde 14:30–23:59</span><span className="chip outline sm">Todo el día</span><span className="chip amber sm">⚠ Sin guardia: cola visible + IA atiende</span>
          </div>
          <div className="grid-3 mt16">
            <div className="card soft" style={{ boxShadow: 'none', padding: '12px 14px' }}><b className="small">Regla Tayco</b><p className="small muted mt8">El lead que entra en el turno pertenece a ese vendedor hasta las 23:59, aunque llegue después de su horario laboral (19:00). No rota al siguiente día.</p></div>
            <div className="card soft" style={{ boxShadow: 'none', padding: '12px 14px' }}><b className="small">Excepciones por semana</b><p className="small muted mt8">Si un día queda sin guardia (ej. miércoles 00:00–14:29), el sistema avisa: los leads esperan al siguiente turno y la IA los atiende mientras tanto. Nunca se asignan al azar.</p></div>
            <div className="card soft" style={{ boxShadow: 'none', padding: '12px 14px' }}><b className="small">Otros clientes · ruleta</b><p className="small muted mt8">El modo de asignación es enchufable (guardia titular, ruleta por tiempo, manual). Tayco usa guardia titular; la base ya soporta las otras reglas.</p></div>
          </div>
        </div>
      )}

      {tab === 'usuarios' && (
        <div className="card flush">
          {loading ? <div style={{ padding: 18 }}><div className="skeleton" style={{ height: 180 }} /></div> : (
            <div className="table-wrap">
              <table className="data">
                <thead><tr><th>Usuario</th><th>Rol</th><th>Contacto</th><th>Seguridad</th><th>Estado</th>{perms.editUsers && <th className="r">Acciones</th>}</tr></thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.id} style={{ cursor: 'default' }}>
                      <td><div className="lead-cell"><Avatar name={u.name} /><div><div className="nm">{u.name}</div><div className="sub">{u.email}</div></div></div></td>
                      <td><span className={cx('chip sm', u.role === 'admin' ? 'amber' : u.role === 'marketing' ? 'violet' : u.role === 'vendedor' ? 'teal' : 'outline')}>{meta?.roleLabel && u.id === user.id ? meta.roleLabel : ({ admin: 'Administrador', marketing: 'Marketing', gerencia: 'Gerencia', direccion: 'Dirección', vendedor: 'Vendedor' }[u.role])}</span></td>
                      <td><div className="small">{u.phone || '—'}</div><div className="tiny muted">{u.title}</div></td>
                      <td>{u.totp_enabled ? <span className="chip green sm"><ShieldCheck size={12} /> 2FA activo</span> : <span className="chip outline sm">2FA inactivo</span>}</td>
                      <td>{u.active ? <span className="chip green sm">Activo</span> : <span className="chip red sm">Inactivo</span>}{u.locked_until && new Date(u.locked_until) > new Date() && <div className="tiny" style={{ color: '#B42318', marginTop: 3 }}>Bloqueado</div>}</td>
                      {perms.editUsers && <td className="r">{u.id !== user.id && <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}><button className="btn ghost sm" onClick={() => patchUser(u, { role: u.role === 'vendedor' ? 'marketing' : u.role === 'marketing' ? 'gerencia' : u.role === 'gerencia' ? 'vendedor' : u.role, active: u.active }, 'Rol actualizado.')} disabled={u.role === 'admin'}>Cambiar rol</button><button className={cx('btn sm', u.active ? 'danger' : 'primary')} onClick={() => patchUser(u, { active: !u.active }, u.active ? 'Usuario desactivado. Sus sesiones se cerraron.' : 'Usuario reactivado.')}>{u.active ? 'Desactivar' : 'Activar'}</button></div>}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div style={{ padding: '12px 16px' }} className="tiny muted">Al desactivar un vendedor, sus leads deben reasignarse desde la ficha o la lista. Los administradores pueden activar 2FA desde su perfil (avatar arriba a la derecha).</div>
        </div>
      )}

      {tab === 'grupos' && (
        <div className="grid-2">
          {groups.map(g => (
            <div key={g.id} className="card">
              <div className="row between"><div className="row" style={{ gap: 9 }}><span style={{ width: 12, height: 12, borderRadius: 4, background: g.color || '#0B7A75' }} /><b style={{ fontSize: 15 }}>{g.name}</b></div><span className="chip teal sm">{g.members ? g.members.split(', ').length : 0} asesores</span></div>
              <p className="small muted mt12" style={{ lineHeight: 1.5 }}>{g.members || 'Sin miembros asignados todavía.'}</p>
              <div className="row wrap mt12" style={{ gap: 6 }}>{(g.members || '').split(', ').filter(Boolean).map(m => <span key={m} className="chip outline sm">{m}</span>)}</div>
            </div>
          ))}
          <div className="card teal" style={{ gridColumn: '1 / -1' }}><b className="small">¿Cómo funcionan los grupos?</b><p className="small muted mt8">Un grupo de asignación conecta un conjunto de vendedores con un desarrollo o campaña y sus guardias. Tayco usa “El Condado”. Los grupos se editan en Team Config completo (Fase 2); en el MVP se administran por el equipo de Nodo.</p></div>
        </div>
      )}

      {tab === 'duplicados' && (
        <div className="grid-60">
          <div className="card">
            <div className="card-title"><span><ShieldAlert size={17} style={{ verticalAlign: '-3px', marginRight: 7, color: '#0B7A75' }} /> Configuración activa de deduplicación</span><span className="chip green sm">Activa</span></div>
            <div className="stack" style={{ gap: 10 }}>
              {[['Coincidencia por teléfono normalizado (E.164)', 'Sí · 10 dígitos → +52'], ['Coincidencia por correo (minúsculas, sin espacios)', 'Sí'], ['Ventana de tiempo', 'Para siempre (Tayco)'], ['Acción en duplicado', 'Fusionar en el lead existente sin perder cronología'], ['Lead nuevo con toque de otra campaña', 'Sumar a atribución, conservar origen primario'], ['Reasignar si el vendedor está inactivo', 'Sí · queda en cola de guardia'], ['Historial de conversaciones', 'Se conserva completo']].map(([k, v]) => (
                <div key={k} className="row between wrap" style={{ gap: 8, paddingBottom: 9, borderBottom: '1px solid #EDF2F4' }}><span className="small" style={{ color: '#3D5360' }}>{k}</span><b className="small" style={{ textAlign: 'right' }}>{v}</b></div>
              ))}
            </div>
          </div>
          <div className="card soft">
            <div className="card-title"><span>Por qué importa</span></div>
            <p className="small" style={{ color: '#41596A', lineHeight: 1.6 }}>Un mismo lead puede registrarse por WhatsApp, luego por formulario de Facebook y después en la landing. Sin dedupe habría tres tarjetas y tres vendedores peleando por la misma persona.</p>
            <div className="card teal mt12" style={{ boxShadow: 'none' }}><b className="small">Cómo lo resuelve el CRM</b><ul className="small" style={{ margin: '8px 0 0 0', paddingLeft: 18, color: '#31514F', lineHeight: 1.65 }}><li>Al entrar cualquier lead se normaliza teléfono y correo.</li><li>Si coincide con uno existente, se fusiona como un nuevo evento en su cronología.</li><li>La campaña original (first touch) no se sobrescribe; se agrega la nueva atribución.</li><li>El lead sigue teniendo un solo dueño y una sola ficha.</li></ul></div>
          </div>
        </div>
      )}

      <Modal open={userModal === 'new'} onClose={() => setUserModal(null)} title="Nuevo usuario" sub="Se crea con contraseña temporal si la dejas vacía. El usuario puede activar 2FA al entrar." narrow
        footer={<><button className="btn ghost" onClick={() => setUserModal(null)}>Cancelar</button><button className="btn primary" type="submit" form="user-form" disabled={busy}>{busy ? 'Creando…' : 'Crear usuario'}</button></>}>
        <form id="user-form" className="form-grid" onSubmit={saveUser}>
          <div className="field full"><label>Nombre completo *</label><input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
          <div className="field full"><label>Correo *</label><input className="input" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} /></div>
          <div className="field"><label>Rol</label><select className="select" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}><option value="vendedor">Vendedor</option><option value="marketing">Marketing</option><option value="gerencia">Gerencia</option><option value="direccion">Dirección</option><option value="admin">Administrador</option></select></div>
          <div className="field"><label>Teléfono</label><input className="input" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="+52…" /></div>
          <div className="field full"><label>Cargo</label><input className="input" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Asesor inmobiliario" /></div>
          <div className="field full"><label>Contraseña temporal (opcional)</label><input className="input" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} placeholder="Si la dejas vacía se genera una" autoComplete="new-password" /></div>
        </form>
      </Modal>
      <Modal open={!!created} onClose={() => setCreated(null)} title="Usuario creado" sub="Comparte estos accesos por un canal seguro. La contraseña no se volverá a mostrar." narrow footer={<button className="btn primary" onClick={() => setCreated(null)}>Entendido</button>}>
        {created && <div className="stack"><div className="card soft"><div className="tiny muted">Correo</div><b>{created.email}</b></div><div className="card soft"><div className="tiny muted">Contraseña temporal</div><div className="row"><code style={{ fontSize: 15, fontWeight: 700 }}>{created.password}</code><button className="icon-btn" style={{ marginLeft: 'auto' }} onClick={() => { navigator.clipboard.writeText(created.password); toast.success('Copiada.'); }}><CopyIcon size={15} /></button></div></div></div>}
      </Modal>
    </div>
  );
}
