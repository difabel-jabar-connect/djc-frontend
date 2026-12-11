import { useEffect, useId, useRef, useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/ui/icons';
import {
  addDays,
  buildMonthGrid,
  formatLongDate,
  formatMonthYear,
  toISODate,
} from '@/features/booking/schedule';

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const MAX_SKIP_STEPS = 62;

/**
 * Kalender pilih tanggal. Tanggal lewat & hari libur penyedia tidak bisa dipilih.
 * Setiap tombol punya label lengkap ("Selasa, 20 Oktober 2026, hari ini").
 * Memakai pola roving tabindex: hanya satu tanggal menjadi tab stop, tombol panah
 * berpindah antar-tanggal tanpa memilih.
 */
export default function BookingCalendar({ today, value, workDays, onChange, labelId, invalid }) {
  const hintId = useId();
  const initial = value ?? today;
  const [view, setView] = useState({ year: initial.getFullYear(), month: initial.getMonth() });
  const [focusedIso, setFocusedIso] = useState('');
  const gridRef = useRef(null);
  const pendingFocusRef = useRef(null);

  const cells = buildMonthGrid(view.year, view.month);
  const isCurrentMonth = view.year === today.getFullYear() && view.month === today.getMonth();
  const todayIso = toISODate(today);
  const selectedIso = value ? toISODate(value) : '';

  const isSelectable = (date) => toISODate(date) >= todayIso && workDays.includes(date.getDay());

  const selectableIsos = cells
    .filter((date) => date && isSelectable(date))
    .map((date) => toISODate(date));

  const tabbableIso = selectableIsos.includes(focusedIso)
    ? focusedIso
    : selectableIsos.includes(selectedIso)
      ? selectedIso
      : (selectableIsos[0] ?? '');

  useEffect(() => {
    const targetIso = pendingFocusRef.current;
    if (!targetIso) return;
    pendingFocusRef.current = null;
    gridRef.current?.querySelector(`[data-iso="${targetIso}"]`)?.focus();
  }, [view]);

  const shiftMonth = (delta) => {
    setFocusedIso('');
    setView(({ year, month }) => {
      const next = new Date(year, month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const findNextSelectable = (start, step) => {
    let candidate = start;
    for (let i = 0; i < MAX_SKIP_STEPS; i += 1) {
      if (toISODate(candidate) < todayIso) return null;
      if (isSelectable(candidate)) return candidate;
      candidate = addDays(candidate, step);
    }
    return null;
  };

  const handleDayKeyDown = (event, date) => {
    const weekdayIndex = (date.getDay() + 6) % 7;
    let target = null;
    switch (event.key) {
      case 'ArrowLeft':
        target = findNextSelectable(addDays(date, -1), -1);
        break;
      case 'ArrowRight':
        target = findNextSelectable(addDays(date, 1), 1);
        break;
      case 'ArrowUp':
        target = findNextSelectable(addDays(date, -7), -7);
        break;
      case 'ArrowDown':
        target = findNextSelectable(addDays(date, 7), 7);
        break;
      case 'Home': {
        const monday = addDays(date, -weekdayIndex);
        const start = toISODate(monday) < todayIso ? today : monday;
        target = findNextSelectable(start, 1);
        break;
      }
      case 'End': {
        const sunday = addDays(date, 6 - weekdayIndex);
        target = findNextSelectable(sunday, -1);
        break;
      }
      default:
        return;
    }

    event.preventDefault();
    if (!target) return;

    const targetIso = toISODate(target);
    setFocusedIso(targetIso);
    if (target.getFullYear() !== view.year || target.getMonth() !== view.month) {
      pendingFocusRef.current = targetIso;
      setView({ year: target.getFullYear(), month: target.getMonth() });
    } else {
      gridRef.current?.querySelector(`[data-iso="${targetIso}"]`)?.focus();
    }
  };

  return (
    <div className={`calendar${invalid ? ' calendar--invalid' : ''}`}>
      <div className="calendar__head">
        <button
          type="button"
          className="calendar__nav"
          aria-label="Bulan sebelumnya"
          onClick={() => shiftMonth(-1)}
          disabled={isCurrentMonth}
        >
          <ChevronLeftIcon strokeWidth={2.25} />
        </button>
        <p className="calendar__month" aria-live="polite">
          {formatMonthYear(new Date(view.year, view.month, 1))}
        </p>
        <button
          type="button"
          className="calendar__nav"
          aria-label="Bulan berikutnya"
          onClick={() => shiftMonth(1)}
        >
          <ChevronRightIcon strokeWidth={2.25} />
        </button>
      </div>
      <p id={hintId} className="visually-hidden">
        Gunakan tombol panah untuk berpindah tanggal, Enter untuk memilih.
      </p>
      <div
        ref={gridRef}
        className="calendar__grid"
        role="group"
        aria-labelledby={labelId}
        aria-describedby={hintId}
      >
        {WEEKDAYS.map((day) => (
          <span key={day} className="calendar__weekday" aria-hidden="true">
            {day}
          </span>
        ))}
        {cells.map((date, index) => {
          if (!date) return <span key={`empty-${index}`} aria-hidden="true" />;
          const iso = toISODate(date);
          const past = iso < todayIso;
          const closed = !workDays.includes(date.getDay());
          const selected = iso === selectedIso;
          const isToday = iso === todayIso;
          const notes = [isToday && 'hari ini', closed && !past && 'libur', selected && 'dipilih']
            .filter(Boolean)
            .join(', ');
          return (
            <button
              key={iso}
              type="button"
              data-iso={iso}
              tabIndex={iso === tabbableIso ? 0 : -1}
              className={`calendar__day${isToday ? ' calendar__day--today' : ''}`}
              aria-label={`${formatLongDate(date)}${notes ? `, ${notes}` : ''}`}
              aria-pressed={selected}
              disabled={past || closed}
              onFocus={() => setFocusedIso(iso)}
              onKeyDown={(event) => handleDayKeyDown(event, date)}
              onClick={() => onChange(date)}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}
