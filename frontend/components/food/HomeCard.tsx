import type { ReactNode } from "react";

interface HomeCardProps {
  label: string;
  title: string;
  body?: string;
  /** Buttons. */
  children: ReactNode;
}

/** A question or prompt on top of the day. Food shows one at a time. */
export function HomeCard({ label, title, body, children }: HomeCardProps) {
  return (
    <section
      aria-label={label}
      className="space-y-3 rounded-[28px] border border-border bg-card p-4"
    >
      <div className="space-y-1">
        <p className="font-extrabold text-balance">{title}</p>
        {body && <p className="text-sm font-medium text-pretty">{body}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  );
}
