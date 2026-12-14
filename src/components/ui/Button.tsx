import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { pressable } from './styles';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerGhost';
type Size = 'sm' | 'md';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
}

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-ink text-canvas hover:bg-stone-800 disabled:hover:bg-ink',
  secondary: 'border border-canvas-border bg-white text-ink hover:bg-canvas-subtle hover:border-stone-300',
  ghost: 'text-ink-muted hover:bg-canvas-subtle hover:text-ink',
  danger: 'bg-rose-600 text-white hover:bg-rose-700',
  dangerGhost: 'text-rose-600 hover:bg-rose-50',
};

const SIZES: Record<Size, string> = {
  sm: 'h-8 gap-1.5 px-3 text-xs',
  md: 'h-10 gap-2 px-4 text-[13px]',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex shrink-0 items-center justify-center rounded-xl font-semibold ${pressable} ${VARIANTS[variant]} ${SIZES[size]} disabled:pointer-events-none disabled:opacity-50 ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}
