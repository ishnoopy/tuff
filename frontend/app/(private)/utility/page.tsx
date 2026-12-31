"use client";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Bell,
  Clock,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { sendTestPush } from "@/lib/push";
import { cn } from "@/lib/utils";
import { useCallback, useEffect, useRef, useState } from "react";

type TimerMode = "stopwatch" | "countdown";

export default function UtilityPage() {
  const [mode, setMode] = useState<TimerMode>("countdown");
  /** Countdown length in ms; unused by the stopwatch. */
  const [durationMs, setDurationMs] = useState(0);
  /** Time banked before the current run, in ms. */
  const [bankedMs, setBankedMs] = useState(0);
  /** Epoch ms when the current run started; null while paused. */
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [customDialogOpen, setCustomDialogOpen] = useState(false);
  const [customMinutes, setCustomMinutes] = useState("");
  const [isRinging, setIsRinging] = useState(false);
  const [isTestingAlert, setIsTestingAlert] = useState(false);
  const [alertTest, setAlertTest] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isRunning = startedAt !== null;
  const elapsedMs =
    bankedMs + (startedAt !== null ? Math.max(0, now - startedAt) : 0);
  const remainingMs = Math.max(0, durationMs - elapsedMs);
  const displayMs = mode === "countdown" ? remainingMs : elapsedMs;

  const playSound = useCallback(() => {
    if (soundEnabled && audioRef.current) {
      audioRef.current.loop = true; // Loop the alarm
      audioRef.current
        .play()
        .then(() => {
          setIsRinging(true);
        })
        .catch((e) => console.warn("Audio play failed:", e));
    }
  }, [soundEnabled]);

  const stopRinging = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current.loop = false;
    }
    setIsRinging(false);
  }, []);

  // Repaints every frame while running; time comes from the clock, so a dropped frame never drifts.
  useEffect(() => {
    if (startedAt === null) return;

    let frame = requestAnimationFrame(function tick() {
      setNow(Date.now());
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [startedAt]);

  // Frames pause in a background tab, so the alarm runs on its own timeout.
  useEffect(() => {
    if (mode !== "countdown" || startedAt === null) return;

    const timeout = setTimeout(
      () => {
        setStartedAt(null);
        setBankedMs(durationMs);
        playSound();
      },
      Math.max(0, startedAt + durationMs - bankedMs - Date.now()),
    );
    return () => clearTimeout(timeout);
  }, [mode, startedAt, durationMs, bankedMs, playSound]);

  const pause = () => {
    setBankedMs(elapsedMs);
    setStartedAt(null);
  };

  const handleStartPause = () => {
    if (isRunning) {
      pause();
      return;
    }
    if (mode === "countdown" && remainingMs === 0) {
      return; // Do nothing if no time is set
    }
    const startTime = Date.now();
    setNow(startTime);
    setStartedAt(startTime);
  };

  const handleReset = () => {
    setStartedAt(null);
    setBankedMs(0);
  };

  /** Stops the clock and sets a fresh countdown of `ms`. */
  const setCountdown = (ms: number) => {
    setMode("countdown");
    setStartedAt(null);
    setBankedMs(0);
    setDurationMs(Math.max(0, ms));
  };

  const handleClear = () => setCountdown(0);

  const addTime = (seconds: number) =>
    setCountdown(remainingMs + seconds * 1000);

  const subtractTime = (seconds: number) =>
    setCountdown(remainingMs - seconds * 1000);

  const handleCustomTimer = () => {
    const mins = parseInt(customMinutes) || 0;

    if (mins > 0) {
      setCountdown(mins * 60_000);
      setCustomMinutes("");
      setCustomDialogOpen(false);
    }
  };

  const handleModeChange = (newMode: TimerMode) => {
    setCountdown(0);
    setMode(newMode);
  };

  const totalSeconds = Math.floor(displayMs / 1000);
  const pad = (value: number, length = 2) =>
    value.toString().padStart(length, "0");
  const clock = `${pad(Math.floor(totalSeconds / 60))}:${pad(totalSeconds % 60)}`;
  const milliseconds = pad(Math.floor(displayMs % 1000), 3);

  const progress =
    mode === "countdown" && durationMs > 0 ? remainingMs / durationMs : 1;

  const radius = 120;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - progress * circumference;

  return (
    <div className="min-h-screen pb-nav">
      {/* Hidden audio element */}
      <audio ref={audioRef} src="/alarm.mp3" />

      <div className="mx-auto w-full max-w-2xl space-y-5 p-4">
        <PageHeader title="Utility" subtitle="Rest timer and stopwatch, down to the millisecond" />

        {/* Mode Toggle */}
        <div className="grid grid-cols-2 gap-2 rounded-full bg-secondary p-1">
          <Button
            variant={mode === "countdown" ? "default" : "ghost"}
            size="sm"
            className={cn(
              "gap-2",
              mode !== "countdown" && "text-secondary-foreground hover:bg-sidebar-accent hover:text-primary",
            )}
            onClick={() => handleModeChange("countdown")}
          >
            <Timer className="h-4 w-4" />
            Countdown
          </Button>
          <Button
            variant={mode === "stopwatch" ? "default" : "ghost"}
            size="sm"
            className={cn(
              "gap-2",
              mode !== "stopwatch" && "text-secondary-foreground hover:bg-sidebar-accent hover:text-primary",
            )}
            onClick={() => handleModeChange("stopwatch")}
          >
            <Clock className="h-4 w-4" />
            Stopwatch
          </Button>
        </div>

        {/* Circular Timer */}
        <div className="rounded-[36px] border border-border bg-card p-5 shadow-sm">
          <div className="relative mx-auto w-[280px] max-w-full">
            {/* SVG Circle */}
            <svg width="280" height="280" className="transform -rotate-90">
              {/* Background circle */}
              <circle
                cx="140"
                cy="140"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                className="text-muted"
              />
              {/* Progress circle */}
              {mode === "countdown" && (
                <circle
                  cx="140"
                  cy="140"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  className="text-accent"
                />
              )}
            </svg>

            {/* Center content */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center">
                <div
                  role="timer"
                  aria-label={`${clock} ${mode}`}
                  className="flex items-baseline justify-center font-mono leading-none tabular-nums text-foreground"
                >
                  <span className="text-5xl font-semibold">{clock}</span>
                  <span
                    aria-hidden
                    className="text-2xl font-semibold text-muted-foreground"
                  >
                    .{milliseconds}
                  </span>
                </div>
                <p className="mt-2 text-xs font-black uppercase tracking-[0.25em] text-muted-foreground">
                  {mode}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Time adjustment buttons (countdown only) */}
        {mode === "countdown" && !isRunning && (
          <div className="flex flex-col gap-3 rounded-[28px] border border-border bg-card p-3">
            <div className="grid grid-cols-3 gap-2">
              <Button
                variant="outline"
                size="lg"
                onClick={() => addTime(10)}
                className="w-full"
              >
                +10s
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={() => addTime(30)}
                className="w-full"
              >
                +30s
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={() => setCustomDialogOpen(true)}
                className="w-full"
              >
                Custom
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="lg"
                onClick={() => subtractTime(5)}
                className="w-full"
                disabled={remainingMs < 5000}
              >
                -5s
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={() => subtractTime(10)}
                className="w-full"
                disabled={remainingMs < 10_000}
              >
                -10s
              </Button>
            </div>
          </div>
        )}

        {/* Main controls */}
        <div className="flex gap-2 justify-center items-center">
          <Button
            onClick={handleStartPause}
            size="lg"
            className="flex-1 h-14 text-lg gap-2"
            disabled={!isRunning && remainingMs === 0 && mode === "countdown"}
          >
            {isRunning ? (
              <>
                <Pause className="h-5 w-5" />
                Pause
              </>
            ) : (
              <>
                <Play className="h-5 w-5" />
                Start
              </>
            )}
          </Button>
          <Button
            onClick={handleReset}
            size="lg"
            variant="outline"
            className="h-14 px-5"
            aria-label="Reset"
          >
            <RotateCcw className="h-5 w-5" />
          </Button>
          {mode === "countdown" && durationMs > 0 && (
            <Button
              onClick={handleClear}
              size="lg"
              variant="outline"
              className="h-14 px-5"
              aria-label="Clear timer"
            >
              <X className="h-5 w-5" />
            </Button>
          )}
          <Button
            onClick={() => setSoundEnabled(!soundEnabled)}
            size="lg"
            variant="ghost"
            className="h-14 px-5"
            aria-label={soundEnabled ? "Mute alarm" : "Unmute alarm"}
          >
            {soundEnabled ? (
              <Volume2 className="h-5 w-5" />
            ) : (
              <VolumeX className="h-5 w-5" />
            )}
          </Button>
        </div>

        {/* Hint text */}
        {!isRunning && remainingMs === 0 && mode === "countdown" && (
          <p className="text-center text-sm font-medium text-muted-foreground">
            Set a time to start the countdown
          </p>
        )}

        <section
          aria-labelledby="rest-alerts"
          className="flex items-center justify-between gap-3 rounded-3xl border border-border bg-card p-4"
        >
          <div className="min-w-0">
            <h2 id="rest-alerts" className="text-base font-black">
              Rest alerts
            </h2>
            <p
              aria-live="polite"
              className={cn(
                "mt-0.5 text-sm font-medium",
                alertTest && !alertTest.ok
                  ? "text-foreground"
                  : "text-muted-foreground",
              )}
            >
              {alertTest?.message ??
                "A notification when your rest timer ends, even with the phone locked."}
            </p>
          </div>
          <Button
            variant="outline"
            className="shrink-0"
            disabled={isTestingAlert}
            onClick={async () => {
              setIsTestingAlert(true);
              setAlertTest(await sendTestPush());
              setIsTestingAlert(false);
            }}
          >
            {isTestingAlert ? (
              <Loader2 className="animate-spin motion-reduce:animate-none" />
            ) : (
              <Bell />
            )}
            {isTestingAlert ? "Sending…" : "Send test"}
          </Button>
        </section>
      </div>

      {/* Custom time dialog */}
      <Dialog open={customDialogOpen} onOpenChange={setCustomDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Set Custom Time</DialogTitle>
            <DialogDescription>
              Enter the number of minutes for your timer
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center space-x-2">
            <Input
              type="number"
              inputMode="numeric"
              enterKeyHint="done"
              placeholder="Minutes"
              value={customMinutes}
              onChange={(e) => setCustomMinutes(e.target.value)}
              className="text-center text-2xl h-16"
              min="0"
              max="99"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCustomDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleCustomTimer}>Set Timer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Ringing alarm dialog */}
      <Dialog open={isRinging} onOpenChange={stopRinging}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-center gap-2">
              <Bell className="h-6 w-6 text-primary" />
              Timer complete
            </DialogTitle>
            <DialogDescription className="text-center">
              Your countdown is done.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-center py-6">
            <Bell className="h-24 w-24 text-primary animate-pulse" />
          </div>
          <DialogFooter className="sm:justify-center">
            <Button onClick={stopRinging} size="lg" className="w-full">
              Dismiss Alarm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
