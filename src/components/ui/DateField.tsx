import { useEffect, useRef, useState, type RefObject } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { parseDateParts } from '../../utils/validation';
import { inputBase, inputState, popupSurface } from './styles';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/**
 * dd/mm/yyyy input mask. Accepts raw digits (14041966), typed slashes (4/5/1966),
 * and never fights the Backspace key.
 */
export function formatDdMmYyyyInput(next: string, prev: string): string {
  const cleaned = next.replace(/[^\d/]/g, '');
  if (cleaned.length < prev.length) return cleaned.slice(0, 10);

  const parts = cleaned.split('/');
  if (parts.length === 1) {
    const d = parts[0].slice(0, 8);
    if (d.length <= 2) return d;
    if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
    return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
  }
  if (parts.length === 2) {
    const p0 = parts[0].slice(0, 2);
    const rest = parts[1];
    if (rest.length <= 2) return `${p0}/${rest}`;
    return `${p0}/${rest.slice(0, 2)}/${rest.slice(2, 6)}`;
  }
  const p0 = parts[0].slice(0, 2);
  const p1 = parts[1].slice(0, 2);
  const p2 = parts.slice(2).join('').slice(0, 4);
  return `${p0}/${p1}/${p2}`;
}

const pad2 = (n: number) => String(n).padStart(2, '0');
const toIso = (y: number, m: number, d: number) => `${String(y).padStart(4, '0')}-${pad2(m + 1)}-${pad2(d)}`;

interface DateFieldProps {
  id: string;
  value: string;
  /** Called with the masked text while typing. */
  onChange: (value: string) => void;
  onBlur: () => void;
  /** Called with a dd/mm/yyyy string when a day is chosen in the calendar. */
  onPick: (value: string) => void;
  error?: string;
  errorId?: string;
  inputRef?: RefObject<HTMLInputElement>;
  /** Inclusive ISO (yyyy-mm-dd) bounds for the calendar. */
  minIso?: string;
  maxIso?: string;
  align?: 'left' | 'right';
  calendarLabel?: string;
}

