-- Create table to store file references (file name + transfer reference + link to MX details)

CREATE TABLE IF NOT EXISTS TB_FILE_REFERENCES (
    file_ref_id SERIAL PRIMARY KEY,
    file_name VARCHAR(255) NOT NULL,
    transfer_reference VARCHAR(255),
    mx_id INTEGER REFERENCES TB_MX_DETAILS(mx_id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_file_refs_transfer_ref ON TB_FILE_REFERENCES(transfer_reference);
CREATE INDEX IF NOT EXISTS idx_file_refs_file_name ON TB_FILE_REFERENCES(file_name);

COMMENT ON TABLE TB_FILE_REFERENCES IS 'Stores file name and transfer reference, optionally linked to TB_MX_DETAILS';