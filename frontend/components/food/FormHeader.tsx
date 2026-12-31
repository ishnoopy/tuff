"use client";

import { Button } from "@/components/ui/button";
import { useGoBack } from "@/hooks/useGoBack";
import { ArrowLeftIcon } from "lucide-react";
import type { ReactNode } from "react";

interface FormHeaderProps {
  title: string;
  /** The save button. Kept at the top, where the keyboard cannot cover it. */
  action?: ReactNode;
}

/** Top bar of a Food form: back, title, save. */
export function FormHeader({ title, action }: FormHeaderProps) {
  const goBack = useGoBack("/food");
  return (
    <header className="sticky top-0 z-20 -mx-4 flex items-center gap-2 bg-background px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Back"
        onClick={goBack}
      >
        <ArrowLeftIcon />
      </Button>
      <h1 className="min-w-0 flex-1 truncate text-lg font-black">{title}</h1>
      {action}
    </header>
  );
}
