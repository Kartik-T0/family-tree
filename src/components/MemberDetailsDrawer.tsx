import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, Heart, Pencil, Trash2, UserPlus, Users, X } from 'lucide-react';
import type { FamilyMember, FamilyTreeData } from '../types/family';
import {
  getAllSiblingsOf,
  getChildrenOf,
  getParentsOf,
  getSpousesOf,
} from '../utils/relationshipEngine';
import { formatFullDate, getInitials, isMemberDeceased } from '../utils/validation';

interface MemberDetailsDrawerProps {
  member: FamilyMember | null;
  treeData: FamilyTreeData;
  onClose: () => void;
  onFocusMember: (memberId: string) => void;
  onAddRelative: (member: FamilyMember) => void;
  onEditMember: (member: FamilyMember) => void;
  onDeleteMember: (member: FamilyMember) => void;
}

export function MemberDetailsDrawer({
  member,
  treeData,
  onClose,
  onFocusMember,
  onAddRelative,
  onEditMember,
  onDeleteMember,
}: MemberDetailsDrawerProps) {
  const findMembers = (ids: string[]): FamilyMember[] =>
    ids
      .map((id) => treeData.members.find((m) => m.id === id))
      .filter((m): m is FamilyMember => Boolean(m));

  const spouses = member ? findMembers(getSpousesOf(member.id, treeData.relationships)) : [];
  const parents = member ? findMembers(getParentsOf(member.id, treeData.relationships)) : [];
  const siblings = member ? findMembers(getAllSiblingsOf(member.id, treeData.relationships)) : [];
  const children = member ? findMembers(getChildrenOf(member.id, treeData.relationships)) : [];

  const isMale = member?.gender === 'male';

  const renderRelativeGroup = (title: string, list: FamilyMember[], isSpouse = false) => {
    if (list.length === 0) return null;
    return (
      <div className="mb-4">
        <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
          {isSpouse ? (
            <Heart className="h-3 w-3 text-union-accent" />
          ) : (
            <Users className="h-3 w-3 text-ink-subtle" />
          )}
          <span>{title}</span>
        </p>
        <div className="flex flex-wrap gap-1.5">
          {list.map((rel) => (
            <button
              key={rel.id}
              type="button"
              onClick={() => onFocusMember(rel.id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all active:scale-95 ${
                rel.gender === 'male'
                  ? 'border-male-border bg-male-surface text-male-text hover:border-male-borderStrong'
                  : 'border-female-border bg-female-surface text-female-text hover:border-female-borderStrong'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  rel.gender === 'male' ? 'bg-male-accent' : 'bg-female-accent'
                }`}
              />
              <span className="max-w-[160px] truncate">{rel.name}</span>
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <AnimatePresence>
      {member && (
        <motion.aside
          aria-label={`Details for ${member.name}`}
          initial={{ x: 320, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 320, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 32 }}
          className="pointer-events-auto absolute bottom-4 right-4 top-16 z-30 flex w-80 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-canvas-border bg-white/95 shadow-floating backdrop-blur-md"
        >
          {/* Top bar */}
          <div className="flex items-center justify-between border-b border-canvas-border/80 px-5 py-3.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
              Member Details
            </span>
            <button
              type="button"
              aria-label="Close member details"
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-canvas-subtle hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Scrollable content */}
          <div className="flex-1 overflow-y-auto px-5 py-5">
            <div className="flex items-center gap-3.5">
              <div
                className={`flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 ${
                  isMale
                    ? 'border-male-borderStrong bg-male-badge text-male-text'
                    : 'border-female-borderStrong bg-female-badge text-female-text'
                }`}
              >
                {member.photoUrl ? (
                  <img
                    src={member.photoUrl}
                    alt={member.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="font-serif text-xl font-medium">
                    {getInitials(member.name)}
                  </span>
                )}
              </div>

              <div className="min-w-0">
                <h2 className="font-serif text-lg font-medium leading-snug text-ink">
                  {member.name}
                </h2>
                <span
                  className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                    isMale
                      ? 'bg-male-badge text-male-text'
                      : 'bg-female-badge text-female-text'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isMale ? 'bg-male-accent' : 'bg-female-accent'
                    }`}
                  />
                  {member.gender}
                </span>
              </div>
            </div>

            {/* Vital Dates */}
            <div className="mt-5 grid grid-cols-2 gap-2.5 rounded-xl border border-canvas-border/80 bg-canvas/70 p-3">
              <div>
                <p className="flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-wider text-ink-subtle">
                  <Calendar className="h-3 w-3" />
                  <span>Born</span>
                </p>
                <p className="mt-0.5 text-xs font-medium text-ink">
                  {formatFullDate(member.birthDate)}
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-wider text-ink-subtle">
                  <Calendar className="h-3 w-3" />
                  <span>Died</span>
                </p>
                <p className="mt-0.5 text-xs font-medium text-ink">
                  {member.deathDate
                    ? formatFullDate(member.deathDate)
                    : isMemberDeceased(member)
                      ? 'Date unknown'
                      : 'Living'}
                </p>
              </div>
            </div>

            {/* Notes */}
            {member.additionalInfo && (
              <div className="mt-4">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                  Notes
                </p>
                <p className="rounded-xl border border-canvas-border/70 bg-canvas/50 p-3 text-xs leading-relaxed text-ink-muted">
                  {member.additionalInfo}
                </p>
              </div>
            )}

            {/* Immediate Family Links */}
            <div className="mt-5 border-t border-canvas-border/70 pt-4">
              {renderRelativeGroup('Spouse', spouses, true)}
              {renderRelativeGroup('Parents', parents)}
              {renderRelativeGroup('Siblings', siblings)}
              {renderRelativeGroup('Children', children)}
              {spouses.length === 0 &&
                parents.length === 0 &&
                siblings.length === 0 &&
                children.length === 0 && (
                  <p className="text-xs text-ink-subtle">
                    No relatives connected yet.
                  </p>
                )}
            </div>
          </div>

          {/* Quick Actions Footer */}
          <div className="flex items-center justify-between gap-2 border-t border-canvas-border/80 bg-canvas/80 px-4 py-3">
            <button
              type="button"
              onClick={() => onAddRelative(member)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-ink px-3 py-2 text-xs font-semibold text-canvas transition-colors hover:bg-stone-800 active:scale-[0.98]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Add Relative</span>
            </button>
            <button
              type="button"
              aria-label={`Edit ${member.name}`}
              onClick={() => onEditMember(member)}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-canvas-border bg-white text-ink-muted transition-colors hover:bg-canvas-subtle hover:text-ink active:scale-95"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Delete ${member.name}`}
              onClick={() => onDeleteMember(member)}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-canvas-border bg-white text-rose-600 transition-colors hover:border-rose-200 hover:bg-rose-50 active:scale-95"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
