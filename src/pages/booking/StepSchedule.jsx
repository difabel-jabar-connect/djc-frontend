import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MAX_DURATION,
  dayHoursLabel,
  formatLongDate,
  formatShortDate,
  startHourOf,
  toISODate,
} from '@/features/booking/schedule';
import { isHourly, minHoursOf, priceLabel, timeLabel } from '@/features/booking/bookingDraft';
import { useBookedSlots } from '@/features/booking/useBookedSlots';
import { BriefcaseIcon, CheckIcon, ClockIcon, MinusIcon, PlusIcon } from '@/components/ui/icons';
import BookingCalendar from './BookingCalendar';
import { StepHeading } from './StepParts';

function toMinutes(time) {
  const match = /^(\d{1,2})[:.](\d{2})/.exec(String(time ?? '').trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Langkah 2 — tanggal, jam mulai, dan durasi. Jam mulai (`slots`) dihitung dari jadwal
 * penyedia pada tanggal terpilih; jam yang bertumpuk dengan pesanan lain dinonaktifkan dan
 * durasi dibatasi minimal paket, jam tutup slot, serta awal rentang terisi berikutnya.
 */
export default function StepSchedule({
  profile,
  pkg,
  draft,
  date,
  hours,
  slots,
  today,
  update,
  errors,
  onChangeService,
}) {
  const hourly = isHourly(pkg);
  const minHours = minHoursOf(pkg);
  const isToday = Boolean(date && today && toISODate(date) === toISODate(today));
  const booked = useBookedSlots(profile?.id, date);
  const [conflictSlot, setConflictSlot] = useState('');
  const updateRef = useRef(update);
  updateRef.current = update;

  const bookedRanges = useMemo(
    () =>
      booked.ranges
        .map((range) => ({
          start: toMinutes(range?.start_time),
          end: toMinutes(range?.end_time),
        }))
        .filter((range) => range.start != null && range.end != null && range.end > range.start),
    [booked.ranges],
  );

  const slotOptions = useMemo(
    () =>
      slots.map((option) => {
        const startMin = startHourOf(option.slot) * 60;
        const checkDuration = hourly ? Math.min(hours, option.maxHours) : 1;
        const endMin = startMin + checkDuration * 60;
        const overlaps = bookedRanges.some((r) => startMin < r.end && r.start < endMin);
        const nextBookedStart = bookedRanges
          .filter((r) => r.start > startMin)
          .reduce((min, r) => Math.min(min, r.start), Infinity);
        const maxBeforeBooked =
          nextBookedStart < Infinity
            ? Math.floor((nextBookedStart - startMin) / 60)
            : option.maxHours;
        const effectiveMaxHours = overlaps
          ? 0
          : Math.max(minHours, Math.min(option.maxHours, maxBeforeBooked));
        return {
          ...option,
          baseMaxHours: option.maxHours,
          maxHours: effectiveMaxHours,
          booked: overlaps,
        };
      }),
    [slots, bookedRanges, hourly, hours, minHours],
  );

  const selectedOption = slotOptions.find((s) => s.slot === draft.start);
  const maxHours = selectedOption ? selectedOption.maxHours : MAX_DURATION;
  const limitedByBooked = Boolean(
    selectedOption && selectedOption.maxHours < selectedOption.baseMaxHours,
  );
  const chosenBooked =
    booked.status === 'ready' && Boolean(draft.start) && Boolean(selectedOption?.booked);

  useEffect(() => {
    if (!chosenBooked) return;
    setConflictSlot(draft.start);
    updateRef.current({ start: '' });
  }, [chosenBooked, draft.start]);

  const pickStart = ({ slot, maxHours: limit }) => {
    setConflictSlot('');
    update({ start: slot, duration: Math.max(minHours, Math.min(draft.duration, limit)) });
  };

  return (
    <>
      <StepHeading
        step={2}
        title="Pilih Jadwal"
        description={
          hourly
            ? 'Tentukan tanggal, jam mulai, dan durasi layanan.'
            : 'Tentukan tanggal dan jam mulai layanan.'
        }
      />

      <section className="selected-package" aria-label="Paket terpilih">
        <span className="icon-tile icon-tile--soft" aria-hidden="true">
          <BriefcaseIcon size={22} />
        </span>
        <p>
          <strong>{pkg.title}</strong> · {profile.name} ·{' '}
          <strong className="selected-package__price">{priceLabel(pkg)}</strong>
        </p>
        <button
          type="button"
          className="text-action"
          aria-label="Ubah layanan, kembali ke langkah 1"
          onClick={onChangeService}
        >
          Ubah
        </button>
      </section>

      <div className="schedule-grid">
        <section className="booking-card" aria-labelledby="lbl-tanggal">
          <h3 id="lbl-tanggal" className="booking-card__title booking-card__title--sm">
            Pilih Tanggal{' '}
            <span className="field-required" aria-hidden="true">
              *
            </span>
          </h3>
          <div id="booking-date" tabIndex={-1} className="booking-card__anchor">
            <BookingCalendar
              today={today}
              value={date}
              workDays={profile.workDays}
              onChange={(value) => {
                setConflictSlot('');
                update({ date: value });
              }}
              labelId="lbl-tanggal"
              invalid={Boolean(errors['booking-date'])}
            />
          </div>
          {errors['booking-date'] && <p className="field-error">{errors['booking-date']}</p>}
          <ul className="calendar-legend" aria-label="Keterangan kalender">
            <li>
              <span className="calendar-legend__swatch calendar-legend__swatch--selected" />
              Dipilih
            </li>
            <li>
              <span className="calendar-legend__swatch calendar-legend__swatch--today" />
              Hari ini
            </li>
            <li>
              <span className="calendar-legend__swatch calendar-legend__swatch--off" />
              Tidak tersedia (lewat / libur)
            </li>
          </ul>
        </section>

        <section className="booking-card" aria-labelledby="lbl-waktu">
          <h3 id="lbl-waktu" className="booking-card__title booking-card__title--sm">
            Pilih Waktu Mulai{' '}
            <span className="field-required" aria-hidden="true">
              *
            </span>
          </h3>
          <p className="field-hint field-hint--icon">
            <ClockIcon size={16} />
            {date
              ? `Jam layanan ${formatShortDate(date)}: ${dayHoursLabel(profile.availability, date) ?? 'libur'}`
              : `Jam layanan penyedia: ${profile.hours}`}
          </p>
          {isToday && slots.length > 0 && (
            <p className="field-hint">Jam yang sudah lewat hari ini tidak ditampilkan.</p>
          )}
          {booked.status === 'loading' && (
            <p className="field-hint">Memeriksa jam yang tersedia…</p>
          )}
          <div
            id="booking-time"
            tabIndex={-1}
            role="group"
            aria-labelledby="lbl-waktu"
            className="time-slots time-slots--3"
          >
            {slotOptions.map((option) => (
              <button
                key={option.slot}
                type="button"
                className="time-slot"
                aria-label={option.booked ? `${option.slot} WIB, terisi` : `${option.slot} WIB`}
                aria-pressed={draft.start === option.slot}
                disabled={option.booked}
                onClick={() => pickStart(option)}
              >
                {draft.start === option.slot && <CheckIcon size={18} />}
                <span>{option.slot}</span>
                {option.booked && <span className="time-slot__full">Terisi</span>}
              </button>
            ))}
          </div>
          {conflictSlot && (
            <p className="field-hint" role="status">
              Jam {conflictSlot} baru saja terisi. Pilih jam lain.
            </p>
          )}
          {!slots.length && (
            <p className="field-hint" role="status">
              {date
                ? 'Tidak ada jam tersisa di tanggal ini. Pilih tanggal lain.'
                : 'Pilih tanggal terlebih dahulu untuk melihat jam yang tersedia.'}
            </p>
          )}
          {errors['booking-time'] && <p className="field-error">{errors['booking-time']}</p>}
        </section>
      </div>

      {hourly && (
        <section className="booking-card duration-card" aria-labelledby="lbl-durasi">
          <div>
            <h3 id="lbl-durasi" className="booking-card__title booking-card__title--sm">
              Durasi
            </h3>
            <p id="durasi-help" className="field-hint">
              {pkg.estimate ? `${pkg.estimate} · ` : ''}minimal {minHours} jam, maksimal{' '}
              {Math.max(MAX_DURATION, minHours)} jam.
              {draft.start && maxHours < MAX_DURATION && (
                <>
                  {' '}
                  Dari jam {draft.start} paling lama {maxHours} jam (
                  {limitedByBooked ? 'sebelum jam terisi berikutnya' : 'sebelum jam tutup penyedia'}
                  ).
                </>
              )}
            </p>
          </div>
          <div
            className="duration-stepper"
            role="group"
            aria-labelledby="lbl-durasi"
            aria-describedby="durasi-help"
          >
            <button
              type="button"
              className="duration-stepper__btn"
              aria-label="Kurangi durasi"
              disabled={hours <= minHours}
              onClick={() => update({ duration: hours - 1 })}
            >
              <MinusIcon size={22} strokeWidth={2.5} />
            </button>
            <output className="duration-stepper__value" aria-live="polite">
              {hours} jam
            </output>
            <button
              type="button"
              className="duration-stepper__btn"
              aria-label="Tambah durasi"
              disabled={hours >= maxHours}
              onClick={() => update({ duration: hours + 1 })}
            >
              <PlusIcon size={22} strokeWidth={2.5} />
            </button>
          </div>
        </section>
      )}

      <p className="selection-note" aria-live="polite">
        <ClockIcon size={22} />
        <span>
          Terpilih:{' '}
          <strong>
            {date && draft.start
              ? `${formatLongDate(date)} · ${timeLabel(draft.start, hours, hourly)}`
              : 'belum lengkap'}
          </strong>
        </span>
      </p>
    </>
  );
}
