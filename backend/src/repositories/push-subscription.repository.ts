import PushSubscriptionModel, {
  type IPushSubscription,
} from "../models/push-subscription.model.js";
import { toCamelCase } from "../utils/transformer.js";

/** Saves a device's subscription, re-pointing it at this user if the endpoint already exists. */
export async function upsertByEndpoint(subscription: IPushSubscription) {
  const doc = await PushSubscriptionModel.findOneAndUpdate(
    { endpoint: subscription.endpoint },
    {
      user_id: subscription.userId,
      endpoint: subscription.endpoint,
      p256dh: subscription.p256dh,
      auth: subscription.auth,
    },
    { new: true, upsert: true },
  ).lean();
  return toCamelCase(doc!) as IPushSubscription;
}

export async function findByUserId(userId: string) {
  const docs = await PushSubscriptionModel.find({ user_id: userId }).lean();
  return toCamelCase(docs) as IPushSubscription[];
}

export async function deleteByEndpoint(endpoint: string) {
  await PushSubscriptionModel.deleteOne({ endpoint });
}
