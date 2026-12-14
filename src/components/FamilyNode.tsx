import { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { motion } from 'framer-motion';
import { ChevronDown, ChevronUp, Plus } from 'lucide-react';
import type { FamilyNodeData } from '../types/family';
import { MEMBER_NODE_HEIGHT, MEMBER_NODE_WIDTH } from '../utils/layoutEngine';
import { getInitials, isMemberDeceased } from '../utils/validation';

type FamilyMemberFlowNode = Node<FamilyNodeData, 'familyMember'>;

function FamilyNodeComponent({ data }: NodeProps<FamilyMemberFlowNode>) {
  const {
    member,
    spouseSide,
    hasDescendants,
    isCollapsed,
    isMenuOpen,
    isSelected,
    isNew,
    isDeleting,
    onOpenMenu,
    onSelect,
    onToggleCollapse,
  } = data;
  const isMale = member.gender === 'male';

  const deceased = isMemberDeceased(member);
  const initials = getInitials(member.name);

  // Black memorial smudge positioned at the top-left corner of deceased member nodes
  const smudgeOrigin = '18px 16px';
  const smudgeBackground = `radial-gradient(circle at ${smudgeOrigin}, rgba(15,13,12,0.95) 0px, rgba(20,18,16,0.82) 15px, rgba(28,25,23,0.36) 27px, rgba(28,25,23,0) 40px)`;

  // Keep member avatar & text clear of the merged purple spouse intersection zone
  const paddingClass =
    spouseSide === 'left'
      ? 'pl-3.5 pr-[58px]'
      : spouseSide === 'right'
        ? 'pl-[56px] pr-4'
        : spouseSide === 'both'
          ? 'px-[54px]'
          : 'px-4';

  // Position the small attached circular button cleanly on the node's top perimeter, clear of any merge lens
  const actionBtnPositionClass =
    spouseSide === 'left'
      ? 'right-[60px] -top-2.5'
      : spouseSide === 'both'
        ? 'left-1/2 -translate-x-1/2 -top-2.5'
        : 'right-9 -top-2.5';

  return (
    <div
      className="relative select-none"
      style={{ width: MEMBER_NODE_WIDTH, height: MEMBER_NODE_HEIGHT }}
    >
      <Handle id="top" type="target" position={Position.Top} />
      <Handle id="bottom" type="source" position={Position.Bottom} />

      {/* Organic bubble ripple ring when newly created */}
      {isNew && (
        <motion.div
          aria-hidden="true"
          initial={{ scale: 0.72, opacity: 0.7 }}
          animate={{ scale: 1.15, opacity: 0 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
          className={`pointer-events-none absolute inset-0 rounded-full border-2 ${
            isMale ? 'border-male-borderStrong' : 'border-female-borderStrong'
          }`}
        />
      )}

      <motion.div
        initial={isNew ? { scale: 0.38, opacity: 0, y: 10 } : { scale: 0.96, opacity: 0 }}
        animate={
          isDeleting
            ? { scale: 0.42, opacity: 0, filter: 'blur(3px)' }
            : { scale: 1, opacity: 1, y: 0, filter: 'blur(0px)' }
        }
        transition={
          isDeleting
            ? { duration: 0.25, ease: [0.4, 0, 1, 1] }
            : { type: 'spring', stiffness: 380, damping: 25, mass: 0.85 }
        }
        onClick={(e) => {
          e.stopPropagation();
          onSelect(member.id);
        }}
        style={{
          backgroundColor: isMale ? '#60A5FA' : '#F472B6',
          borderColor: isMale ? '#3B82F6' : '#EC4899',
        }}
        className={`group relative flex h-full w-full items-center gap-3 rounded-full border-2 py-3 text-white transition-all duration-200 ${paddingClass} ${
          isSelected
            ? 'shadow-nodeHover ring-4 ring-white/50'
            : 'shadow-node hover:brightness-110 hover:shadow-nodeHover'
        }`}
      >
        {/* Black corner smudge marking a deceased family member */}
        {deceased && (
          <div
            aria-hidden="true"
            data-testid="deceased-mark"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
            style={{ background: smudgeBackground }}
          />
        )}

        {/* Small circular responsive button attached to the node perimeter; expands on hover */}
        <motion.button
          type="button"
          aria-label={`Manage ${member.name}`}
          aria-haspopup="menu"
          aria-expanded={isMenuOpen}
          data-export-ignore="true"
          whileHover={{ scale: 1.26 }}
          whileTap={{ scale: 0.92 }}
          transition={{ type: 'spring', stiffness: 460, damping: 18 }}
          onClick={(e) => {
            e.stopPropagation();
            onOpenMenu(member.id, e.currentTarget);
          }}
          className={`nodrag nopan absolute z-20 flex h-6 w-6 items-center justify-center rounded-full border shadow-sm transition-colors ${actionBtnPositionClass} ${
            isMenuOpen
              ? 'border-union-accent bg-union-accent text-white ring-2 ring-union-accent/25'
              : isMale
                ? 'border-male-borderStrong bg-white text-male-text hover:border-male-accent hover:bg-male-badge'
                : 'border-female-borderStrong bg-white text-female-text hover:border-female-accent hover:bg-female-badge'
          }`}
        >
          <motion.span
            animate={{ rotate: isMenuOpen ? 45 : 0 }}
            transition={{ duration: 0.16 }}
            className="flex items-center justify-center"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.3} />
          </motion.span>
        </motion.button>

        {/* Collapse / Expand all descendants below this node */}
        {hasDescendants && (
          <motion.button
            type="button"
            aria-label={
              isCollapsed
                ? `Expand descendants of ${member.name}`
                : `Collapse descendants of ${member.name}`
            }
            aria-expanded={!isCollapsed}
            title={isCollapsed ? 'Expand descendants' : 'Collapse descendants'}
            data-export-ignore="true"
            whileHover={{ scale: 1.24 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 460, damping: 18 }}
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(member.id);
            }}
            className={`nodrag nopan absolute -bottom-2.5 z-20 flex h-5 w-5 items-center justify-center rounded-full border shadow-sm transition-colors ${
              spouseSide === 'left'
                ? 'right-[64px]'
                : spouseSide === 'both'
                  ? 'left-1/2 -translate-x-1/2'
                  : 'right-10'
            } ${
              isCollapsed
                ? 'border-union-accent bg-union-accent text-white'
                : isMale
                  ? 'border-male-borderStrong bg-white text-male-text hover:bg-male-badge'
                  : 'border-female-borderStrong bg-white text-female-text hover:bg-female-badge'
            }`}
          >
            {isCollapsed ? (
              <ChevronDown className="h-3 w-3" strokeWidth={2.5} />
            ) : (
              <ChevronUp className="h-3 w-3" strokeWidth={2.5} />
            )}
          </motion.button>
        )}

        {/* Circular Avatar / Portrait */}
        <div
          className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 ${
            spouseSide === 'both' ? 'h-9 w-9' : 'h-11 w-11'
          } ${
            isMale
              ? 'border-blue-300/80 bg-blue-700 text-white'
              : 'border-pink-300/80 bg-pink-700 text-white'
          }`}
        >
          {member.photoUrl ? (
            <img
              src={member.photoUrl}
              alt={member.name}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <span className="font-serif text-[0.9rem] font-medium tracking-wide">{initials}</span>
          )}
        </div>

        {/* Member Name Only */}
        <div className="min-w-0 flex-1">
          <motion.p
            key={member.name}
            initial={{ opacity: 0.6 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            title={member.name}
            className="line-clamp-2 text-[1.125rem] font-semibold capitalize leading-tight tracking-[-0.01em] text-white"
          >
            {member.name}
          </motion.p>
        </div>
      </motion.div>
    </div>
  );
}

export const FamilyNode = memo(FamilyNodeComponent);
