import { useEffect, useRef, useState } from 'react';
import { Clock, ChevronDown } from 'lucide-react';
import './timepicker.css';

// Any time of day (so a demo can book a visit a few minutes from now, even late at night).
// The last start is 11:30 PM so a 30 min visit still ends the same day.
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);
const LAST_START = { h: 23, m: 30 };

const pad = (n) => String(n).padStart(2, '0');
// 10.25 <-> "10:15": appointments store start times as fractional hours
export const hoursToHHMM = (h) => `${pad(Math.floor(h))}:${pad(Math.round((h - Math.floor(h)) * 60))}`;
export const hhmmToHours = (v) => Number(v.slice(0, 2)) + Number(v.slice(3)) / 60;
const hourLabel = (h) => `${h % 12 === 0 ? 12 : h % 12} ${h >= 12 ? 'PM' : 'AM'}`;
export const fmtExact = (v) => {
  if (!/^\d{2}:\d{2}$/.test(v || '')) return '';
  const h = Number(v.slice(0, 2));
  return `${h % 12 === 0 ? 12 : h % 12}:${v.slice(3)} ${h >= 12 ? 'PM' : 'AM'}`;
};

// Custom time picker (the browser's own time dropdown can't be styled).
// value / onChange use "HH:MM" in 24-hour time, like <input type="time">.
export default function TimePicker({ id, value, onChange, invalid, placeholder = 'Select a time' }) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false); // open upwards when there's no room below
  const wrap = useRef(null);
  const hourCol = useRef(null);
  const minCol = useRef(null);
  const h = /^\d{2}:\d{2}$/.test(value || '') ? Number(value.slice(0, 2)) : null;
  const m = h == null ? null : Number(value.slice(3));

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const outside = (e) => !wrap.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  // Bring the chosen hour and minute into view when the panel opens
  useEffect(() => {
    if (!open) return;
    for (const col of [hourCol.current, minCol.current]) {
      // nothing chosen yet: start the hour list at the current hour
      const on = col?.querySelector('[aria-selected="true"]') || (col === hourCol.current ? col?.children[new Date().getHours()] : null);
      if (on) col.scrollTop = on.offsetTop - col.clientHeight / 2 + on.clientHeight / 2;
    }
  }, [open]);

  const minuteDisabled = (hh, mm) => hh === LAST_START.h && mm > LAST_START.m;
  const pick = (hh, mm) => {
    const safeM = minuteDisabled(hh, mm) ? LAST_START.m : mm;
    onChange(`${pad(hh)}:${pad(safeM)}`);
  };

  return (
    <div className={`tp ${open ? 'tp-open' : ''}`} ref={wrap}>
      <button
        type="button"
        id={id}
        className={`tp-trigger ${invalid ? 'tp-invalid' : ''} ${value ? '' : 'tp-empty'}`}
        onClick={() => {
          if (!open) {
            const r = wrap.current.getBoundingClientRect();
            setUp(window.innerHeight - r.bottom < 330 && r.top > 330);
          }
          setOpen((o) => !o);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Clock size={16} />
        <span>{fmtExact(value) || placeholder}</span>
        <ChevronDown size={16} className="tp-chev" />
      </button>

      {open && (
        <div className={`tp-panel ${up ? 'tp-up' : ''}`} role="dialog" aria-label="Choose a time">
          <div className="tp-cols">
            <div className="tp-col">
              <span className="tp-col-head">Hour</span>
              <div className="tp-list" ref={hourCol} role="listbox" aria-label="Hour">
                {HOURS.map((hh) => (
                  <button
                    type="button"
                    key={hh}
                    role="option"
                    aria-selected={hh === h}
                    className={`tp-opt ${hh === h ? 'on' : ''}`}
                    onClick={() => pick(hh, m ?? 0)}
                  >
                    {hourLabel(hh)}
                  </button>
                ))}
              </div>
            </div>
            <div className="tp-col">
              <span className="tp-col-head">Minute</span>
              <div className="tp-list" ref={minCol} role="listbox" aria-label="Minute">
                {MINUTES.map((mm) => {
                  const off = h != null && minuteDisabled(h, mm);
                  return (
                    <button
                      type="button"
                      key={mm}
                      role="option"
                      aria-selected={mm === m}
                      disabled={off}
                      className={`tp-opt ${mm === m ? 'on' : ''}`}
                      onClick={() => pick(h ?? HOURS[0], mm)}
                    >
                      {pad(mm)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="tp-foot">
            <span>{fmtExact(value) || 'No time chosen'}</span>
            <button type="button" className="tp-done" onClick={() => setOpen(false)} disabled={!value}>
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
