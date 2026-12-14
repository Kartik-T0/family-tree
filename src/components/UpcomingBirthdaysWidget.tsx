import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { FamilyMember } from '../types/family';
import type { AppLanguage } from '../utils/preferences';
import { isMemberDeceased, parseDateParts } from '../utils/validation';

interface UpcomingBirthdaysWidgetProps {
  members: FamilyMember[];
  language: AppLanguage;
  onFocusMember: (memberId: string) => void;
}

interface UpcomingBirthdayItem {
  member: FamilyMember;
  daysUntil: number;
  upcomingDateLabel: string;
  turningAge: number;
}

function getUpcomingBirthdaysNext30Days(members: FamilyMember[]): UpcomingBirthdayItem[] {
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const results: UpcomingBirthdayItem[] = [];

  for (const member of members) {
    if (isMemberDeceased(member) || !member.birthDate) continue;
    const parts = parseDateParts(member.birthDate);
    if (!parts) continue;

    let nextYear = todayStart.getFullYear();
    let candidate = new Date(nextYear, parts.month - 1, parts.day);
    if (candidate < todayStart) {
      nextYear += 1;
      candidate = new Date(nextYear, parts.month - 1, parts.day);
    }

    const diffDays = Math.round(
      (candidate.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (diffDays >= 0 && diffDays <= 30) {
      const dd = String(parts.day).padStart(2, '0');
      const mm = String(parts.month).padStart(2, '0');
      results.push({
        member,
        daysUntil: diffDays,
        upcomingDateLabel: `${dd}/${mm}/${nextYear}`,
        turningAge: nextYear - parts.year,
      });
    }
  }

  return results.sort((a, b) => a.daysUntil - b.daysUntil);
}

export function UpcomingBirthdaysWidget({
  members,
  language,
  onFocusMember,
}: UpcomingBirthdaysWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const upcoming = useMemo(() => getUpcomingBirthdaysNext30Days(members), [members]);

  useEffect(() => {
    if (!isOpen) return;
    const handleDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('pointerdown', handleDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  const titleText =
    language === 'hi' ? 'आगामी जन्मदिन (30 दिन)' : 'Upcoming Birthdays (30d)';
  const emptyText =
    language === 'hi'
      ? 'अगले 30 दिनों में कोई जन्मदिन नहीं है।'
      : 'No birthdays in the next 30 days.';

  return (
    <div
      ref={containerRef}
      data-export-ignore="true"
      className="pointer-events-auto absolute right-4 top-4 z-20 flex flex-col items-end"
    >
      {/* Circular Birthday Cap Button */}
      <button
        type="button"
        aria-label={titleText}
        aria-expanded={isOpen}
        title={titleText}
        onClick={() => setIsOpen((v) => !v)}
        className={`relative flex h-10 w-10 items-center justify-center rounded-full border shadow-sm backdrop-blur-md transition-all active:scale-95 ${
          isOpen
            ? 'border-union-accent bg-union-surface text-union-deep'
            : 'border-canvas-border bg-white/95 text-ink hover:bg-canvas-subtle'
        }`}
      >
        {/* Birthday Party Cap SVG matching uploaded design */}
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {/* Scalloped pom-pom on top */}
          <path d="M12 2.2c.6 0 1 .4 1.2.8.5-.2 1.1 0 1.3.5.5.1.8.6.7 1.1.4.4.4 1 0 1.4-.3.4-.9.5-1.3.2-.3.5-.9.6-1.4.3-.4.4-1 .4-1.4 0-.4-.3-1 .1-1.3-.3-.4-.4-1 0-1.4.2-.5.8-.7 1.3-.5.2-.4.6-.7 1.1-.7z" />
          {/* Cone body with curved base */}
          <path d="M10.4 6.4L4.8 19.3c4.6 1.7 9.8 1.7 14.4 0L13.6 6.4" />
          {/* Upper wavy ribbon */}
          <path d="M8.7 10.7c.9.9 1.9.9 2.7 0 .8-.8 1.7-.8 2.5 0 .7.7 1.4.7 2-.1" />
          {/* Lower wavy ribbon */}
          <path d="M6.4 15.8c1 .9 2.1.8 2.9-.2.9-1 2.1-1 3 0 .9 1 2.1 1 3 0 .8-.9 1.7-.9 2.4-.2" />
        </svg>

        {upcoming.length > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-union-accent px-1 text-[10px] font-bold text-white shadow-sm">
            {upcoming.length}
          </span>
        )}
      </button>

      {/* Upcoming Birthdays Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            className="mt-2 w-72 rounded-2xl border border-canvas-border bg-white/95 p-3.5 shadow-floating backdrop-blur-md"
          >
            <div className="mb-2.5 flex items-center justify-between border-b border-canvas-border/70 pb-2">
              <h2 className="text-xs font-semibold text-ink">{titleText}</h2>
              <button
                type="button"
                aria-label="Close birthdays panel"
                onClick={() => setIsOpen(false)}
                className="flex h-6 w-6 items-center justify-center rounded-full text-ink-subtle hover:bg-canvas-subtle hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {upcoming.length === 0 ? (
              <p className="py-3 text-center text-xs text-ink-subtle">{emptyText}</p>
            ) : (
              <ul className="max-h-64 space-y-1.5 overflow-y-auto">
                {upcoming.map(({ member, daysUntil, upcomingDateLabel, turningAge }) => (
                  <li key={member.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onFocusMember(member.id);
                        setIsOpen(false);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-canvas-subtle"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink">{member.name}</p>
                        <p className="text-[11px] text-ink-subtle">
                          {upcomingDateLabel}
                          {turningAge > 0
                            ? language === 'hi'
                              ? ` · ${turningAge} वर्ष`
                              : ` · Turns ${turningAge}`
                            : ''}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-union-surface px-2 py-0.5 text-[10.5px] font-semibold text-union-deep">
                        {daysUntil === 0
                          ? language === 'hi'
                            ? 'आज'
                            : 'Today'
                          : language === 'hi'
                            ? `${daysUntil} दिन`
                            : `In ${daysUntil}d`}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
