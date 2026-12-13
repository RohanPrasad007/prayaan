import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-mono font-semibold tracking-wide transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
  {
    variants: {
      variant: {
        default: 'border-primary/25 bg-accent text-primary',
        secondary: 'border-border bg-muted text-muted-foreground',
        destructive: 'border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]',
        outline: 'border-border bg-card text-foreground',
        success: 'border-[#86EFAC] bg-[#DCFCE7] text-[#15803D]',
        warning: 'border-[#FCD34D] bg-[#FEF3C7] text-[#B45309]',
        info: 'border-[#86EFAC] bg-[#ECFDF5] text-[#165B33]',
        demo: 'border-[#FCD34D] bg-[#FEF3C7] text-[#92400E] font-bold tracking-wider text-[10px]',
        benchmark: 'border-[#D7E4DC] bg-[#F0F5F2] text-[#165B33]',
      },
      size: {
        default: 'px-2.5 py-0.5 text-xs',
        sm: 'px-2 py-0.5 text-[10px]',
        lg: 'px-3 py-1 text-sm',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface BadgeProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, size, ...props }: BadgeProps) {
  return (
    <div
      className={cn(badgeVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Badge };
