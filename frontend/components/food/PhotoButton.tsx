"use client";

import { Button } from "@/components/ui/button";
import { type AiQuota, capMessage } from "@/hooks/query/useAiDraft";
import { shrinkPhoto } from "@/lib/shrinkPhoto";
import { type ComponentProps, useRef } from "react";
import { toast } from "sonner";

interface PhotoButtonProps extends ComponentProps<typeof Button> {
  quota: AiQuota;
  /** Gets the photo, already made small. */
  onPhoto: (photo: Blob) => void;
}

/** Opens the phone's own camera. At the daily cap it says so first, before a photo is taken for nothing. */
export function PhotoButton({ quota, onPhoto, ...props }: PhotoButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const readPhoto = async (file: File) => {
    try {
      onPhoto(await shrinkPhoto(file));
    } catch (error) {
      console.error(
        "Couldn't read photo:",
        error instanceof Error ? error.message : error,
      );
      toast.error("Couldn't read that photo. Try another one.");
    }
  };

  return (
    <>
      <Button
        type="button"
        {...props}
        onClick={() => {
          if (quota.remaining === 0) toast(capMessage(quota.dailyCap));
          else inputRef.current?.click();
        }}
      />
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          const [file] = event.target.files ?? [];
          // Cleared, or taking the same photo again would not count as a change.
          event.target.value = "";
          if (file) void readPhoto(file);
        }}
      />
    </>
  );
}
