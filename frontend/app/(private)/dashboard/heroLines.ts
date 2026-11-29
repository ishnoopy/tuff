import { getDayOfYear } from "date-fns";

interface HeroLine {
  headline: string;
  message: string;
}

export interface HeroContent extends HeroLine {
  status: string;
  cta: string;
}

interface HeroContext {
  name: string;
  exercisesToday: number;
  streak: number;
  totalLogs: number;
  /** Defaults to now; passed in so the day's pick can be pinned. */
  date?: Date;
}

// Before the first set: get the lifter to the bar. No guilt, just the nudge a training partner gives.
const NOT_LOGGED_LINES: HeroLine[] = [
  {
    headline: "The hard part is the walk to the rack, {name}.",
    message: "Get there, load the bar, and the rest takes care of itself.",
  },
  {
    headline: "You don't have to feel like it.",
    message: "You just have to start. Motivation usually shows up by set two.",
  },
  {
    headline: "One set. Then decide.",
    message: "Most bad days turn around after the first working set.",
  },
  {
    headline: "Tired is a feeling. Trained is a fact.",
    message: "Log one exercise and make today count.",
  },
  {
    headline: "Nobody regrets the session they showed up for.",
    message: "Yours is waiting, {name}.",
  },
  {
    headline: "Today's reps are next month's warm-up.",
    message: "That only works if today's reps happen.",
  },
  {
    headline: "Strong lifters miss days. They don't miss twice.",
    message: "One logged exercise keeps you honest.",
  },
  {
    headline: "Future you is counting on this one, {name}.",
    message: "Give them something to build on.",
  },
];

// After logging: the work is done, so this is pride and recovery, not another push.
const LOGGED_LINES: HeroLine[] = [
  {
    headline: "Work's in the bank, {name}.",
    message: "Nobody can take today's reps off you.",
  },
  {
    headline: "You showed up. That's the whole trick.",
    message: "Everything else is just doing it again.",
  },
  {
    headline: "Earned, not given.",
    message: "Eat well, sleep hard, and let it grow.",
  },
  {
    headline: "That's how baselines move.",
    message: "Quietly, one logged session at a time.",
  },
  {
    headline: "One more than the you who stayed home.",
    message: "That gap adds up fast, {name}.",
  },
  {
    headline: "Strength is days like this, stacked.",
    message: "Today's block is on the pile.",
  },
  {
    headline: "The iron noticed, {name}.",
    message: "Still hungry? There's room for one more lift.",
  },
];

const FIRST_WORKOUT_LINE: HeroLine = {
  headline: "Every strong lifter had a day one.",
  message: "This is yours, {name}. Log one exercise to start.",
};

/**
 * Picks the dashboard hero copy for the lifter's day: one pool before the
 * first log, another after. The pick rotates daily and holds steady within a
 * day, so it never changes under the lifter between visits.
 */
export function getHeroContent({
  name,
  exercisesToday,
  streak,
  totalLogs,
  date = new Date(),
}: HeroContext): HeroContent {
  const loggedToday = exercisesToday > 0;
  const pool = loggedToday ? LOGGED_LINES : NOT_LOGGED_LINES;
  const line =
    totalLogs === 0 ? FIRST_WORKOUT_LINE : pool[getDayOfYear(date) % pool.length];
  const fill = (text: string) => text.replaceAll("{name}", name);

  return {
    headline: fill(line.headline),
    message: fill(line.message),
    status: loggedToday
      ? `${exercisesToday} ${exercisesToday === 1 ? "exercise" : "exercises"} logged today`
      : streak > 0
        ? `${streak}-day streak on the line`
        : "Nothing logged yet today",
    cta: loggedToday ? "Log another lift" : "Log today",
  };
}
