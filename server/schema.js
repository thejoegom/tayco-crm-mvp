export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, role TEXT NOT NULL CHECK(role IN ('admin','marketing','gerencia','direccion','vendedor')),
  phone TEXT, title TEXT, password_hash TEXT NOT NULL, totp_secret_enc TEXT, totp_enabled INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1, failed_attempts INTEGER NOT NULL DEFAULT 0, locked_until TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, csrf_token TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, ip TEXT, user_agent TEXT,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS groups (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, color TEXT DEFAULT '#0B7A75');
CREATE TABLE IF NOT EXISTS group_members (group_id INTEGER NOT NULL, user_id INTEGER NOT NULL, PRIMARY KEY(group_id,user_id));
CREATE TABLE IF NOT EXISTS channels (
  id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL, icon_key TEXT NOT NULL, color TEXT, active INTEGER NOT NULL DEFAULT 1, sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS developments (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, location TEXT, description TEXT, status TEXT NOT NULL DEFAULT 'activo', accent TEXT DEFAULT '#0B7A75'
);
CREATE TABLE IF NOT EXISTS stages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, position INTEGER NOT NULL, kind TEXT NOT NULL DEFAULT 'open' CHECK(kind IN ('open','won','lost')), color TEXT DEFAULT '#0B7A75'
);
CREATE TABLE IF NOT EXISTS tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT, category TEXT NOT NULL, label TEXT NOT NULL, color TEXT DEFAULT 'teal', sort INTEGER DEFAULT 0,
  UNIQUE(category, label)
);
CREATE TABLE IF NOT EXISTS campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, channel_id INTEGER NOT NULL, development_id INTEGER, monthly_budget INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1, type TEXT DEFAULT 'formulario', created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(channel_id) REFERENCES channels(id), FOREIGN KEY(development_id) REFERENCES developments(id)
);
CREATE TABLE IF NOT EXISTS campaign_budgets (campaign_id INTEGER NOT NULL, month TEXT NOT NULL, amount INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(campaign_id, month));
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, phone TEXT, email TEXT, channel_id INTEGER NOT NULL, campaign_id INTEGER, development_id INTEGER,
  stage_id INTEGER NOT NULL, owner_id INTEGER, score INTEGER NOT NULL DEFAULT 3, priority TEXT NOT NULL DEFAULT 'Media' CHECK(priority IN ('Alta','Media','Baja')),
  value INTEGER, source_detail TEXT, interest TEXT, budget TEXT, credit TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, last_contact_at TEXT, last_message TEXT, ai_active INTEGER NOT NULL DEFAULT 1,
  ai_summary TEXT, lost_reason TEXT, won_at TEXT, archived INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY(channel_id) REFERENCES channels(id), FOREIGN KEY(campaign_id) REFERENCES campaigns(id), FOREIGN KEY(development_id) REFERENCES developments(id),
  FOREIGN KEY(stage_id) REFERENCES stages(id), FOREIGN KEY(owner_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_leads_created ON leads(created_at);
CREATE INDEX IF NOT EXISTS idx_leads_owner ON leads(owner_id);
CREATE INDEX IF NOT EXISTS idx_leads_stage ON leads(stage_id);
CREATE TABLE IF NOT EXISTS lead_tags (
  lead_id INTEGER NOT NULL, tag_id INTEGER NOT NULL, origin TEXT NOT NULL DEFAULT 'manual' CHECK(origin IN ('manual','ia')), confidence REAL, confirmed INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(lead_id, tag_id),
  FOREIGN KEY(lead_id) REFERENCES leads(id) ON DELETE CASCADE, FOREIGN KEY(tag_id) REFERENCES tags(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, lead_id INTEGER NOT NULL, type TEXT NOT NULL, title TEXT NOT NULL, description TEXT, actor_id INTEGER,
  meta_json TEXT, created_at TEXT NOT NULL, FOREIGN KEY(lead_id) REFERENCES leads(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_events_lead ON events(lead_id);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, lead_id INTEGER NOT NULL, direction TEXT NOT NULL CHECK(direction IN ('in','out')), author_type TEXT NOT NULL CHECK(author_type IN ('lead','ia','human')),
  author_id INTEGER, body TEXT NOT NULL, status TEXT DEFAULT 'delivered', channel TEXT DEFAULT 'whatsapp', created_at TEXT NOT NULL,
  FOREIGN KEY(lead_id) REFERENCES leads(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS files (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, type TEXT NOT NULL, mime TEXT, size_label TEXT, url TEXT DEFAULT '#', description TEXT, sent_count INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT, uploaded_by INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, lead_id INTEGER, title TEXT NOT NULL, body TEXT, type TEXT DEFAULT 'info', read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS guardias (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, weekday INTEGER NOT NULL CHECK(weekday BETWEEN 1 AND 7), start_time TEXT NOT NULL, end_time TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'shift', group_id INTEGER, FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT, lead_id INTEGER NOT NULL, owner_id INTEGER, title TEXT NOT NULL, start_at TEXT NOT NULL, status TEXT DEFAULT 'programada', notes TEXT,
  FOREIGN KEY(lead_id) REFERENCES leads(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS integrations (
  provider TEXT PRIMARY KEY, status TEXT NOT NULL DEFAULT 'not_connected', config_enc TEXT, account_label TEXT, connected_at TEXT, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, action TEXT NOT NULL, entity TEXT, entity_id TEXT, detail TEXT, ip TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS oauth_states (state TEXT PRIMARY KEY, provider TEXT NOT NULL, created_at TEXT NOT NULL);
`;
