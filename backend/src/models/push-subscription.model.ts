import mongoose, { model } from "mongoose";

// One browser/device a user has allowed notifications on.

export interface IPushSubscription {
  id?: string;
  userId: mongoose.Schema.Types.ObjectId | string;
  endpoint: string;
  p256dh: string;
  auth: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IPushSubscriptionModel {
  user_id: mongoose.Schema.Types.ObjectId | string;
  endpoint: string;
  p256dh: string;
  auth: string;
  created_at?: Date;
  updated_at?: Date;
}

const PushSubscriptionSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    endpoint: { type: String, required: true, unique: true },
    p256dh: { type: String, required: true },
    auth: { type: String, required: true },
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
);

export default model<IPushSubscriptionModel>(
  "PushSubscription",
  PushSubscriptionSchema,
);
