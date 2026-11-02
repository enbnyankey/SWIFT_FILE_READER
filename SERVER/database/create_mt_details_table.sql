-- Create table for storing MT message details
-- This table stores parsed information from MT103, MT202, MT940, etc. messages

CREATE TABLE IF NOT EXISTS TB_MT_DETAILS (
    mt_id SERIAL PRIMARY KEY,

    -- File Information
    file_name VARCHAR(255) NOT NULL UNIQUE,
    file_path VARCHAR(500),

    -- Message Identification
    message_type VARCHAR(20), -- e.g., 'MT103', 'MT202', 'MT940'
    message_id VARCHAR(255),
    transaction_reference VARCHAR(255),
    related_reference VARCHAR(255),

    -- Amount Information
    value_date VARCHAR(6), -- YYMMDD format
    amount NUMERIC(18, 2),
    currency VARCHAR(3), -- ISO 4217 currency code (e.g., 'USD', 'EUR')

    -- Sender Information
    ordering_customer VARCHAR(255),
    ordering_institution VARCHAR(255),
    sender_bic VARCHAR(11), -- BIC code (max 11 chars)

    -- Receiver Information
    beneficiary_customer VARCHAR(255),
    beneficiary_institution VARCHAR(255),
    receiver_bic VARCHAR(11), -- BIC code (max 11 chars)

    -- Additional Transaction Details
    intermediary_bic VARCHAR(11), -- BIC code (max 11 chars)
    account_with_institution VARCHAR(255),
    remittance_info VARCHAR(500),
    details_of_charges VARCHAR(255),
    transaction_status VARCHAR(50),

    -- Raw Content
    raw_content TEXT, -- Store the complete file content for reference

    -- Print Status
    is_printed VARCHAR(1) DEFAULT 'T', -- 'T' = pending, 'F' = printed
    print_attempt_count INTEGER DEFAULT 0,

    -- Audit Information
    processed_by VARCHAR(100) DEFAULT 'SYSTEM',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for common queries
CREATE INDEX IF NOT EXISTS idx_mt_details_file_name ON TB_MT_DETAILS(file_name);
CREATE INDEX IF NOT EXISTS idx_mt_details_transaction_reference ON TB_MT_DETAILS(transaction_reference);
CREATE INDEX IF NOT EXISTS idx_mt_details_currency ON TB_MT_DETAILS(currency);
CREATE INDEX IF NOT EXISTS idx_mt_details_created_at ON TB_MT_DETAILS(created_at);
CREATE INDEX IF NOT EXISTS idx_mt_details_is_printed ON TB_MT_DETAILS(is_printed);
CREATE INDEX IF NOT EXISTS idx_mt_details_message_type ON TB_MT_DETAILS(message_type);

-- Create a trigger to automatically update updated_at timestamp (will be created separately)

-- Comments for documentation
COMMENT ON TABLE TB_MT_DETAILS IS 'Stores parsed details from MT (SWIFT) messages including MT103, MT202, MT940, etc.';
COMMENT ON COLUMN TB_MT_DETAILS.message_type IS 'Type of MT message (MT103, MT202, MT940, etc.)';
COMMENT ON COLUMN TB_MT_DETAILS.transaction_reference IS 'Transaction reference from tag :20:';
COMMENT ON COLUMN TB_MT_DETAILS.is_printed IS 'Print status: T=pending, F=printed';
COMMENT ON COLUMN TB_MT_DETAILS.raw_content IS 'Complete file content for reference and auditing';
