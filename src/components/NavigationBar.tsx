import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Eraser,
  FolderOpen,
  Globe,
  Maximize2,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Type,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  TRANSLATIONS,
  type AppFontSize,
  type AppLanguage,
  type AppPreferences,
} from '../utils/preferences';
import { SegmentedControl, type SegmentedOption } from './ui/SegmentedControl';
import { Toggle } from './ui/Toggle';

const LANGUAGE_OPTIONS: SegmentedOption<AppLanguage>[] = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'हिन्दी' },
];

interface NavigationBarProps {
  activeTreeName: string;
  savedTreeCount: number;
  memberCount: number;
  generationCount: number;
  zoomPercent: number;
  isViewingSample: boolean;
  preferences: AppPreferences;
  onUpdatePreferences: (patch: Partial<AppPreferences>) => void;
  onRenameActiveTree: (newTitle: string) => void;
  onOpenSavedTrees: () => void;
  onToggleSampleClick: () => void;
  onClearTreeClick: () => void;
  onImportClick: () => void;
  onExportClick: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
  onResetView: () => void;
}

export function NavigationBar({
  activeTreeName,
  savedTreeCount,
  memberCount,
  generationCount,
  zoomPercent,
  isViewingSample,
  preferences,
  onUpdatePreferences,
  onRenameActiveTree,
  onOpenSavedTrees,
  onToggleSampleClick,
  onClearTreeClick,
  onImportClick,
  onExportClick,
  onZoomIn,
  onZoomOut,
  onFitView,
  onResetView,
}: NavigationBarProps) {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(activeTreeName);
  const [isPrefsOpen, setIsPrefsOpen] = useState(false);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const prefsRef = useRef<HTMLDivElement>(null);
  const t = TRANSLATIONS[preferences.language];
  const fontSizeOptions: SegmentedOption<AppFontSize>[] = [
    { value: 'sm', label: t.small },
    { value: 'md', label: t.medium },
    { value: 'lg', label: t.large },
  ];

  useEffect(() => {
    if (!isPrefsOpen) return;
    const handleDown = (e: PointerEvent) => {
      if (prefsRef.current && !prefsRef.current.contains(e.target as Node)) {
        setIsPrefsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsPrefsOpen(false);
    };
    document.addEventListener('pointerdown', handleDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isPrefsOpen]);

  useEffect(() => {
    setTitleDraft(activeTreeName);
    setIsEditingTitle(false);
  }, [activeTreeName, isViewingSample]);

  useEffect(() => {
    if (isEditingTitle) {
      requestAnimationFrame(() => {
        titleInputRef.current?.focus();
        titleInputRef.current?.select();
      });
    }
  }, [isEditingTitle]);

  const commitTitle = () => {
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== activeTreeName) {
      onRenameActiveTree(trimmed);
    } else {
      setTitleDraft(activeTreeName);
    }
    setIsEditingTitle(false);
  };

  return (
    <>
      <header className="relative z-40 flex h-14 w-full shrink-0 items-center justify-between gap-2 border-b border-canvas-border bg-canvas/90 px-3 backdrop-blur-md sm:px-5">
      {/* Brand + Inline Editable Family Tree Title */}
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <div className="flex items-center gap-2">
          <div
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-canvas-border bg-white shadow-sm"
          >
            <svg width="24" height="24" viewBox="0 0 18 18" fill="none">
              <circle cx="7" cy="5.5" r="3.1" stroke="#3B82F6" strokeWidth="1.4" />
              <circle cx="11" cy="5.5" r="3.1" stroke="#EC4899" strokeWidth="1.4" />
              <path
                d="M9 3.1C9.8 3.7 10.2 4.5 10.2 5.5C10.2 6.5 9.8 7.3 9 7.9C8.2 7.3 7.8 6.5 7.8 5.5C7.8 4.5 8.2 3.7 9 3.1Z"
                fill="#8B5CF6"
              />
              <path
                d="M9 8.2V10.8M9 10.8H5.5V13.4M9 10.8H12.5V13.4"
                stroke="#57534E"
                strokeWidth="1.35"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <span className="hidden font-serif text-lg font-medium tracking-tight text-ink sm:inline">
            Heirloom
          </span>
        </div>

        <span className="hidden h-4 w-px bg-canvas-border sm:inline-block" aria-hidden="true" />

        {/* Editable Family Tree Title */}
        {isViewingSample ? (
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-union-border bg-union-surface/70 px-2.5 py-1 text-xs font-semibold text-union-deep">
            <Sparkles className="h-3 w-3 text-union-accent" />
            <span>{t.sampleData}</span>
          </span>
        ) : isEditingTitle ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              commitTitle();
            }}
            className="flex items-center gap-1"
          >
            <input
              ref={titleInputRef}
              type="text"
              aria-label="Family tree title"
              placeholder="Enter family tree title..."
              maxLength={60}
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setTitleDraft(activeTreeName);
                  setIsEditingTitle(false);
                }
              }}
              className="w-40 rounded-xl border border-union-accent bg-white px-2.5 py-1 text-xs font-semibold text-ink shadow-sm sm:w-52"
            />
            <button
              type="submit"
              aria-label="Save family tree title"
              title="Save title"
              onMouseDown={(e) => e.preventDefault()}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-ink text-canvas shadow-sm transition-colors hover:bg-stone-800"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          </form>
        ) : (
          <div className="flex items-center rounded-xl border border-canvas-border bg-white shadow-sm">
            <button
              type="button"
              onClick={() => setIsEditingTitle(true)}
              title="Click to edit family tree title"
              className="group inline-flex max-w-[180px] items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:bg-canvas-subtle sm:max-w-[230px]"
            >
              <span className="truncate">{activeTreeName}</span>
              <Pencil className="h-3 w-3 shrink-0 text-ink-subtle transition-colors group-hover:text-union-deep" />
            </button>
          </div>
        )}

        <span className="hidden text-xs font-medium text-ink-subtle xl:inline-block">
          {preferences.language === 'hi'
            ? `${memberCount} सदस्य${generationCount > 0 ? ` · ${generationCount} पीढ़ियाँ` : ''}`
            : `${memberCount} ${memberCount === 1 ? 'member' : 'members'}${
                generationCount > 0
                  ? ` · ${generationCount} ${
                      generationCount === 1 ? 'generation' : 'generations'
                    }`
                  : ''
              }`}
        </span>
      </div>

      {/* Mobile-only Generation & Member Count Pill */}
      <div className="shrink-0 rounded-full border border-canvas-border bg-white/80 px-2.5 py-1 text-[11px] font-medium tabular-nums text-ink-muted sm:hidden">
        {memberCount} {memberCount === 1 ? 'member' : 'members'} · {generationCount}{' '}
        {generationCount === 1 ? 'gen' : 'gens'}
      </div>

      {/* Desktop Controls (unchanged on PC) */}
      <nav aria-label="Family tree controls" className="hidden items-center gap-1.5 sm:flex">
        <div className="flex items-center gap-0.5 rounded-lg bg-canvas-subtle/60 px-1 py-0.5">
          <button
            type="button"
            onClick={onZoomOut}
            aria-label="Zoom out"
            title="Zoom out"
            className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-white hover:text-ink active:scale-95"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span
            aria-live="polite"
            className="hidden min-w-[42px] select-none text-center text-[11px] font-medium tabular-nums text-ink-muted md:inline-block"
          >
            {zoomPercent}%
          </span>
          <button
            type="button"
            onClick={onZoomIn}
            aria-label="Zoom in"
            title="Zoom in"
            className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-white hover:text-ink active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <div className="mx-0.5 h-3.5 w-px bg-canvas-border" aria-hidden="true" />
          <button
            type="button"
            onClick={onFitView}
            aria-label="Fit to screen"
            title="Fit to screen"
            className="flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-ink-muted transition-colors hover:bg-white hover:text-ink active:scale-95"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">{t.fit}</span>
          </button>
          <button
            type="button"
            onClick={onResetView}
            aria-label="Reset view"
            title="Reset view"
            className="flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-ink-muted transition-colors hover:bg-white hover:text-ink active:scale-95"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">{t.reset}</span>
          </button>
        </div>

        <div className="mx-1 h-4 w-px bg-canvas-border" aria-hidden="true" />

        <button
          type="button"
          onClick={onOpenSavedTrees}
          title="Search and open saved family trees on this device"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-ink transition-colors hover:bg-canvas-subtle active:scale-[0.98]"
        >
          <FolderOpen className="h-3.5 w-3.5 text-ink-muted" />
          <span>{t.myTrees}</span>
          <span className="text-[11px] font-semibold tabular-nums text-ink-subtle">
            {savedTreeCount}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleSampleClick}
          title={
            isViewingSample
              ? 'Return to your saved family tree'
              : 'Preview sample family tree without losing your progress'
          }
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors active:scale-[0.98] ${
            isViewingSample
              ? 'bg-union-surface font-semibold text-union-deep'
              : 'text-ink-muted hover:bg-canvas-subtle hover:text-ink'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 text-union-accent" />
          <span>{isViewingSample ? t.exitSample : t.sampleData}</span>
        </button>

        {!isViewingSample && memberCount > 0 && (
          <button
            type="button"
            onClick={onClearTreeClick}
            title={`Clear all progress in ${activeTreeName}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 active:scale-[0.98]"
          >
            <Eraser className="h-3.5 w-3.5 text-rose-600" />
            <span className="hidden lg:inline">{t.clearTree}</span>
          </button>
        )}

        <div className="mx-1 hidden h-4 w-px bg-canvas-border md:block" aria-hidden="true" />

        <button
          type="button"
          onClick={onImportClick}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-ink-muted transition-colors hover:bg-canvas-subtle hover:text-ink active:scale-[0.98]"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden md:inline">{t.importBtn}</span>
        </button>

        <button
          type="button"
          onClick={onExportClick}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-ink-muted transition-colors hover:bg-canvas-subtle hover:text-ink active:scale-[0.98]"
        >
          <Upload className="h-3.5 w-3.5" />
          <span className="hidden md:inline">{t.exportBtn}</span>
        </button>

        <button
          type="button"
          aria-label={t.settings}
          aria-expanded={isPrefsOpen}
          aria-haspopup="menu"
          title={t.settings}
          onClick={() => setIsPrefsOpen((v) => !v)}
          className={`flex h-8 w-8 items-center justify-center rounded-xl border transition-colors active:scale-95 ${
            isPrefsOpen
              ? 'border-union-accent bg-union-surface text-union-deep'
              : 'border-canvas-border bg-white text-ink-muted hover:bg-canvas-subtle hover:text-ink'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </button>
      </nav>
    </header>

    {/* Mobile-Only Top-Left Vertical Bar: Zoom & Viewport */}
    <div
      aria-label="Viewport controls"
      className="fixed left-3 top-[4.25rem] z-30 flex flex-col items-center gap-1 rounded-2xl border border-canvas-border bg-canvas/90 p-1 shadow-floating backdrop-blur-md sm:hidden"
    >
      <button
        type="button"
        onClick={onZoomIn}
        aria-label="Zoom in"
        title={`Zoom in (${zoomPercent}%)`}
        className="flex h-8 w-8 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-canvas-subtle hover:text-ink active:scale-95"
      >
        <Plus className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onZoomOut}
        aria-label="Zoom out"
        title={`Zoom out (${zoomPercent}%)`}
        className="flex h-8 w-8 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-canvas-subtle hover:text-ink active:scale-95"
      >
        <Minus className="h-4 w-4" />
      </button>
      <div className="my-0.5 h-px w-5 bg-canvas-border" aria-hidden="true" />
      <button
        type="button"
        onClick={onFitView}
        aria-label={t.fit}
        title={t.fit}
        className="flex h-8 w-8 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-canvas-subtle hover:text-ink active:scale-95"
      >
        <Maximize2 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onResetView}
        aria-label={t.reset}
        title={t.reset}
        className="flex h-8 w-8 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-canvas-subtle hover:text-ink active:scale-95"
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </button>
    </div>

    {/* Mobile-Only Top-Right Vertical Bar: Archive & Preferences */}
    <nav
      aria-label="Mobile family tree controls"
      className="fixed right-3 top-[4.25rem] z-30 flex flex-col items-center gap-1 rounded-2xl border border-canvas-border bg-canvas/90 p-1 shadow-floating backdrop-blur-md sm:hidden"
    >
      <button
        type="button"
        onClick={onOpenSavedTrees}
        title="Search and open saved family trees on this device"
        aria-label={t.myTrees}
        className="relative flex h-8 w-8 items-center justify-center rounded-xl text-ink transition-colors hover:bg-canvas-subtle active:scale-95"
      >
        <FolderOpen className="h-4 w-4 text-ink-muted" />
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-union-surface px-1 text-[9px] font-bold tabular-nums text-union-deep">
          {savedTreeCount}
        </span>
      </button>

      <button
        type="button"
        onClick={onToggleSampleClick}
        title={
          isViewingSample
            ? 'Return to your saved family tree'
            : 'Preview sample family tree without losing your progress'
        }
        aria-label={isViewingSample ? t.exitSample : t.sampleData}
        className={`flex h-8 w-8 items-center justify-center rounded-xl transition-colors active:scale-95 ${
          isViewingSample
            ? 'bg-union-surface text-union-deep'
            : 'text-ink-muted hover:bg-canvas-subtle hover:text-ink'
        }`}
      >
        <Sparkles className="h-4 w-4 text-union-accent" />
      </button>

      {!isViewingSample && memberCount > 0 && (
        <button
          type="button"
          onClick={onClearTreeClick}
          title={`Clear all progress in ${activeTreeName}`}
          aria-label={t.clearTree}
          className="flex h-8 w-8 items-center justify-center rounded-xl text-rose-600 transition-colors hover:bg-rose-50 active:scale-95"
        >
          <Eraser className="h-4 w-4" />
        </button>
      )}

      <div className="my-0.5 h-px w-5 bg-canvas-border" aria-hidden="true" />

      <button
        type="button"
        onClick={onImportClick}
        title={t.importBtn}
        aria-label={t.importBtn}
        className="flex h-8 w-8 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-canvas-subtle hover:text-ink active:scale-95"
      >
        <Download className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onExportClick}
        title={t.exportBtn}
        aria-label={t.exportBtn}
        className="flex h-8 w-8 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-canvas-subtle hover:text-ink active:scale-95"
      >
        <Upload className="h-4 w-4" />
      </button>

      {/* Collapsible Preferences Menu */}
      <div ref={prefsRef} className="relative">
        <button
          type="button"
          aria-label={t.settings}
          aria-expanded={isPrefsOpen}
          aria-haspopup="menu"
          title={t.settings}
          onClick={() => setIsPrefsOpen((v) => !v)}
          className={`flex h-8 w-8 items-center justify-center rounded-xl transition-colors active:scale-95 ${
            isPrefsOpen
              ? 'bg-union-surface text-union-deep'
              : 'text-ink-muted hover:bg-canvas-subtle hover:text-ink'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>

          <AnimatePresence>
            {isPrefsOpen && (
              <motion.div
                role="menu"
                aria-label={t.settings}
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.16, ease: 'easeInOut' }}
                style={{ transformOrigin: 'top right' }}
                className="absolute right-0 top-10 z-50 w-64 space-y-4 rounded-2xl border border-canvas-border bg-white p-4 shadow-floating"
              >
                <div>
                  <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                    <Globe className="h-3 w-3" />
                    <span>{t.language}</span>
                  </p>
                  <SegmentedControl
                    size="sm"
                    ariaLabel={t.language}
                    value={preferences.language}
                    onChange={(language) => onUpdatePreferences({ language })}
                    options={LANGUAGE_OPTIONS}
                  />
                </div>

                <div>
                  <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                    <Type className="h-3 w-3" />
                    <span>{t.fontSize}</span>
                  </p>
                  <SegmentedControl
                    size="sm"
                    ariaLabel={t.fontSize}
                    value={preferences.fontSize}
                    onChange={(fontSize) => onUpdatePreferences({ fontSize })}
                    options={fontSizeOptions}
                  />
                </div>

                <Toggle
                  label={t.theme}
                  stateLabel={preferences.theme === 'dark' ? t.dark : t.light}
                  checked={preferences.theme === 'dark'}
                  onChange={(on) => onUpdatePreferences({ theme: on ? 'dark' : 'light' })}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </nav>
    </>
  );
}
