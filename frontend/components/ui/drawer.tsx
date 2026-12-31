"use client";

import { cn } from "@/lib/utils";
import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";
import { XIcon } from "lucide-react";
import { type TouchEvent, useRef } from "react";

/** A bottom sheet that closes when swiped down. */
function Drawer({ children, ...props }: DrawerPrimitive.Root.Props) {
  return (
    <DrawerPrimitive.Root {...props}>
      {/* Scrolls the focused field clear of the phone's keyboard. */}
      <DrawerPrimitive.VirtualKeyboardProvider>
        {children as React.ReactNode}
      </DrawerPrimitive.VirtualKeyboardProvider>
    </DrawerPrimitive.Root>
  );
}

/**
 * Hook to keep swiping possible while a field's text is selected, which Base UI otherwise blocks.
 * Sheets open with their number selected, so they could not be swiped away at all.
 * The selection comes back if the sheet stays open.
 */
function useSwipeDespiteSelection() {
  const restore = useRef<(() => void) | null>(null);

  const onTouchEnd = () => {
    restore.current?.();
    restore.current = null;
  };
  return {
    onTouchStartCapture: ({ target }: TouchEvent) => {
      const field = document.activeElement;
      if (!(field instanceof HTMLInputElement) || field === target) return;
      const { selectionStart: start, selectionEnd: end } = field;
      if (start === null || start === end) return;
      field.setSelectionRange(end, end);
      restore.current = () => {
        if (document.activeElement === field) field.setSelectionRange(start, end);
      };
    },
    onTouchEnd,
    onTouchCancel: onTouchEnd,
  };
}

function DrawerContent({
  className,
  children,
  ...props
}: DrawerPrimitive.Popup.Props & { className?: string }) {
  const swipeFix = useSwipeDespiteSelection();
  return (
    <DrawerPrimitive.Portal>
      <DrawerPrimitive.Backdrop
        data-slot="drawer-overlay"
        className="fixed inset-0 z-50 bg-secondary/60 opacity-[calc(1-var(--drawer-swipe-progress,0))] transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0"
      />
      <DrawerPrimitive.Viewport className="fixed inset-0 z-50 flex items-end justify-center">
        {/* Opens from a short way down, not from off screen: iPhones scroll the page to reach a focused field that is out of view. */}
        <DrawerPrimitive.Popup
          data-slot="drawer-content"
          className={cn(
            "relative flex max-h-[calc(100dvh-max(0.75rem,env(safe-area-inset-top)))] w-full max-w-lg [transform:translateY(var(--drawer-swipe-movement-y,0px))] flex-col rounded-t-[28px] border border-b-0 bg-card shadow-lg outline-none transition-[transform,opacity] duration-200 ease-out data-ending-style:[transform:translateY(100%)] data-starting-style:[transform:translateY(2rem)] data-starting-style:opacity-0 data-swiping:duration-0",
            className,
          )}
          {...swipeFix}
          {...props}
        >
          <div
            aria-hidden
            className="mx-auto mt-2 mb-1 h-1.5 w-10 shrink-0 rounded-full bg-border"
          />
          <DrawerPrimitive.Content className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
            {children}
          </DrawerPrimitive.Content>
          <DrawerPrimitive.Close
            data-slot="drawer-close"
            className="absolute top-2.5 right-1.5 flex size-11 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <XIcon className="size-5" />
            <span className="sr-only">Close</span>
          </DrawerPrimitive.Close>
        </DrawerPrimitive.Popup>
      </DrawerPrimitive.Viewport>
    </DrawerPrimitive.Portal>
  );
}

function DrawerTitle({ className, ...props }: DrawerPrimitive.Title.Props & { className?: string }) {
  return (
    <DrawerPrimitive.Title
      data-slot="drawer-title"
      className={cn("text-xl leading-none font-semibold", className)}
      {...props}
    />
  );
}

function DrawerDescription({
  className,
  ...props
}: DrawerPrimitive.Description.Props & { className?: string }) {
  return (
    <DrawerPrimitive.Description
      data-slot="drawer-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

export { Drawer, DrawerContent, DrawerDescription, DrawerTitle };
