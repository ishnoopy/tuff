import { compare, hash } from "bcrypt";
import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { StatusCodes } from "http-status-codes";
import * as jose from "jose";
import { z } from "zod";
import { config } from "../config.js";
import type { IUser } from "../models/user.model.js";
import * as UserRepository from "../repositories/user.repository.js";
import { resolveMediaUrl } from "../services/media-url.service.js";
import * as OAuthService from "../services/oauth.service.js";
import { loginService, registerService } from "../services/user.service.js";
import {
  isValidUsername,
  normalizeUsername,
} from "../services/username.service.js";
import {
  BadRequestError,
  NotFoundError,
  UnauthorizedError,
} from "../utils/errors.js";

export async function googleOAuth(c: Context) {
  const url = await OAuthService.getGoogleOAuthUrl();
  return c.json(
    {
      success: true,
      data: url,
    },
    StatusCodes.OK,
  );
}

export async function handleGoogleOAuthCallback(c: Context) {
  const code = c.req.query("code");
  const error = c.req.query("error");

  if (error) {
    return c.redirect(
      `${config.FRONTEND_URL}/login?error=${error}`,
      StatusCodes.TEMPORARY_REDIRECT,
    );
  }

  if (!code) {
    return c.redirect(
      `${config.FRONTEND_URL}/login?error=Code is required`,
      StatusCodes.TEMPORARY_REDIRECT,
    );
  }

  const user = await OAuthService.handleGoogleOAuthCallback(code);

  setCookie(c, "access_token", user?.token, {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    maxAge: 60 * 15, // 15 minutes
    sameSite: "lax", // To allow frontend redirect to the dashboard
    path: "/",
  });

  setCookie(c, "refresh_token", user?.refreshToken, {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30, // 30 days
    sameSite: "lax", // To allow frontend redirect to the dashboard
    path: "/",
  });

  return c.redirect(
    `${config.FRONTEND_URL}/dashboard`,
    StatusCodes.TEMPORARY_REDIRECT,
  );
}

export async function login(c: Context) {
  const paramsSchema = z.object({
    email: z.string().email(),
    password: z.string().min(6),
  });

  const params = await paramsSchema.safeParseAsync(await c.req.json());

  if (!params.success) {
    throw new BadRequestError(params.error);
  }

  const { email, password } = params.data;

  const user = await loginService(email, password);

  setCookie(c, "access_token", user.token, {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    maxAge: 60 * 15, // 15 minutes
    sameSite: "lax",
    path: "/",
  });

  setCookie(c, "refresh_token", user.refreshToken, {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30, // 30 days
    sameSite: "lax",
    path: "/",
  });

  return c.json(
    {
      success: true,
      data: user.user,
    },
    StatusCodes.OK,
  );
}

export async function me(c: Context) {
  const user = c.get("user");
  const userFullData = await UserRepository.findOne({ id: user.id });

  if (!userFullData) {
    throw new NotFoundError("User not found");
  }

  const { password, ...userWithoutPassword } = userFullData;
  const avatar = await resolveMediaUrl(userWithoutPassword.avatar ?? null);

  return c.json(
    {
      success: true,
      data: {
        ...userWithoutPassword,
        avatar,
      },
    },
    StatusCodes.OK,
  );
}

