"use client";

import { cancelRestTimerPush, scheduleRestTimerPush } from "@/lib/push";
import { formatSecondsToMinutesSeconds } from "@/lib/utils";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";

interface TimerContextType {
  countdown: number;
  countdownFormatted: string;
  isTimerRunning: boolean;
  timerExerciseId: string | null;
  timerExerciseName: string | null;
  showTimerPill: boolean;
  startRestTime: (exerciseId: string, exerciseName: string, restTime: number) => void;
  pauseRestTime: () => void;
  resumeRestTime: () => void;
  stopRestTime: () => void;
}

const TimerContext = createContext<TimerContextType | undefined>(undefined);

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timerEndTimeRef = useRef<number | null>(null);
  const [countdown, setCountdown] = useState<number>(0);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);
  const [timerExerciseId, setTimerExerciseId] = useState<string | null>(null);
  const [timerExerciseName, setTimerExerciseName] = useState<string | null>(null);
  const [showTimerPill, setShowTimerPill] = useState<boolean>(false);

  const clearTimerInterval = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const completeRestTime = useCallback(() => {
    clearTimerInterval();
    timerEndTimeRef.current = null;

    setIsTimerRunning(false);
    setCountdown(0);
    setTimerExerciseId(null);
    setTimerExerciseName(null);
    setShowTimerPill(false);

    toast.success("Rest time complete! 💪");

    // The server push covers the backgrounded case. On screen the toast is enough, so recall the push.
    if (document.visibilityState === "visible") {
      cancelRestTimerPush();
    }
  }, []);

  const syncCountdown = () => {
    if (timerEndTimeRef.current === null) {
      return;
    }

    const remainingSeconds = Math.max(
      0,
      Math.ceil((timerEndTimeRef.current - Date.now()) / 1000),
    );

    setCountdown(remainingSeconds);

    if (remainingSeconds <= 0) {
      completeRestTime();
    }
  };

  const startTicking = () => {
    clearTimerInterval();
    syncCountdown();

    if (timerEndTimeRef.current === null) {
      return;
    }

    intervalRef.current = setInterval(syncCountdown, 250);
  };

  const startRestTime = (exerciseId: string, exerciseName: string, restTime: number) => {
    if (restTime <= 0) {
      toast.error("No rest time set for this exercise");
      return;
    }

    clearTimerInterval();
    setTimerExerciseId(exerciseId);
    setTimerExerciseName(exerciseName);
    setCountdown(restTime);
    setIsTimerRunning(true);
    setShowTimerPill(true);
    timerEndTimeRef.current = Date.now() + restTime * 1000;
    startTicking();
    // Runs inside the tap that started the timer, which is what lets iOS show the permission prompt.
    scheduleRestTimerPush(restTime, exerciseName);
  };

  const pauseRestTime = () => {
    if (timerEndTimeRef.current !== null) {
      const remainingSeconds = Math.max(
        0,
        Math.ceil((timerEndTimeRef.current - Date.now()) / 1000),
      );
      setCountdown(remainingSeconds);
    }

    clearTimerInterval();
    timerEndTimeRef.current = null;
    setIsTimerRunning(false);
    cancelRestTimerPush();
  };

  const resumeRestTime = () => {
    if (isTimerRunning || countdown <= 0) {
      return;
    }

    setIsTimerRunning(true);
    timerEndTimeRef.current = Date.now() + countdown * 1000;
    startTicking();
    scheduleRestTimerPush(countdown, timerExerciseName);
  };

  const stopRestTime = () => {
    clearTimerInterval();
    timerEndTimeRef.current = null;
    setIsTimerRunning(false);
    setCountdown(0);
    setTimerExerciseId(null);
    setTimerExerciseName(null);
    setShowTimerPill(false);
    cancelRestTimerPush();
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearTimerInterval();
    };
  }, []);

  return (
    <TimerContext.Provider
      value={{
        countdown,
        countdownFormatted: formatSecondsToMinutesSeconds(countdown),
        isTimerRunning,
        timerExerciseId,
        timerExerciseName,
        showTimerPill,
        startRestTime,
        pauseRestTime,
        resumeRestTime,
        stopRestTime,
      }}
    >
      {children}
    </TimerContext.Provider>
  );
}

export function useTimer() {
  const context = useContext(TimerContext);
  if (context === undefined) {
    throw new Error("useTimer must be used within a TimerProvider");
  }
  return context;
}
