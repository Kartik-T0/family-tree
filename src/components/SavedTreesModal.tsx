import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Check,
  FolderOpen,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  formatTimestampDdMmYyyy,
  SAMPLE_ARCHIVE_ID,
  type SavedFamilyArchive,
} from '../utils/archiveStorage';

interface SavedTreesModalProps {
  isOpen: boolean;
  archives: SavedFamilyArchive[];
  activeArchiveId: string;
  onClose: () => void;
  onSelectArchive: (archiveId: string) => void;
  onCreateArchive: (name: string) => void;
  onRenameArchive: (archiveId: string, newName: string) => void;
  onDeleteArchive: (archiveId: string) => void;
  onOpenSample: () => void;
}

export function SavedTreesModal({
  isOpen,
  archives,
  activeArchiveId,
  onClose,
  onSelectArchive,
  onCreateArchive,
  onRenameArchive,
  onDeleteArchive,
  onOpenSample,
}: SavedTreesModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const newNameInputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const searchInputId = useId();
  const newTreeInputId = useId();

  const [searchQuery, setSearchQuery] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [newTreeName, setNewTreeName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!isOpen) {
      if (dialog.open) dialog.close();
      return;
    }

    setSearchQuery('');
    setIsCreating(false);
    setNewTreeName('');
    setRenamingId(null);
    setConfirmDeleteId(null);

    if (!dialog.open) {
      dialog.showModal();
    }
    requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
  }, [isOpen]);

  useEffect(() => {
    if (isCreating) {
      requestAnimationFrame(() => {
        newNameInputRef.current?.focus();
        newNameInputRef.current?.select();
      });
    }
  }, [isCreating]);

  // Light-dismiss fallback for browsers without native closedby support
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    const supportsClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    const handleBackdropClick = (event: MouseEvent) => {
      if (supportsClosedBy) return;
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    };

    dialog.addEventListener('click', handleBackdropClick);
    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('click', handleBackdropClick);
    };
  }, [onClose]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const fallbackName = `Family Tree ${archives.length + 1}`;
    const finalName = newTreeName.trim() || fallbackName;
    onCreateArchive(finalName);
    setIsCreating(false);
    setNewTreeName('');
    dialogRef.current?.close();
  };

  const commitRename = (archiveId: string) => {
    const trimmed = renameDraft.trim();
    if (trimmed) {
      onRenameArchive(archiveId, trimmed);
    }
    setRenamingId(null);
  };

  // Filter and rank saved family trees by title (and member names as secondary search convenience)
  const filteredArchives = useMemo(() => {
    const sorted = [...archives].sort((a, b) => b.updatedAt - a.updatedAt);
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return sorted.map((archive) => ({ archive, matchedMember: null as string | null }));
    }

    const titleMatches: { archive: SavedFamilyArchive; matchedMember: string | null }[] = [];
    const memberMatches: { archive: SavedFamilyArchive; matchedMember: string | null }[] = [];

    for (const arch of sorted) {
      if (arch.name.toLowerCase().includes(q)) {
        titleMatches.push({ archive: arch, matchedMember: null });
      } else {
        const foundMember = arch.data.members.find((m) =>
          m.name.toLowerCase().includes(q)
        );
        if (foundMember) {
          memberMatches.push({ archive: arch, matchedMember: foundMember.name });
        }
      }
    }

    return [...titleMatches, ...memberMatches];
  }, [archives, searchQuery]);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-canvas-border bg-canvas p-0 text-ink shadow-floating"
    >
      <div className="flex max-h-[86vh] flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-canvas-border px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-canvas-border bg-white text-ink shadow-sm">
              <FolderOpen className="h-4 w-4 text-union-accent" strokeWidth={1.9} />
            </div>
            <div>
              <h1 id={titleId} className="font-serif text-xl font-medium text-ink">
                My Trees
              </h1>
              <p className="text-xs text-ink-subtle">
                Saved in this browser
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close dialog"
            onClick={() => dialogRef.current?.close()}
            className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-canvas-subtle hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search + New Titled Family Tree Bar */}
        <div className="space-y-3 border-b border-canvas-border/70 bg-white/65 px-6 py-3.5">
          <div className="flex items-center gap-2">
            <search className="relative flex-1">
              <label htmlFor={searchInputId} className="sr-only">
                Search family trees by title
              </label>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle" />
              <input
                ref={searchInputRef}
                id={searchInputId}
                type="search"
                placeholder="Search by title..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoCorrect="off"
                spellCheck={false}
                className="w-full rounded-xl border border-canvas-border bg-white py-2 pl-8 pr-7 text-xs text-ink placeholder:text-ink-subtle/70 hover:border-stone-300"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-ink-subtle hover:bg-canvas-subtle hover:text-ink"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </search>

            {!isCreating && (
              <button
                type="button"
                onClick={() => {
                  setNewTreeName('');
                  setIsCreating(true);
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-ink px-3.5 py-2 text-xs font-semibold text-canvas shadow-sm transition-colors hover:bg-stone-800 active:scale-[0.98]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Tree</span>
              </button>
            )}
          </div>

          {isCreating && (
            <form
              onSubmit={handleCreateSubmit}
              className="flex items-center gap-2 rounded-xl border border-union-border bg-union-surface/40 p-2.5"
            >
              <label htmlFor={newTreeInputId} className="sr-only">
                New family tree title
              </label>
              <input
                ref={newNameInputRef}
                id={newTreeInputId}
                type="text"
                maxLength={60}
                placeholder="Tree title (e.g. Mom's Side)"
                value={newTreeName}
                onChange={(e) => setNewTreeName(e.target.value)}
                className="flex-1 rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-xs font-medium text-ink placeholder:text-ink-subtle/70"
              />
              <button
                type="submit"
                className="rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-canvas transition-colors hover:bg-stone-800"
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="rounded-lg border border-canvas-border bg-white px-2.5 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-canvas-subtle"
              >
                Cancel
              </button>
            </form>
          )}
        </div>

        {/* List of Saved Family Trees */}
        <div className="flex-1 space-y-2 overflow-y-auto px-6 py-4">
          {archives.length === 0 ? (
            <div className="rounded-xl border border-dashed border-canvas-border bg-white/60 px-4 py-8 text-center">
              <p className="text-xs font-medium text-ink">
                No saved trees yet
              </p>
              <p className="mt-1 text-[11px] text-ink-subtle">
                Add a person to a tree and it will appear here.
              </p>
            </div>
          ) : filteredArchives.length === 0 ? (
            <div className="rounded-xl border border-dashed border-canvas-border bg-white/60 px-4 py-8 text-center">
              <p className="text-xs font-medium text-ink">
                No saved family trees match “{searchQuery.trim()}”
              </p>
              <p className="mt-1 text-[11px] text-ink-subtle">
                Try another title or create a new family tree above.
              </p>
            </div>
          ) : (
            filteredArchives.map(({ archive: arch, matchedMember }) => {
              const isActive = arch.id === activeArchiveId;
              const isRenaming = renamingId === arch.id;
              const isConfirmingDelete = confirmDeleteId === arch.id;
              const count = arch.data.members.length;

              return (
                <div
                  key={arch.id}
                  className={`group relative rounded-xl border transition-all ${
                    isActive
                      ? 'border-union-accent bg-union-surface/55 shadow-sm'
                      : 'border-canvas-border bg-white hover:border-stone-300 hover:shadow-sm'
                  }`}
                >
                  {isRenaming ? (
                    <div className="flex items-center gap-2 p-3.5">
                      <input
                        type="text"
                        autoFocus
                        maxLength={60}
                        aria-label="Edit family tree title"
                        placeholder="Family tree title..."
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitRename(arch.id);
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            e.stopPropagation();
                            setRenamingId(null);
                          }
                        }}
                        className="flex-1 rounded-lg border border-canvas-border bg-canvas px-2.5 py-1.5 text-sm font-medium text-ink"
                      />
                      <button
                        type="button"
                        onClick={() => commitRename(arch.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-canvas"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Save Title</span>
                      </button>
                    </div>
                  ) : isConfirmingDelete ? (
                    <div className="flex items-center justify-between gap-3 p-3.5">
                      <p className="text-xs font-medium text-rose-800">
                        Delete <span className="font-semibold">“{arch.name}”</span> from this
                        device?
                      </p>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-canvas-border bg-white px-2.5 py-1 text-xs font-medium text-ink"
                        >
                          Keep
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteArchive(arch.id);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 p-3.5">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectArchive(arch.id);
                          dialogRef.current?.close();
                        }}
                        className="flex min-w-0 flex-1 flex-col text-left"
                      >
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-ink">
                            {arch.name}
                          </span>
                          {isActive && (
                            <span className="shrink-0 rounded-full bg-union-accent px-2 py-0.5 text-[10px] font-semibold text-white">
                              Active
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-ink-subtle">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {count} {count === 1 ? 'member' : 'members'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Updated {formatTimestampDdMmYyyy(arch.updatedAt)}</span>
                          {matchedMember && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-union-deep">
                                Includes {matchedMember}
                              </span>
                            </>
                          )}
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Edit title of ${arch.name}`}
                          title="Edit title"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRenameDraft(arch.name);
                            setRenamingId(arch.id);
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-canvas-subtle hover:text-ink"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${arch.name}`}
                          title="Delete tree"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteId(arch.id);
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Non-destructive Sample Data Preview Option */}
        <div className="flex items-center justify-between border-t border-canvas-border bg-white/70 px-6 py-3.5">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <Sparkles className="h-3.5 w-3.5 text-union-accent" />
            <span>Example 3-generation tree</span>
          </div>
          <button
            type="button"
            onClick={() => {
              onOpenSample();
              dialogRef.current?.close();
            }}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeArchiveId === SAMPLE_ARCHIVE_ID
                ? 'border-union-accent bg-union-surface text-union-deep'
                : 'border-canvas-border bg-white text-ink hover:bg-canvas-subtle'
            }`}
          >
            {activeArchiveId === SAMPLE_ARCHIVE_ID ? 'Viewing Sample' : 'View Sample Data'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
