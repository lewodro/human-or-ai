import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "human" | "ai" | "outline" | "ghost";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-ink text-paper hover:opacity-90",
  human: "bg-human text-on-color hover:brightness-[1.03] border border-ink/10",
  ai: "bg-ai text-on-color hover:brightness-[1.03] border border-ink/10",
  outline: "border border-line text-ink hover:bg-surface-2",
  ghost: "text-muted hover:bg-surface-2 hover:text-ink",
};

const sizes: Record<Size, string> = {
  sm: "px-4 py-2 text-[13px]",
  md: "px-6 py-3 text-sm",
  lg: "px-8 py-4 text-base",
};

interface ButtonProps extends ComponentProps<"button"> {
  variant?: Variant;
  size?: Size;
}

export function Button({ variant = "primary", size = "md", className, ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        "tap inline-flex items-center justify-center gap-2 rounded-full font-semibold disabled:pointer-events-none disabled:opacity-35",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}

interface ButtonLinkProps extends ComponentProps<typeof Link> {
  variant?: Variant;
  size?: Size;
}

export function ButtonLink({ variant = "primary", size = "md", className, ...props }: ButtonLinkProps) {
  return (
    <Link
      className={cn(
        "tap inline-flex items-center justify-center gap-2 rounded-full font-semibold",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}

export function PrimaryButton({ className, ...props }: ButtonProps) {
  return <Button variant="primary" className={className} {...props} />;
}
