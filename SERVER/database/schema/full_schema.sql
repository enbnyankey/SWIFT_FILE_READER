-- ============================================================
-- MX File Monitor - full database schema (structure only, no data)
-- Exported from 10.203.14.50:5432/MTMX_DB on 2026-11-03T07:59:39.239Z
-- Source server: PostgreSQL 16.13 on x86_64-pc-linux-gnu
-- Safe to run more than once. Load it with:  setup-database.bat
-- ============================================================

SET client_min_messages = warning;
SET check_function_bodies = false;

-- ─────────── Sequences ───────────
CREATE SEQUENCE IF NOT EXISTS public.camt053_messages_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.pacs008_messages_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.pacs009_messages_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_file_backups_backup_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_file_references_file_ref_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_file_transfer_and_audit_logs_file_transfer_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_mt_details_mt_id_seq AS bigint INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_mx_details_mx_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_notifications_notification_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_original_mt_messages_message_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_parse_mt103_to_db_mt103_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_parse_mt202_to_db_mt202_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_parse_mt940_to_db_mt940_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_parse_mx103_to_db_mx103_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_parse_mx202_to_db_mx202_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_parse_mx940_to_db_mx940_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_password_resets_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_printers_printer_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_scheduled_path_and_time_schedule_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_swift_audit_logs_swift_log_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_swift_conversions_conversion_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_user_audit_logs_audit_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.tb_users_user_id_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.users_id_seq AS bigint INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;