export function DateField({
  id,
  value,
  onChange,
  onBlur,
  onPick,
  error,
  errorId,
  inputRef,
  minIso,
  maxIso,
  align = 'left',
  calendarLabel = 'Open calendar',
}: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'days' | 'years'>('days');
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const rootRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  const selected = parseDateParts(value);
  const maxYear = maxIso ? Number(maxIso.slice(0, 4)) : 9999;
  const minYear = minIso ? Number(minIso.slice(0, 4)) : 100;
  const todayIso = (() => {
    const t = new Date();
    return toIso(t.getFullYear(), t.getMonth(), t.getDate());
  })();

  const openCalendar = () => {
    const parts = parseDateParts(value);
    if (parts) {
      setViewYear(parts.year);
      setViewMonth(parts.month - 1);
    } else if (maxIso) {
      setViewYear(Number(maxIso.slice(0, 4)));
      setViewMonth(Number(maxIso.slice(5, 7)) - 1);
    } else {
      const t = new Date();
      setViewYear(t.getFullYear());
      setViewMonth(t.getMonth());
    }
    setMode('days');
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const handleDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleDown);
    document.addEventListener('keydown', handleKey, true);
    return () => {
      document.removeEventListener('pointerdown', handleDown);
      document.removeEventListener('keydown', handleKey, true);
    };
  }, [open]);

  useEffect(() => {
    if (open) popupRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [open]);

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const isDayDisabled = (day: number) => {
    const iso = toIso(viewYear, viewMonth, day);
    return Boolean((minIso && iso < minIso) || (maxIso && iso > maxIso));
  };

  const prevMonthDisabled = (() => {
    if (!minIso) return false;
    const lastDayPrev = new Date(viewYear, viewMonth, 0);
    return toIso(lastDayPrev.getFullYear(), lastDayPrev.getMonth(), lastDayPrev.getDate()) < minIso;
  })();
  const nextMonthDisabled = (() => {
    if (!maxIso) return false;
    const firstNext = new Date(viewYear, viewMonth + 1, 1);
    return toIso(firstNext.getFullYear(), firstNext.getMonth(), 1) > maxIso;
  })();

  const stepMonth = (dir: 1 | -1) => {
    const d = new Date(viewYear, viewMonth + dir, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const [yearPageStart, setYearPageStart] = useState(() => Math.floor(viewYear / 12) * 12);
  useEffect(() => {
    if (mode === 'years') setYearPageStart(Math.floor(viewYear / 12) * 12);
  }, [mode, viewYear]);

  const navBtn =
    'flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors duration-200 hover:bg-canvas-subtle hover:text-ink disabled:pointer-events-none disabled:opacity-30';

  return (
    <div ref={rootRef} className="relative">
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="numeric"
        placeholder="dd/mm/yyyy"
        maxLength={10}
        autoComplete="off"
        value={value}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => onChange(formatDdMmYyyyInput(e.target.value, value))}
        onBlur={onBlur}
        className={`${inputBase} ${inputState(Boolean(error))} pr-11 tabular-nums`}
      />
      <button
        type="button"
        aria-label={calendarLabel}
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openCalendar())}
        className={`absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg transition-colors duration-200 ${
          open
            ? 'bg-union-surface text-union-deep'
            : 'text-ink-subtle hover:bg-canvas-subtle hover:text-ink'
        }`}
      >
        <Calendar className="h-4 w-4" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            ref={popupRef}
            role="dialog"
            aria-label="Choose date"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: 'easeInOut' }}
            style={{ transformOrigin: align === 'right' ? 'top right' : 'top left' }}
            className={`${popupSurface} absolute top-full z-40 mt-1.5 w-[17.5rem] p-3 ${
              align === 'right' ? 'right-0' : 'left-0'
            }`}
          >
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                aria-label={mode === 'days' ? 'Previous month' : 'Previous years'}
                disabled={mode === 'days' ? prevMonthDisabled : yearPageStart - 12 + 11 < minYear}
                onClick={() => (mode === 'days' ? stepMonth(-1) : setYearPageStart((y) => y - 12))}
                className={navBtn}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setMode((m) => (m === 'days' ? 'years' : 'days'))}
                className="rounded-lg px-2.5 py-1 text-[13px] font-semibold text-ink transition-colors duration-200 hover:bg-canvas-subtle"
              >
                {mode === 'days'
                  ? `${MONTHS[viewMonth]} ${viewYear}`
                  : `${yearPageStart} – ${yearPageStart + 11}`}
              </button>
              <button
                type="button"
                aria-label={mode === 'days' ? 'Next month' : 'Next years'}
                disabled={mode === 'days' ? nextMonthDisabled : yearPageStart + 12 > maxYear}
                onClick={() => (mode === 'days' ? stepMonth(1) : setYearPageStart((y) => y + 12))}
                className={navBtn}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {mode === 'days' ? (
              <>
                <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-medium text-ink-subtle">
                  {WEEKDAYS.map((w) => (
                    <span key={w} className="py-1">
                      {w}
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-y-0.5">
                  {cells.map((day, i) => {
                    if (day === null) return <span key={`blank-${i}`} />;
                    const disabled = isDayDisabled(day);
                    const iso = toIso(viewYear, viewMonth, day);
                    const isSelected =
                      selected &&
                      selected.year === viewYear &&
                      selected.month - 1 === viewMonth &&
                      selected.day === day;
                    const isToday = iso === todayIso;
                    return (
                      <button
                        key={day}
                        type="button"
                        disabled={disabled}
                        aria-pressed={Boolean(isSelected)}
                        onClick={() => {
                          onPick(`${pad2(day)}/${pad2(viewMonth + 1)}/${String(viewYear).padStart(4, '0')}`);
                          setOpen(false);
                        }}
                        className={`mx-auto flex h-8 w-8 items-center justify-center rounded-lg text-[13px] tabular-nums transition-colors duration-200 disabled:pointer-events-none disabled:opacity-25 ${
                          isSelected
                            ? 'bg-union-accent font-semibold text-[#ffffff]'
                            : isToday
                              ? 'border border-union-border font-semibold text-union-deep hover:bg-union-surface'
                              : 'text-ink hover:bg-canvas-subtle'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="grid grid-cols-3 gap-1.5">
                {Array.from({ length: 12 }, (_, i) => yearPageStart + i).map((year) => {
                  const disabled = year > maxYear || year < minYear;
                  return (
                    <button
                      key={year}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        setViewYear(year);
                        setMode('days');
                      }}
                      className={`h-9 rounded-lg text-[13px] tabular-nums transition-colors duration-200 disabled:pointer-events-none disabled:opacity-25 ${
                        year === viewYear
                          ? 'bg-union-accent font-semibold text-[#ffffff]'
                          : 'text-ink hover:bg-canvas-subtle'
                      }`}
                    >
                      {year}
                    </button>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
