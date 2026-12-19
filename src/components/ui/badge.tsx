import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
  {
    variants: {
      variant: {
        default: "border-white/15 bg-white/10 text-white",
        secondary: "border-white/10 bg-white/[0.05] text-neutral-300",
        crimson: "border-red-500/30 bg-red-500/15 text-red-300",
        gold: "border-amber-500/30 bg-amber-500/15 text-amber-300",
        success: "border-emerald-500/30 bg-emerald-500/15 text-emerald-300",
        outline: "border-white/20 text-neutral-300",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
