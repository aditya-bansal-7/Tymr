import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/cn';

const buttonVariants = cva(
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg text-[13px] font-medium transition-all duration-150 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-1 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-45 [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary:
          'bg-accent text-accent-fg font-semibold shadow-xs hover:bg-accent-hover',
        secondary:
          'border border-border bg-surface text-fg shadow-xs hover:border-border-strong hover:bg-surface-hover',
        outline:
          'border border-border-strong bg-transparent text-fg hover:bg-surface-hover',
        ghost: 'text-fg-muted hover:bg-surface-hover hover:text-fg',
        subtle: 'bg-surface-subtle text-fg hover:bg-surface-hover',
        danger:
          'bg-danger text-white shadow-xs hover:bg-danger/90 dark:text-[#1a0d0d]',
        'danger-ghost':
          'text-danger hover:bg-danger-soft',
        link: 'text-accent underline-offset-4 hover:underline',
      },
      size: {
        xs: 'h-7 gap-1.5 rounded-sm px-2 text-xs',
        sm: 'h-8 px-3 text-[13px]',
        md: 'h-9 px-3.5',
        lg: 'h-10 px-5 text-[15px]',
        icon: 'h-8 w-8',
        'icon-sm': 'h-7 w-7 rounded-sm',
        'icon-xs': 'h-6 w-6 rounded-sm [&_svg]:h-3.5 [&_svg]:w-3.5',
        'icon-lg': 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'secondary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    { className, variant, size, asChild = false, type, ...props },
    ref,
  ) {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
        {...(asChild ? {} : { type: type ?? 'button' })}
      />
    );
  },
);

export { buttonVariants };
