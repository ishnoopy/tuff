import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

/** A 44px pill. Pass `pressed` when it is one of a set, so screen readers hear which is chosen. */
export function Chip({
  pressed,
  className,
  ...props
}: ComponentProps<"button"> & { pressed?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        "inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-extrabold whitespace-nowrap transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.98]",
        pressed
          ? "border-secondary bg-secondary text-secondary-foreground"
          : "border-border bg-card text-foreground",
        className,
      )}
      {...props}
    />
  );
}

/** Chips on one line that scrolls sideways past the screen edge. */
export function ChipRow({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "-mx-4 flex shrink-0 gap-2 overflow-x-auto px-4 [scrollbar-width:none]",
        className,
      )}
      {...props}
    />
  );
}
