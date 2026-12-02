CREATE TRIGGER IF NOT EXISTS users_scope_insert
BEFORE INSERT ON users
WHEN NOT (
  (NEW.role IN ('platform_admin','reviewer','auditor') AND NEW.tenant_id IS NULL)
  OR (NEW.role IN ('agency_admin','agency_viewer','agency_support') AND NEW.tenant_id IS NOT NULL)
)
BEGIN SELECT RAISE(ABORT,'Invalid user role or tenant scope'); END;

CREATE TRIGGER IF NOT EXISTS users_scope_update
BEFORE UPDATE OF role,tenant_id ON users
WHEN NOT (
  (NEW.role IN ('platform_admin','reviewer','auditor') AND NEW.tenant_id IS NULL)
  OR (NEW.role IN ('agency_admin','agency_viewer','agency_support') AND NEW.tenant_id IS NOT NULL)
)
BEGIN SELECT RAISE(ABORT,'Invalid user role or tenant scope'); END;
PRAGMA user_version=2;
