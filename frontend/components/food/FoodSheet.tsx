"use client";

import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useBackToClose } from "@/hooks/useBackToClose";
import { type ReactNode, type RefObject, useEffect, useState } from "react";

interface FoodSheetProps {
  title: string;
  /** Always read out; shown under the title. */
  description: string;
  onClose: () => void;
  /** The field to type in first, if any. Focused and selected as the sheet opens. */
  initialFocus?: RefObject<HTMLInputElement | null>;
  children: ReactNode;
}

/**
 * A full-height entry sheet with its content at the top.
 * iPhones do not shrink the page for the keyboard, so anything lower would be covered by it.
 * Render it only while open: the state inside then starts fresh each time.
 */
export function FoodSheet({
  title,
  description,
  onClose,
  initialFocus,
  children,
}: FoodSheetProps) {
  const [isOpen, setIsOpen] = useState(true);
  const close = () => setIsOpen(false);
  useBackToClose(isOpen, close);

  return (
    <Drawer
      open={isOpen}
      onOpenChange={(open) => !open && close()}
      onOpenChangeComplete={(open) => !open && onClose()}
    >
      <DrawerContent
        className="h-dvh sm:h-auto"
        initialFocus={initialFocus ? false : undefined}
      >
        <div className="space-y-1 pr-10">
          <DrawerTitle className="line-clamp-2 leading-tight text-balance">
            {title}
          </DrawerTitle>
          <DrawerDescription className="font-medium">
            {description}
          </DrawerDescription>
        </div>
        {children}
        {initialFocus && <FocusOnOpen field={initialFocus} />}
      </DrawerContent>
    </Drawer>
  );
}

/** The drawer's own focus runs a moment later, and iPhones raise the keyboard only during the tap. */
function FocusOnOpen({ field }: { field: RefObject<HTMLInputElement | null> }) {
  useEffect(() => {
    field.current?.focus({ preventScroll: true });
    field.current?.select();
  }, [field]);
  return null;
}
