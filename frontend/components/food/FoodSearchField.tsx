import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchIcon, XIcon } from "lucide-react";
import type { ReactNode, Ref } from "react";

interface FoodSearchFieldProps {
  ref: Ref<HTMLInputElement>;
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  /** Shows a button that leaves search. */
  onDone?: () => void;
  /** A button beside the field while not searching. */
  action?: ReactNode;
}

/** The search box. It also takes an amount: "rice 150". */
export function FoodSearchField({
  ref,
  value,
  onChange,
  onFocus,
  onDone,
  action,
}: FoodSearchFieldProps) {
  return (
    <div className="flex items-center gap-2">
      <div className="relative flex-1">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={ref}
          // Not type="search": browsers add their own clear button beside ours.
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-label="Search foods"
          placeholder="Search foods, or try rice 150"
          className="h-12 pr-12 pl-12"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onFocus={onFocus}
          onKeyDown={(event) => {
            // Results are already on screen; Enter only puts the keyboard away.
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
        {value && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Clear search"
            className="absolute top-0.5 right-0.5"
            // Keeps focus, and so the keyboard, in the field.
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => onChange("")}
          >
            <XIcon className="size-5" />
          </Button>
        )}
      </div>
      {!onDone && action}
      {onDone && (
        <Button type="button" variant="ghost" onClick={onDone}>
          Done
        </Button>
      )}
    </div>
  );
}
