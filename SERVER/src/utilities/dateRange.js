// Date filters for the "View data for" picker in the top bar.
// Accepts any of:  ?date=2026-11-04   ?date=2026-11-01..2026-11-04   ?from=2026-11-01&to=2026-11-04
// A single day behaves exactly as before.
import { pgConnectionConfig } from './pgConnectionConfig.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 366;

const isRealDay = (value) => DAY.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

/** Returns { from, to } or null when no (valid) date was given. Throws a 400-style error for a bad range. */
export const readDateRange = (query = {}) => {
    let from = String(query.from ?? '').trim();
    let to = String(query.to ?? '').trim();
    const date = String(query.date ?? '').trim();
    if (!from && date) [from, to] = date.includes('..') ? date.split('..').map((s) => s.trim()) : [date, date];
    if (!from) return null;
    if (!to) to = from;
    if (!isRealDay(from) || !isRealDay(to)) {
        throw Object.assign(new Error('Invalid date. Use YYYY-MM-DD or YYYY-MM-DD..YYYY-MM-DD.'), { status: 400 });
    }
    if (from > to) [from, to] = [to, from];
    const days = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
    if (days > MAX_DAYS) throw Object.assign(new Error(`Please choose a range of ${MAX_DAYS} days or less.`), { status: 400 });
    return { from, to, days };
};

export const todayRange = () => {
    const today = new Date().toISOString().split('T')[0];
    return { from: today, to: today, days: 1 };
};

// The existing queries filter one day with:  col >= $1::date AND col < $1::date + INTERVAL '1 day'
// For a range the upper bound becomes the last day:  ... AND col < $2::date + INTERVAL '1 day'
const DAY_END = "$1::date + INTERVAL '1 day'";

/** Run one of those single-day queries over the whole range. */
export const rangeQuery = (sql, range) =>
    sql.includes(DAY_END)
        ? pgConnectionConfig.query(sql.split(DAY_END).join("$2::date + INTERVAL '1 day'"), [range.from, range.to])
        : pgConnectionConfig.query(sql, [range.from]);
