CREATE TABLE IF NOT EXISTS schema_versions (
  version INTEGER PRIMARY KEY, installed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY, login TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('commune_officer','coop_tech','farmer','customer')),
  password_hash TEXT NOT NULL, enabled INTEGER NOT NULL CHECK (enabled IN (0,1))
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES accounts(id),
  expires_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_account ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS seasons (
  id TEXT PRIMARY KEY, label TEXT NOT NULL, model TEXT NOT NULL CHECK (model IN ('pilot','main'))
);
CREATE TABLE IF NOT EXISTS zones (
  code TEXT PRIMARY KEY CHECK (code IN ('A','TN','B','C')), label TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS plots (
  season_id TEXT NOT NULL REFERENCES seasons(id), plot_id TEXT NOT NULL,
  zone TEXT NOT NULL REFERENCES zones(code), area_m2 INTEGER NOT NULL CHECK (area_m2>0),
  treatment TEXT, replication INTEGER,
  PRIMARY KEY(season_id,plot_id), UNIQUE(season_id,plot_id,zone),
  UNIQUE(season_id,treatment,replication),
  CHECK ((zone='TN' AND treatment IS NOT NULL AND treatment IN ('CT1','CT2','CT3','CT4')
    AND replication IS NOT NULL AND replication BETWEEN 1 AND 3
    AND plot_id=treatment || '-' || CAST(replication AS TEXT) AND area_m2=400)
    OR (zone<>'TN' AND treatment IS NULL AND replication IS NULL AND substr(plot_id,1,1)=zone))
);
CREATE INDEX IF NOT EXISTS plots_zone ON plots(season_id,zone);
CREATE TABLE IF NOT EXISTS duty_assignments (
  season_id TEXT NOT NULL, plot_id TEXT NOT NULL, worker_id TEXT NOT NULL REFERENCES accounts(id),
  assigned_by TEXT NOT NULL REFERENCES accounts(id), assigned_at BIGINT NOT NULL,
  PRIMARY KEY(season_id,plot_id), FOREIGN KEY(season_id,plot_id) REFERENCES plots(season_id,plot_id)
);
CREATE INDEX IF NOT EXISTS duties_worker ON duty_assignments(worker_id,season_id);
CREATE TABLE IF NOT EXISTS customer_slots (
  season_id TEXT NOT NULL, plot_id TEXT NOT NULL, customer_id TEXT NOT NULL REFERENCES accounts(id),
  zone TEXT NOT NULL DEFAULT 'A' CHECK(zone='A'), PRIMARY KEY(season_id,plot_id),
  FOREIGN KEY(season_id,plot_id,zone) REFERENCES plots(season_id,plot_id,zone)
);
CREATE INDEX IF NOT EXISTS slots_customer ON customer_slots(customer_id,season_id);
CREATE TABLE IF NOT EXISTS device_history (
  id TEXT PRIMARY KEY, season_id TEXT NOT NULL, plot_id TEXT NOT NULL, device TEXT NOT NULL,
  started_at BIGINT NOT NULL, ended_at BIGINT, assigned_by TEXT NOT NULL REFERENCES accounts(id),
  CHECK(ended_at IS NULL OR ended_at>=started_at),
  FOREIGN KEY(season_id,plot_id) REFERENCES plots(season_id,plot_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS device_current ON device_history(season_id,device) WHERE ended_at IS NULL;
CREATE INDEX IF NOT EXISTS device_plot ON device_history(season_id,plot_id,started_at);
CREATE TABLE IF NOT EXISTS measurements (
  id TEXT PRIMARY KEY, season_id TEXT NOT NULL, plot_id TEXT NOT NULL, zone TEXT NOT NULL,
  device TEXT NOT NULL CHECK(length(trim(device))>0), measured_at BIGINT NOT NULL,
  metric TEXT NOT NULL CHECK(length(trim(metric))>0), value DOUBLE PRECISION NOT NULL,
  corrects TEXT UNIQUE, reason TEXT, corrected_by TEXT REFERENCES accounts(id),
  UNIQUE(id,season_id,plot_id,zone,device,measured_at,metric),
  FOREIGN KEY(season_id,plot_id,zone) REFERENCES plots(season_id,plot_id,zone),
  FOREIGN KEY(corrects,season_id,plot_id,zone,device,measured_at,metric)
    REFERENCES measurements(id,season_id,plot_id,zone,device,measured_at,metric),
  CHECK ((corrects IS NULL AND reason IS NULL AND corrected_by IS NULL) OR
    (corrects IS NOT NULL AND corrects<>id AND reason IS NOT NULL AND length(trim(reason))>0 AND corrected_by IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS readings_by_plot ON measurements(season_id,plot_id,metric,measured_at);
CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY, season_id TEXT NOT NULL, plot_id TEXT NOT NULL, zone TEXT NOT NULL,
  device TEXT NOT NULL, measured_at BIGINT NOT NULL, asset_uri TEXT NOT NULL,
  FOREIGN KEY(season_id,plot_id,zone) REFERENCES plots(season_id,plot_id,zone)
);
CREATE INDEX IF NOT EXISTS media_by_plot ON media_assets(season_id,plot_id,measured_at);
CREATE TABLE IF NOT EXISTS ai_recommendations (
  id TEXT PRIMARY KEY, season_id TEXT NOT NULL, plot_id TEXT NOT NULL,
  inputs TEXT NOT NULL, recommendation TEXT NOT NULL, created_at BIGINT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','approved','adjusted','rejected')),
  FOREIGN KEY(season_id,plot_id) REFERENCES plots(season_id,plot_id)
);
CREATE INDEX IF NOT EXISTS ai_queue ON ai_recommendations(season_id,state,plot_id);
CREATE TABLE IF NOT EXISTS approval_audit_logs (
  id TEXT PRIMARY KEY, recommendation_id TEXT NOT NULL REFERENCES ai_recommendations(id),
  actor_id TEXT NOT NULL REFERENCES accounts(id), recorded_at BIGINT NOT NULL,
  decision TEXT NOT NULL CHECK(decision IN ('approved','rejected','adjusted','result')),
  evidence TEXT NOT NULL, details TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_by_recommendation ON approval_audit_logs(recommendation_id,recorded_at);
CREATE TABLE IF NOT EXISTS harvest_batches (
  batch_id TEXT PRIMARY KEY, season_id TEXT NOT NULL, plot_id TEXT NOT NULL,
  harvested_at BIGINT NOT NULL, weight_g BIGINT NOT NULL CHECK(weight_g>0),
  FOREIGN KEY(season_id,plot_id) REFERENCES plots(season_id,plot_id)
);
CREATE INDEX IF NOT EXISTS harvest_by_plot ON harvest_batches(season_id,plot_id);
CREATE TABLE IF NOT EXISTS qr_traces (
  code TEXT PRIMARY KEY, batch_id TEXT NOT NULL REFERENCES harvest_batches(batch_id),
  published INTEGER NOT NULL DEFAULT 0 CHECK(published IN (0,1))
);
CREATE INDEX IF NOT EXISTS qr_batch ON qr_traces(batch_id);
CREATE TABLE IF NOT EXISTS financial_ledger (
  id TEXT PRIMARY KEY, season_id TEXT NOT NULL, plot_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('advance','recognized','expense','refund')),
  amount_vnd BIGINT NOT NULL CHECK(amount_vnd>0), recorded_at BIGINT NOT NULL,
  evidence TEXT NOT NULL CHECK(length(trim(evidence))>0),
  FOREIGN KEY(season_id,plot_id) REFERENCES plots(season_id,plot_id)
);
CREATE INDEX IF NOT EXISTS ledger_by_plot ON financial_ledger(season_id,plot_id,recorded_at);
