import React, { useEffect, useState } from 'react';
import { Building2, MapPin, Layers, FileText, Map, ArrowUpRight, Image as ImageIcon } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { ChannelIcon, money, EmptyState } from '../components/ui';

export default function Desarrollos() {
  const { meta } = useAuth();
  const [campaigns, setCampaigns] = useState([]); const [files, setFiles] = useState([]);
  useEffect(() => { api.get('/campaigns').then(r => setCampaigns(r.campaigns || [])).catch(() => {}); api.get('/files').then(r => setFiles(r.files || [])).catch(() => {}); }, []);
  const devs = meta?.developments || [];
  return (
    <div className="page-wrap">
      <div className="page-head">
        <div><h1 className="page-title">Desarrollos</h1><p className="page-sub">Catálogo base de proyectos para atribuir leads, campañas y biblioteca. El mapa de disponibilidad de lotes (muy usado por gerencia) queda como módulo de Fase 2.</p></div>
      </div>
      {devs.length === 0 ? <div className="card"><EmptyState icon={<Building2 size={24} />} title="Sin desarrollos" text="Da de alta El Condado para empezar." /></div> : (
        <div className="grid-2">
          {devs.map((d, idx) => {
            const devCamps = campaigns.filter(c => c.developmentId === d.id);
            return (
              <div key={d.id} className="card flush">
                <div style={{ height: 170, background: idx === 0 ? 'linear-gradient(135deg,#0B4F4B 0%,#0B7A75 45%,#5BB6AE 100%)' : 'linear-gradient(135deg,#5A3B12 0%,#B26A00 55%,#F4B860 100%)', position: 'relative', overflow: 'hidden' }}>
                  <div style={{ position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(rgba(255,255,255,.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.08) 1px, transparent 1px)', backgroundSize: '28px 28px' }} />
                  <div style={{ position: 'absolute', left: 20, bottom: 16, color: '#fff', zIndex: 2 }}>
                    <span className="chip" style={{ background: 'rgba(255,255,255,.18)', color: '#fff', backdropFilter: 'blur(6px)' }}>{d.status === 'activo' ? 'Desarrollo activo' : d.status}</span>
                    <h2 style={{ color: '#fff', fontSize: 25, marginTop: 8, letterSpacing: '-.025em' }}>{d.name}</h2>
                    <div className="row" style={{ gap: 5, marginTop: 4, fontSize: 12.5, opacity: .92 }}><MapPin size={14} /> {d.location}</div>
                  </div>
                  <Building2 size={110} color="rgba(255,255,255,.14)" style={{ position: 'absolute', right: 18, top: 18 }} />
                </div>
                <div style={{ padding: 18 }}>
                  <p className="small" style={{ color: '#455D6A', lineHeight: 1.55 }}>{d.description}</p>
                  <div className="grid-3 mt16" style={{ gap: 9 }}>
                    <div className="card soft" style={{ padding: '10px 12px', boxShadow: 'none' }}><div className="tiny muted"><Layers size={12} style={{ verticalAlign: '-2px' }} /> Campañas</div><b style={{ fontSize: 18 }}>{devCamps.length}</b></div>
                    <div className="card soft" style={{ padding: '10px 12px', boxShadow: 'none' }}><div className="tiny muted"><FileText size={12} style={{ verticalAlign: '-2px' }} /> Biblioteca</div><b style={{ fontSize: 18 }}>{files.length}</b></div>
                    <div className="card soft" style={{ padding: '10px 12px', boxShadow: 'none' }}><div className="tiny muted"><Map size={12} style={{ verticalAlign: '-2px' }} /> Lotes</div><b style={{ fontSize: 13, color: '#8A5300' }}>Fase 2</b></div>
                  </div>
                  <div className="row wrap mt16" style={{ gap: 6 }}>{devCamps.slice(0, 4).map(c => <span key={c.id} className="chip outline sm"><ChannelIcon code={c.channel.iconKey} size="sm" /> {c.name.split('·')[0].trim()}</span>)}</div>
                  <div className="card amber mt16" style={{ boxShadow: 'none', padding: '10px 12px', display: 'flex', gap: 9, alignItems: 'flex-start' }}><Map size={17} color="#8A5300" style={{ flexShrink: 0, marginTop: 1 }} /><div className="small" style={{ color: '#6F4A08' }}><b>Mapa de disponibilidad · siguiente fase.</b> Cuadrícula de lotes (disponible / apartado / vendido), precios, m² y notas para gerencia y vendedores. Puerto y modelo de datos ya considerados en la arquitectura.</div></div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