-- ─────────── Tables ───────────
CREATE TABLE IF NOT EXISTS public.camt053_messages (
    id integer DEFAULT nextval('public.camt053_messages_id_seq'::regclass) NOT NULL,
    ah_biz_msg_idr character varying(255),
    ah_msg_def_idr character varying(255),
    ah_biz_svc character varying(255),
    ah_cre_dt timestamp with time zone,
    saa_sndr_ref character varying(255),
    saa_msg_idr character varying(255),
    saa_sndr_bic character varying(50),
    saa_rcvr_bic character varying(50),
    grp_hdr_msg_id character varying(255) NOT NULL,
    grp_hdr_cre_dt_tm timestamp with time zone,
    stmt_id character varying(255) NOT NULL,
    stmt_elctrnc_seq_nb character varying(35),
    stmt_lgl_seq_nb character varying(35),
    stmt_cre_dt_tm timestamp with time zone,
    stmt_fr_to_dt_fr_dt_tm timestamp with time zone,
    stmt_fr_to_dt_to_dt_tm timestamp with time zone,
    acct_id_iban character varying(34),
    acct_id_othr character varying(255),
    acct_ccy character varying(3),
    acct_nm character varying(70),
    acct_ownr_nm character varying(140),
    acct_ownr_id jsonb,
    acct_svcr_bic character varying(50),
    acct_svcr_nm_adr jsonb,
    stmt_balances jsonb NOT NULL,
    txs_summry_ttl_ntries_nb character varying(15),
    txs_summry_ttl_ntries_sum numeric(18,5),
    txs_summry_ttl_cdt_ntries_nb character varying(15),
    txs_summry_ttl_cdt_ntries_sum numeric(18,5),
    txs_summry_ttl_dbt_ntries_nb character varying(15),
    txs_summry_ttl_dbt_ntries_sum numeric(18,5),
    stmt_entries jsonb,
    stmt_addtl_inf text,
    stmt_addtl_info text,
    raw_xml text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.pacs008_messages (
    id integer DEFAULT nextval('public.pacs008_messages_id_seq'::regclass) NOT NULL,
    ah_biz_msg_idr character varying(255),
    ah_msg_def_idr character varying(255),
    ah_biz_svc character varying(255),
    ah_cre_dt timestamp with time zone,
    saa_sndr_ref character varying(255),
    saa_msg_idr character varying(255),
    saa_sndr_bic character varying(11),
    saa_rcvr_bic character varying(11),
    grp_hdr_msg_id character varying(255) NOT NULL,
    grp_hdr_cre_dt_tm timestamp with time zone,
    grp_hdr_nb_of_txs integer,
    grp_hdr_sttlm_mtd character varying(4),
    instr_id character varying(255),
    end_to_end_id character varying(255),
    tx_id character varying(255),
    uetr character varying(36),
    pmt_tp_inf_instr_prty character varying(4),
    pmt_tp_inf_svc_lvl_cd character varying(4),
    pmt_tp_inf_svc_lvl_prtry character varying(35),
    pmt_tp_inf_lcl_instrm_cd character varying(4),
    pmt_tp_inf_lcl_instrm_prtry character varying(35),
    pmt_tp_inf_ctgy_purp_cd character varying(4),
    pmt_tp_inf_ctgy_purp_prtry character varying(35),
    intr_bk_sttlm_amt numeric(18,5),
    intr_bk_sttlm_ccy character varying(3),
    intr_bk_sttlm_dt date,
    instd_amt numeric(18,5),
    instd_ccy character varying(3),
    chrg_br character varying(4),
    chrgs_inf jsonb,
    instg_agt_bic character varying(11),
    instg_agt_nm_adr jsonb,
    instg_agt_acct_id_othr character varying(255),
    instg_agt_acct_id_iban character varying(34),
    instd_agt_bic character varying(11),
    instd_agt_nm_adr jsonb,
    instd_agt_acct_id_othr character varying(255),
    instd_agt_acct_id_iban character varying(34),
    dbtr_agt_bic character varying(11),
    dbtr_agt_nm_adr jsonb,
    dbtr_agt_acct_id_othr character varying(255),
    dbtr_agt_acct_id_iban character varying(34),
    cdtr_agt_bic character varying(11),
    cdtr_agt_nm_adr jsonb,
    cdtr_agt_acct_id_othr character varying(255),
    cdtr_agt_acct_id_iban character varying(34),
    intrmy_agt1_bic character varying(11),
    intrmy_agt1_nm_adr jsonb,
    intrmy_agt1_acct_id_othr character varying(255),
    intrmy_agt1_acct_id_iban character varying(34),
    prvs_instg_agts jsonb,
    dbtr_nm character varying(140),
    dbtr_pstl_adr jsonb,
    dbtr_id jsonb,
    dbtr_acct_id_othr character varying(255),
    dbtr_acct_id_iban character varying(34),
    cdtr_nm character varying(140),
    cdtr_pstl_adr jsonb,
    cdtr_id jsonb,
    cdtr_acct_id_othr character varying(255),
    cdtr_acct_id_iban character varying(34),
    rmt_inf_ustrd text,
    rmt_inf_strd jsonb,
    instr_for_nxt_agt text,
    instr_for_cdtr_agt text,
    raw_xml text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.pacs009_messages (
    id integer DEFAULT nextval('public.pacs009_messages_id_seq'::regclass) NOT NULL,
    ah_biz_msg_idr character varying(255),
    ah_msg_def_idr character varying(255),
    ah_biz_svc character varying(255),
    ah_cre_dt timestamp with time zone,
    saa_sndr_ref character varying(255),
    saa_msg_idr character varying(255),
    saa_sndr_bic character varying(11),
    saa_rcvr_bic character varying(11),
    grp_hdr_msg_id character varying(255) NOT NULL,
    grp_hdr_cre_dt_tm timestamp with time zone,
    grp_hdr_nb_of_txs integer,
    grp_hdr_sttlm_mtd character varying(4),
    instr_id character varying(255),
    end_to_end_id character varying(255),
    tx_id character varying(255),
    uetr character varying(36),
    pmt_tp_inf_instr_prty character varying(4),
    pmt_tp_inf_svc_lvl_cd character varying(4),
    pmt_tp_inf_svc_lvl_prtry character varying(35),
    pmt_tp_inf_lcl_instrm_cd character varying(4),
    pmt_tp_inf_lcl_instrm_prtry character varying(35),
    pmt_tp_inf_ctgy_purp_cd character varying(4),
    pmt_tp_inf_ctgy_purp_prtry character varying(35),
    intr_bk_sttlm_amt numeric(18,5),
    intr_bk_sttlm_ccy character varying(3),
    intr_bk_sttlm_dt date,
    instg_agt_bic character varying(11),
    instg_agt_nm_adr jsonb,
    instg_agt_acct_id_othr character varying(255),
    instg_agt_acct_id_iban character varying(34),
    instd_agt_bic character varying(11),
    instd_agt_nm_adr jsonb,
    instd_agt_acct_id_othr character varying(255),
    instd_agt_acct_id_iban character varying(34),
    intrmy_agt1_bic character varying(11),
    intrmy_agt1_nm_adr jsonb,
    intrmy_agt1_acct_id_othr character varying(255),
    intrmy_agt1_acct_id_iban character varying(34),
    cdtr_agt_bic character varying(11),
    cdtr_agt_nm_adr jsonb,
    cdtr_agt_acct_id_othr character varying(255),
    cdtr_agt_acct_id_iban character varying(34),
    prvs_instg_agts jsonb,
    instr_for_nxt_agt text,
    undrlyg_cstmr_cdt_trf jsonb,
    raw_xml text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.tb_file_backups (
    backup_id integer DEFAULT nextval('public.tb_file_backups_backup_id_seq'::regclass) NOT NULL,
    file_name character varying(255) NOT NULL,
    original_path character varying(500),
    backup_path character varying(500) NOT NULL,
    backup_time timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    file_size bigint,
    mx_id integer,
    file_transfer_id integer,
    mt_id integer
);

CREATE TABLE IF NOT EXISTS public.tb_file_references (
    file_ref_id integer DEFAULT nextval('public.tb_file_references_file_ref_id_seq'::regclass) NOT NULL,
    file_name character varying(255) NOT NULL,
    transfer_reference character varying(255),
    mx_id integer,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    mt_id integer
);

CREATE TABLE IF NOT EXISTS public.tb_file_transfer_and_audit_logs (
    file_transfer_id integer DEFAULT nextval('public.tb_file_transfer_and_audit_logs_file_transfer_id_seq'::regclass) NOT NULL,
    source_path character varying(512) NOT NULL,
    source_path_type character varying(50) NOT NULL,
    destination_path character varying(512) NOT NULL,
    destination_path_type character varying(50) NOT NULL,
    has_backup boolean DEFAULT false NOT NULL,
    backup_path character varying(512),
    backup_path_type character varying(50),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    file_name character varying(255) NOT NULL,
    file_size bigint,
    transfer_reference character varying(255),
    sender_account character varying(255),
    receiver_account character varying(255),
    transfer_status character varying(50) NOT NULL,
    transfer_error_message text,
    transfer_amount numeric(19,4)
);

CREATE TABLE IF NOT EXISTS public.tb_mt_details (
    mt_id integer DEFAULT nextval('public.tb_mt_details_mt_id_seq'::regclass) NOT NULL,
    file_name character varying(255) NOT NULL,
    file_path character varying(500),
    message_type character varying(50),
    message_id character varying(255),
    transaction_reference character varying(255),
    related_reference character varying(255),
    value_date date,
    amount numeric(18,2),
    currency character varying(3),
    ordering_customer character varying(255),
    ordering_institution character varying(255),
    beneficiary_customer character varying(255),
    beneficiary_institution character varying(255),
    sender_bic character varying(11),
    receiver_bic character varying(11),
    intermediary_bic character varying(11),
    account_with_institution character varying(255),
    remittance_info text,
    details_of_charges character varying(10),
    transaction_status character varying(50),
    raw_content text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    processed_by character varying(100) DEFAULT 'SYSTEM'::character varying,
    is_printed character(1) DEFAULT 'F'::bpchar,
    print_job_id integer,
    print_attempt_count integer DEFAULT 0,
    printed_at timestamp without time zone
);

CREATE TABLE IF NOT EXISTS public.tb_mt_printpaths (
    print_path_id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
    source_path character varying(500) NOT NULL,
    source_path_type character varying(50) DEFAULT 'local'::character varying,
    source_path_credentials text,
    destination_path character varying(500) NOT NULL,
    destination_path_type character varying(50) DEFAULT 'local'::character varying,
    destination_path_credentials text,
    backup_path character varying(500),
    backup_path_type character varying(50) DEFAULT 'local'::character varying,
    backup_path_credentials text,
    configuration_name character varying(255),
    allowed_extensions jsonb DEFAULT '["txt", "mt"]'::jsonb,
    is_active boolean DEFAULT true,
    enable_backup boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    created_by character varying(100) DEFAULT 'SYSTEM'::character varying,
    enable_auto_print boolean DEFAULT false
);

CREATE TABLE IF NOT EXISTS public.tb_mx_details (
    mx_id integer DEFAULT nextval('public.tb_mx_details_mx_id_seq'::regclass) NOT NULL,
    file_name character varying(255) NOT NULL,
    file_path character varying(500),
    message_type character varying(50),
    message_id character varying(255),
    instruction_id character varying(255),
    end_to_end_id character varying(255),
    transaction_id character varying(255),
    amount numeric(18,2),
    currency character varying(3),
    debtor_name character varying(255),
    debtor_account character varying(100),
    debtor_bic character varying(11),
    creditor_name character varying(255),
    creditor_account character varying(100),
    creditor_bic character varying(11),
    bic_sender character varying(11),
    bic_receiver character varying(11),
    purpose_code character varying(50),
    transaction_status character varying(50),
    settlement_date date,
    raw_xml text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    processed_by character varying(100) DEFAULT 'SYSTEM'::character varying,
    is_printed character(1) DEFAULT 'F'::bpchar,
    print_job_id integer,
    print_attempt_count integer DEFAULT 0,
    printed_at timestamp without time zone
);

CREATE TABLE IF NOT EXISTS public.tb_notifications (
    notification_id integer DEFAULT nextval('public.tb_notifications_notification_id_seq'::regclass) NOT NULL,
    user_id integer,
    type character varying(50) NOT NULL,
    message text NOT NULL,
    read boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    receiver_email character varying(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.tb_original_mt_messages (
    message_id integer DEFAULT nextval('public.tb_original_mt_messages_message_id_seq'::regclass) NOT NULL,
    message_type character varying(10) NOT NULL,
    header_block_1 text,
    header_block_2 text,
    header_block_3 text,
    header_block_4 text,
    header_block_5 text,
    transaction_ref character varying(50),
    bank_operation_code character varying(10),
    value_date date,
    currency character varying(3),
    amount numeric(18,2),
    debtor_account character varying(50),
    debtor_name character varying(255),
    creditor_account character varying(50),
    creditor_name character varying(255),
    remittance_info text,
    details_of_charges character varying(10),
    sender_charges numeric(18,2),
    account_id character varying(34),
    statement_number character varying(20),
    opening_balance numeric(18,2),
    closing_balance numeric(18,2),
    transaction_details text,
    transaction_description text,
    related_reference character varying(50),
    sender_bic character varying(11),
    receiver_bic character varying(11),
    intermediary_bic character varying(11),
    beneficiary_bic character varying(11),
    instruction_information text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.tb_parse_mt103_to_db (
    mt103_id integer DEFAULT nextval('public.tb_parse_mt103_to_db_mt103_id_seq'::regclass) NOT NULL,
    tag_header_block1 text,
    tag_header_block2 text,
    tag20 character varying(255),
    tag23b character varying(255),
    tag32a character varying(255),
    tag33b character varying(255),
    tag50a text,
    tag50f text,
    tag50k text,
    tag52a text,
    tag52d text,
    tag53a text,
    tag53b text,
    tag53d text,
    tag54a text,
    tag54b text,
    tag54d text,
    tag55a text,
    tag55b text,
    tag55d text,
    tag56a text,
    tag56c text,
    tag56d text,
    tag57a text,
    tag57b text,
    tag57d text,
    tag59 text,
    tag59a text,
    tag70 text,
    tag71a character varying(255),
    tag71f text,
    tag71g text,
    tag72 text,
    tag77b text,
    raw_mt103_message text NOT NULL,
    parsed_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.tb_parse_mt202_to_db (
    mt202_id integer DEFAULT nextval('public.tb_parse_mt202_to_db_mt202_id_seq'::regclass) NOT NULL,
    tag_header_block1 text,
    tag_header_block2 text,
    tag20 character varying(255),
    tag21 character varying(255),
    tag32a character varying(255),
    tag52a text,
    tag52d text,
    tag53a text,
    tag53b text,
    tag53d text,
    tag54a text,
    tag54b text,
    tag54d text,
    tag56a text,
    tag56c text,
    tag56d text,
    tag57a text,
    tag57b text,
    tag57d text,
    tag58a text,
    tag58d text,
    tag72 text,
    raw_mt202_message text NOT NULL,
    parsed_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.tb_parse_mt940_to_db (
    mt940_id integer DEFAULT nextval('public.tb_parse_mt940_to_db_mt940_id_seq'::regclass) NOT NULL,
    tag_header_block1 text,
    tag_header_block2 text,
    tag20 character varying(255),
    tag21 character varying(255),
    tag25 character varying(255),
    tag28c character varying(255),
    tag60f text,
    tag60m text,
    tag61_lines text[],
    tag62f text,
    tag62m text,
    tag64 text,
    tag65 text,
    tag86_lines text[],
    tag90d text,
    tag90c text,
    tag34f text,
    tag13d text,
    raw_mt940_message text NOT NULL,
    parsed_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.tb_parse_mx103_to_db (
    mx103_id integer DEFAULT nextval('public.tb_parse_mx103_to_db_mx103_id_seq'::regclass) NOT NULL,
    ah_biz_msg_idr character varying(255),
    ah_msg_def_idr character varying(255),
    ah_biz_svc character varying(255),
    ah_cre_dt timestamp with time zone,
    saa_sndr_ref character varying(255),
    saa_msg_idr character varying(255),
    saa_sndr_bic character varying(11),
    saa_rcvr_bic character varying(11),
    grp_hdr_msg_id character varying(255),
    grp_hdr_cre_dt_tm timestamp with time zone,
    grp_hdr_nb_of_txs integer,
    grp_hdr_sttlm_mtd character varying(10),
    instr_id character varying(255),
    end_to_end_id character varying(255),
    tx_id character varying(255),
    uetr uuid,
    pmt_tp_inf_instr_prty character varying(50),
    pmt_tp_inf_svc_lvl_cd character varying(50),
    pmt_tp_inf_svc_lvl_prtry character varying(50),
    pmt_tp_inf_lcl_instrm_cd character varying(50),
    pmt_tp_inf_lcl_instrm_prtry character varying(50),
    pmt_tp_inf_ctgy_purp_cd character varying(50),
    pmt_tp_inf_ctgy_purp_prtry character varying(50),
    intr_bk_sttlm_amt numeric(19,2),
    intr_bk_sttlm_ccy character varying(3),
    intr_bk_sttlm_dt date,
    instd_amt numeric(19,2),
    instd_ccy character varying(3),
    chrg_br character varying(4),
    chrgs_inf jsonb,
    instg_agt_bic character varying(11),
    instg_agt_nm_adr jsonb,
    instg_agt_acct_id_othr character varying(255),
    instg_agt_acct_id_iban character varying(34),
    instd_agt_bic character varying(11),
    instd_agt_nm_adr jsonb,
    instd_agt_acct_id_othr character varying(255),
    instd_agt_acct_id_iban character varying(34),
    dbtr_agt_bic character varying(11),
    dbtr_agt_nm_adr jsonb,
    dbtr_agt_acct_id_othr character varying(255),
    dbtr_agt_acct_id_iban character varying(34),
    cdtr_agt_bic character varying(11),
    cdtr_agt_nm_adr jsonb,
    cdtr_agt_acct_id_othr character varying(255),
    cdtr_agt_acct_id_iban character varying(34),
    intrmy_agt1_bic character varying(11),
    intrmy_agt1_nm_adr jsonb,
    intrmy_agt1_acct_id_othr character varying(255),
    intrmy_agt1_acct_id_iban character varying(34),
    prvs_instg_agts jsonb,
    dbtr_nm character varying(255),
    dbtr_pstl_adr jsonb,
    dbtr_id jsonb,
    dbtr_acct_id_othr character varying(255),
    dbtr_acct_id_iban character varying(34),
    cdtr_nm character varying(255),
    cdtr_pstl_adr jsonb,
    cdtr_id jsonb,
    cdtr_acct_id_othr character varying(255),
    cdtr_acct_id_iban character varying(34),
    rmt_inf_ustrd text,
    rmt_inf_strd jsonb,
    instr_for_nxt_agt text,
    instr_for_cdtr_agt text,
    raw_xml text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.tb_parse_mx202_to_db (
    mx202_id integer DEFAULT nextval('public.tb_parse_mx202_to_db_mx202_id_seq'::regclass) NOT NULL,
    ah_biz_msg_idr character varying(255),
    ah_msg_def_idr character varying(255),
    ah_biz_svc character varying(255),
    ah_cre_dt timestamp with time zone,
    saa_sndr_ref character varying(255),
    saa_msg_idr character varying(255),
    saa_sndr_bic character varying(11),
    saa_rcvr_bic character varying(11),
    grp_hdr_msg_id character varying(255),
    grp_hdr_cre_dt_tm timestamp with time zone,
    grp_hdr_nb_of_txs integer,
    grp_hdr_sttlm_mtd character varying(10),
    instr_id character varying(255),
    end_to_end_id character varying(255),
    tx_id character varying(255),
    uetr uuid,
    pmt_tp_inf_instr_prty character varying(50),
    pmt_tp_inf_svc_lvl_cd character varying(50),
    pmt_tp_inf_svc_lvl_prtry character varying(50),
    pmt_tp_inf_lcl_instrm_cd character varying(50),
    pmt_tp_inf_lcl_instrm_prtry character varying(50),
    pmt_tp_inf_ctgy_purp_cd character varying(50),
    pmt_tp_inf_ctgy_purp_prtry character varying(50),
    intr_bk_sttlm_amt numeric(19,2),
    intr_bk_sttlm_ccy character varying(3),
    intr_bk_sttlm_dt date,
    instg_agt_bic character varying(11),
    instg_agt_nm_adr jsonb,
    instg_agt_acct_id_othr character varying(255),
    instg_agt_acct_id_iban character varying(34),
    instd_agt_bic character varying(11),
    instd_agt_nm_adr jsonb,
    instd_agt_acct_id_othr character varying(255),
    instd_agt_acct_id_iban character varying(34),
    intrmy_agt1_bic character varying(11),
    intrmy_agt1_nm_adr jsonb,
    intrmy_agt1_acct_id_othr character varying(255),
    intrmy_agt1_acct_id_iban character varying(34),
    cdtr_agt_bic character varying(11),
    cdtr_agt_nm_adr jsonb,
    cdtr_agt_acct_id_othr character varying(255),
    cdtr_agt_acct_id_iban character varying(34),
    prvs_instg_agts jsonb,
    instr_for_nxt_agt text,
    undrlyg_cstmr_cdt_trf jsonb,
    raw_xml text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.tb_parse_mx940_to_db (
    mx940_id integer DEFAULT nextval('public.tb_parse_mx940_to_db_mx940_id_seq'::regclass) NOT NULL,
    ah_biz_msg_idr character varying(255),
    ah_msg_def_idr character varying(255),
    ah_biz_svc character varying(255),
    ah_cre_dt timestamp with time zone,
    saa_sndr_ref character varying(255),
    saa_msg_idr character varying(255),
    saa_sndr_bic character varying(11),
    saa_rcvr_bic character varying(11),
    grp_hdr_msg_id character varying(255),
    grp_hdr_cre_dt_tm timestamp with time zone,
    stmt_id character varying(255),
    stmt_elctrnc_seq_nb character varying(35),
    stmt_lgl_seq_nb character varying(35),
    stmt_cre_dt_tm timestamp with time zone,
    stmt_fr_to_dt_fr_dt_tm timestamp with time zone,
    stmt_fr_to_dt_to_dt_tm timestamp with time zone,
    acct_id_iban character varying(34),
    acct_id_othr character varying(255),
    acct_ccy character varying(3),
    acct_nm character varying(255),
    acct_ownr_nm character varying(255),
    acct_ownr_id jsonb,
    acct_svcr_bic character varying(11),
    acct_svcr_nm_adr jsonb,
    stmt_balances jsonb,
    txs_summry_ttl_ntries_nb character varying(15),
    txs_summry_ttl_ntries_sum numeric(19,2),
    txs_summry_ttl_cdt_ntries_nb character varying(15),
    txs_summry_ttl_cdt_ntries_sum numeric(19,2),
    txs_summry_ttl_dbt_ntries_nb character varying(15),
    txs_summry_ttl_dbt_ntries_sum numeric(19,2),
    stmt_entries jsonb,
    stmt_addtl_info text,
    raw_xml text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.tb_password_resets (
    id integer DEFAULT nextval('public.tb_password_resets_id_seq'::regclass) NOT NULL,
    user_id text NOT NULL,
    token_hash text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.tb_printers (
    printer_id integer DEFAULT nextval('public.tb_printers_printer_id_seq'::regclass) NOT NULL,
    printer_name character varying(100) NOT NULL,
    printer_model character varying(100),
    printer_ip character varying(50),
    status character varying(20) DEFAULT 'ACTIVE'::character varying,
    is_default boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone
);

CREATE TABLE IF NOT EXISTS public.tb_printpaths (
    print_path_id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
    source_path character varying(500) NOT NULL,
    source_path_type character varying(50),
    source_path_credentials text,
    destination_path character varying(500) NOT NULL,
    destination_path_type character varying(50),
    destination_path_credentials text,
    backup_path character varying(500),
    backup_path_type character varying(50),
    backup_path_credentials text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    configuration_name character varying(255),
    allowed_extensions jsonb
);

CREATE TABLE IF NOT EXISTS public.tb_scheduled_path_and_time (
    schedule_id integer DEFAULT nextval('public.tb_scheduled_path_and_time_schedule_id_seq'::regclass) NOT NULL,
    config_name character varying(255) NOT NULL,
    service_type character varying(50) NOT NULL,
    is_active boolean DEFAULT true,
    time_to_start character varying(50) NOT NULL,
    node_cron_time_to_start character varying(50) NOT NULL,
    time_to_end character varying(50) NOT NULL,
    node_cron_time_to_end character varying(50) NOT NULL,
    time_interval character varying(10) NOT NULL,
    source_path text NOT NULL,
    source_path_type character varying(50) NOT NULL,
    source_path_credentials jsonb,
    destination_path text,
    destination_path_type character varying(50),
    destination_path_credentials jsonb,
    backup_path text,
    backup_path_type character varying(50),
    backup_path_credentials jsonb,
    allowed_extensions character varying(255) DEFAULT '.xml,.txt'::character varying,
    last_successful_run_timestamp timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.tb_swift_audit_logs (
    swift_log_id integer DEFAULT nextval('public.tb_swift_audit_logs_swift_log_id_seq'::regclass) NOT NULL,
    conversion_id integer NOT NULL,
    log_type character varying(20) NOT NULL,
    log_reason text NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    file_name character varying(255) NOT NULL,
    file_path character varying(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.tb_swift_conversions (
    conversion_id integer DEFAULT nextval('public.tb_swift_conversions_conversion_id_seq'::regclass) NOT NULL,
    converted_from character varying(10) NOT NULL,
    converted_to character varying(10) NOT NULL,
    original_file_name character varying(255) NOT NULL,
    converted_file_name character varying(255),
    unique_identifier character varying(50) NOT NULL,
    original_swift_message text NOT NULL,
    converted_swift_message text,
    conversion_status character varying(20) NOT NULL,
    error_message text,
    original_file_path character varying(255) NOT NULL,
    destination_file_path character varying(255),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_by integer
);

CREATE TABLE IF NOT EXISTS public.tb_user_audit_logs (
    audit_id integer DEFAULT nextval('public.tb_user_audit_logs_audit_id_seq'::regclass) NOT NULL,
    action_made_by integer,
    action_performed character varying(100) NOT NULL,
    action_details text,
    audited_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.tb_users (
    user_id integer DEFAULT nextval('public.tb_users_user_id_seq'::regclass) NOT NULL,
    username character varying(50) NOT NULL,
    password_hash character varying(255) NOT NULL,
    role character varying(20) NOT NULL,
    email character varying(100) NOT NULL,
    first_name character varying(50) NOT NULL,
    last_name character varying(50) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    last_login_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    staff_id character varying(20),
    full_name character varying(255),
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.users (
    id bigint DEFAULT nextval('public.users_id_seq'::regclass) NOT NULL,
    staff_id character varying(20) NOT NULL,
    username character varying(100),
    full_name character varying(200),
    email character varying(255),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- ─────────── Sequence ownership ───────────
ALTER SEQUENCE public.camt053_messages_id_seq OWNED BY public.camt053_messages.id;
ALTER SEQUENCE public.pacs008_messages_id_seq OWNED BY public.pacs008_messages.id;
ALTER SEQUENCE public.pacs009_messages_id_seq OWNED BY public.pacs009_messages.id;
ALTER SEQUENCE public.tb_file_backups_backup_id_seq OWNED BY public.tb_file_backups.backup_id;
ALTER SEQUENCE public.tb_file_references_file_ref_id_seq OWNED BY public.tb_file_references.file_ref_id;
ALTER SEQUENCE public.tb_file_transfer_and_audit_logs_file_transfer_id_seq OWNED BY public.tb_file_transfer_and_audit_logs.file_transfer_id;
ALTER SEQUENCE public.tb_mx_details_mx_id_seq OWNED BY public.tb_mx_details.mx_id;
ALTER SEQUENCE public.tb_notifications_notification_id_seq OWNED BY public.tb_notifications.notification_id;
ALTER SEQUENCE public.tb_original_mt_messages_message_id_seq OWNED BY public.tb_original_mt_messages.message_id;
ALTER SEQUENCE public.tb_parse_mt103_to_db_mt103_id_seq OWNED BY public.tb_parse_mt103_to_db.mt103_id;
ALTER SEQUENCE public.tb_parse_mt202_to_db_mt202_id_seq OWNED BY public.tb_parse_mt202_to_db.mt202_id;
ALTER SEQUENCE public.tb_parse_mt940_to_db_mt940_id_seq OWNED BY public.tb_parse_mt940_to_db.mt940_id;
ALTER SEQUENCE public.tb_parse_mx103_to_db_mx103_id_seq OWNED BY public.tb_parse_mx103_to_db.mx103_id;
ALTER SEQUENCE public.tb_parse_mx202_to_db_mx202_id_seq OWNED BY public.tb_parse_mx202_to_db.mx202_id;
ALTER SEQUENCE public.tb_parse_mx940_to_db_mx940_id_seq OWNED BY public.tb_parse_mx940_to_db.mx940_id;
ALTER SEQUENCE public.tb_password_resets_id_seq OWNED BY public.tb_password_resets.id;
ALTER SEQUENCE public.tb_printers_printer_id_seq OWNED BY public.tb_printers.printer_id;
ALTER SEQUENCE public.tb_scheduled_path_and_time_schedule_id_seq OWNED BY public.tb_scheduled_path_and_time.schedule_id;
ALTER SEQUENCE public.tb_swift_audit_logs_swift_log_id_seq OWNED BY public.tb_swift_audit_logs.swift_log_id;
ALTER SEQUENCE public.tb_swift_conversions_conversion_id_seq OWNED BY public.tb_swift_conversions.conversion_id;
ALTER SEQUENCE public.tb_user_audit_logs_audit_id_seq OWNED BY public.tb_user_audit_logs.audit_id;
ALTER SEQUENCE public.tb_users_user_id_seq OWNED BY public.tb_users.user_id;
ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;

-- ─────────── Functions ───────────
CREATE OR REPLACE FUNCTION public.mark_mx_as_printed(p_mx_id integer, p_job_id integer DEFAULT NULL::integer)
 RETURNS boolean
 LANGUAGE plpgsql
AS $function$
BEGIN
    UPDATE TB_MX_DETAILS
    SET is_printed = 'T',
        printed_at = CURRENT_TIMESTAMP,
        print_job_id = p_job_id,
        print_attempt_count = print_attempt_count + 1
    WHERE mx_id = p_mx_id;

    RETURN FOUND;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_modified_column()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_mt_details_timestamp()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_mt_printpaths_timestamp()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_mx_details_timestamp()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$function$;

-- ─────────── Constraints ───────────
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'camt053_messages' AND k.conname = 'camt053_messages_pkey') THEN
  ALTER TABLE public.camt053_messages ADD CONSTRAINT camt053_messages_pkey PRIMARY KEY (id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'pacs008_messages' AND k.conname = 'pacs008_messages_pkey') THEN
  ALTER TABLE public.pacs008_messages ADD CONSTRAINT pacs008_messages_pkey PRIMARY KEY (id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'pacs009_messages' AND k.conname = 'pacs009_messages_pkey') THEN
  ALTER TABLE public.pacs009_messages ADD CONSTRAINT pacs009_messages_pkey PRIMARY KEY (id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_file_backups' AND k.conname = 'tb_file_backups_pkey') THEN
  ALTER TABLE public.tb_file_backups ADD CONSTRAINT tb_file_backups_pkey PRIMARY KEY (backup_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_file_references' AND k.conname = 'tb_file_references_pkey') THEN
  ALTER TABLE public.tb_file_references ADD CONSTRAINT tb_file_references_pkey PRIMARY KEY (file_ref_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_file_transfer_and_audit_logs' AND k.conname = 'tb_file_transfer_and_audit_logs_pkey') THEN
  ALTER TABLE public.tb_file_transfer_and_audit_logs ADD CONSTRAINT tb_file_transfer_and_audit_logs_pkey PRIMARY KEY (file_transfer_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_mt_details' AND k.conname = 'tb_mt_details_pkey') THEN
  ALTER TABLE public.tb_mt_details ADD CONSTRAINT tb_mt_details_pkey PRIMARY KEY (mt_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_mt_printpaths' AND k.conname = 'tb_mt_printpaths_pkey') THEN
  ALTER TABLE public.tb_mt_printpaths ADD CONSTRAINT tb_mt_printpaths_pkey PRIMARY KEY (print_path_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_mx_details' AND k.conname = 'tb_mx_details_pkey') THEN
  ALTER TABLE public.tb_mx_details ADD CONSTRAINT tb_mx_details_pkey PRIMARY KEY (mx_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_notifications' AND k.conname = 'tb_notifications_pkey') THEN
  ALTER TABLE public.tb_notifications ADD CONSTRAINT tb_notifications_pkey PRIMARY KEY (notification_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_original_mt_messages' AND k.conname = 'tb_original_mt_messages_pkey') THEN
  ALTER TABLE public.tb_original_mt_messages ADD CONSTRAINT tb_original_mt_messages_pkey PRIMARY KEY (message_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_parse_mt103_to_db' AND k.conname = 'tb_parse_mt103_to_db_pkey') THEN
  ALTER TABLE public.tb_parse_mt103_to_db ADD CONSTRAINT tb_parse_mt103_to_db_pkey PRIMARY KEY (mt103_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_parse_mt202_to_db' AND k.conname = 'tb_parse_mt202_to_db_pkey') THEN
  ALTER TABLE public.tb_parse_mt202_to_db ADD CONSTRAINT tb_parse_mt202_to_db_pkey PRIMARY KEY (mt202_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_parse_mt940_to_db' AND k.conname = 'tb_parse_mt940_to_db_pkey') THEN
  ALTER TABLE public.tb_parse_mt940_to_db ADD CONSTRAINT tb_parse_mt940_to_db_pkey PRIMARY KEY (mt940_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_parse_mx103_to_db' AND k.conname = 'tb_parse_mx103_to_db_pkey') THEN
  ALTER TABLE public.tb_parse_mx103_to_db ADD CONSTRAINT tb_parse_mx103_to_db_pkey PRIMARY KEY (mx103_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_parse_mx202_to_db' AND k.conname = 'tb_parse_mx202_to_db_pkey') THEN
  ALTER TABLE public.tb_parse_mx202_to_db ADD CONSTRAINT tb_parse_mx202_to_db_pkey PRIMARY KEY (mx202_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_parse_mx940_to_db' AND k.conname = 'tb_parse_mx940_to_db_pkey') THEN
  ALTER TABLE public.tb_parse_mx940_to_db ADD CONSTRAINT tb_parse_mx940_to_db_pkey PRIMARY KEY (mx940_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_password_resets' AND k.conname = 'tb_password_resets_pkey') THEN
  ALTER TABLE public.tb_password_resets ADD CONSTRAINT tb_password_resets_pkey PRIMARY KEY (id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_printers' AND k.conname = 'tb_printers_pkey') THEN
  ALTER TABLE public.tb_printers ADD CONSTRAINT tb_printers_pkey PRIMARY KEY (printer_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_printpaths' AND k.conname = 'tb_printpaths_pkey') THEN
  ALTER TABLE public.tb_printpaths ADD CONSTRAINT tb_printpaths_pkey PRIMARY KEY (print_path_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_scheduled_path_and_time' AND k.conname = 'tb_scheduled_path_and_time_pkey') THEN
  ALTER TABLE public.tb_scheduled_path_and_time ADD CONSTRAINT tb_scheduled_path_and_time_pkey PRIMARY KEY (schedule_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_swift_audit_logs' AND k.conname = 'tb_swift_audit_logs_pkey') THEN
  ALTER TABLE public.tb_swift_audit_logs ADD CONSTRAINT tb_swift_audit_logs_pkey PRIMARY KEY (swift_log_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_swift_conversions' AND k.conname = 'tb_swift_conversions_pkey') THEN
  ALTER TABLE public.tb_swift_conversions ADD CONSTRAINT tb_swift_conversions_pkey PRIMARY KEY (conversion_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_user_audit_logs' AND k.conname = 'tb_user_audit_logs_pkey') THEN
  ALTER TABLE public.tb_user_audit_logs ADD CONSTRAINT tb_user_audit_logs_pkey PRIMARY KEY (audit_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_users' AND k.conname = 'tb_users_pkey') THEN
  ALTER TABLE public.tb_users ADD CONSTRAINT tb_users_pkey PRIMARY KEY (user_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'users' AND k.conname = 'users_pkey') THEN
  ALTER TABLE public.users ADD CONSTRAINT users_pkey PRIMARY KEY (id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'camt053_messages' AND k.conname = 'uq_camt053_grp_hdr_msg_id_stmt_id') THEN
  ALTER TABLE public.camt053_messages ADD CONSTRAINT uq_camt053_grp_hdr_msg_id_stmt_id UNIQUE (grp_hdr_msg_id, stmt_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'pacs008_messages' AND k.conname = 'pacs008_messages_uetr_key') THEN
  ALTER TABLE public.pacs008_messages ADD CONSTRAINT pacs008_messages_uetr_key UNIQUE (uetr);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'pacs008_messages' AND k.conname = 'uq_pacs008_grp_hdr_msg_id') THEN
  ALTER TABLE public.pacs008_messages ADD CONSTRAINT uq_pacs008_grp_hdr_msg_id UNIQUE (grp_hdr_msg_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'pacs009_messages' AND k.conname = 'pacs009_messages_uetr_key') THEN
  ALTER TABLE public.pacs009_messages ADD CONSTRAINT pacs009_messages_uetr_key UNIQUE (uetr);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'pacs009_messages' AND k.conname = 'uq_pacs009_grp_hdr_msg_id') THEN
  ALTER TABLE public.pacs009_messages ADD CONSTRAINT uq_pacs009_grp_hdr_msg_id UNIQUE (grp_hdr_msg_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_mt_details' AND k.conname = 'tb_mt_details_is_printed_check') THEN
  ALTER TABLE public.tb_mt_details ADD CONSTRAINT tb_mt_details_is_printed_check CHECK ((is_printed = ANY (ARRAY['T'::bpchar, 'F'::bpchar])));
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_mt_printpaths' AND k.conname = 'tb_mt_printpaths_config_name_unique') THEN
  ALTER TABLE public.tb_mt_printpaths ADD CONSTRAINT tb_mt_printpaths_config_name_unique UNIQUE (configuration_name);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_mx_details' AND k.conname = 'tb_mx_details_is_printed_check') THEN
  ALTER TABLE public.tb_mx_details ADD CONSTRAINT tb_mx_details_is_printed_check CHECK ((is_printed = ANY (ARRAY['T'::bpchar, 'F'::bpchar])));
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_original_mt_messages' AND k.conname = 'tb_original_mt_messages_message_type_check') THEN
  ALTER TABLE public.tb_original_mt_messages ADD CONSTRAINT tb_original_mt_messages_message_type_check CHECK (((message_type)::text = ANY (ARRAY[('MT103'::character varying)::text, ('MT940'::character varying)::text, ('MT202'::character varying)::text])));
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_parse_mx103_to_db' AND k.conname = 'tb_parse_mx103_to_db_grp_hdr_msg_id_key') THEN
  ALTER TABLE public.tb_parse_mx103_to_db ADD CONSTRAINT tb_parse_mx103_to_db_grp_hdr_msg_id_key UNIQUE (grp_hdr_msg_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_parse_mx202_to_db' AND k.conname = 'tb_parse_mx202_to_db_grp_hdr_msg_id_key') THEN
  ALTER TABLE public.tb_parse_mx202_to_db ADD CONSTRAINT tb_parse_mx202_to_db_grp_hdr_msg_id_key UNIQUE (grp_hdr_msg_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_parse_mx940_to_db' AND k.conname = 'tb_parse_mx940_to_db_grp_hdr_msg_id_stmt_id_key') THEN
  ALTER TABLE public.tb_parse_mx940_to_db ADD CONSTRAINT tb_parse_mx940_to_db_grp_hdr_msg_id_stmt_id_key UNIQUE (grp_hdr_msg_id, stmt_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_password_resets' AND k.conname = 'tb_password_resets_token_hash_key') THEN
  ALTER TABLE public.tb_password_resets ADD CONSTRAINT tb_password_resets_token_hash_key UNIQUE (token_hash);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_scheduled_path_and_time' AND k.conname = 'chk_backup_path_type') THEN
  ALTER TABLE public.tb_scheduled_path_and_time ADD CONSTRAINT chk_backup_path_type CHECK ((((backup_path IS NULL) AND (backup_path_type IS NULL)) OR ((backup_path IS NOT NULL) AND (backup_path_type IS NOT NULL))));
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_scheduled_path_and_time' AND k.conname = 'chk_destination_path_type') THEN
  ALTER TABLE public.tb_scheduled_path_and_time ADD CONSTRAINT chk_destination_path_type CHECK ((((destination_path IS NULL) AND (destination_path_type IS NULL)) OR ((destination_path IS NOT NULL) AND (destination_path_type IS NOT NULL))));
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_scheduled_path_and_time' AND k.conname = 'chk_local_backup_creds') THEN
  ALTER TABLE public.tb_scheduled_path_and_time ADD CONSTRAINT chk_local_backup_creds CHECK ((((backup_path_type)::text <> 'LOCAL'::text) OR (backup_path_credentials IS NULL)));
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_scheduled_path_and_time' AND k.conname = 'chk_local_destination_creds') THEN
  ALTER TABLE public.tb_scheduled_path_and_time ADD CONSTRAINT chk_local_destination_creds CHECK ((((destination_path_type)::text <> 'LOCAL'::text) OR (destination_path_credentials IS NULL)));
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_scheduled_path_and_time' AND k.conname = 'chk_local_source_creds') THEN
  ALTER TABLE public.tb_scheduled_path_and_time ADD CONSTRAINT chk_local_source_creds CHECK ((((source_path_type)::text <> 'LOCAL'::text) OR (source_path_credentials IS NULL)));
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_scheduled_path_and_time' AND k.conname = 'tb_scheduled_path_and_time_backup_path_type_check') THEN
  ALTER TABLE public.tb_scheduled_path_and_time ADD CONSTRAINT tb_scheduled_path_and_time_backup_path_type_check CHECK (((backup_path_type)::text = ANY (ARRAY[('LOCAL'::character varying)::text, ('NETWORK'::character varying)::text, ('SSH'::character varying)::text])));
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_scheduled_path_and_time' AND k.conname = 'tb_scheduled_path_and_time_config_name_key') THEN
  ALTER TABLE public.tb_scheduled_path_and_time ADD CONSTRAINT tb_scheduled_path_and_time_config_name_key UNIQUE (config_name);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_scheduled_path_and_time' AND k.conname = 'tb_scheduled_path_and_time_destination_path_type_check') THEN
  ALTER TABLE public.tb_scheduled_path_and_time ADD CONSTRAINT tb_scheduled_path_and_time_destination_path_type_check CHECK (((destination_path_type)::text = ANY (ARRAY[('LOCAL'::character varying)::text, ('NETWORK'::character varying)::text, ('SSH'::character varying)::text])));
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_scheduled_path_and_time' AND k.conname = 'tb_scheduled_path_and_time_service_type_check') THEN
  ALTER TABLE public.tb_scheduled_path_and_time ADD CONSTRAINT tb_scheduled_path_and_time_service_type_check CHECK (((service_type)::text = ANY (ARRAY[('CONVERSION'::character varying)::text, ('FILE_TRANSFER'::character varying)::text, ('PARSE_TO_DB'::character varying)::text])));
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_scheduled_path_and_time' AND k.conname = 'tb_scheduled_path_and_time_source_path_type_check') THEN
  ALTER TABLE public.tb_scheduled_path_and_time ADD CONSTRAINT tb_scheduled_path_and_time_source_path_type_check CHECK (((source_path_type)::text = ANY (ARRAY[('LOCAL'::character varying)::text, ('NETWORK'::character varying)::text, ('SSH'::character varying)::text])));
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_swift_conversions' AND k.conname = 'tb_swift_conversions_converted_from_check') THEN
  ALTER TABLE public.tb_swift_conversions ADD CONSTRAINT tb_swift_conversions_converted_from_check CHECK (((converted_from)::text = ANY (ARRAY[('MT103'::character varying)::text, ('MT940'::character varying)::text, ('MT202'::character varying)::text, ('MX103'::character varying)::text, ('MX940'::character varying)::text, ('MX202'::character varying)::text])));
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_swift_conversions' AND k.conname = 'tb_swift_conversions_converted_to_check') THEN
  ALTER TABLE public.tb_swift_conversions ADD CONSTRAINT tb_swift_conversions_converted_to_check CHECK (((converted_to)::text = ANY (ARRAY[('MT103'::character varying)::text, ('MT940'::character varying)::text, ('MT202'::character varying)::text, ('MX103'::character varying)::text, ('MX940'::character varying)::text, ('MX202'::character varying)::text])));
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_users' AND k.conname = 'tb_users_email_key') THEN
  ALTER TABLE public.tb_users ADD CONSTRAINT tb_users_email_key UNIQUE (email);
END IF; END $$;
-- Roles: ADMIN, REGULAR (operator), VIEWER (read-only). Re-created every run so an older
-- database that only allowed ADMIN/REGULAR picks up VIEWER too (see add_viewer_role.sql).
ALTER TABLE public.tb_users DROP CONSTRAINT IF EXISTS tb_users_role_check;
ALTER TABLE public.tb_users ADD CONSTRAINT tb_users_role_check CHECK (((role)::text = ANY (ARRAY[('ADMIN'::character varying)::text, ('REGULAR'::character varying)::text, ('VIEWER'::character varying)::text])));
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_users' AND k.conname = 'tb_users_staff_id_key') THEN
  ALTER TABLE public.tb_users ADD CONSTRAINT tb_users_staff_id_key UNIQUE (staff_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_users' AND k.conname = 'tb_users_username_key') THEN
  ALTER TABLE public.tb_users ADD CONSTRAINT tb_users_username_key UNIQUE (username);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'users' AND k.conname = 'users_staff_id_key') THEN
  ALTER TABLE public.users ADD CONSTRAINT users_staff_id_key UNIQUE (staff_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_file_backups' AND k.conname = 'tb_file_backups_file_transfer_id_fkey') THEN
  ALTER TABLE public.tb_file_backups ADD CONSTRAINT tb_file_backups_file_transfer_id_fkey FOREIGN KEY (file_transfer_id) REFERENCES public.tb_file_transfer_and_audit_logs(file_transfer_id) ON DELETE SET NULL;
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_file_backups' AND k.conname = 'tb_file_backups_mt_id_fkey') THEN
  ALTER TABLE public.tb_file_backups ADD CONSTRAINT tb_file_backups_mt_id_fkey FOREIGN KEY (mt_id) REFERENCES public.tb_mt_details(mt_id) ON DELETE CASCADE;
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_file_backups' AND k.conname = 'tb_file_backups_mx_id_fkey') THEN
  ALTER TABLE public.tb_file_backups ADD CONSTRAINT tb_file_backups_mx_id_fkey FOREIGN KEY (mx_id) REFERENCES public.tb_mx_details(mx_id) ON DELETE SET NULL;
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_file_references' AND k.conname = 'tb_file_references_mt_id_fkey') THEN
  ALTER TABLE public.tb_file_references ADD CONSTRAINT tb_file_references_mt_id_fkey FOREIGN KEY (mt_id) REFERENCES public.tb_mt_details(mt_id) ON DELETE SET NULL;
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_file_references' AND k.conname = 'tb_file_references_mx_id_fkey') THEN
  ALTER TABLE public.tb_file_references ADD CONSTRAINT tb_file_references_mx_id_fkey FOREIGN KEY (mx_id) REFERENCES public.tb_mx_details(mx_id) ON DELETE SET NULL;
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_notifications' AND k.conname = 'tb_notifications_user_id_fkey') THEN
  ALTER TABLE public.tb_notifications ADD CONSTRAINT tb_notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.tb_users(user_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_swift_audit_logs' AND k.conname = 'tb_swift_audit_logs_conversion_id_fkey') THEN
  ALTER TABLE public.tb_swift_audit_logs ADD CONSTRAINT tb_swift_audit_logs_conversion_id_fkey FOREIGN KEY (conversion_id) REFERENCES public.tb_swift_conversions(conversion_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_swift_conversions' AND k.conname = 'tb_swift_conversions_updated_by_fkey') THEN
  ALTER TABLE public.tb_swift_conversions ADD CONSTRAINT tb_swift_conversions_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.tb_users(user_id);
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'tb_user_audit_logs' AND k.conname = 'tb_user_audit_logs_action_made_by_fkey') THEN
  ALTER TABLE public.tb_user_audit_logs ADD CONSTRAINT tb_user_audit_logs_action_made_by_fkey FOREIGN KEY (action_made_by) REFERENCES public.tb_users(user_id);
END IF; END $$;

-- ─────────── Indexes ───────────
CREATE INDEX IF NOT EXISTS idx_camt053_acct_iban ON public.camt053_messages USING btree (acct_id_iban);
CREATE INDEX IF NOT EXISTS idx_camt053_acct_othr ON public.camt053_messages USING btree (acct_id_othr);
CREATE INDEX IF NOT EXISTS idx_camt053_ah_biz_msg_idr ON public.camt053_messages USING btree (ah_biz_msg_idr);
CREATE INDEX IF NOT EXISTS idx_camt053_created_at ON public.camt053_messages USING btree (created_at);
CREATE INDEX IF NOT EXISTS idx_camt053_stmt_cre_dt_tm ON public.camt053_messages USING btree (stmt_cre_dt_tm);
CREATE INDEX IF NOT EXISTS idx_pacs008_ah_biz_msg_idr ON public.pacs008_messages USING btree (ah_biz_msg_idr);
CREATE INDEX IF NOT EXISTS idx_pacs008_cdtr_acct_iban ON public.pacs008_messages USING btree (cdtr_acct_id_iban);
CREATE INDEX IF NOT EXISTS idx_pacs008_created_at ON public.pacs008_messages USING btree (created_at);
CREATE INDEX IF NOT EXISTS idx_pacs008_dbtr_acct_iban ON public.pacs008_messages USING btree (dbtr_acct_id_iban);
CREATE INDEX IF NOT EXISTS idx_pacs008_e2e_id ON public.pacs008_messages USING btree (end_to_end_id);
CREATE INDEX IF NOT EXISTS idx_pacs008_instr_id ON public.pacs008_messages USING btree (instr_id);
CREATE INDEX IF NOT EXISTS idx_pacs008_sttlm_dt ON public.pacs008_messages USING btree (intr_bk_sttlm_dt);
CREATE INDEX IF NOT EXISTS idx_pacs009_ah_biz_msg_idr ON public.pacs009_messages USING btree (ah_biz_msg_idr);
CREATE INDEX IF NOT EXISTS idx_pacs009_created_at ON public.pacs009_messages USING btree (created_at);
CREATE INDEX IF NOT EXISTS idx_pacs009_e2e_id ON public.pacs009_messages USING btree (end_to_end_id);
CREATE INDEX IF NOT EXISTS idx_pacs009_instd_agt_bic ON public.pacs009_messages USING btree (instd_agt_bic);
CREATE INDEX IF NOT EXISTS idx_pacs009_instg_agt_bic ON public.pacs009_messages USING btree (instg_agt_bic);
CREATE INDEX IF NOT EXISTS idx_pacs009_instr_id ON public.pacs009_messages USING btree (instr_id);
CREATE INDEX IF NOT EXISTS idx_pacs009_sttlm_dt ON public.pacs009_messages USING btree (intr_bk_sttlm_dt);
CREATE INDEX IF NOT EXISTS idx_file_backups_backup_time ON public.tb_file_backups USING btree (backup_time);
CREATE INDEX IF NOT EXISTS idx_file_backups_file_name ON public.tb_file_backups USING btree (file_name);
CREATE INDEX IF NOT EXISTS idx_file_refs_file_name ON public.tb_file_references USING btree (file_name);
CREATE INDEX IF NOT EXISTS idx_file_refs_mt_id ON public.tb_file_references USING btree (mt_id);
CREATE INDEX IF NOT EXISTS idx_file_refs_mx_id ON public.tb_file_references USING btree (mx_id);
CREATE INDEX IF NOT EXISTS idx_file_refs_transfer_ref ON public.tb_file_references USING btree (transfer_reference);
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_file_transfer_per_day ON public.tb_file_transfer_and_audit_logs USING btree (file_name, transfer_reference, date(created_at));
CREATE INDEX IF NOT EXISTS idx_mt_details_created_at ON public.tb_mt_details USING btree (created_at);
CREATE INDEX IF NOT EXISTS idx_mt_details_currency ON public.tb_mt_details USING btree (currency);
CREATE INDEX IF NOT EXISTS idx_mt_details_is_printed ON public.tb_mt_details USING btree (is_printed);
CREATE INDEX IF NOT EXISTS idx_mt_details_message_type ON public.tb_mt_details USING btree (message_type);
CREATE INDEX IF NOT EXISTS idx_mt_details_transaction_reference ON public.tb_mt_details USING btree (transaction_reference);
CREATE INDEX IF NOT EXISTS idx_mt_printpaths_config_name ON public.tb_mt_printpaths USING btree (configuration_name);
CREATE INDEX IF NOT EXISTS idx_mt_printpaths_created_at ON public.tb_mt_printpaths USING btree (created_at);
CREATE INDEX IF NOT EXISTS idx_mt_printpaths_is_active ON public.tb_mt_printpaths USING btree (is_active);
CREATE INDEX IF NOT EXISTS idx_mx_created_at ON public.tb_mx_details USING btree (created_at);
CREATE INDEX IF NOT EXISTS idx_mx_currency ON public.tb_mx_details USING btree (currency);
CREATE INDEX IF NOT EXISTS idx_mx_details_created_at ON public.tb_mx_details USING btree (created_at);
CREATE INDEX IF NOT EXISTS idx_mx_details_end_to_end_id ON public.tb_mx_details USING btree (end_to_end_id);
CREATE INDEX IF NOT EXISTS idx_mx_details_file_name ON public.tb_mx_details USING btree (file_name);
CREATE INDEX IF NOT EXISTS idx_mx_details_instruction_id ON public.tb_mx_details USING btree (instruction_id);
CREATE INDEX IF NOT EXISTS idx_mx_details_message_id ON public.tb_mx_details USING btree (message_id);
CREATE INDEX IF NOT EXISTS idx_mx_details_message_type ON public.tb_mx_details USING btree (message_type);
CREATE INDEX IF NOT EXISTS idx_mx_details_settlement_date ON public.tb_mx_details USING btree (settlement_date);
CREATE INDEX IF NOT EXISTS idx_mx_is_printed ON public.tb_mx_details USING btree (is_printed);
CREATE INDEX IF NOT EXISTS idx_mx_printed_at ON public.tb_mx_details USING btree (printed_at);
CREATE INDEX IF NOT EXISTS idx_tb_users_staff_id ON public.tb_users USING btree (staff_id);
CREATE INDEX IF NOT EXISTS idx_users_staff_id ON public.users USING btree (staff_id);

-- ─────────── Triggers ───────────
CREATE OR REPLACE TRIGGER trigger_update_mt_details_timestamp BEFORE UPDATE ON public.tb_mt_details FOR EACH ROW EXECUTE FUNCTION public.update_mt_details_timestamp();
CREATE OR REPLACE TRIGGER trigger_update_mt_printpaths_timestamp BEFORE UPDATE ON public.tb_mt_printpaths FOR EACH ROW EXECUTE FUNCTION public.update_mt_printpaths_timestamp();
CREATE OR REPLACE TRIGGER trigger_update_mx_details_timestamp BEFORE UPDATE ON public.tb_mx_details FOR EACH ROW EXECUTE FUNCTION public.update_mx_details_timestamp();
CREATE OR REPLACE TRIGGER update_tb_scheduled_path_and_time_modtime BEFORE UPDATE ON public.tb_scheduled_path_and_time FOR EACH ROW EXECUTE FUNCTION public.update_modified_column();

-- ─────────── Comments ───────────
COMMENT ON COLUMN public.tb_file_references.mt_id IS 'Foreign key reference to TB_MT_DETAILS for MT file tracking';
COMMENT ON COLUMN public.tb_mt_details.is_printed IS 'Print status: T=pending, F=printed';
COMMENT ON COLUMN public.tb_mt_details.message_type IS 'Type of MT message (MT103, MT202, MT940, etc.)';
COMMENT ON COLUMN public.tb_mt_details.raw_content IS 'Complete file content for reference and auditing';
COMMENT ON COLUMN public.tb_mt_details.transaction_reference IS 'Transaction reference from tag :20:';
COMMENT ON COLUMN public.tb_mt_printpaths.allowed_extensions IS 'JSON array of allowed file extensions (e.g., ["txt", "mt"])';
COMMENT ON COLUMN public.tb_mt_printpaths.backup_path IS 'Backup folder path for file backups';
COMMENT ON COLUMN public.tb_mt_printpaths.configuration_name IS 'Friendly name for this path configuration';
COMMENT ON COLUMN public.tb_mt_printpaths.destination_path IS 'Destination folder path for processed MT files';
COMMENT ON COLUMN public.tb_mt_printpaths.enable_backup IS 'Whether to create backups for files from this path';
COMMENT ON COLUMN public.tb_mt_printpaths.is_active IS 'Flag to enable/disable this configuration';
COMMENT ON COLUMN public.tb_mt_printpaths.source_path IS 'Source folder path for MT files';
COMMENT ON COLUMN public.tb_mt_printpaths.source_path_credentials IS 'Encrypted credentials for remote source paths (JSON format)';
COMMENT ON COLUMN public.tb_mt_printpaths.source_path_type IS 'Type of source path (local, smb, ftp, sftp)';
COMMENT ON COLUMN public.tb_mx_details.instruction_id IS 'Unique instruction identifier from the message';
COMMENT ON COLUMN public.tb_mx_details.is_printed IS 'Print status: T=Printed, F=Not Printed';
COMMENT ON COLUMN public.tb_mx_details.message_type IS 'Type of MX message (pacs.008, pacs.009, camt.053, etc.)';
COMMENT ON COLUMN public.tb_mx_details.print_attempt_count IS 'Number of print attempts for this file';
COMMENT ON COLUMN public.tb_mx_details.print_job_id IS 'Printer job ID from IPP printer';
COMMENT ON COLUMN public.tb_mx_details.printed_at IS 'Timestamp when file was successfully printed';
COMMENT ON COLUMN public.tb_mx_details.raw_xml IS 'Complete XML content of the message for reference and auditing';
COMMENT ON TABLE public.tb_file_references IS 'Stores file name and transfer reference, optionally linked to TB_MX_DETAILS or TB_MT_DETAILS';
COMMENT ON TABLE public.tb_mt_printpaths IS 'Stores MT file processing path configurations including source, destination, and backup paths';
COMMENT ON TABLE public.tb_mx_details IS 'Stores parsed details from MX (ISO 20022) messages including pacs.008, pacs.009, and camt.053';

