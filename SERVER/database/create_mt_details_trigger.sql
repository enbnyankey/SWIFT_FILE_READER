-- Create trigger function for MT_DETAILS timestamp updates
CREATE OR REPLACE FUNCTION update_mt_details_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_mt_details_timestamp
    BEFORE UPDATE ON TB_MT_DETAILS
    FOR EACH ROW
    EXECUTE FUNCTION update_mt_details_timestamp();
