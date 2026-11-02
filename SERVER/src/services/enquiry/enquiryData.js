// Transaction enquiry: find any outgoing MX / MT payment and show its full record and history.
import { pgConnectionConfig } from '../../utilities/pgConnectionConfig.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PAGE_SIZE_MAX = 100;
const NO_CURRENCY = 'Not specified';

const httpError = (status, message) => Object.assign(new Error(message), { status });
const toNumber = (value) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
};
const optionalNumber = (value, label) => {
    if (value === undefined || value === null || String(value).trim() === '') return null;
    const n = Number(String(value).replace(/,/g, ''));
    if (!Number.isFinite(n)) throw httpError(400, `${label} must be a number.`);
    return n;
};

// "/0102035573001 SUMO SMITH" -> name + account
const splitParty = (value) => {
    const text = String(value ?? '').replace(/\s+/g, ' ').trim();
    if (!text) return { name: '', account: '' };
    if (text.startsWith('/')) {
        const [first, ...rest] = text.split(' ');
        return { name: rest.join(' ').trim() || first.slice(1), account: first.slice(1) };
    }
    return { name: text, account: '' };
};

// Columns searched by the free-text box.
const MX_SEARCH = ['file_name', 'message_id', 'instruction_id', 'end_to_end_id', 'transaction_id', 'debtor_name', 'debtor_account', 'debtor_bic', 'creditor_name', 'creditor_account', 'creditor_bic', 'bic_sender', 'bic_receiver'];
const MT_SEARCH = ['file_name', 'message_id', 'transaction_reference', 'related_reference', 'ordering_customer', 'ordering_institution', 'sender_bic', 'beneficiary_customer', 'beneficiary_institution', 'receiver_bic'];

export const parseEnquiryQuery = (query = {}) => {
    const pick = (value, allowed, fallback) => (allowed.includes(String(value || '').toLowerCase()) ? String(value).toLowerCase() : fallback);
    const q = String(query.q || '').trim().slice(0, 120);
    const system = pick(query.system, ['all', 'mx', 'mt'], 'all');
    const status = pick(query.status, ['all', 'printed', 'pending'], 'all');
    const currency = String(query.currency || '').trim().toUpperCase().slice(0, 3);
    const from = String(query.from || '').trim();
    const to = String(query.to || '').trim();
    if ((from && !DATE.test(from)) || (to && !DATE.test(to))) throw httpError(400, 'Dates must be in YYYY-MM-DD format.');
    if (from && to && from > to) throw httpError(400, 'The start date must be on or before the end date.');
    const minAmount = optionalNumber(query.minAmount, 'Minimum amount');
    const maxAmount = optionalNumber(query.maxAmount, 'Maximum amount');
    if (minAmount !== null && maxAmount !== null && minAmount > maxAmount) throw httpError(400, 'Minimum amount is larger than the maximum amount.');
    const pageSize = Math.min(PAGE_SIZE_MAX, Math.max(5, Number.parseInt(query.pageSize, 10) || 25));
    const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
    return { q, system, status, currency, from, to, minAmount, maxAmount, page, pageSize };
};

const buildHitsSql = (params) => {
    const values = [];
    const bind = (value) => {
        values.push(value);
        return `$${values.length}`;
    };
    const shared = [];
    if (params.from) shared.push(`created_at >= ${bind(params.from)}::date`);
    if (params.to) shared.push(`created_at < ${bind(params.to)}::date + INTERVAL '1 day'`);
    if (params.currency === 'NON') shared.push(`NULLIF(TRIM(currency), '') IS NULL`);
    else if (params.currency) shared.push(`UPPER(TRIM(currency)) = ${bind(params.currency)}`);
    if (params.minAmount !== null) shared.push(`amount >= ${bind(params.minAmount)}`);
    if (params.maxAmount !== null) shared.push(`amount <= ${bind(params.maxAmount)}`);
    if (params.status === 'printed') shared.push(`is_printed = 'F'`);
    if (params.status === 'pending') shared.push(`is_printed IS DISTINCT FROM 'F'`);
    const term = params.q ? bind(`%${params.q}%`) : null;

    const where = (searchCols) => {
        const parts = [...shared];
        if (term) parts.push(`CONCAT_WS(' ', ${searchCols.join(', ')}) ILIKE ${term}`);
        return parts.length ? `WHERE ${parts.join(' AND ')}` : '';
    };

    const mx = `
        SELECT 'MX' AS system, mx_id AS id, file_name, message_type,
               COALESCE(NULLIF(message_id, ''), NULLIF(transaction_id, ''), end_to_end_id) AS reference,
               debtor_name AS sender_name, debtor_account AS sender_account,
               creditor_name AS receiver_name, creditor_account AS receiver_account,
               amount, currency, is_printed, printed_at, created_at
        FROM TB_MX_DETAILS ${where(MX_SEARCH)}`;
    const mt = `
        SELECT 'MT' AS system, mt_id AS id, file_name, message_type,
               transaction_reference AS reference,
               ordering_customer AS sender_name, sender_bic AS sender_account,
               beneficiary_customer AS receiver_name, receiver_bic AS receiver_account,
               amount, currency, is_printed, printed_at, created_at
        FROM TB_MT_DETAILS ${where(MT_SEARCH)}`;
    const parts = [];
    if (params.system !== 'mt') parts.push(mx);
    if (params.system !== 'mx') parts.push(mt);
    return { cte: `WITH hits AS (${parts.join(' UNION ALL ')})`, values };
};

