import type { Ref } from "react";

interface NumberTileProps {
  label: string;
  unit?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ref?: Ref<HTMLInputElement>;
}

/** A labelled number in a form grid. The whole tile is the tap target. */
export function NumberTile({
  label,
  unit,
  value,
  onChange,
  placeholder = "0",
  ref,
}: NumberTileProps) {
  return (
    <label className="flex h-16 items-center gap-2 rounded-[24px] bg-muted px-4 focus-within:ring-[3px] focus-within:ring-ring">
      <span className="text-sm font-extrabold whitespace-nowrap">{label}</span>
      <input
        ref={ref}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        onFocus={(event) => event.currentTarget.select()}
        className="w-full min-w-0 bg-transparent text-right font-mono !text-xl font-semibold tabular-nums outline-none placeholder:text-muted-foreground"
      />
      {unit && <span className="text-sm font-medium">{unit}</span>}
    </label>
  );
}
