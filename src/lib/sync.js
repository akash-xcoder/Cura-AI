// Keeps the app state (patients, appointments, tasks, alerts, activity, settings) in step with Supabase.
// The reducer stays the single source of truth in the browser; this module
//   - loads the whole state from the database on start (or seeds an empty database),
//   - writes only rows that changed after each update, and
//   - turns realtime database events into local updates, without echoing them back.
import { supabase } from './supabase';

const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

// app state key -> table, and how one item becomes a row
export const COLLECTIONS = {
  patients: {
    table: 'patients',
    toRow: (p) => ({
      id: p.id,
      first_name: p.firstName || '',
      last_name: p.lastName || '',
      doctor: p.doctor || null,
      condition: p.condition || null,
      risk: p.risk || null,
      status: p.status || null,
      due_date: isDate(p.dueDate) ? p.dueDate : null,
      phone: p.phone || null,
      user_id: p.userId || null, // links a patient record to that patient's login (used by RLS)
      data: p,
    }),
  },
  appts: {
    table: 'appointments',
    toRow: (a) => ({ id: a.id, patient_id: a.patientId, date: a.date, start_hour: Number(a.start) || 0, status: a.status || 'Scheduled', data: a }),
  },
  tasks: {
    table: 'tasks',
    toRow: (t) => ({ id: t.id, patient_id: t.patientId || null, done: !!t.done, data: t }),
  },
  alerts: {
    table: 'alerts',
    toRow: (a) => ({ id: a.id, patient_id: a.patientId || null, kind: a.kind || null, ack: !!a.ack, data: a }),
  },
  activity: {
    table: 'activity',
    // newest first in the app; seq keeps that order in the database
    toRow: (a, index, seqBase) => ({ id: a.id, patient_id: a.patientId || null, seq: seqBase - index, data: a }),
  },
};
const TABLE_TO_KEY = Object.fromEntries(Object.entries(COLLECTIONS).map(([k, c]) => [c.table, k]));
const SETTINGS_KEYS = ['settings', 'callsTriggered', 'demoInsights', 'version'];
const settingsOf = (s) => Object.fromEntries(SETTINGS_KEYS.map((k) => [k, s[k]]));

// patients go in before the rows that point at them, and come out after
const UPSERT_ORDER = ['patients', 'appts', 'tasks', 'alerts', 'activity'];
const DELETE_ORDER = [...UPSERT_ORDER].reverse();

