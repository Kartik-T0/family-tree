import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Pencil, UserPlus } from 'lucide-react';
import type { FamilyMember } from '../types/family';

interface NodeContextMenuProps {
  member: FamilyMember | null;
  triggerEl: HTMLButtonElement | null;
  onClose: () => void;
  onAddRelative: (member: FamilyMember) => void;
  onEditMember: (member: FamilyMember) => void;
}

export function NodeContextMenu({
  member,
  triggerEl,
  onClose,
  onAddRelative,
  onEditMember,
}: NodeContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    originX: string;
    originY: string;
  }>({
    top: 0,
    left: 0,
    originX: 'left',
    originY: 'top',
  });

  useLayoutEffect(() => {
    if (!member || !triggerEl) return;
    const rect = triggerEl.getBoundingClientRect();
    const menuWidth = 176;
    const menuHeight = 96;
    const pad = 12;

    let left = rect.right + 8;
    let originX = 'left';
    if (left + menuWidth > window.innerWidth - pad) {
      left = Math.max(pad, rect.left - menuWidth - 8);
      originX = 'right';
    }

    let top = rect.top - 4;
    let originY = 'top';
    if (top + menuHeight > window.innerHeight - pad) {
      top = Math.max(pad, rect.bottom - menuHeight);
      originY = 'bottom';
    }
    if (top < pad) top = pad;

    setCoords({ top, left, originX, originY });
  }, [member, triggerEl]);

  useEffect(() => {
    if (!member) return;

    const raf = requestAnimationFrame(() => {
      const firstBtn = menuRef.current?.querySelector<HTMLButtonElement>('button');
      firstBtn?.focus({ preventScroll: true });
    });

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        triggerEl &&
        !triggerEl.contains(target)
      ) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        triggerEl?.focus({ preventScroll: true });
        return;
      }
      if (e.key === 'Tab') {
        onClose();
        return;
      }
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
        const items = Array.from(
          menuRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? []
        );
        if (items.length === 0) return;
        e.preventDefault();
        const current = items.indexOf(document.activeElement as HTMLButtonElement);
        let next = 0;
        if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = items.length - 1;
        else if (e.key === 'ArrowDown') next = current < 0 ? 0 : (current + 1) % items.length;
        else if (e.key === 'ArrowUp')
          next = current <= 0 ? items.length - 1 : (current - 1 + items.length) % items.length;
        items[next]?.focus({ preventScroll: true });
      }
    };

    const handleWindowResizeOrWheel = () => onClose();

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', handleWindowResizeOrWheel);
    window.addEventListener('wheel', handleWindowResizeOrWheel, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', handleWindowResizeOrWheel);
      window.removeEventListener('wheel', handleWindowResizeOrWheel);
    };
  }, [member, triggerEl, onClose]);

  return (
    <AnimatePresence>
      {member && (
        <motion.div
          ref={menuRef}
          role="menu"
          aria-label={`Options for ${member.name}`}
          initial={{ opacity: 0, scale: 0.86, y: -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: -2 }}
          transition={{ type: 'spring', stiffness: 440, damping: 26 }}
          style={{
            position: 'fixed',
            top: coords.top,
            left: coords.left,
            transformOrigin: `${coords.originY} ${coords.originX}`,
            zIndex: 60,
          }}
          className="w-44 rounded-2xl border border-canvas-border bg-white/95 p-1.5 shadow-floating backdrop-blur-md"
        >
          <div className="flex flex-col gap-0.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const target = member;
                onClose();
                onAddRelative(target);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-ink transition-colors hover:bg-canvas-subtle focus-visible:bg-canvas-subtle active:scale-[0.98]"
            >
              <UserPlus className="h-3.5 w-3.5 text-union-accent" strokeWidth={2} />
              <span>Add Member</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const target = member;
                onClose();
                onEditMember(target);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-ink transition-colors hover:bg-canvas-subtle focus-visible:bg-canvas-subtle active:scale-[0.98]"
            >
              <Pencil className="h-3.5 w-3.5 text-ink-muted" strokeWidth={2} />
              <span>Edit Member</span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
