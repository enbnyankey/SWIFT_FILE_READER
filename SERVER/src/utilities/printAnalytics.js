// Data for the Activity page chart: total files, pending prints and failed prints over time.
//   one day selected  -> one point per hour
//   a range selected  -> one point per day
// Same rules as the Activity cards: pending = not printed yet (is_printed = 'T'),
// failed = still not printed after more than one print attempt.
import { pgConnectionConfig } from './pgConnectionConfig.js';
import { readDateRange } from './dateRange.js';

const TABLES = new Set(['TB_MX_DETAILS', 'TB_MT_DETAILS']);
const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayLabel = (iso) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;
const addDay = (iso, n) => {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
};

export const fetchPrintAnalytics = async (table, query = {}) => {
    if (!TABLES.has(table)) throw new Error(`Unknown table ${table}`);
    const range = readDateRange(query);
    const hourly = Boolean(range && range.from === range.to);
    const bucket = hourly ? `to_char(date_trunc('hour', created_at), 'YYYY-MM-DD"T"HH24')` : `to_char(created_at, 'YYYY-MM-DD')`;

    let where;
    let params;
    if (range) {
        where = `created_at >= $1::date AND created_at < $2::date + INTERVAL '1 day'`;
        params = [range.from, range.to];
    } else {
        const days = Math.min(366, Math.max(1, Number.parseInt(query.days, 10) || 90));
        where = `created_at >= CURRENT_DATE - INTERVAL '1 day' * $1`;
        params = [days];
    }

    const { rows } = await pgConnectionConfig.query(
        `SELECT ${bucket} AS bucket,
                COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE is_printed = 'F')::int AS printed,
                COUNT(*) FILTER (WHERE is_printed = 'T')::int AS pending,
                COUNT(*) FILTER (WHERE is_printed = 'T' AND print_attempt_count > 1)::int AS failed
         FROM ${table}
         WHERE ${where}
         GROUP BY 1
         ORDER BY 1`,
        params,
    );
    const byBucket = new Map(rows.map((r) => [r.bucket, r]));
    const empty = { total: 0, printed: 0, pending: 0, failed: 0 };
    const point = (key, label) => {
        const r = byBucket.get(key) || empty;
        return { date: key, label, total: r.total, printed: r.printed, pending: r.pending, failed: r.failed };
    };

    // Fill the gaps with zeros so the lines don't jump between far-apart points.
    if (hourly) {
        const now = new Date();
        const today = now.toISOString().slice(0, 10);
        const lastHour = range.from === today ? now.getUTCHours() : 23;
        return Array.from({ length: lastHour + 1 }, (_, h) => point(`${range.from}T${pad(h)}`, `${pad(h)}:00`));
    }
    const first = range ? range.from : rows[0]?.bucket;
    const last = range ? range.to : new Date().toISOString().slice(0, 10);
    if (!first) return [];
    const out = [];
    for (let d = first; d <= last && out.length < 400; d = addDay(d, 1)) out.push(point(d, dayLabel(d)));
    return out;
};
