import { hashPassword } from './security.js';

export const DEMO_PASSWORD = 'Tayco2026!';

function mulberry32(a) {
  return function () {
    let t = (a += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261230);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const weighted = (pairs) => {
  const total = pairs.reduce((s, p) => s + p[1], 0);
  let r = rnd() * total;
  for (const [val, w] of pairs) { if ((r -= w) <= 0) return val; }
  return pairs[0][0];
};
const iso = (d) => new Date(d).toISOString();
const addMin = (d, n) => new Date(d.getTime() + n * 60000);
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
const atLocal = (base, dayOffset, h, min = 0) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + dayOffset, h, min, 0, 0);
const monthKey = (d) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;

export function seedDatabase(db) {
  const now = new Date();
  const ins = (sql, ...args) => db.prepare(sql).run(...args);

  db.exec('BEGIN');
  try {
    /* ---------------- Usuarios ---------------- */
    const hash = hashPassword(DEMO_PASSWORD);
    const users = [
      ['Xavier Portas', 'admin@tayco.mx', 'admin', '+525510000001', 'Administrador · Nodo'],
      ['Mariana Ruiz de Chávez', 'marketing@tayco.mx', 'marketing', '+525510000002', 'Marketing y CRM'],
      ['Gaby Ceballos', 'gerencia@tayco.mx', 'gerencia', '+525510000003', 'Gerencia de ventas'],
      ['Dirección Tayco', 'direccion@tayco.mx', 'direccion', '+525510000004', 'Dirección'],
      ['Jorge Luis León', 'vendedor@tayco.mx', 'vendedor', '+525510000005', 'Asesor inmobiliario'],
      ['Leticia Nieto', 'leticia@tayco.mx', 'vendedor', '+525510000006', 'Asesora inmobiliaria'],
      ['Martha Espinosa', 'martha@tayco.mx', 'vendedor', '+525510000007', 'Asesora inmobiliaria'],
      ['Lilianne Ocampo', 'lilianne@tayco.mx', 'vendedor', '+525510000008', 'Asesora inmobiliaria'],
      ['Rebeca Boy', 'rebeca@tayco.mx', 'vendedor', '+525510000009', 'Asesora inmobiliaria'],
      ['Víctor Ezeta', 'victor@tayco.mx', 'vendedor', '+525510000010', 'Asesor inmobiliario'],
      ['Alberto Raigosa', 'alberto@tayco.mx', 'gerencia', '+525510000011', 'Gerencia · Inventario'],
      ['Alejandro Ocampo', 'alejandro@tayco.mx', 'marketing', '+525510000012', 'Marketing'],
    ];
    const userIds = {};
    for (const u of users) {
      const r = ins('INSERT INTO users (name,email,role,phone,title,password_hash,created_at) VALUES (?,?,?,?,?,?,?)', ...u, hash, iso(addDays(now, -120)));
      userIds[u[1]] = Number(r.lastInsertRowid);
    }
    const sellers = ['vendedor@tayco.mx','leticia@tayco.mx','martha@tayco.mx','lilianne@tayco.mx','rebeca@tayco.mx','victor@tayco.mx'].map(e => userIds[e]);

    /* ---------------- Grupos ---------------- */
    const gCondado = Number(ins("INSERT INTO groups (name,color) VALUES ('El Condado','#0B7A75')").lastInsertRowid);
    ins("INSERT INTO groups (name,color) VALUES ('Expo Tu Casa','#C2740A')");
    for (const sid of sellers) ins('INSERT INTO group_members (group_id,user_id) VALUES (?,?)', gCondado, sid);

    /* ---------------- Canales ---------------- */
    const channelDefs = [
      ['facebook','Facebook','fb','#1877F2'], ['instagram','Instagram','ig','#D6249F'], ['whatsapp','WhatsApp','wa','#25D366'],
      ['google_ads','Google Ads','ga','#1A73E8'], ['web','Sitio web','web','#475569'], ['manual','Manual','manual','#7C8B97'],
      ['tiktok','TikTok','tt','#101828'], ['portal','Portal inmobiliario','portal','#7C3AED'],
    ];
    const ch = {};
    channelDefs.forEach((c, i) => {
      const r = ins('INSERT INTO channels (code,name,icon_key,color,active,sort) VALUES (?,?,?,?,1,?)', ...c, i);
      ch[c[0]] = Number(r.lastInsertRowid);
    });

    /* ---------------- Desarrollos ---------------- */
    ins(`INSERT INTO developments (name,slug,location,description,status,accent) VALUES (?,?,?,?,?,?)`, 'El Condado', 'el-condado', 'Mexicali, Baja California', 'Desarrollo residencial con casas, lotes y amenidades. Lotes desde 120 m² y casas modelo.', 'activo', '#0B7A75');
    const devCondado = 1;
    ins(`INSERT INTO developments (name,slug,location,description,status,accent) VALUES (?,?,?,?,?,?)`, 'El Condado · Fase 4', 'el-condado-f4', 'Mexicali, Baja California', 'Últimas manzanas de la fase 4 con vista al club de golf.', 'activo', '#C2740A');
    const devF4 = 2;

    /* ---------------- Etapas ---------------- */
    const stageDefs = [['Prospecto','open','#0B7A75'], ['Contactado','open','#1D7F8C'], ['Visita','open','#5B8DEF'], ['Cotización','open','#B26A00'], ['Ganado','won','#2F8F5B'], ['Perdido','lost','#B42318']];
    const st = {};
    stageDefs.forEach((s, i) => { const r = ins('INSERT INTO stages (name,position,kind,color) VALUES (?,?,?,?)', s[0], i + 1, s[1], s[2]); st[s[0]] = Number(r.lastInsertRowid); });

    /* ---------------- Etiquetas ---------------- */
    const tagDefs = [
      ['interes','Vivir','teal'], ['interes','Invertir','blue'],
      ['presupuesto','< 1 M','slate'], ['presupuesto','1–2 M','slate'], ['presupuesto','2–2.5 M','teal'], ['presupuesto','2.5–5 M','violet'], ['presupuesto','> 5 M','violet'],
      ['credito','Sí','green'], ['credito','No','amber'], ['credito','No sé','slate'],
      ['terreno','120–160 m²','slate'], ['terreno','160–200 m²','slate'], ['terreno','> 200 m²','slate'],
    ];
    const tg = {};
    tagDefs.forEach((t, i) => { const r = ins('INSERT INTO tags (category,label,color,sort) VALUES (?,?,?,?)', ...t, i); tg[`${t[0]}:${t[1]}`] = Number(r.lastInsertRowid); });

    /* ---------------- Campañas + presupuestos ---------------- */
    const campaignDefs = [
      ['Formulario 2611 · FB','facebook',devCondado,40000,1,'formulario'],
      ['Testing Ventas · clic a WhatsApp','whatsapp',devCondado,26000,1,'click_to_whatsapp'],
      ['Reels Lifestyle · IG','instagram',devCondado,14000,1,'formulario'],
      ['Búsqueda marca · Google Ads','google_ads',devCondado,16000,1,'busqueda'],
      ['Web El Condado','web',devCondado,4000,1,'formulario'],
    ];
    const camps = {};
    const campIds = [];
    for (const c of campaignDefs) { const r = ins('INSERT INTO campaigns (name,channel_id,development_id,monthly_budget,active,type,created_at) VALUES (?,?,?,?,?,?,?)', c[0], ch[c[1]], c[2], c[3], c[4], c[5], iso(addDays(now, -300))); camps[c[0]] = Number(r.lastInsertRowid); if (c[1] !== 'web') campIds.push(Number(r.lastInsertRowid)); }
    camps['Web El Condado'] = Number(db.prepare("SELECT id FROM campaigns WHERE name = 'Web El Condado'").get()?.id || 0) || camps['Web El Condado'];
    const campBudgetFactor = [1.0, 1.04, 0.97, 1.02, 0.95, 1.06, 0.98, 1.05, 0.96, 1.03, 0.99, 1.0];
    for (let m = 11; m >= 0; m--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m, 1));
      const key = monthKey(d);
      for (const c of campaignDefs.slice(0, 4)) {
        const amount = Math.round(c[3] * campBudgetFactor[(11 - m) % 12]);
        ins('INSERT INTO campaign_budgets (campaign_id, month, amount) VALUES (?,?,?)', camps[c[0]], key, amount);
      }
    }

    /* ---------------- Guardias (grid del plan) ---------------- */
    const todayWd = ((now.getDay() + 6) % 7) + 1;
    const addGuardia = (email, weekday, start, end, kind='shift') => ins('INSERT INTO guardias (user_id,weekday,start_time,end_time,kind,group_id) VALUES (?,?,?,?,?,?)', userIds[email], weekday, start, end, kind, gCondado);
    addGuardia('leticia@tayco.mx', 1, '14:30', '23:59');
    addGuardia('rebeca@tayco.mx', 1, '00:00', '14:29');
    addGuardia('martha@tayco.mx', 2, '00:00', '14:29');
    addGuardia('vendedor@tayco.mx', 2, '14:30', '23:59');
    addGuardia('vendedor@tayco.mx', 7, '14:30', '23:59');
    addGuardia('lilianne@tayco.mx', 3, '00:00', '14:29');
    addGuardia('lilianne@tayco.mx', 5, '00:00', '14:29');
    addGuardia('gerencia@tayco.mx', 3, '14:30', '23:59');
    addGuardia('gerencia@tayco.mx', 4, '00:00', '23:59', 'full');
    addGuardia('gerencia@tayco.mx', 5, '00:00', '23:59', 'full');
    addGuardia('gerencia@tayco.mx', 6, '14:30', '23:59');
    addGuardia('victor@tayco.mx', 7, '00:00', '14:29');
    // turno de hoy para el vendedor demo (si no coincide con su semana)
    const hasToday = db.prepare('SELECT 1 FROM guardias WHERE user_id = ? AND weekday = ?').get(userIds['vendedor@tayco.mx'], todayWd);
    if (!hasToday) addGuardia('vendedor@tayco.mx', todayWd, '14:30', '23:59');

    /* ---------------- Archivos ---------------- */
    const fileDefs = [
      ['PRECIOS_SEC1.png','Imagen','image/png','3.3 MB','Precios oficiales por sección · El Condado',14],
      ['MASTER.png','Imagen','image/png','4.4 MB','Master plan del desarrollo con manzanas',9],
      ['CASACLUB.png','Imagen','image/png','8.3 MB','Casa club y amenidades',6],
      ['BONO.png','Imagen','image/png','4.7 MB','Bono de lanzamiento vigente',3],
      ['Brochure CountryClub.pdf','PDF','application/pdf','9.5 MB','Brochure institucional de El Condado',22],
      ['Mapa de disponibilidad.pdf','PDF','application/pdf','2.1 MB','Lotes disponibles, apartados y vendidos',11],
      ['El Condado 4 (2).jpeg','Imagen','image/jpeg','42 KB','Render fachada fase 4',5],
      ['El Condado 3 (1).jpeg','Imagen','image/jpeg','39 KB','Render casa modelo',4],
    ];
    for (const f of fileDefs) ins('INSERT INTO files (name,type,mime,size_label,description,sent_count,uploaded_by,created_at) VALUES (?,?,?,?,?,?,?,?)', f[0], f[1], f[2], f[3], f[4], f[5], userIds['marketing@tayco.mx'], iso(addDays(now, -40)));

    /* ---------------- Leads ---------------- */
    const firstNames = ['Agustín','Patricia','Eduardo','Rosa','Héctor','Mariana','Diego','Sofía','Luis','Fernanda','Carlos','Daniela','Javier','Valeria','Ricardo','Andrea','Miguel','Paola','Fernando','Karla','Andrés','Lucía','Raúl','Elena','Iván','Gabriela','Óscar','Nayeli','Sergio','Diana','Emilio','Regina'];
    const lastNames = ['Villa','Camacho','Platas','Mendoza','Salas','Solís','Torres','Ramírez','Gutiérrez','Ortega','Castillo','Navarro','Ríos','Cárdenas','Herrera','Domínguez','Vargas','Cervantes','Ibarra','Fuentes','Robles','Aguilar','Medina','Cortés','Peña','Zamora','Márquez','Serrano','León','Cabrera','Escobedo','Bustamante'];
    const messagesLead = [
      'Hola, ¿sigue disponible El Condado?', '¿Cuál es el precio de la casa muestra?', 'Me interesa para invertir, ¿qué lotes quedan?',
      '¿Manejan crédito o solo contado?', '¿Me lo puedes mandar por correo?', '¿Tienen casas de 2 recámaras?',
      '¿Dónde queda el desarrollo?', 'Quiero agendar una visita el fin de semana', '¿Cuánto piden de enganche?', 'Me interesa el lote 14',
    ];
    const lostReasons = ['Presupuesto', 'Ubicación', 'Plazo', 'No contesta', 'Otro'];
    const sourceDetail = { facebook: 'Formulario 2611 · FB', instagram: 'Reels Lifestyle · IG', whatsapp: 'Testing Ventas · clic a WhatsApp', google_ads: 'Búsqueda marca · Google Ads', web: 'Web El Condado', manual: 'Alta manual' };

    function nextPhone(i) {
      const base = 5510000000 + i * 7919;
      return '+52' + String(base).slice(0, 10);
    }
    function addEvent(leadId, type, title, description, actorId, at, meta) {
      ins('INSERT INTO events (lead_id,type,title,description,actor_id,meta_json,created_at) VALUES (?,?,?,?,?,?,?)', leadId, type, title, description || null, actorId || null, meta ? JSON.stringify(meta) : null, iso(at));
    }
    function addTag(leadId, key, origin='manual', confirmed=1, confidence=null) {
      const id = tg[key]; if (!id) return;
      ins('INSERT OR IGNORE INTO lead_tags (lead_id,tag_id,origin,confidence,confirmed,created_at) VALUES (?,?,?,?,?,?)', leadId, id, origin, confidence, confirmed, iso(now));
    }
    function addMsg(leadId, direction, authorType, body, at, authorId = null, status='delivered') {
      ins('INSERT INTO messages (lead_id,direction,author_type,author_id,body,status,channel,created_at) VALUES (?,?,?,?,?,?,?,?)', leadId, direction, authorType, authorId, body, status, 'whatsapp', iso(at));
    }

    let leadSeq = 0;
    function createLead(o) {
      leadSeq++;
      const created = o.created;
      const stageId = st[o.stage];
      const r = ins(`INSERT INTO leads (name,phone,email,channel_id,campaign_id,development_id,stage_id,owner_id,score,priority,value,source_detail,interest,budget,credit,created_at,updated_at,last_contact_at,last_message,ai_active,ai_summary,lost_reason,won_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        o.name, o.phone || nextPhone(leadSeq), o.email || null, ch[o.channel], o.campaignId ?? null, o.devId || devCondado, stageId, o.owner ?? null, o.score ?? 3, o.priority || 'Media', o.value ?? null,
        o.sourceDetail || sourceDetail[o.channel] || null, o.interest || null, o.budget || null, o.credit || null, iso(created), iso(o.updated || created), o.lastContact ? iso(o.lastContact) : null, o.lastMessage || null, o.aiActive === false ? 0 : 1, o.aiSummary || null, o.lostReason || null, o.wonAt ? iso(o.wonAt) : null);
      const leadId = Number(r.lastInsertRowid);
      // tags ligadas a interés/presupuesto/crédito
      if (o.interest) addTag(leadId, `interes:${o.interest}`);
      if (o.budget) addTag(leadId, `presupuesto:${o.budget}`);
      if (o.credit) addTag(leadId, `credito:${o.credit}`);
      if (o.extraTags) for (const [key, origin, confirmed, conf] of o.extraTags) addTag(leadId, key, origin, confirmed, conf);
      return leadId;
    }

    /* -- 7 leads “historia” de la demo (siempre recientes respecto a ahora) -- */
    const jorge = userIds['vendedor@tayco.mx'];
    // 1. Agustín — creado hace 12 min, FB, Prospecto, sin tocar
    const agustinAt = addMin(now, -12);
    const agustin = createLead({ name: 'Agustín Villa Ramírez', phone: '+525511884865', email: 'agu.villa@correo.com', channel: 'facebook', campaignId: camps['Formulario 2611 · FB'], stage: 'Prospecto', owner: jorge, score: 3, priority: 'Media', created: agustinAt, lastMessage: 'Para vivir, tengo como 2.3 millones.', interest: 'Vivir', budget: '2–2.5 M', aiSummary: 'Busca casa para vivir, presupuesto ~2.3 M. Preguntó por crédito.', extraTags: [['credito:Sí','ia',0,0.84]] });
    addEvent(agustin, 'lead_created', 'Lead creado', 'Formulario 2611 · FB · El Condado', null, agustinAt, { channel: 'facebook' });
    addEvent(agustin, 'assigned', 'Asignado a Jorge Luis León', 'Guardia tarde · El Condado', null, agustinAt);
    addEvent(agustin, 'notification', 'Notificación al vendedor — entregada', 'WhatsApp · plantilla utility', null, agustinAt, { provider: 'demo', status: 'delivered' });
    addEvent(agustin, 'ai_replied', 'La IA respondió y envió brochure', 'Brochure CountryClub.pdf · Biblioteca', null, addMin(agustinAt, 1));
    addMsg(agustin, 'out', 'ia', '¡Hola Agustín! Te comparto el brochure de El Condado. ¿Lo buscas para vivir o para invertir?', addMin(agustinAt, 1));
    addMsg(agustin, 'in', 'lead', 'Para vivir, tengo como 2.3 millones.', addMin(agustinAt, 1));
    addMsg(agustin, 'out', 'ia', '¡Perfecto! ¿Piensas usar crédito o pagar de contado?', addMin(agustinAt, 2));

    // 2. Patricia — hace 2 h, WhatsApp IA
    const patAt = addMin(now, -125);
    const patricia = createLead({ name: 'Patricia Camacho', phone: '+525522019931', channel: 'whatsapp', campaignId: camps['Testing Ventas · clic a WhatsApp'], stage: 'Contactado', owner: jorge, score: 6, priority: 'Alta', created: patAt, lastContact: addMin(now, -34), lastMessage: '¿Cuál es el precio de la casa muestra?', interest: 'Invertir', aiSummary: 'Quiere invertir; pregunta precio de casa muestra y disponibilidad de lotes.' });
    addEvent(patricia, 'lead_created', 'Lead creado', 'Testing Ventas · clic a WhatsApp', null, patAt);
    addEvent(patricia, 'assigned', 'Asignado a Jorge Luis León', 'Guardia tarde · El Condado', null, patAt);
    addEvent(patricia, 'ai_replied', 'La IA respondió y envió brochure', 'Brochure CountryClub.pdf', null, addMin(patAt, 1));
    addEvent(patricia, 'stage_change', 'Etapa: Prospecto → Contactado', 'Primera respuesta del lead', jorge, addMin(now, -34));
    addMsg(patricia, 'in', 'lead', 'Hola, vi su anuncio de El Condado. ¿Cuál es el precio de la casa muestra?', patAt);
    addMsg(patricia, 'out', 'ia', '¡Hola Patricia! Gracias por escribir. Te comparto el brochure con precios y modelos.', addMin(patAt, 1));
    addMsg(patricia, 'in', 'lead', '¿Cuál es el precio de la casa muestra?', addMin(now, -34));

    // 3. Eduardo — Visita, sin tocar 7 h
    const eduAt = addDays(now, -1);
    const eduardo = createLead({ name: 'Eduardo Platas', phone: '+525521467788', email: 'eduardo.platas@correo.com', channel: 'instagram', campaignId: camps['Reels Lifestyle · IG'], stage: 'Visita', owner: jorge, score: 7, priority: 'Alta', value: 2850000, created: eduAt, lastContact: addMin(now, -430), lastMessage: '¿Me lo puedes mandar por correo?', interest: 'Vivir', budget: '2.5–5 M', credit: 'Sí', aiSummary: 'Agendó visita. Pidió brochure por correo. Interesado en casa con crédito.' });
    addEvent(eduardo, 'lead_created', 'Lead creado', 'Reels Lifestyle · IG', null, eduAt);
    addEvent(eduardo, 'assigned', 'Asignado a Jorge Luis León', 'Guardia tarde', null, eduAt);
    addEvent(eduardo, 'ai_replied', 'La IA respondió y envió brochure', 'Brochure CountryClub.pdf', null, addMin(eduAt, 2));
    addEvent(eduardo, 'stage_change', 'Etapa: Prospecto → Contactado', null, jorge, addDays(eduAt, 0.2));
    addEvent(eduardo, 'stage_change', 'Etapa: Contactado → Visita', 'Cita agendada en El Condado', jorge, addDays(eduAt, 0.8));
    addMsg(eduardo, 'in', 'lead', 'Hola, me interesa una casa de 3 recámaras. ¿Me lo puedes mandar por correo?', addMin(eduAt, 30));
    addMsg(eduardo, 'out', 'human', '¡Claro Eduardo! Te lo envío y te confirmo la visita del jueves a las 11:00.', addMin(eduAt, 42), jorge);
    // 4. Rosa — Cotización, Google Ads
    const rosaAt = addDays(now, -4);
    const rosa = createLead({ name: 'Rosa Mendoza', phone: '+525530981122', email: 'rosa.m@correo.com', channel: 'google_ads', campaignId: camps['Búsqueda marca · Google Ads'], stage: 'Cotización', owner: userIds['leticia@tayco.mx'], score: 8, priority: 'Alta', value: 2400000, created: rosaAt, lastContact: addDays(now, -1), lastMessage: 'Me interesa el lote 14', interest: 'Invertir', budget: '2–2.5 M', credit: 'No', aiSummary: 'Inversionista. Lote 14 cotizado en $2.4 M. Pide condiciones de pago.' });
    addEvent(rosa, 'lead_created', 'Lead creado', 'Búsqueda marca · Google Ads', null, rosaAt);
    addEvent(rosa, 'assigned', 'Asignado a Leticia Nieto', 'Guardia tarde', null, rosaAt);
    addEvent(rosa, 'ai_replied', 'La IA respondió y envió brochure', 'MASTER.png', null, addMin(rosaAt, 2));
    addEvent(rosa, 'stage_change', 'Etapa: Prospecto → Contactado', null, userIds['leticia@tayco.mx'], addDays(rosaAt, 0.1));
    addEvent(rosa, 'stage_change', 'Etapa: Contactado → Visita', 'Visitó El Condado', userIds['leticia@tayco.mx'], addDays(rosaAt, 1));
    addEvent(rosa, 'stage_change', 'Etapa: Visita → Cotización', 'Cotización enviada · lote 14', userIds['leticia@tayco.mx'], addDays(rosaAt, 2));
    addMsg(rosa, 'in', 'lead', 'Me interesa el lote 14', addDays(now, -1));
    addMsg(rosa, 'out', 'human', 'Hola Rosa, el lote 14 está en $2,400,000. Te comparto la cotización.', addDays(now, -1), userIds['leticia@tayco.mx']);

    // 5. Héctor — Web, sin asignar (cola)
    const hectorAt = addDays(now, -1);
    createLead({ name: 'Héctor Salas', phone: '+525530981199', channel: 'web', campaignId: camps['Web El Condado'], stage: 'Prospecto', owner: null, score: 2, priority: 'Media', created: hectorAt, aiSummary: 'Solicitó información desde el sitio web. Aún sin etiquetas.' });

    // 6. Mariana Solís — WhatsApp, contactado
    const solisAt = addMin(now, -75);
    const solis = createLead({ name: 'Mariana Solís', phone: '+525577120345', channel: 'whatsapp', campaignId: camps['Testing Ventas · clic a WhatsApp'], stage: 'Contactado', owner: jorge, score: 5, priority: 'Media', created: solisAt, lastContact: addMin(now, -40), lastMessage: '¿Tienen casas de 2 recámaras?', interest: 'Vivir', budget: '1–2 M', aiSummary: 'Busca casa de 2 recámaras para vivir; presupuesto 1–2 M.' });
    addEvent(solis, 'lead_created', 'Lead creado', 'Testing Ventas · clic a WhatsApp', null, solisAt);
    addEvent(solis, 'assigned', 'Asignado a Jorge Luis León', 'Guardia tarde', null, solisAt);
    addEvent(solis, 'ai_replied', 'La IA respondió y envió brochure', 'El Condado 4 (2).jpeg', null, addMin(solisAt, 1));
    addEvent(solis, 'stage_change', 'Etapa: Prospecto → Contactado', null, jorge, addMin(now, -40));
    addMsg(solis, 'in', 'lead', 'Hola, ¿tienen casas de 2 recámaras?', addMin(solisAt, -40));
    addMsg(solis, 'out', 'human', '¡Hola Mariana! Sí, tenemos modelos de 2 recámaras. ¿Buscas crédito o contado?', addMin(now, -38), jorge);

    // 7. Diego Torres — IG, prospecto, asignado
    const diegoAt = addMin(now, -25);
    const diego = createLead({ name: 'Diego Torres', phone: '+525588771234', email: 'diego.t@correo.com', channel: 'instagram', campaignId: camps['Reels Lifestyle · IG'], stage: 'Prospecto', owner: jorge, score: 4, priority: 'Media', created: diegoAt, lastMessage: 'Me interesa el lote 22', interest: 'Invertir', budget: '2–2.5 M', aiSummary: 'Interesado en lote 22 para inversión.' });
    addEvent(diego, 'lead_created', 'Lead creado', 'Reels Lifestyle · IG', null, diegoAt);
    addEvent(diego, 'assigned', 'Asignado a Jorge Luis León', 'Guardia tarde', null, diegoAt);
    addEvent(diego, 'ai_replied', 'La IA respondió y envió brochure', 'MASTER.png', null, addMin(diegoAt, 1));
    addMsg(diego, 'in', 'lead', 'Hola, me interesa el lote 22. ¿Sigue disponible?', diegoAt);
    addMsg(diego, 'out', 'ia', '¡Hola Diego! Sí, el lote 22 está disponible. ¿Lo buscas para invertir o para vivir?', addMin(diegoAt, 1));

    // Citas de ejemplo en horario laboral (una sola cita por lead)
    const visitTomorrow = atLocal(now, 1, 11, 0);
    const callSlot = (now.getHours() > 17 || (now.getHours() === 17 && now.getMinutes() > 0)) ? atLocal(now, 1, 10, 0) : atLocal(now, 0, 17, 0);
    const visitAfterTomorrow = atLocal(now, 2, 13, 0);
    ins('INSERT INTO appointments (lead_id,owner_id,title,start_at,status,notes) VALUES (?,?,?,?,?,?)', eduardo, jorge, 'Visita a El Condado · casa muestra', iso(visitTomorrow), 'programada', 'Llevar brochure impreso y mapa de disponibilidad.');
    ins('INSERT INTO appointments (lead_id,owner_id,title,start_at,status,notes) VALUES (?,?,?,?,?,?)', patricia, jorge, 'Llamada de seguimiento', iso(callSlot), 'programada', 'Confirmar presupuesto y forma de pago.');
    ins('INSERT INTO appointments (lead_id,owner_id,title,start_at,status,notes) VALUES (?,?,?,?,?,?)', solis, jorge, 'Visita a El Condado · recorrido de modelos', iso(visitAfterTomorrow), 'programada', 'Confirmar acompañantes y modelo de interés.');

    /* -- leads de relleno para los últimos 12 meses -- */
    const monthCounts = [28, 32, 35, 38, 42, 40, 44, 46, 47, 49, 51, 47];
    const demoFresh = 7;
    for (let back = 11; back >= 0; back--) {
      const count = monthCounts[11 - back];
      for (let k = 0; k < count; k++) {
        const name = `${pick(firstNames)} ${pick(lastNames)} ${pick(['Ramírez','García','López','Hernández','Martínez','Sánchez','Pérez','Gómez','Díaz','Ruiz'])}`;
        const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));
        const daysInMonth = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0)).getUTCDate();
        const day = 1 + Math.floor(rnd() * Math.min(daysInMonth, back === 0 ? now.getUTCDate() : daysInMonth));
        const created = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), day, 8 + Math.floor(rnd() * 12), Math.floor(rnd() * 60)));
        if (created > now) created.setTime(now.getTime() - (k + 1) * 3600000 * 3);
        const channel = weighted([['facebook', 34], ['whatsapp', 24], ['instagram', 16], ['google_ads', 12], ['web', 7], ['manual', 4], ['tiktok', 3]]);
        const campMap = { facebook: camps['Formulario 2611 · FB'], whatsapp: camps['Testing Ventas · clic a WhatsApp'], instagram: camps['Reels Lifestyle · IG'], google_ads: camps['Búsqueda marca · Google Ads'], web: camps['Web El Condado'] };
        let stage;
        if (back === 0) stage = weighted([['Prospecto', 35], ['Contactado', 22], ['Visita', 13], ['Cotización', 8], ['Ganado', 8], ['Perdido', 14]]);
        else stage = weighted([['Ganado', 11], ['Perdido', 55], ['Prospecto', 10], ['Contactado', 10], ['Visita', 8], ['Cotización', 6]]);
        const owner = rnd() < 0.05 ? null : pick(sellers);
        const interest = weighted([['Vivir', 64], ['Invertir', 36]]);
        const budget = pick(['< 1 M', '1–2 M', '2–2.5 M', '2–2.5 M', '2.5–5 M', '> 5 M']);
        const credit = weighted([['Sí', 34], ['No', 30], ['No sé', 36]]);
        const score = 1 + Math.floor(rnd() * 9);
        const stagePos = stageDefs.findIndex(s => s[0] === stage) + 1;
        const value = stagePos >= 3 ? (1500000 + Math.floor(rnd() * 4000000)) : null;
        const wonAt = stage === 'Ganado' ? addDays(created, 3 + rnd() * 18) : null;
        const lastContact = stage === 'Prospecto' ? null : addDays(created, 0.2 + rnd() * 3);
        const lastMessage = pick(messagesLead);
        const leadId = createLead({ name, channel, campaignId: campMap[channel] ?? null, stage, owner, score, priority: weighted([['Alta', 25], ['Media', 55], ['Baja', 20]]), value, created, lastContact, lastMessage, interest: rnd() < 0.78 ? interest : null, budget: rnd() < 0.62 ? budget : null, credit: rnd() < 0.38 ? credit : null, aiSummary: `Interés detectado: ${interest}. Presupuesto ${budget}.`, lostReason: stage === 'Perdido' ? pick(lostReasons) : null, wonAt });
        addEvent(leadId, 'lead_created', 'Lead creado', sourceDetail[channel] || 'Canal manual', null, created, { channel });
        if (owner) addEvent(leadId, 'assigned', 'Asignado a ' + (users.find(u => userIds[u[1]] === owner)?.[0] || 'vendedor'), 'Guardia activa', null, addMin(created, 1));
        if (rnd() < 0.72) addEvent(leadId, 'ai_replied', 'La IA respondió y envió brochure', pick(['Brochure CountryClub.pdf', 'PRECIOS_SEC1.png', 'MASTER.png']), null, addMin(created, 2));
        // eventos de avance de etapa hasta la etapa final
        let prevStage = 1;
        const openCount = stagePos >= 5 ? 4 : (stage === 'Perdido' ? 1 + Math.floor(rnd() * 3) : stagePos);
        for (let s = 2; s <= openCount; s++) {
          const to = s === 5 && stage !== 'Ganado' ? 4 : s;
          if (to <= prevStage) continue;
          addEvent(leadId, 'stage_change', `Etapa: ${stageDefs[prevStage - 1][0]} → ${stageDefs[to - 1][0]}`, null, owner, addDays(created, 0.3 * s + rnd()));
          prevStage = to;
        }
        if (stage === 'Perdido') addEvent(leadId, 'stage_change', `Etapa: ${stageDefs[prevStage - 1][0]} → Perdido`, 'Motivo: ' + pick(lostReasons), owner, addDays(created, 4 + rnd() * 8));
        if (stage === 'Ganado') addEvent(leadId, 'won', 'Oportunidad ganada', 'Venta cerrada · El Condado', owner, wonAt || addDays(created, 12));
        // mensajes para hilos variados
        if (back === 0 && rnd() < 0.4) {
          const t = addMin(created, 5 + rnd() * 30);
          addMsg(leadId, 'in', 'lead', lastMessage, t);
          addMsg(leadId, 'out', 'ia', pick(['¡Hola! Gracias por escribir a El Condado. Te comparto el brochure.', '¡Claro! ¿Lo buscas para vivir o para invertir?', 'Te comparto los precios actualizados. ¿Te agendo una visita?']), addMin(t, 1));
          if (rnd() < 0.5) addMsg(leadId, 'out', 'human', 'Hola, soy tu asesor de El Condado. ¿Te llamo en un rato?', addMin(t, 15), owner || jorge);
        }
      }
    }

    /* ---------------- Notificaciones ---------------- */
    const notif = (userId, leadId, title, body, type, minsAgo) => ins('INSERT INTO notifications (user_id,lead_id,title,body,type,read,created_at) VALUES (?,?,?,?,?,?,?)', userId, leadId, title, body, type, 0, iso(addMin(now, -minsAgo)));
    notif(jorge, agustin, 'Nuevo lead asignado', 'Agustín Villa Ramírez · El Condado · abre el lead para atenderlo.', 'new_lead', 12);
    notif(jorge, eduardo, 'Lead sin tocar', 'Eduardo Platas lleva 7 h sin actividad. Tienes 24 h para responder.', 'alert', 15);
    notif(jorge, patricia, 'El lead respondió', 'Patricia Camacho aceptó retomar la conversación por WhatsApp.', 'reply', 34);
    notif(userIds['marketing@tayco.mx'], agustin, 'Etiqueta sugerida por IA', 'Agustín Villa Ramírez · Crédito · Sí (confianza 0.84).', 'ai', 10);
    notif(userIds['marketing@tayco.mx'], rosa, 'Campaña al 92 % de presupuesto', 'Búsqueda marca · Google Ads · revisa CPL de la semana.', 'budget', 180);
    notif(userIds['gerencia@tayco.mx'], eduardo, 'Visita programada', 'Eduardo Platas · visita a El Condado hoy.', 'appointment', 60);
    notif(userIds['admin@tayco.mx'], null, 'Respaldo y conexiones', 'Hay integraciones pendientes de configurar: WhatsApp Cloud API y Google OAuth.', 'system', 240);

    /* ---------------- Integraciones ---------------- */
    const providers = ['whatsapp','meta','instagram','google_oauth','google_ads','twilio','openrouter','email','tiktok','portals','webhooks'];
    for (const p of providers) ins('INSERT INTO integrations (provider,status,updated_at) VALUES (?,?,?)', p, 'not_connected', iso(now));

    /* ---------------- Settings ---------------- */
    ins("INSERT INTO settings (key,value) VALUES ('brand_name','Tayco CRM')");
    ins("INSERT INTO settings (key,value) VALUES ('brand_primary','#0B7A75')");
    ins("INSERT INTO settings (key,value) VALUES ('brand_accent','#F4B860')");
    ins("INSERT INTO settings (key,value) VALUES ('dedupe_mode','always')");
    ins("INSERT INTO settings (key,value) VALUES ('business_hours','10:00–14:30 y 14:30–19:00')");

    db.exec('COMMIT');
    console.log(`[seed] Base demo lista: ${leadSeq} leads, ${users.length} usuarios, ${providers.length} conectores.`);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('server/seed.js')) {
  const { DatabaseSync } = await import('node:sqlite');
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const { SCHEMA } = await import('./schema.js');
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
  fs.mkdirSync(dir, { recursive: true });
  const p = process.env.DB_PATH || path.join(dir, 'crm.db');
  if (process.argv.includes('--fresh') && fs.existsSync(p)) { try { fs.unlinkSync(p); } catch {} }
  const d = new DatabaseSync(p);
  d.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = OFF;');
  d.exec(SCHEMA);
  const tables = ['settings','integrations','appointments','guardias','notifications','files','messages','events','lead_tags','leads','campaign_budgets','campaigns','tags','stages','developments','channels','group_members','groups','sessions','users','audit_log','oauth_states'];
  for (const t of tables) { try { d.exec(`DELETE FROM ${t}`); } catch {} }
  try { d.exec('DELETE FROM sqlite_sequence'); } catch {}
  seedDatabase(d);
  d.close();
}
