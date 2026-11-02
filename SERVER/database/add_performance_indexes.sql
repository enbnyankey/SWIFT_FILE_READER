-- Performance indexes for the dashboard / report queries.
-- Safe to run more than once. CONCURRENTLY builds the index without locking writes,
-- so file processing keeps running while it builds (run each statement on its own,
-- outside a transaction block).

-- Report queries filter the transfer/audit log by date on every dashboard load.
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ft_audit_created_at
    ON TB_FILE_TRANSFER_AND_AUDIT_LOGS (created_at);

-- "Latest status per file" lookups (DISTINCT ON file_name ... ORDER BY created_at).
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ft_audit_file_name_created_at
    ON TB_FILE_TRANSFER_AND_AUDIT_LOGS (file_name, created_at DESC);

-- MT printed-date filters (MX already has idx_mx_printed_at).
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_mt_details_printed_at
    ON TB_MT_DETAILS (printed_at);
