CREATE TRIGGER IF NOT EXISTS measurements_update BEFORE UPDATE ON measurements
BEGIN SELECT RAISE(ABORT,'append-only'); END;
CREATE TRIGGER IF NOT EXISTS measurements_delete BEFORE DELETE ON measurements
BEGIN SELECT RAISE(ABORT,'append-only'); END;
CREATE TRIGGER IF NOT EXISTS approval_audit_logs_update BEFORE UPDATE ON approval_audit_logs
BEGIN SELECT RAISE(ABORT,'append-only'); END;
CREATE TRIGGER IF NOT EXISTS approval_audit_logs_delete BEFORE DELETE ON approval_audit_logs
BEGIN SELECT RAISE(ABORT,'append-only'); END;
CREATE TRIGGER IF NOT EXISTS financial_ledger_update BEFORE UPDATE ON financial_ledger
BEGIN SELECT RAISE(ABORT,'append-only'); END;
CREATE TRIGGER IF NOT EXISTS financial_ledger_delete BEFORE DELETE ON financial_ledger
BEGIN SELECT RAISE(ABORT,'append-only'); END;
