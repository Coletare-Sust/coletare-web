import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/utils";

// Badge no padrão shadcn/ui. As variantes semânticas cobrem os status do painel.
const badgeVariants = cva(
  "inline-flex w-fit items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-transparent bg-muted text-heading",
        success:
          "border-green-200 dark:border-green-700 bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200",
        warning:
          "border-amber-200 dark:border-amber-700 bg-amber-100 dark:bg-amber-900 text-amber-800 dark:text-amber-200",
        destructive:
          "border-red-200 dark:border-red-700 bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200",
        neutral: "border-divider bg-muted text-foreground",
        outline: "border-input text-heading"
      }
    },
    defaultVariants: {
      variant: "default"
    }
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