const mapRow = (row) => {
    const sender = splitParty(row.sender_name);
    const receiver = splitParty(row.receiver_name);
    return {
        system: row.system,
        id: row.id,
        fileName: row.file_name,
        messageType: row.message_type || '—',
        reference: row.reference || '—',
        senderName: sender.name || '—',
        senderAccount: row.sender_account || sender.account,
        receiverName: receiver.name || '—',
        receiverAccount: row.receiver_account || receiver.account,
        amount: toNumber(row.amount),
        currency: (row.currency || '').trim() || NO_CURRENCY,
        status: row.is_printed === 'F' ? 'Printed' : 'Pending',
        printedAt: row.printed_at ? new Date(row.printed_at).toISOString() : null,
        createdAt: new Date(row.created_at).toISOString(),
    };
};

export const searchPayments = async (query) => {
    const params = parseEnquiryQuery(query);
    const { cte, values } = buildHitsSql(params);
    const offset = (params.page - 1) * params.pageSize;

    const [list, totals] = await Promise.all([
        pgConnectionConfig.query(
            `${cte} SELECT * FROM hits ORDER BY created_at DESC, id DESC LIMIT ${params.pageSize} OFFSET ${offset}`,
            values,
        ),
        pgConnectionConfig.query(
            `${cte} SELECT COALESCE(NULLIF(TRIM(currency), ''), '${NO_CURRENCY}') AS currency,
                    COUNT(*)::int AS count, COALESCE(SUM(amount), 0) AS total,
                    COUNT(*) FILTER (WHERE system = 'MX')::int AS mx,
                    COUNT(*) FILTER (WHERE system = 'MT')::int AS mt
             FROM hits GROUP BY 1`,
            values,
        ),
    ]);

    const byCurrency = totals.rows
        .map((r) => ({ currency: r.currency, count: r.count, total: toNumber(r.total), mx: r.mx, mt: r.mt }))
        .sort((a, b) => (a.currency === NO_CURRENCY) - (b.currency === NO_CURRENCY) || b.count - a.count);
    const total = byCurrency.reduce((sum, c) => sum + c.count, 0);

    return {
        params,
        total,
        totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
        byCurrency,
        rows: list.rows.map(mapRow),
    };
};

// ── Detail ──
const SECTIONS = {
    MX: [
        { title: 'Message', fields: [['message_type', 'Message type'], ['message_id', 'Message ID'], ['instruction_id', 'Instruction ID'], ['end_to_end_id', 'End-to-end ID'], ['transaction_id', 'Transaction ID'], ['purpose_code', 'Purpose code'], ['transaction_status', 'Transaction status'], ['settlement_date', 'Settlement date']] },
        { title: 'Sender (debtor)', fields: [['debtor_name', 'Name'], ['debtor_account', 'Account'], ['debtor_bic', 'BIC'], ['bic_sender', 'Header sender BIC']] },
        { title: 'Receiver (creditor)', fields: [['creditor_name', 'Name'], ['creditor_account', 'Account'], ['creditor_bic', 'BIC'], ['bic_receiver', 'Header receiver BIC']] },
        { title: 'File', fields: [['file_name', 'File name'], ['file_path', 'File path'], ['processed_by', 'Processed by'], ['created_at', 'Recorded at'], ['updated_at', 'Last updated'], ['printed_at', 'Printed at'], ['print_job_id', 'Print job']] },
    ],
    MT: [
        { title: 'Message', fields: [['message_type', 'Message type'], ['message_id', 'Message ID'], ['transaction_reference', 'Transaction ref (:20:)'], ['related_reference', 'Related ref (:21:)'], ['value_date', 'Value date'], ['details_of_charges', 'Charges (:71A:)'], ['transaction_status', 'Transaction status'], ['remittance_info', 'Remittance info (:70:)']] },
        { title: 'Sender (ordering)', fields: [['ordering_customer', 'Ordering customer (:50:)'], ['ordering_institution', 'Ordering institution (:52:)'], ['sender_bic', 'Sender BIC']] },
        { title: 'Receiver (beneficiary)', fields: [['beneficiary_customer', 'Beneficiary (:59:)'], ['beneficiary_institution', 'Beneficiary institution'], ['account_with_institution', 'Account with institution (:57:)'], ['receiver_bic', 'Receiver BIC'], ['intermediary_bic', 'Intermediary BIC (:56:)']] },
        { title: 'File', fields: [['file_name', 'File name'], ['file_path', 'File path'], ['processed_by', 'Processed by'], ['created_at', 'Recorded at'], ['updated_at', 'Last updated'], ['printed_at', 'Printed at'], ['print_attempt_count', 'Print attempts']] },
    ],
};

