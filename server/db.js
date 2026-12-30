import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });
const dbPath = process.env.DB_PATH || path.join(dataDir, 'crm.db');

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

import { SCHEMA } from './schema.js';

db.exec(SCHEMA);

export function audit(userId, action, entity, entityId, detail, ip) {
  try {
    db.prepare('INSERT INTO audit_log (user_id, action, entity, entity_id, detail, ip, created_at) VALUES (?,?,?,?,?,?,?)')
      .run(userId || null, action, entity || null, entityId ? String(entityId) : null, detail ? (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 500) : null, ip || null, new Date().toISOString());
  } catch { /* audit must never crash the request */ }
}

export function getOrCreateSessionSetting(key, fallbackFactory) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (row) return row.value;
  const val = fallbackFactory();
  db.prepare('INSERT INTO settings (key, value) VALUES (?,?)').run(key, String(val));
  return String(val);
}

export function resetDatabase() {
  const tables = ['oauth_states','oauth_codes','audit_log','settings','integrations','appointments','guardias','notifications','files','messages','events','lead_tags','leads','campaign_budgets','campaigns','tags','stages','developments','channels','group_members','groups','sessions','users'];
  for (const t of tables) { try { db.exec(`DELETE FROM ${t}`); } catch { /* ignore */ } }
  try { db.exec(`DELETE FROM sqlite_sequence`); } catch { /* ignore */ }
}

const seedIfEmpty = async () => {
  const count = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (Number(count) === 0) {
    const { seedDatabase } = await import('./seed.js');
    seedDatabase(db);
  }
};
await seedIfEmpty();
