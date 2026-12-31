import { z } from "zod";
import { BadRequestError } from "../errors.js";
import { addDays, isLocalDate } from "./dates.js";

/** Pre-logging reaches 7 days ahead; one more covers users whose date is ahead of UTC. */
const MAX_DAYS_AHEAD = 8;

export const localDateSchema = z
  .string()
  .refine(isLocalDate, "Must be a real date as YYYY-MM-DD")
  .refine((date) => date >= "2000-01-01", "Date is too far back")
  .refine(
    (date) =>
      date <= addDays(new Date().toISOString().slice(0, 10), MAX_DAYS_AHEAD),
    "Date is too far ahead",
  );

/**
 * The user's own today: any date that is today somewhere on earth.
 * A made-up one could reset a daily count or run a check-in early.
 */
export const todaySchema = z.string().refine((date) => {
  if (!isLocalDate(date)) return false;
  const utcToday = new Date().toISOString().slice(0, 10);
  return date >= addDays(utcToday, -1) && date <= addDays(utcToday, 1);
}, "Must be today's date");

export const objectIdSchema = z
  .string()
  .regex(/^[a-f0-9]{24}$/, "Must be a 24 character id");

const macrosUpTo = (maxKcal: number, maxGrams: number) =>
  z.object({
    kcal: z.number().min(0).max(maxKcal),
    proteinG: z.number().min(0).max(maxGrams),
    carbsG: z.number().min(0).max(maxGrams),
    fatG: z.number().min(0).max(maxGrams),
    fiberG: z.number().min(0).max(maxGrams).nullable().default(null),
  });

/** Nothing edible passes 900 kcal (pure fat) or 100 g of a macro per 100 g. */
export const perHundredSchema = macrosUpTo(900, 100);

export const MAX_ENTRY_KCAL = 5000;
export const MAX_ENTRY_GRAMS = 5000;

export const perServingSchema = macrosUpTo(MAX_ENTRY_KCAL, 1000);

/** Validates request input, answering 400 with the reasons when it does not fit. */
export function parse<T extends z.ZodTypeAny>(
  schema: T,
  value: unknown,
): z.infer<T> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new BadRequestError(result.error);
  }
  return result.data;
}
