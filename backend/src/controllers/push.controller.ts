import type { Context } from "hono";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import { isPushConfigured, vapidPublicKey } from "../lib/web-push.js";
import * as pushService from "../services/push.service.js";
import { BadRequestError } from "../utils/errors.js";

// The server POSTs to the stored endpoint, so only real browser push services are accepted (blocks SSRF).
const PUSH_HOSTS = [
  /(^|\.)push\.apple\.com$/,
  /^fcm\.googleapis\.com$/,
  /(^|\.)push\.services\.mozilla\.com$/,
  /(^|\.)notify\.windows\.com$/,
];

export const subscriptionSchema = z.object({
  endpoint: z
    .string()
    .url()
    .max(2048)
    .refine((value) => {
      const url = new URL(value);
      return (
        url.protocol === "https:" &&
        PUSH_HOSTS.some((host) => host.test(url.hostname))
      );
    }, "Unsupported push service"),
  keys: z.object({
    p256dh: z.string().min(1).max(512),
    auth: z.string().min(1).max(512),
  }),
});

const restTimerSchema = z.object({
  seconds: z.number().int().positive().max(3600),
  exerciseName: z.string().trim().max(120).optional(),
});

export async function getPushPublicKey(c: Context) {
  return c.json(
    {
      success: true,
      data: { publicKey: isPushConfigured ? vapidPublicKey : null },
    },
    StatusCodes.OK,
  );
}

export async function savePushSubscription(c: Context) {
  const body = await subscriptionSchema.safeParseAsync(await c.req.json());
  if (!body.success) {
    throw new BadRequestError(body.error);
  }

  await pushService.saveSubscriptionService(c.get("user").id, {
    endpoint: body.data.endpoint,
    p256dh: body.data.keys.p256dh,
    auth: body.data.keys.auth,
  });

  return c.json({ success: true }, StatusCodes.OK);
}

export async function scheduleRestTimerPush(c: Context) {
  const body = await restTimerSchema.safeParseAsync(await c.req.json());
  if (!body.success) {
    throw new BadRequestError(body.error);
  }

  pushService.scheduleRestTimerPushService(
    c.get("user").id,
    body.data.seconds,
    body.data.exerciseName,
  );

  return c.json({ success: true }, StatusCodes.OK);
}

export async function cancelRestTimerPush(c: Context) {
  pushService.cancelRestTimerPushService(c.get("user").id);
  return c.json({ success: true }, StatusCodes.OK);
}

export async function sendTestPush(c: Context) {
  const result = await pushService.sendTestPushService(c.get("user").id);

  return c.json({ success: true, data: result }, StatusCodes.OK);
}
