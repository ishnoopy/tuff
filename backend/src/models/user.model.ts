import mongoose, { model } from "mongoose";

// Interface for the user object
export interface IUser {
  id?: string;
  username?: string;
  firstName?: string | undefined | null;
  lastName?: string | undefined | null;
  email: string;
  password?: string;
  role: string;
  profileCompleted: boolean;
  // Fitness-related fields
  age?: number;
  gender?: "male" | "female" | "other" | "prefer_not_to_say";
  weight?: number;
  height?: number;
  fitnessGoal?:
    | "strength"
    | "hypertrophy"
    | "fat_loss"
    | "endurance"
    | "general_fitness";
  activityLevel?:
    | "sedentary"
    | "lightly_active"
    | "moderately_active"
    | "very_active"
    | "extremely_active";
  createdAt?: Date;
  updatedAt?: Date;
  // OAuth Fields
  googleId?: string | null;
  avatar?: string | null;
  authProvider?: "local" | "google" | null;

  // Refresh Token Fields
  refreshTokenHash?: string | null;
  refreshTokenExpiresAt?: Date | null;

  // personalized fields
  isPioneer?: boolean;
  nutritionEnabled?: boolean;
  nutritionAiUnlimited?: boolean;
  hasGymAccess?: boolean;
  selfMotivationNote?: string;
  onboardingPromiseAccepted?: boolean;
  referralCode?: string;
  referredByUserId?: mongoose.Schema.Types.ObjectId | string | null;
  successfulReferralCount?: number;
  firstWorkoutLoggedAt?: Date | null;
  referralRewardGrantedAt?: Date | null;
  acknowledgedPatchNoteVersion?: string | null;
  acknowledgedPatchNoteAt?: Date | null;
}

// Interface for the user model
export interface IUserModel {
  _id?: string;
  username?: string;
  first_name?: string | undefined | null;
  last_name?: string | undefined | null;
  email: string;
  password?: string;
  role: string;
  profile_completed: boolean;
  // Fitness-related fields
  age?: number;
  gender?: "male" | "female" | "other" | "prefer_not_to_say";
  weight?: number; // in kg
  height?: number; // in cm
  fitness_goal?:
    | "strength"
    | "hypertrophy"
    | "fat_loss"
    | "endurance"
    | "general_fitness";
  activity_level?:
    | "sedentary"
    | "lightly_active"
    | "moderately_active"
    | "very_active"
    | "extremely_active";
  created_at?: Date;
  updated_at?: Date;

  // OAuth Fields
  google_id?: string | null;
  avatar?: string | null;
  auth_provider?: "local" | "google" | null;

  // Refresh Token Fields
  refresh_token_hash?: string | null;
  refresh_token_expires_at?: Date | null;

  // personalized fields
  is_pioneer?: boolean;
  nutrition_enabled?: boolean;
  nutrition_ai_unlimited?: boolean;
  has_gym_access?: boolean;
  self_motivation_note?: string;
  onboarding_promise_accepted?: boolean;
  referral_code?: string;
  referred_by_user_id?: mongoose.Schema.Types.ObjectId | string | null;
  successful_referral_count?: number;
  first_workout_logged_at?: Date | null;
  referral_reward_granted_at?: Date | null;
  acknowledged_patch_note_version?: string | null;
  acknowledged_patch_note_at?: Date | null;
}

const UserSchema = new mongoose.Schema(
  {
    username: { type: String, lowercase: true, trim: true, sparse: true },
    first_name: { type: String, default: undefined },
    last_name: { type: String, default: undefined },
    email: { type: String, required: true },
    password: { type: String, required: false },
    role: { type: String, required: true },
    profile_completed: { type: Boolean, default: false },
    // Fitness-related fields (optional)
    age: { type: Number },
    gender: {
      type: String,
      enum: ["male", "female", "other", "prefer_not_to_say"],
    },
    weight: { type: Number }, // in kg
    height: { type: Number }, // in cm
    fitness_goal: {
      type: String,
      enum: [
        "strength",
        "hypertrophy",
        "fat_loss",
        "endurance",
        "general_fitness",
      ],
    },
    activity_level: {
      type: String,
      enum: [
        "sedentary",
        "lightly_active",
        "moderately_active",
        "very_active",
        "extremely_active",
      ],
    },
    // OAuth Fields
    google_id: { type: String, unique: true, sparse: true },
    avatar: { type: String },
    auth_provider: {
      type: String,
      enum: ["local", "google"],
      default: "local",
    },

    // Refresh Token Fields
    refresh_token_hash: { type: String, required: false },
    refresh_token_expires_at: { type: Date, required: false },

    // personalized fields
    is_pioneer: { type: Boolean, default: false },
    // Set by hand in the database, like is_pioneer.
    nutrition_enabled: { type: Boolean, default: false },
    // Also set by hand: no daily cap on AI drafts.
    nutrition_ai_unlimited: { type: Boolean, default: false },
    has_gym_access: { type: Boolean },
    self_motivation_note: { type: String, maxlength: 280 },
    onboarding_promise_accepted: { type: Boolean, default: false },
    referral_code: { type: String, unique: true, sparse: true },
    referred_by_user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    successful_referral_count: { type: Number, default: 0, min: 0 },
    first_workout_logged_at: { type: Date, required: false },
    referral_reward_granted_at: { type: Date, required: false },
    acknowledged_patch_note_version: { type: String, required: false },
    acknowledged_patch_note_at: { type: Date, required: false },
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
);

UserSchema.index({ referred_by_user_id: 1 });

export default model<IUserModel>("User", UserSchema);
