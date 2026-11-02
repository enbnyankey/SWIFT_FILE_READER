-- Create table to store backup metadata for files

CREATE TABLE IF NOT EXISTS TB_FILE_BACKUPS (
    backup_id SERIAL PRIMARY KEY,
    file_name VARCHAR(255) NOT NULL,
    original_path VARCHAR(500),
    backup_path VARCHAR(500) NOT NULL,
    backup_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    file_size BIGINT,
    mx_id INTEGER REFERENCES TB_MX_DETAILS(mx_id) ON DELETE SET NULL,
    file_transfer_id INTEGER REFERENCES TB_FILE_TRANSFER_AND_AUDIT_LOGS(file_transfer_id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_file_backups_file_name ON TB_FILE_BACKUPS(file_name);
CREATE INDEX IF NOT EXISTS idx_file_backups_backup_time ON TB_FILE_BACKUPS(backup_time);

COMMENT ON TABLE TB_FILE_BACKUPS IS 'Stores metadata about backup copies of transferred files';