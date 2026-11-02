-- Add UNIQUE constraint to prevent duplicate insertions in TB_FILE_TRANSFER_AND_AUDIT_LOGS
-- Unique constraint on (file_name, transfer_reference, DATE(created_at))
-- This allows the same file to be transferred on different dates, but prevents duplicates within the same day

BEGIN;

-- Drop existing constraint if it exists (to make migration idempotent)
ALTER TABLE TB_FILE_TRANSFER_AND_AUDIT_LOGS
DROP CONSTRAINT IF EXISTS unique_file_transfer_per_day;

-- Add the new unique constraint
-- A unique constraint on file_name + transfer_reference ensures each transfer is logged only once
ALTER TABLE TB_FILE_TRANSFER_AND_AUDIT_LOGS
ADD CONSTRAINT unique_file_transfer_per_day UNIQUE (
    file_name, 
    transfer_reference, 
    DATE(created_at)
);

-- Alternative: If you want stricter enforcement (prevent same file+reference ever), use:
-- ALTER TABLE TB_FILE_TRANSFER_AND_AUDIT_LOGS
-- ADD CONSTRAINT unique_file_transfer UNIQUE (file_name, transfer_reference);

COMMIT;
