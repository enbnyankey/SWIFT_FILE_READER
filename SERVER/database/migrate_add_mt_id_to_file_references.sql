-- Migration: Add mt_id column to TB_FILE_REFERENCES table
-- Purpose: Enable TB_FILE_REFERENCES to track both MX and MT file details
-- Date: 2026-03-04

-- Add mt_id column with foreign key to TB_MT_DETAILS
ALTER TABLE IF EXISTS TB_FILE_REFERENCES 
ADD COLUMN IF NOT EXISTS mt_id INTEGER REFERENCES TB_MT_DETAILS(mt_id) ON DELETE SET NULL;

-- Add index for faster queries on mt_id
CREATE INDEX IF NOT EXISTS idx_file_refs_mt_id ON TB_FILE_REFERENCES(mt_id);

-- Add index for mx_id (if not already present)
CREATE INDEX IF NOT EXISTS idx_file_refs_mx_id ON TB_FILE_REFERENCES(mx_id);

-- Update table comment
COMMENT ON TABLE TB_FILE_REFERENCES IS 'Stores file name and transfer reference, optionally linked to TB_MX_DETAILS or TB_MT_DETAILS';

-- Column comment
COMMENT ON COLUMN TB_FILE_REFERENCES.mt_id IS 'Foreign key reference to TB_MT_DETAILS for MT file tracking';
