// Report data for the Reports page and its PDF / Excel exports.
// Reads MX and MT file records for a date range straight from the details tables.
import { pgConnectionConfig } from '../../utilities/pgConnectionConfig.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 366;

const httpError = (status, message) => Object.assign(new Error(message), { status });
const toNumber = (value) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
};

export { NO_CURRENCY };
export const SYSTEM_LABELS = { all: 'MX & MT', mx: 'MX (ISO 20022)', mt: 'MT (SWIFT FIN)' };
export const STATUS_LABELS = { all: 'All statuses', printed: 'Printed', pending: 'Pending print' };

export const parseReportQuery = (query = {}) => {
    const system = ['all', 'mx', 'mt'].includes(String(query.system || 'all').toLowerCase()) ? String(query.system || 'all').toLowerCase() : 'all';
    const status = ['all', 'printed', 'pending'].includes(String(query.status || 'all').toLowerCase()) ? String(query.status || 'all').toLowerCase() : 'all';
    const today = new Date().toISOString().slice(0, 10);
    const from = String(query.from || today);
    const to = String(query.to || from);
    if (!DATE.test(from) || !DATE.test(to)) throw httpError(400, 'Dates must be in YYYY-MM-DD format.');
    if (from > to) throw httpError(400, 'The start date must be on or before the end date.');
    const days = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
    if (days > MAX_DAYS) throw httpError(400, `Please choose a range of ${MAX_DAYS} days or less.`);
    return { system, status, from, to, days };
};

const MX_QUERY = `
    SELECT 'MX' AS system, mx_id AS id, file_name, message_type,
           COALESCE(NULLIF(message_id, ''), NULLIF(transaction_id, ''), end_to_end_id) AS reference,
           debtor_name AS sender_name, debtor_account AS sender_account,
           creditor_name AS receiver_name, creditor_account AS receiver_account,
           amount, currency, is_printed, printed_at, created_at
    FROM TB_MX_DETAILS
    WHERE created_at >= $1::date AND created_at < $2::date + INTERVAL '1 day'
    ORDER BY created_at DESC`;

const MT_QUERY = `
    SELECT 'MT' AS system, mt_id AS id, file_name, message_type,
           transaction_reference AS reference,
           ordering_customer AS sender_name, sender_bic AS sender_account,
           beneficiary_customer AS receiver_name, receiver_bic AS receiver_account,
           amount, currency, is_printed, printed_at, created_at
    FROM TB_MT_DETAILS
    WHERE created_at >= $1::date AND created_at < $2::date + INTERVAL '1 day'
    ORDER BY created_at DESC`;

const FAILED_QUERY = `
    SELECT COUNT(*)::int AS failed
    FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS
    WHERE transfer_status = 'Failed'
      AND created_at >= $1::date AND created_at < $2::date + INTERVAL '1 day'`;

const NO_CURRENCY = 'Not specified';

// SWIFT party fields often start with the account line ("/0102035573001 SUMO SMITH").
// Show the name; keep the account separately when it is there.
const splitParty = (value) => {
    const text = String(value ?? '').replace(/\s+/g, ' ').trim();
    if (!text) return { name: '—', account: '' };
    if (text.startsWith('/')) {
        const [first, ...rest] = text.split(' ');
        const name = rest.join(' ').trim();
        return { name: name || first.slice(1), account: first.slice(1) };
    }
    return { name: text, account: '' };
};

export const buildReport = async (query) => {
    const params = parseReportQuery(query);
    const { system, status, from, to } = params;

    const [mx, mt, failed] = await Promise.all([
        system === 'mt' ? { rows: [] } : pgConnectionConfig.query(MX_QUERY, [from, to]),
        system === 'mx' ? { rows: [] } : pgConnectionConfig.query(MT_QUERY, [from, to]),
        pgConnectionConfig.query(FAILED_QUERY, [from, to]).catch(() => ({ rows: [{ failed: 0 }] })),
    ]);

    let rows = [...mx.rows, ...mt.rows]
        .map((row) => ({
            system: row.system,
            id: row.id,
            fileName: row.file_name,
            messageType: row.message_type || '—',
            reference: row.reference || '—',
            senderName: splitParty(row.sender_name).name,
            senderAccount: row.sender_account || splitParty(row.sender_name).account,
            receiverName: splitParty(row.receiver_name).name,
            receiverAccount: row.receiver_account || splitParty(row.receiver_name).account,
            amount: toNumber(row.amount),
            currency: (row.currency || '').trim() || NO_CURRENCY,
            status: row.is_printed === 'F' ? 'Printed' : 'Pending',
            printedAt: row.printed_at ? new Date(row.printed_at).toISOString() : null,
            createdAt: new Date(row.created_at).toISOString(),
        }))
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

    if (status !== 'all') rows = rows.filter((row) => row.status.toLowerCase() === status);

    // Summary
    const byCurrencyMap = new Map();
    const byDayMap = new Map();
    for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
        byDayMap.set(d.toISOString().slice(0, 10), { date: d.toISOString().slice(0, 10), MX: 0, MT: 0 });
    }
    for (const row of rows) {
        const currency = byCurrencyMap.get(row.currency) || { currency: row.currency, count: 0, total: 0, mx: 0, mt: 0, printed: 0, pending: 0 };
        currency.count += 1;
        currency.total += row.amount;
        if (row.system === 'MX') currency.mx += 1;
        else currency.mt += 1;
        if (row.status === 'Printed') currency.printed += 1;
        else currency.pending += 1;
        byCurrencyMap.set(row.currency, currency);
        const day = byDayMap.get(row.createdAt.slice(0, 10));
        if (day) day[row.system] += 1;
    }

    const summary = {
        totalFiles: rows.length,
        mxFiles: rows.filter((r) => r.system === 'MX').length,
        mtFiles: rows.filter((r) => r.system === 'MT').length,
        printed: rows.filter((r) => r.status === 'Printed').length,
        pending: rows.filter((r) => r.status === 'Pending').length,
        failedTransfers: failed.rows[0]?.failed || 0,
        // Real currencies by value; files without a currency listed last.
        byCurrency: [...byCurrencyMap.values()].sort((a, b) => (a.currency === NO_CURRENCY) - (b.currency === NO_CURRENCY) || b.total - a.total),
        byDay: [...byDayMap.values()],
    };
    summary.printRate = summary.totalFiles ? Math.round((summary.printed / summary.totalFiles) * 1000) / 10 : 0;

    return {
        meta: {
            ...params,
            systemLabel: SYSTEM_LABELS[system],
            statusLabel: STATUS_LABELS[status],
            generatedAt: new Date().toISOString(),
        },
        summary,
        rows,
    };
};
