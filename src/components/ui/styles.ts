/** Shared class recipes so every control uses the same height, radius, border and focus behaviour. */

export const inputBase =
  'h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-ink placeholder:text-ink-subtle/60 ' +
  'transition-[border-color,box-shadow] duration-200 ease-in-out focus:outline-none focus-visible:outline-none focus:ring-2';

export function inputState(hasError: boolean): string {
  return hasError
    ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/15'
    : 'border-canvas-border hover:border-stone-400 focus:border-union-accent focus:ring-union-accent/15';
}

/** Press / hover feedback shared by every clickable surface. Transform effects respect reduced motion. */
export const pressable =
  'transition-all duration-200 ease-in-out hover:-translate-y-px active:translate-y-0 active:scale-[0.97] ' +
  'motion-reduce:transform-none motion-reduce:transition-none';

export const popupSurface =
  'rounded-xl border border-canvas-border bg-white p-1.5 shadow-floating';
