"use client";

import { Button } from "@/components/ui/button";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * Loops the screen recording of a real logging session.
 * Carries a pause control because the loop runs past 5 seconds (WCAG 2.2.2),
 * starts paused under reduced motion, and stops while off screen.
 */
export function LandingVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const heldRef = useRef(false);
  const [playing, setPlaying] = useState(false);

  const play = (video: HTMLVideoElement) => {
    video.play().catch((error: unknown) => {
      // Browsers reject play() when autoplay is blocked; the poster and the Play button cover that.
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        setPlaying(false);
        return;
      }
      console.error("Landing video failed to play", error);
    });
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      heldRef.current = true;
      return;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (heldRef.current) return;
      // The 3D phone plays this recording itself; this copy is only the fallback.
      if (document.documentElement.dataset.phone3d === "on") {
        video.pause();
        return;
      }
      if (entry.isIntersecting) play(video);
      else video.pause();
    });
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  const toggle = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      heldRef.current = false;
      play(video);
    } else {
      heldRef.current = true;
      video.pause();
    }
  };

  return (
    <figure className="flex flex-col items-center gap-3">
      <div className="aspect-[600/1298] w-[min(78vw,18rem)] overflow-hidden rounded-[32px] border-4 border-secondary bg-background shadow-lg lg:h-[min(72svh,640px)] lg:w-auto">
        <video
          ref={videoRef}
          muted
          loop
          playsInline
          preload="metadata"
          poster="/landing/log-flow-poster.jpg"
          width={600}
          height={1298}
          className="h-full w-full object-cover"
          aria-label="TUFF log screen: three Upright Row sets marked done, the rest timer counting down from 1:30, then the cat cheering the finished exercise"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        >
          {/* The H.264 file is less than half the size of the VP9 one, so it goes first. */}
          <source src="/landing/log-flow.mp4" type="video/mp4" />
          <source src="/landing/log-flow.webm" type="video/webm" />
        </video>
      </div>
      <Button
        type="button"
        variant="secondary"
        onClick={toggle}
        aria-label={playing ? "Pause the recording" : "Play the recording"}
      >
        {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        {playing ? "Pause" : "Play"}
      </Button>
    </figure>
  );
}