// JSON with sorted keys: Postgres jsonb reorders keys, so plain JSON.stringify would see a row echoed back
// from the database as "changed". Cached per object so unchanged items are not re-serialised.
function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v)
      .filter((k) => v[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable(v[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v === undefined ? null : v);
}
const json = new WeakMap();
function sig(item) {
  if (item && typeof item === 'object') {
    let s = json.get(item);
    if (s === undefined) {
      s = stable(item);
      json.set(item, s);
    }
    return s;
  }
  return stable(item);
}

function chunks(list, size = 400) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

async function check(promise) {
  const { error } = await promise;
  if (error) throw error;
}

// What the database is known to hold: key -> Map(id -> JSON of data), plus the settings JSON
export function emptyKnown() {
  return { ...Object.fromEntries(Object.keys(COLLECTIONS).map((k) => [k, new Map()])), settings: null };
}
export function knownFrom(state) {
  const known = emptyKnown();
  for (const key of Object.keys(COLLECTIONS)) for (const item of state[key] || []) known[key].set(item.id, sig(item));
  known.settings = sig(settingsOf(state));
  return known;
}

// Whole state from the database, or null when it has no patients yet
export async function loadRemote() {
  const [patients, appts, tasks, alerts, activity, settings] = await Promise.all([
    supabase.from('patients').select('data').order('created_at', { ascending: false }).limit(5000),
    supabase.from('appointments').select('data').limit(10000),
    supabase.from('tasks').select('data').order('created_at', { ascending: false }).limit(5000),
    supabase.from('alerts').select('data').order('created_at', { ascending: false }).limit(5000),
    supabase.from('activity').select('data').order('seq', { ascending: false }).limit(300),
    supabase.from('app_settings').select('data').eq('id', 'main').maybeSingle(),
  ]);
  for (const r of [patients, appts, tasks, alerts, activity, settings]) if (r.error) throw r.error;
  if (!patients.data.length) return null;
  return {
    patients: patients.data.map((r) => r.data),
    appts: appts.data.map((r) => r.data),
    tasks: tasks.data.map((r) => r.data),
    alerts: alerts.data.map((r) => r.data),
    activity: activity.data.map((r) => r.data),
    ...(settings.data?.data || {}),
  };
}

// Writes the difference between what the database holds (known) and the app state; updates known.
export async function pushDiff(state, known) {
  const seqBase = Date.now();
  const upserts = {};
  const deletes = {};
  for (const key of UPSERT_ORDER) {
    const items = state[key] || [];
    const seen = new Set();
    const rows = [];
    items.forEach((item, index) => {
      seen.add(item.id);
      const s = sig(item);
      if (known[key].get(item.id) !== s) rows.push([item, COLLECTIONS[key].toRow(item, index, seqBase), s]);
    });
    upserts[key] = rows;
    deletes[key] = [...known[key].keys()].filter((id) => !seen.has(id));
  }
  const settingsJson = sig(settingsOf(state));
  const settingsChanged = settingsJson !== known.settings;

  let writes = 0;
  for (const key of UPSERT_ORDER) {
    // New rows are a plain INSERT and existing rows an upsert. An upsert also needs UPDATE rights,
    // which patients don't have on tasks / alerts / activity, so their call-back and emergency
    // requests were being refused by row-level security.
    const fresh = upserts[key].filter(([item]) => !known[key].has(item.id));
    const changed = upserts[key].filter(([item]) => known[key].has(item.id));
    for (const [rows, write] of [
      [fresh, (r) => supabase.from(COLLECTIONS[key].table).insert(r)],
      [changed, (r) => supabase.from(COLLECTIONS[key].table).upsert(r)],
    ]) {
      for (const part of chunks(rows)) {
        await check(write(part.map(([, row]) => row)));
        for (const [item, , s] of part) known[key].set(item.id, s);
        writes += part.length;
      }
    }
  }
  for (const key of DELETE_ORDER) {
    for (const part of chunks(deletes[key], 200)) {
      await check(supabase.from(COLLECTIONS[key].table).delete().in('id', part));
      for (const id of part) known[key].delete(id);
      writes += part.length;
    }
  }
  if (settingsChanged) {
    await check(supabase.from('app_settings').upsert({ id: 'main', data: settingsOf(state) }));
    known.settings = settingsJson;
    writes += 1;
  }
  return writes;
}

// Realtime: one channel for every table; calls onChange({ key, op, id, data }) for each database event
export function subscribe(onChange, onStatus) {
  const channel = supabase.channel('cura-db');
  for (const table of [...Object.values(COLLECTIONS).map((c) => c.table), 'app_settings']) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
      const key = table === 'app_settings' ? 'settings' : TABLE_TO_KEY[table];
      if (payload.eventType === 'DELETE') onChange({ key, op: 'delete', id: payload.old?.id });
      else onChange({ key, op: 'upsert', id: payload.new?.id, data: payload.new?.data });
    });
  }
  channel.subscribe((status) => onStatus?.(status));
  return () => supabase.removeChannel(channel);
}

// Applies one realtime event to the state (used by the reducer's REMOTE_CHANGE action)
export function applyRemote(state, { key, op, id, data }) {
  if (key === 'settings') return op === 'upsert' && data ? { ...state, ...data } : state;
  const list = state[key];
  if (!Array.isArray(list)) return state;
  if (op === 'delete') return list.some((x) => x.id === id) ? { ...state, [key]: list.filter((x) => x.id !== id) } : state;
  if (!data) return state;
  const i = list.findIndex((x) => x.id === id);
  if (i === -1) return { ...state, [key]: [data, ...list] }; // new rows show first, like local adds
  const next = list.slice();
  next[i] = data;
  return { ...state, [key]: next };
}

export { sig };
