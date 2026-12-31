import { cn } from "@/lib/utils";
import { ImageIcon, Loader2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";

/**
 * Resolves a stored exercise image to a URL.
 * Workout-guide images are stored as full URLs; retired free-exercise-db ones as relative paths.
 */
export const exerciseImageUrl = (image: string) =>
  image.startsWith("http")
    ? image
    : `https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/${image}`;

/**
 * Darkens workout-guide frames, which ship as white line art on transparent.
 * Always inverted: the `.dark` theme reuses the light cream tokens, so a `dark:` opt-out leaves white on cream.
 */
export const exerciseImageClass = (image: string) =>
  image.includes("@bryllim/workout-guide") ? "invert" : "";

export default function ExerciseImage({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) {
  const [expandedImageDialogOpen, setExpandedImageDialogOpen] = useState(false);

  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  if (error) {
    return (
      <div className="flex aspect-square items-center justify-center bg-muted/30 rounded-lg border border-border/40">
        <div className="text-center space-y-2 p-2">
          <ImageIcon className="h-6 w-6 text-muted-foreground mx-auto" />
          <p className="text-xs text-muted-foreground">Image unavailable</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Enlarge ${alt}`}
        className="relative block aspect-square w-full cursor-pointer overflow-hidden rounded-lg border border-border/40 bg-muted/30"
        onClick={() => setExpandedImageDialogOpen(true)}
      >
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}
        <Image
          src={src}
          alt={alt}
          fill
          className={cn("object-contain p-2", exerciseImageClass(src))}
          onError={() => setError(true)}
          onLoad={() => setLoading(false)}
        />
      </button>

      {/* Expanded Image Dialog */}
      <Dialog
        open={expandedImageDialogOpen}
        onOpenChange={setExpandedImageDialogOpen}
      >
        <DialogContent className="max-w-[95vw] sm:max-w-2xl p-2 ">
          <DialogHeader className="sr-only">
            <DialogTitle>{alt}</DialogTitle>
            <DialogDescription>Full size exercise image</DialogDescription>
          </DialogHeader>
          <div className="relative w-full h-[50dvh]">
            <Image
              src={src}
              alt={alt}
              fill
              className={cn("object-contain", exerciseImageClass(src))}
            />
          </div>
          {/* CC BY-SA 4.0 requires visible credit for workout-guide artwork. */}
          {exerciseImageClass(src) && (
            <p className="text-[10px] text-muted-foreground text-center">
              Illustration:{" "}
              <a
                href="https://bryllim.com"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                Bryl Lim
              </a>
              , CC BY-SA 4.0
            </p>
          )}
        </DialogContent>
      </Dialog>

    </>
  );
}
