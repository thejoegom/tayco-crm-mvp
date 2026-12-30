import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, FileText, Image as ImageIcon, FileVideo, File, Send, Eye, Plus, FolderOpen } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Modal, EmptyState, dateTime, cx, errText, useToast } from '../components/ui';

const TYPE_ICON = { Imagen: ImageIcon, PDF: FileText, Video: FileVideo, Documento: File };

export default function Biblioteca() {
  const { perms } = useAuth(); const toast = useToast();
  const [files, setFiles] = useState([]); const [loading, setLoading] = useState(true); const [upOpen, setUpOpen] = useState(false); const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', type: 'PDF', description: '', size_label: '2.4 MB' });
  const load = useCallback(async () => { try { const r = await api.get('/files'); setFiles(r.files || []); } catch (e) { toast.error(errText(e)); } finally { setLoading(false); } }, [toast]);
  useEffect(() => { load(); }, [load]);
  const totalSent = files.reduce((s, f) => s + f.sent_count, 0);
  const upload = async (e) => {
    e.preventDefault(); if (!form.name.trim()) { toast.warn('Escribe el nombre del archivo.'); return; }
    setSaving(true);
    try { await api.post('/files', form); toast.success('Archivo agregado a la Biblioteca. Ya puede compartirse en chats y por la IA.'); setUpOpen(false); setForm({ name: '', type: 'PDF', description: '', size_label: '2.4 MB' }); load(); }
    catch (err) { toast.error(errText(err)); } finally { setSaving(false); }
  };
  const share = async (f) => { try { await navigator.clipboard.writeText(f.name); toast.success(`“${f.name}” listo para compartir. Adjúntalo desde Conversaciones o el Lead 360.`); } catch { toast.info('Adjunta el archivo desde la conversación del lead.'); } };

  return (
    <div className="page-wrap">
      <div className="page-head">
        <div><h1 className="page-title">Biblioteca</h1><p className="page-sub">Lo único que vendedores e IA pueden compartir: brochure, mapas, precios y fotos oficiales. Todo envío queda auditado.</p></div>
        {perms.manageLibrary && <div className="page-actions"><button className="btn primary" onClick={() => setUpOpen(true)}><Upload size={16} /> Subir archivo</button></div>}
      </div>
      <div className="kpi-grid four">
        <div className="kpi"><div className="lab">Archivos</div><div className="val">{files.length}</div><div className="delta neutral">aprobados para compartir</div></div>
        <div className="kpi"><div className="lab">Envíos totales</div><div className="val">{totalSent}</div><div className="delta neutral">desde chats, IA y vendedores</div></div>
        <div className="kpi"><div className="lab">Almacenamiento</div><div className="val">31 <small>MB</small></div><div className="delta neutral">de 1 GB disponibles · 3 %</div></div>
        <div className="kpi"><div className="lab">Caducidad</div><div className="val" style={{ fontSize: 19, marginTop: 10 }}>Sin caducidad</div><div className="delta neutral">se conservan hasta que los borres</div></div>
      </div>
      {loading ? <div className="grid-4">{[1,2,3,4,5,6,7,8].map(i => <div key={i} className="skeleton" style={{ height: 190 }} />)}</div> : files.length === 0 ? (
        <div className="card"><EmptyState icon={<FolderOpen size={24} />} title="Biblioteca vacía" text="Sube el brochure y los mapas de El Condado para que el equipo y la IA los compartan." action={perms.manageLibrary ? <button className="btn primary" onClick={() => setUpOpen(true)}><Plus size={16} /> Subir primer archivo</button> : null} /></div>
      ) : (
        <div className="grid-4 stagger">
          {files.map(f => {
            const Icon = TYPE_ICON[f.type] || File;
            return (
              <div key={f.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ height: 86, borderRadius: 12, background: f.type === 'PDF' ? 'linear-gradient(135deg,#FDF1E6,#F8D8C2)' : f.type === 'Imagen' ? 'linear-gradient(135deg,#E6F3F7,#C8E1EC)' : 'linear-gradient(135deg,#EFEAFB,#DCD2F4)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
                  <Icon size={34} color={f.type === 'PDF' ? '#B46100' : f.type === 'Imagen' ? '#1B6C86' : '#5B3FC4'} />
                  <span className="chip outline sm" style={{ position: 'absolute', top: 8, left: 8, background: 'rgba(255,255,255,.85)' }}>{f.type}</span>
                  <span className="chip teal sm" style={{ position: 'absolute', bottom: 8, right: 8 }}>{f.sent_count} envíos</span>
                </div>
                <div>
                  <b style={{ fontSize: 13.5, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={f.name}>{f.name}</b>
                  <div className="tiny muted" style={{ marginTop: 3 }}>{f.size_label} · {f.uploaded_by_name || 'Marketing'}</div>
                </div>
                <p className="small muted" style={{ flex: 1 }}>{f.description}</p>
                <div className="row" style={{ gap: 6 }}>
                  <button className="btn soft sm grow" onClick={() => share(f)}><Send size={14} /> Compartir</button>
                  <button className="btn ghost sm icon" title="Vista previa" onClick={() => toast.info('Vista previa demo: el archivo real se conecta al bucket S3 en producción.')}><Eye size={15} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <p className="tiny muted mt16">Los vendedores solo pueden enviar archivos de esta biblioteca; no tienen acceso a adjuntos externos desde el CRM. Próximo paso (F2): carga real a S3/R2 con URLs firmadas y antivirus.</p>

      <Modal open={upOpen} onClose={() => setUpOpen(false)} title="Subir archivo a la Biblioteca" sub="Metadatos del archivo. En producción se carga al bucket S3/R2 con URL firmada." narrow
        footer={<><button className="btn ghost" onClick={() => setUpOpen(false)}>Cancelar</button><button className="btn primary" type="submit" form="upload-form" disabled={saving}>{saving ? 'Guardando…' : 'Agregar archivo'}</button></>}>
        <form id="upload-form" className="form-grid" onSubmit={upload}>
          <div className="field full"><label>Nombre del archivo *</label><input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Ej. Brochure El Condado Fase 4.pdf" /></div>
          <div className="field"><label>Tipo</label><select className="select" value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>{Object.keys(TYPE_ICON).map(t => <option key={t}>{t}</option>)}</select></div>
          <div className="field"><label>Tamaño aproximado</label><input className="input" value={form.size_label} onChange={e => setForm(f => ({ ...f, size_label: e.target.value }))} /></div>
          <div className="field full"><label>Descripción</label><input className="input" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="¿Para qué sirve y cuándo compartirlo?" /></div>
        </form>
      </Modal>
    </div>
  );
}