export async function logout(c: Context) {
  const user = c.get("user");

  deleteCookie(c, "access_token", {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  deleteCookie(c, "refresh_token", {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  await UserRepository.updateUser(user.id, {
    refreshTokenHash: "",
    refreshTokenExpiresAt: new Date(0),
  });

  return c.json(
    { success: true, message: "Logged out successfully" },
    StatusCodes.OK,
  );
}

/**
 * Fails a refresh and drops both auth cookies. A refresh token the server will
 * not honour is useless to keep, and leaving it makes the app treat a dead
 * session as a live one.
 */
function rejectRefresh(c: Context): never {
  for (const name of ["access_token", "refresh_token"]) {
    deleteCookie(c, name, {
      httpOnly: true,
      secure: config.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
  }
  throw new UnauthorizedError("Unauthorized");
}

export async function refreshToken(c: Context) {
  const refreshToken = getCookie(c, "refresh_token");
  if (!refreshToken) {
    throw new UnauthorizedError("Unauthorized");
  }

  let decodedToken: jose.JWTPayload;
  try {
    const secret = new TextEncoder().encode(config.JWT_SECRET);
    const { payload } = await jose.jwtVerify(refreshToken, secret, {
      algorithms: ["HS256"],
      issuer: config.JWT_ISSUER,
      audience: config.JWT_AUDIENCE,
    });
    decodedToken = payload;
  } catch (error) {
    rejectRefresh(c);
  }

  if (!decodedToken.id) {
    rejectRefresh(c);
  }

  const user = await UserRepository.findOne({ id: decodedToken.id as string });

  if (!user) {
    rejectRefresh(c);
  }

  if (!user.refreshTokenHash) {
    rejectRefresh(c);
  }

  const isRefreshTokenValid = await compare(
    refreshToken,
    user.refreshTokenHash,
  );

  if (!isRefreshTokenValid) {
    rejectRefresh(c);
  }

  if (
    user.refreshTokenExpiresAt &&
    new Date(user.refreshTokenExpiresAt) < new Date()
  ) {
    rejectRefresh(c);
  }

  const token = await new jose.SignJWT({
    id: user.id,
    email: user.email,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("15m")
    .sign(new TextEncoder().encode(config.JWT_SECRET));

  setCookie(c, "access_token", token, {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    maxAge: 60 * 15, // 15 minutes
    sameSite: "lax",
    path: "/",
  });

  const newRefreshToken = await new jose.SignJWT({
    id: user.id,
    email: user.email,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("30d")
    .sign(new TextEncoder().encode(config.JWT_SECRET));

  setCookie(c, "refresh_token", newRefreshToken, {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30, // 30 days
    sameSite: "lax",
    path: "/",
  });

  await UserRepository.updateUser(user.id as string, {
    refreshTokenHash: await hash(newRefreshToken, 10),
    refreshTokenExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
  });

  return c.json({ success: true }, StatusCodes.OK);
}

export async function register(c: Context) {
  const paramsSchema = z.object({
    email: z.string().email(),
    password: z.string().min(6),
    referralCode: z.string().trim().min(1).max(32).optional(),
  });

  const params = await paramsSchema.safeParseAsync(await c.req.json());

  if (!params.success) {
    throw new BadRequestError(params.error);
  }

  const newUser = await registerService(
    {
      email: params.data.email,
      password: params.data.password,
      role: "user",
      profileCompleted: false,
    },
    {
      referralCode: params.data.referralCode,
    },
  );

  return c.json(
    {
      success: true,
      data: newUser,
    },
    StatusCodes.CREATED,
  );
}

export async function completeProfile(c: Context) {
  const user = c.get("user");
  const legacyAndNewFitnessGoals = [
    "lose_weight",
    "gain_muscle",
    "maintain",
    "improve_endurance",
    "general_fitness",
    "strength",
    "hypertrophy",
    "fat_loss",
    "endurance",
  ] as const;

  const normalizedFitnessGoalMap: Record<
    (typeof legacyAndNewFitnessGoals)[number],
    "strength" | "hypertrophy" | "fat_loss" | "endurance" | "general_fitness"
  > = {
    lose_weight: "fat_loss",
    gain_muscle: "hypertrophy",
    maintain: "general_fitness",
    improve_endurance: "endurance",
    general_fitness: "general_fitness",
    strength: "strength",
    hypertrophy: "hypertrophy",
    fat_loss: "fat_loss",
    endurance: "endurance",
  };

  const paramsSchema = z.object({
    firstName: z.string().min(1),
    lastName: z.string().min(1).optional(),
    username: z.string().trim().min(3).max(24).optional(),
    password: z.string().min(6).optional(),
    // Optional fitness fields
    age: z.number().min(13).max(120).optional(),
    gender: z.enum(["male", "female", "other", "prefer_not_to_say"]).optional(),
    weight: z.number().min(20).max(500).optional(), // kg
    height: z.number().min(50).max(300).optional(), // cm
    fitnessGoal: z.enum(legacyAndNewFitnessGoals).optional(),
    activityLevel: z
      .enum([
        "sedentary",
        "lightly_active",
        "moderately_active",
        "very_active",
        "extremely_active",
      ])
      .optional(),
    hasGymAccess: z.boolean().optional(),
    selfMotivationNote: z.string().max(280).optional(),
    onboardingPromiseAccepted: z.boolean().optional(),
  });

  const params = await paramsSchema.safeParseAsync(await c.req.json());

  if (!params.success) {
    throw new BadRequestError(params.error);
  }

  // Check if user exists
  const existingUser = await UserRepository.findOne({ id: user.id });

  if (!existingUser) {
    throw new NotFoundError("User not found");
  }

  const normalizedFitnessGoal = params.data.fitnessGoal
    ? normalizedFitnessGoalMap[params.data.fitnessGoal]
    : undefined;

  const normalizedUsername = params.data.username
    ? normalizeUsername(params.data.username)
    : undefined;

  if (normalizedUsername && !isValidUsername(normalizedUsername)) {
    throw new BadRequestError(
      "Username must be 3-24 characters and only contain lowercase letters, numbers, and underscores",
    );
  }

  if (
    normalizedUsername &&
    normalizedUsername !== existingUser.username &&
    (await UserRepository.findOne({ username: normalizedUsername }))
  ) {
    throw new BadRequestError("Username is already taken");
  }

  // Prepare update payload
  const updatePayload: Partial<IUser> = {
    firstName: params.data.firstName,
    lastName: params.data.lastName,
    username: normalizedUsername,
    age: params.data.age,
    gender: params.data.gender,
    weight: params.data.weight,
    height: params.data.height,
    fitnessGoal: normalizedFitnessGoal,
    activityLevel: params.data.activityLevel,
    hasGymAccess: params.data.hasGymAccess,
    selfMotivationNote: params.data.selfMotivationNote,
    onboardingPromiseAccepted: params.data.onboardingPromiseAccepted,
    profileCompleted: true,
  };

  // Hash password if provided
  if (params.data.password) {
    updatePayload.password = await hash(params.data.password, 10);
  }

  // Update user profile
  const updatedUser = await UserRepository.updateUser(user.id, updatePayload);

  if (!updatedUser) {
    throw new NotFoundError("Failed to update user");
  }

  const { password, ...userWithoutPassword } = updatedUser;
  const avatar = await resolveMediaUrl(userWithoutPassword.avatar ?? null);

  return c.json(
    {
      success: true,
      data: {
        ...userWithoutPassword,
        avatar,
      },
    },
    StatusCodes.OK,
  );
}

export async function acknowledgePatchNote(c: Context) {
  const user = c.get("user");

  const paramsSchema = z.object({
    version: z.string().trim().min(1).max(64),
  });

  const params = await paramsSchema.safeParseAsync(await c.req.json());

  if (!params.success) {
    throw new BadRequestError(params.error);
  }

  const updatedUser = await UserRepository.updateUser(user.id, {
    acknowledgedPatchNoteVersion: params.data.version,
    acknowledgedPatchNoteAt: new Date(),
  });

  if (!updatedUser) {
    throw new NotFoundError("User not found");
  }

  const { password, ...userWithoutPassword } = updatedUser;
  const avatar = await resolveMediaUrl(userWithoutPassword.avatar ?? null);

  return c.json(
    {
      success: true,
      data: {
        ...userWithoutPassword,
        avatar,
      },
    },
    StatusCodes.OK,
  );
}
