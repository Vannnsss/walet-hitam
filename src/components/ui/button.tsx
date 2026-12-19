import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#070709] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-white text-[#09090b] font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.4),0_0_0_1px_rgba(255,255,255,0.1)] hover:bg-neutral-200",
        crimson:
          "bg-gradient-to-b from-neutral-100 to-neutral-200 text-[#09090b] font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.9)] hover:from-white hover:to-neutral-100",
        gold:
          "border border-amber-400/30 bg-amber-400/15 text-amber-200 font-medium hover:bg-amber-400/25 hover:border-amber-400/50",
        outline:
          "border border-white/15 bg-white/[0.04] text-neutral-100 hover:bg-white/[0.08] hover:border-white/25",
        ghost: "text-neutral-300 hover:bg-white/[0.07] hover:text-white",
        destructive:
          "border border-red-500/30 bg-red-500/15 text-red-300 font-medium hover:bg-red-500/25 hover:border-red-500/50",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-11 rounded-lg px-6 text-base",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  ),
);
Button.displayName = "Button";

export { buttonVariants };
