-- ====================================
-- Add Print Tracking to TB_MX_DETAILS
-- ====================================
-- This script adds print tracking functionality to the MX Details table
-- Run this in PostgreSQL as the postgres user

-- Step 1: Add is_printed column
-- T = Printed, F = Not Printed (default)
ALTER TABLE TB_MX_DETAILS
ADD COLUMN IF NOT EXISTS is_printed CHAR(1) DEFAULT 'T' CHECK (is_printed IN ('T', 'F'));

-- Step 2: Add printed_at timestamp column
-- Records when the file was printed
ALTER TABLE TB_MX_DETAILS
ADD COLUMN IF NOT EXISTS printed_at TIMESTAMP;

-- Step 3: Add print_job_id column (optional)
-- Stores the printer job ID for reference
ALTER TABLE TB_MX_DETAILS
ADD COLUMN IF NOT EXISTS print_job_id INTEGER;

-- Step 4: Add print_attempt_count column
-- Tracks how many times printing was attempted
ALTER TABLE TB_MX_DETAILS
ADD COLUMN IF NOT EXISTS print_attempt_count INTEGER DEFAULT 0;

-- Step 5: Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_mx_is_printed ON TB_MX_DETAILS(is_printed);
CREATE INDEX IF NOT EXISTS idx_mx_currency ON TB_MX_DETAILS(currency);
CREATE INDEX IF NOT EXISTS idx_mx_printed_at ON TB_MX_DETAILS(printed_at);
CREATE INDEX IF NOT EXISTS idx_mx_created_at ON TB_MX_DETAILS(created_at);

-- Step 6: Add column comments for documentation
COMMENT ON COLUMN TB_MX_DETAILS.is_printed IS 'Print status: T=Printed, F=Not Printed';
COMMENT ON COLUMN TB_MX_DETAILS.printed_at IS 'Timestamp when file was successfully printed';
COMMENT ON COLUMN TB_MX_DETAILS.print_job_id IS 'Printer job ID from IPP printer';
COMMENT ON COLUMN TB_MX_DETAILS.print_attempt_count IS 'Number of print attempts for this file';

-- Step 7: Update existing records to have default values
UPDATE TB_MX_DETAILS
SET is_printed = 'F',
    print_attempt_count = 0
WHERE is_printed IS NULL;

-- Step 8: Create a function to mark as printed (optional helper)
CREATE OR REPLACE FUNCTION mark_mx_as_printed(
    p_mx_id INTEGER,
    p_job_id INTEGER DEFAULT NULL
)
RETURNS BOOLEAN AS $$
BEGIN
    UPDATE TB_MX_DETAILS
    SET is_printed = 'T',
        printed_at = CURRENT_TIMESTAMP,
        print_job_id = p_job_id,
        print_attempt_count = print_attempt_count + 1
    WHERE mx_id = p_mx_id;

    RETURN FOUND;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION mark_mx_as_printed IS 'Helper function to mark an MX file as printed';

-- Step 9: Verify the changes
SELECT
    column_name,
    data_type,
    column_default,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'tb_mx_details'
AND column_name IN ('is_printed', 'printed_at', 'print_job_id', 'print_attempt_count')
ORDER BY ordinal_position;

-- Step 10: Show sample data
SELECT
    mx_id,
    file_name,
    currency,
    is_printed,
    printed_at,
    created_at
FROM TB_MX_DETAILS
ORDER BY created_at DESC
LIMIT 5;

-- ====================================
-- Migration Complete!
-- ====================================
-- Next steps:
-- 1. Verify the columns were added correctly
-- 2. Test the mark_mx_as_printed function
-- 3. Update your application code to use these new columns