-- Market Lotto becomes a marketplace of operators: Platform -> Operators -> Agencies.
-- The former tenants ("agencies") are operators: they keep their contracts,
-- entitlements, evidence, invoices, brands and tickets through tenant_id.
DROP TRIGGER IF EXISTS users_scope_insert;
DROP TRIGGER IF EXISTS users_scope_update;

ALTER TABLE agencies RENAME TO operators;

-- Agencies are points of sale that belong to exactly one operator.
CREATE TABLE agencies (
  id TEXT PRIMARY KEY,
  operator_id TEXT NOT NULL REFERENCES operators(id),
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  city TEXT NOT NULL,
  jurisdiction TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended')),
  sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(operator_id, slug)
);

-- Games an operator enables for one of its agencies. Always read through the
-- operator's live entitlements, so a platform revocation cascades.
CREATE TABLE agency_games (
  agency_id TEXT NOT NULL REFERENCES agencies(id),
  game_id TEXT NOT NULL REFERENCES games(id),
  assigned_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL,
  PRIMARY KEY(agency_id, game_id)
);

ALTER TABLE users ADD COLUMN agency_id TEXT REFERENCES agencies(id);
ALTER TABLE tickets ADD COLUMN agency_id TEXT REFERENCES agencies(id);
ALTER TABLE audit ADD COLUMN agency_id TEXT REFERENCES agencies(id);

-- Former agency accounts are operator accounts now.
UPDATE users SET role='operator_admin' WHERE role='agency_admin';
UPDATE users SET role='operator_viewer' WHERE role='agency_viewer';
UPDATE users SET role='operator_support' WHERE role='agency_support';

-- Every session belongs to one private space; existing ones are dropped.
ALTER TABLE sessions ADD COLUMN space TEXT NOT NULL DEFAULT 'admin';
DELETE FROM sessions;

CREATE TRIGGER users_scope_insert
BEFORE INSERT ON users
WHEN NOT (
  (NEW.role IN ('platform_admin','reviewer','auditor') AND NEW.tenant_id IS NULL AND NEW.agency_id IS NULL)
  OR (NEW.role IN ('operator_admin','operator_viewer','operator_support') AND NEW.tenant_id IS NOT NULL AND NEW.agency_id IS NULL)
  OR (NEW.role IN ('agency_admin','agency_staff') AND NEW.tenant_id IS NOT NULL AND NEW.agency_id IS NOT NULL
      AND EXISTS (SELECT 1 FROM agencies a WHERE a.id=NEW.agency_id AND a.operator_id=NEW.tenant_id))
)
BEGIN SELECT RAISE(ABORT,'Invalid user role or tenant scope'); END;

CREATE TRIGGER users_scope_update
BEFORE UPDATE OF role,tenant_id,agency_id ON users
WHEN NOT (
  (NEW.role IN ('platform_admin','reviewer','auditor') AND NEW.tenant_id IS NULL AND NEW.agency_id IS NULL)
  OR (NEW.role IN ('operator_admin','operator_viewer','operator_support') AND NEW.tenant_id IS NOT NULL AND NEW.agency_id IS NULL)
  OR (NEW.role IN ('agency_admin','agency_staff') AND NEW.tenant_id IS NOT NULL AND NEW.agency_id IS NOT NULL
      AND EXISTS (SELECT 1 FROM agencies a WHERE a.id=NEW.agency_id AND a.operator_id=NEW.tenant_id))
)
BEGIN SELECT RAISE(ABORT,'Invalid user role or tenant scope'); END;

PRAGMA user_version=4;
