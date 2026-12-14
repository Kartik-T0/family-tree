import {
  forwardRef,
  useLayoutEffect,
  useRef,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import { inputBase, inputState } from './styles';

interface FieldProps {
  label: ReactNode;
  htmlFor?: string;
  required?: boolean;
  optional?: boolean;
  hint?: string;
  error?: string;
  errorId?: string;
  children: ReactNode;
  className?: string;
}

/** Label + control + inline error, used by every form field for consistent spacing. */
export function Field({
  label,
  htmlFor,
  required,
  optional,
  hint,
  error,
  errorId,
  children,
  className = '',
}: FieldProps) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold text-ink">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-0.5 text-rose-600">
            *
          </span>
        )}
        {optional && <span className="ml-1 font-normal text-ink-subtle">(optional)</span>}
        {hint && <span className="ml-1 font-normal text-ink-subtle">{hint}</span>}
      </label>
      {children}
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-xs text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}

interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(function TextInput(
  { hasError = false, className = '', ...rest },
  ref
) {
  return (
    <input
      ref={ref}
      type="text"
      className={`${inputBase} ${inputState(hasError)} ${className}`}
      {...rest}
    />
  );
});

/** Starts as one row and grows with its content. */
export function TextArea({
  value,
  className = '',
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    if (el.scrollHeight > 0) {
      el.style.height = `${Math.max(el.scrollHeight, 42)}px`;
    }
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      className={`min-h-[42px] w-full resize-none overflow-hidden rounded-xl border border-canvas-border bg-white px-3.5 py-2.5 text-sm leading-snug text-ink transition-[border-color,box-shadow] duration-200 ease-in-out placeholder:text-ink-subtle/60 hover:border-stone-400 focus:border-union-accent focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-union-accent/15 ${className}`}
      {...rest}
    />
  );
}
