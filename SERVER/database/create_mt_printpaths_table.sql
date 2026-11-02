-- ====================================
-- MT Print Paths Configuration Table
-- ====================================
-- This table stores configured paths for MT file processing
-- Supports source, destination, and backup paths with credentials

-- DROP TABLE IF EXISTS public.tb_mt_printpaths;

CREATE TABLE IF NOT EXISTS public.tb_mt_printpaths
(
    print_path_id bigint NOT NULL GENERATED ALWAYS AS IDENTITY ( INCREMENT 1 START 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1 ),
    
    -- Source Path Configuration
    source_path character varying(500) COLLATE pg_catalog."default" NOT NULL,
    source_path_type character varying(50) COLLATE pg_catalog."default" DEFAULT 'local',
    source_path_credentials text COLLATE pg_catalog."default",
    
    -- Destination Path Configuration
    destination_path character varying(500) COLLATE pg_catalog."default" NOT NULL,
    destination_path_type character varying(50) COLLATE pg_catalog."default" DEFAULT 'local',
    destination_path_credentials text COLLATE pg_catalog."default",
    
    -- Backup Path Configuration
    backup_path character varying(500) COLLATE pg_catalog."default",
    backup_path_type character varying(50) COLLATE pg_catalog."default" DEFAULT 'local',
    backup_path_credentials text COLLATE pg_catalog."default",
    
    -- Configuration Metadata
    configuration_name character varying(255) COLLATE pg_catalog."default",
    allowed_extensions jsonb DEFAULT '["txt", "mt"]'::jsonb,
    is_active boolean DEFAULT true,
    enable_backup boolean DEFAULT true,
    
    -- Audit Information
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    created_by character varying(100) COLLATE pg_catalog."default" DEFAULT 'SYSTEM',
    
    CONSTRAINT tb_mt_printpaths_pkey PRIMARY KEY (print_path_id),
    CONSTRAINT tb_mt_printpaths_config_name_unique UNIQUE (configuration_name)
)
TABLESPACE pg_default;

ALTER TABLE IF EXISTS public.tb_mt_printpaths
    OWNER to postgres;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_mt_printpaths_is_active ON public.tb_mt_printpaths(is_active);
CREATE INDEX IF NOT EXISTS idx_mt_printpaths_config_name ON public.tb_mt_printpaths(configuration_name);
CREATE INDEX IF NOT EXISTS idx_mt_printpaths_created_at ON public.tb_mt_printpaths(created_at);

-- Add comments for documentation
COMMENT ON TABLE public.tb_mt_printpaths IS 'Stores MT file processing path configurations including source, destination, and backup paths';
COMMENT ON COLUMN public.tb_mt_printpaths.source_path IS 'Source folder path for MT files';
COMMENT ON COLUMN public.tb_mt_printpaths.source_path_type IS 'Type of source path (local, smb, ftp, sftp)';
COMMENT ON COLUMN public.tb_mt_printpaths.source_path_credentials IS 'Encrypted credentials for remote source paths (JSON format)';
COMMENT ON COLUMN public.tb_mt_printpaths.destination_path IS 'Destination folder path for processed MT files';
COMMENT ON COLUMN public.tb_mt_printpaths.backup_path IS 'Backup folder path for file backups';
COMMENT ON COLUMN public.tb_mt_printpaths.configuration_name IS 'Friendly name for this path configuration';
COMMENT ON COLUMN public.tb_mt_printpaths.allowed_extensions IS 'JSON array of allowed file extensions (e.g., ["txt", "mt"])';
COMMENT ON COLUMN public.tb_mt_printpaths.is_active IS 'Flag to enable/disable this configuration';
COMMENT ON COLUMN public.tb_mt_printpaths.enable_backup IS 'Whether to create backups for files from this path';

-- Create trigger to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_mt_printpaths_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_mt_printpaths_timestamp
    BEFORE UPDATE ON public.tb_mt_printpaths
    FOR EACH ROW
    EXECUTE FUNCTION update_mt_printpaths_timestamp();

-- Insert default configuration (optional - comment out if not needed)
-- INSERT INTO public.tb_mt_printpaths (
--     configuration_name,
--     source_path,
--     destination_path,
--     backup_path,
--     allowed_extensions,
--     is_active
-- ) VALUES (
--     'Default MT Processing',
--     'C:\Users\SD-G-LT-01\Desktop\ReactMXtransfer\swiftPortalBackend2\feedDummySwiftFiles',
--     'C:\Users\SD-G-LT-01\Desktop\ReactMXtransfer\swiftPortalBackend2\dummyDestinationPath',
--     'C:\Users\SD-G-LT-01\Desktop\ReactMXtransfer\swiftPortalBackend2\printed_backups',
--     '["txt", "mt"]',
--     true
-- ) ON CONFLICT (configuration_name) DO NOTHING;
