import { twMerge } from "tailwind-merge";

import LoadingComponent from "@atoms/Loading/loading";
import { ButtonProps, ButtonVariant } from "./types";

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "border-transparent bg-primary text-primary-foreground shadow-sm lg:hover:bg-primary-hover",
  secondary:
    "border-transparent bg-accent text-heading lg:hover:bg-accent-strong",
  outline: "border-input bg-card text-heading lg:hover:bg-accent",
  destructive:
    "border-transparent bg-destructive text-destructive-foreground shadow-sm lg:hover:bg-destructive/90 dark:border-destructive dark:bg-transparent dark:text-destructive dark:lg:hover:bg-destructive/10",
  ghost: "border-transparent bg-transparent text-heading lg:hover:bg-accent"
};

export default function Button({
  onClick,
  children,
  disabled = false,
  loading = false,
  className,
  classNameText,
  alertNumber,
  buttonType = "submit",
  variant = "primary"
}: ButtonProps) {
  return (
    <button
      onClick={onClick}
      type={buttonType}
      disabled={disabled || loading}
      className={twMerge(
        "relative min-h-11 select-none rounded-[8px] border px-[16px] py-[10px] text-[14px] font-medium tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-aqua focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60",
        variantStyles[variant],
        className
      )}
    >
      {loading ? (
        <LoadingComponent color="currentColor" size={20} />
      ) : (
        <div className={`${classNameText}`}>{children}</div>
      )}
      {alertNumber && (
        <span className="absolute -right-2 -top-3 flex h-[24px] min-w-[24px] items-center justify-center rounded-full bg-destructive px-1.5 text-xs font-bold leading-none text-destructive-foreground ring-2 ring-card">
          {alertNumber > 99 ? "99+" : alertNumber}
        </span>
      )}
    </button>
  );
}
