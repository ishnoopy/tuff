import mongoose from "mongoose";

const DUPLICATE_KEY = 11000;

/** True when a write was refused because a unique index already holds that key, which is how a retried save shows up. */
export const isDuplicateKeyError = (error: unknown) =>
  error instanceof mongoose.mongo.MongoServerError &&
  error.code === DUPLICATE_KEY;
