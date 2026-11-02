-- Create table for storing MX message details
-- This table stores parsed information from pacs.008, pacs.009, and camt.053 messages

CREATE TABLE IF NOT EXISTS TB_MX_DETAILS (
    mx_id SERIAL PRIMARY KEY,

    -- File Information
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500),

    -- Message Identification
    message_type VARCHAR(50), -- e.g., 'pacs.008', 'pacs.009', 'camt.053'
    message_id VARCHAR(255),
    instruction_id VARCHAR(255),
    end_to_end_id VARCHAR(255),
    transaction_id VARCHAR(255),

    -- Amount Information
    amount NUMERIC(18, 2),
    currency VARCHAR(3), -- ISO 4217 currency code

    -- Debtor (Sender) Information
    debtor_name VARCHAR(255),
    debtor_account VARCHAR(100),
    debtor_bic VARCHAR(11),

    -- Creditor (Beneficiary) Information
    creditor_name VARCHAR(255),
    creditor_account VARCHAR(100),
    creditor_bic VARCHAR(11),

    -- BIC Information from AppHdr
    bic_sender VARCHAR(11),
    bic_receiver VARCHAR(11),

    -- Transaction Details
    purpose_code VARCHAR(50),
    transaction_status VARCHAR(50),
    settlement_date DATE,

    -- Raw Data
    raw_xml TEXT, -- Store the complete XML for reference

    -- Audit Information
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    processed_by VARCHAR(100) DEFAULT 'SYSTEM'
);

-- Create indexes for common queries
CREATE INDEX IF NOT EXISTS idx_mx_details_message_id ON TB_MX_DETAILS(message_id);
CREATE INDEX IF NOT EXISTS idx_mx_details_instruction_id ON TB_MX_DETAILS(instruction_id);
CREATE INDEX IF NOT EXISTS idx_mx_details_end_to_end_id ON TB_MX_DETAILS(end_to_end_id);
CREATE INDEX IF NOT EXISTS idx_mx_details_settlement_date ON TB_MX_DETAILS(settlement_date);
CREATE INDEX IF NOT EXISTS idx_mx_details_created_at ON TB_MX_DETAILS(created_at);
CREATE INDEX IF NOT EXISTS idx_mx_details_message_type ON TB_MX_DETAILS(message_type);
CREATE INDEX IF NOT EXISTS idx_mx_details_file_name ON TB_MX_DETAILS(file_name);

-- Create a trigger to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_mx_details_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_mx_details_timestamp
    BEFORE UPDATE ON TB_MX_DETAILS
    FOR EACH ROW
    EXECUTE FUNCTION update_mx_details_timestamp();

-- Comments for documentation
COMMENT ON TABLE TB_MX_DETAILS IS 'Stores parsed details from MX (ISO 20022) messages including pacs.008, pacs.009, and camt.053';
COMMENT ON COLUMN TB_MX_DETAILS.message_type IS 'Type of MX message (pacs.008, pacs.009, camt.053, etc.)';
COMMENT ON COLUMN TB_MX_DETAILS.instruction_id IS 'Unique instruction identifier from the message';
COMMENT ON COLUMN TB_MX_DETAILS.raw_xml IS 'Complete XML content of the message for reference and auditing';
