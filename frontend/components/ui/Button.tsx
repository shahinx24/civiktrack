import "@/styles/components/button.css";
import React from "react";

type ButtonVariant = "primary" | "navy" | "outline" | "soft" | "danger" | "ghost";
type ButtonSize = "sm" | "md";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  fullWidth = false,
  disabled,
  className = "",
  children,
  ...props
}: ButtonProps) {
  const classes = [
    "ct-btn",
    `ct-btn--${variant}`,
    `ct-btn--${size}`,
    fullWidth ? "ct-btn--full" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button disabled={disabled || loading} className={classes} {...props}>
      {loading && <span className="ct-spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
