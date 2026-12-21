import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export const inputClass =
  'flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-[13px] text-fg shadow-xs transition-[border-color,background-color,box-shadow] duration-150 placeholder:text-fg-subtle hover:border-border-strong focus-visible:border-accent-border focus-visible:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-45';

export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn(inputClass, className)} {...props} />;
});

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(inputClass, 'h-auto min-h-[72px] resize-y py-2 leading-relaxed', className)}
      {...props}
    />
  );
});
