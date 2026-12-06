import { supabase } from '../../../lib/supabase/browser.js';

export async function call(fn, args) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message || 'Something went wrong.');
  return data;
}

export const STAGES = [
  ['draft', 'Draft', 'Only organizers can see it.'],
  ['published', 'Published', 'Public page is live. Registration follows the dates.'],
  ['registration_open', 'Registration open', 'Shown as open on the hackathons list.'],
  ['live', 'Live', 'Building has started.'],
  ['judging', 'Judging', 'Submissions closed, judges are scoring.'],
  ['completed', 'Results out', 'Winners are public and results emails go out.'],
  ['archived', 'Archived', 'Kept for the record.'],
];
export const stageLabel = (s) => STAGES.find(([k]) => k === s)?.[1] || s;

export const FORMATS = [['online', 'Online'], ['in_person', 'In-person'], ['both', 'Online + in-person']];

export const TIMEZONES = [
  ['Africa/Lagos', 'West Africa (WAT)'], ['Africa/Accra', 'Ghana (GMT)'], ['Africa/Nairobi', 'East Africa (EAT)'],
  ['Africa/Johannesburg', 'South Africa (SAST)'], ['Africa/Cairo', 'Egypt (EET)'], ['Europe/London', 'London'],
  ['Europe/Berlin', 'Central Europe'], ['Asia/Dubai', 'Dubai'], ['Asia/Kolkata', 'India'],
  ['America/New_York', 'US Eastern'], ['America/Los_Angeles', 'US Pacific'], ['UTC', 'UTC'],
];

// Wall-clock parts of an instant in a timezone.
function partsIn(ms, timeZone) {
  const out = {};
  for (const p of new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(ms))) out[p.type] = p.value;
  return out;
}

// ISO instant -> "YYYY-MM-DDTHH:mm" as seen in the event's timezone (for datetime-local inputs).
export function toInput(iso, timeZone) {
  if (!iso) return '';
  const p = partsIn(new Date(iso).getTime(), timeZone);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

// "YYYY-MM-DDTHH:mm" in the event's timezone -> ISO instant.
export function fromInput(value, timeZone) {
  if (!value) return '';
  const [d, t] = value.split('T');
  const [y, m, day] = d.split('-').map(Number);
  const [hh, mm] = t.split(':').map(Number);
  const wall = Date.UTC(y, m - 1, day, hh, mm);
  const offset = (ms) => {
    const p = partsIn(ms, timeZone);
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - ms;
  };
  let guess = wall - offset(wall);
  guess = wall - offset(guess); // settle across daylight-saving changes
  return new Date(guess).toISOString();
}

export function when(iso, timeZone = 'Africa/Lagos', withTime = true) {
  if (!iso) return 'Not set';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone, weekday: 'short', day: 'numeric', month: 'short',
    ...(withTime && { hour: 'numeric', minute: '2-digit', hour12: true }),
  }).format(new Date(iso));
}

export function range(start, end, timeZone = 'Africa/Lagos') {
  if (!start) return 'Dates not set';
  const f = (d, o) => new Intl.DateTimeFormat('en-GB', { timeZone, ...o }).format(new Date(d));
  if (!end) return f(start, { day: 'numeric', month: 'short', year: 'numeric' });
  return `${f(start, { day: 'numeric', month: 'short' })} – ${f(end, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

export function relative(iso, now = Date.now()) {
  const diff = new Date(iso).getTime() - now;
  const abs = Math.abs(diff);
  const units = [['day', 86400000], ['hour', 3600000], ['minute', 60000]];
  for (const [u, ms] of units) {
    if (abs >= ms || u === 'minute') {
      const n = Math.max(1, Math.round(abs / ms));
      return diff >= 0 ? `in ${n} ${u}${n === 1 ? '' : 's'}` : `${n} ${u}${n === 1 ? '' : 's'} ago`;
    }
  }
  return '';
}

export const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

export function csv(rows) {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  // Values starting with = + - @ are prefixed so spreadsheets don't run them as formulas.
  const cell = (v) => {
    const t = String(Array.isArray(v) ? v.join('; ') : v ?? '');
    return `"${(/^[=+\-@\t\r]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`;
  };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n');
}

export function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}