const show = (value) => {
    if (value === null || value === undefined || String(value).trim() === '') return null;
    if (value instanceof Date) return value.toISOString();
    return String(value);
};

const MT_VALUE_DATE = /^(\d{2})(\d{2})(\d{2})$/;

export const getPaymentDetail = async (systemParam, idParam) => {
    const system = String(systemParam || '').toUpperCase();
    if (!['MX', 'MT'].includes(system)) throw httpError(400, 'System must be MX or MT.');
    const id = Number.parseInt(idParam, 10);
    if (!Number.isInteger(id) || id < 1) throw httpError(400, 'Invalid record id.');

    const table = system === 'MX' ? 'TB_MX_DETAILS' : 'TB_MT_DETAILS';
    const key = system === 'MX' ? 'mx_id' : 'mt_id';
    const { rows } = await pgConnectionConfig.query(`SELECT * FROM ${table} WHERE ${key} = $1`, [id]);
    if (!rows.length) throw httpError(404, `${system} record ${id} was not found.`);
    const rec = rows[0];

    if (system === 'MT' && MT_VALUE_DATE.test(rec.value_date || '')) {
        const [, yy, mm, dd] = MT_VALUE_DATE.exec(rec.value_date);
        rec.value_date = `20${yy}-${mm}-${dd}`;
    }
    if (rec.settlement_date instanceof Date) rec.settlement_date = rec.settlement_date.toISOString().slice(0, 10);

    const sections = SECTIONS[system].map((section) => ({
        title: section.title,
        fields: section.fields.filter(([col]) => col in rec).map(([col, label]) => ({ key: col, label, value: show(rec[col]) })),
    }));

    const history = await pgConnectionConfig
        .query(
            `SELECT * FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS WHERE file_name = $1 ORDER BY created_at ASC LIMIT 200`,
            [rec.file_name],
        )
        .then((r) => r.rows)
        .catch(() => []);

    const timeline = [
        { at: rec.created_at, kind: 'recorded', title: `Recorded in ${table}`, detail: rec.processed_by ? `Processed by ${rec.processed_by}` : null },
        ...history.map((h) => ({
            at: h.created_at,
            kind: String(h.transfer_status || '').toLowerCase() === 'failed' ? 'failed' : 'moved',
            title: `Transfer ${String(h.transfer_status || 'logged').toLowerCase()}`,
            detail: [h.source_path && `From ${h.source_path}`, h.destination_path && `To ${h.destination_path}`, h.has_backup && h.backup_path && `Backup ${h.backup_path}`]
                .filter(Boolean).join('\n') || null,
            error: h.transfer_error_message || null,
            reference: h.transfer_reference || null,
            size: h.file_size ?? null,
        })),
        rec.printed_at ? { at: rec.printed_at, kind: 'printed', title: 'Printed', detail: rec.print_job_id ? `Print job #${rec.print_job_id}` : null } : null,
    ]
        .filter((e) => e && e.at)
        .map((e) => ({ ...e, at: new Date(e.at).toISOString() }))
        .sort((a, b) => (a.at < b.at ? -1 : 1));

    return {
        summary: mapRow({
            system,
            id,
            file_name: rec.file_name,
            message_type: rec.message_type,
            reference: system === 'MX' ? rec.message_id || rec.transaction_id || rec.end_to_end_id : rec.transaction_reference,
            sender_name: system === 'MX' ? rec.debtor_name : rec.ordering_customer,
            sender_account: system === 'MX' ? rec.debtor_account : rec.sender_bic,
            receiver_name: system === 'MX' ? rec.creditor_name : rec.beneficiary_customer,
            receiver_account: system === 'MX' ? rec.creditor_account : rec.receiver_bic,
            amount: rec.amount,
            currency: rec.currency,
            is_printed: rec.is_printed,
            printed_at: rec.printed_at,
            created_at: rec.created_at,
        }),
        sections,
        timeline,
        raw: (system === 'MX' ? rec.raw_xml : rec.raw_content) || null,
    };
};
