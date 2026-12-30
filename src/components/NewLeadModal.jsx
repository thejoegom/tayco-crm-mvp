import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserPlus, AlertCircle } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Modal, ChannelIcon, errText, useToast } from './ui';

export const openNewLead = () => window.dispatchEvent(new Event('tayco:new-lead'));

export default function NewLeadModal({ open, onClose }) {
  const { meta, perms, user } = useAuth();
  const toast = useToast(); const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', phone: '', email: '', channel_id: '', campaign_id: '', development_id: '', owner_id: '', priority: 'Media', note: '' });
  const [campaigns, setCampaigns] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setForm({ name: '', phone: '', email: '', channel_id: meta?.channels?.find(c => c.code === 'manual')?.id || meta?.channels?.[0]?.id || '', campaign_id: '', development_id: meta?.developments?.[0]?.id || '', owner_id: '', priority: 'Media', note: '' });
    api.get('/campaigns').then(r => setCampaigns(r.campaigns || [])).catch(() => {});
  }, [open, meta]);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const submit = async (e) => {
    e.preventDefault(); if (!form.name.trim() || !form.channel_id) { setError('Nombre y canal son obligatorios.'); return; }
    setSaving(true); setError(null);
    try {
      const payload = { name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim(), channel_id: Number(form.channel_id), campaign_id: form.campaign_id ? Number(form.campaign_id) : null, development_id: form.development_id ? Number(form.development_id) : 1, priority: form.priority, note: form.note.trim() };
      if (perms.viewAllLeads && form.owner_id) payload.owner_id = Number(form.owner_id);
      const res = await api.post('/leads', payload);
      toast.success(`Lead ${res.lead.name} creado y normalizado.`);
      window.dispatchEvent(new Event('tayco:leads-changed'));
      onClose(); navigate(`/leads/${res.lead.id}`);
    } catch (err) {
      setError(errText(err));
      if (err.data?.duplicateId) setError(errText(err) + ' Ábrelo para no duplicar.');
    } finally { setSaving(false); }
  };

  const channels = meta?.channels || [];
  const sellers = (meta?.users || []).filter(u => u.role === 'vendedor');
  const filteredCamps = campaigns.filter(c => !form.channel_id || c.channel.id === Number(form.channel_id));

  return (
    <Modal open={open} onClose={onClose} title="Nuevo lead" sub="Alta rápida · el teléfono y correo se normalizan y se busca duplicado automáticamente."
      footer={<><button type="button" className="btn ghost" onClick={onClose}>Cancelar</button><button type="submit" form="new-lead-form" className="btn primary" disabled={saving}>{saving ? 'Creando…' : 'Crear lead'}</button></>}>
      <form id="new-lead-form" onSubmit={submit} className="form-grid">
        {error && <div className="login-alert full" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><AlertCircle size={16} />{error}</div>}
        <div className="field full"><label>Nombre completo *</label><input className="input" autoFocus value={form.name} onChange={e => set('name', e.target.value)} placeholder="Ej. Agustín Villa Ramírez" maxLength={120} /></div>
        <div className="field"><label>Teléfono</label><input className="input" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="55 1234 5678" inputMode="tel" /></div>
        <div className="field"><label>Correo</label><input className="input" type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="correo@ejemplo.com" /></div>
        <div className="field full">
          <label>Canal de origen * <span className="muted small" style={{ fontWeight: 400 }}>· solo elige el icono</span></label>
          <div className="row wrap" style={{ gap: 7 }}>
            {channels.filter(c => c.active).map(c => (
              <button type="button" key={c.id} onClick={() => set('channel_id', c.id)} className={`fchip ${Number(form.channel_id) === c.id ? 'on' : ''}`} title={c.name}>
                <ChannelIcon code={c.icon_key} size="sm" /> <span>{c.name}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="field"><label>Campaña (opcional)</label><select className="select" value={form.campaign_id} onChange={e => set('campaign_id', e.target.value)}><option value="">Sin campaña</option>{filteredCamps.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div className="field"><label>Desarrollo</label><select className="select" value={form.development_id} onChange={e => set('development_id', e.target.value)}>{meta?.developments?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
        {perms.viewAllLeads && sellers.length > 0 && (
          <div className="field"><label>Asignar a</label><select className="select" value={form.owner_id} onChange={e => set('owner_id', e.target.value)}><option value="">Guardia activa (automático)</option>{sellers.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
        )}
        <div className="field"><label>Prioridad</label><select className="select" value={form.priority} onChange={e => set('priority', e.target.value)}>{['Alta', 'Media', 'Baja'].map(p => <option key={p}>{p}</option>)}</select></div>
        <div className="field full"><label>Nota inicial (opcional)</label><textarea className="textarea" value={form.note} onChange={e => set('note', e.target.value)} placeholder="Lo que el lead pidió o el contexto de la llamada…" maxLength={500} /></div>
      </form>
    </Modal>
  );
}
