import type { Context } from "hono";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import * as nutritionAiService from "../services/nutrition-ai.service.js";
import { parse, todaySchema } from "../utils/nutrition/schemas.js";

const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const quotaSchema = z.object({ localDate: todaySchema });

const textSchema = z.object({
  localDate: todaySchema,
  text: z.string().trim().min(1).max(500),
});

const photoSchema = z.object({
  localDate: todaySchema,
  note: z.string().trim().max(200).optional(),
  image: z
    .instanceof(File, { message: "Attach a photo" })
    .refine(({ type }) => IMAGE_TYPES.includes(type), "Send a JPEG, PNG or WebP")
    .refine(({ size }) => size <= MAX_IMAGE_BYTES, "The photo is over 1.5 MB"),
});

/** Held in memory only, for as long as the request runs. */
async function toDataUrl(file: File): Promise<string> {
  const bytes = Buffer.from(await file.arrayBuffer());
  return `data:${file.type};base64,${bytes.toString("base64")}`;
}

export async function getQuota(c: Context) {
  const { localDate } = parse(quotaSchema, c.req.query());
  const data = await nutritionAiService.getQuota(c.get("user").id, localDate);
  return c.json({ success: true, data }, StatusCodes.OK);
}

export async function draftFromText(c: Context) {
  const { localDate, text } = parse(textSchema, await c.req.json());
  const data = await nutritionAiService.draftFromText(
    c.get("user").id,
    localDate,
    text,
  );
  return c.json({ success: true, data }, StatusCodes.OK);
}

export async function draftFromPhoto(c: Context) {
  const { localDate, note, image } = parse(
    photoSchema,
    await c.req.parseBody(),
  );
  const data = await nutritionAiService.draftFromPhoto(
    c.get("user").id,
    localDate,
    { dataUrl: await toDataUrl(image), note },
  );
  return c.json({ success: true, data }, StatusCodes.OK);
}

export async function readLabel(c: Context) {
  const { localDate, image } = parse(photoSchema, await c.req.parseBody());
  const data = await nutritionAiService.readLabel(
    c.get("user").id,
    localDate,
    await toDataUrl(image),
  );
  return c.json({ success: true, data }, StatusCodes.OK);
}
