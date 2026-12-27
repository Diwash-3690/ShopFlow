import * as React from "react";
import { cva } from "class-variance-authority";
import { cn } from "../../lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer shadow-xs active:scale-[0.98]",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--commerce-green)] text-white hover:bg-[var(--commerce-green-hover)]",
        destructive:
          "bg-[var(--destructive)] text-white hover:bg-red-800",
        outline:
          "border border-[var(--border-strong)] bg-[var(--card)] hover:bg-[var(--secondary)] text-[var(--foreground)] shadow-xs",
        secondary:
          "bg-[var(--secondary)] text-[var(--foreground)] hover:bg-[var(--accent)]",
        ghost:
          "hover:bg-[var(--secondary)] text-[var(--foreground)] shadow-none",
        link:
          "text-[var(--commerce-green-deep)] underline-offset-4 hover:underline shadow-none",
        success:
          "bg-[var(--commerce-green)] text-white hover:bg-[var(--commerce-green-hover)]",
        subtle:
          "bg-[var(--commerce-green-soft)] text-[var(--commerce-green-deep)] hover:bg-[var(--commerce-green-border)]/60 border border-[var(--commerce-green-border)]",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-12 rounded-xl px-6 text-base font-bold",
        icon: "h-9 w-9 p-0 rounded-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

const Button = React.forwardRef(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
