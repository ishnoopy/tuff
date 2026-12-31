import { cn } from "@/lib/utils";
import * as React from "react";

/** A placeholder shaped like what is loading. Put it inside an element with `aria-busy`. */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-3xl bg-muted motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}

export { Skeleton };
