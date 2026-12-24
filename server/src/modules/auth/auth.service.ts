import { OAuth2Client, TokenPayload } from "google-auth-library";
import { env } from "../../config/env";
import { User } from "../../models";
import { ApiError } from "../../utils/ApiError";

const client = new OAuth2Client(env.googleClientId);
const VALID_GOOGLE_ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);

/**
 * Validates Google ID token claims according to Google's official verification
 * guidance (issuer, audience, expiry, stable subject, verified email).
 */
export function validateGoogleIdTokenPayload(
  payload: TokenPayload | undefined,
  expectedAudience: string = env.googleClientId
): { sub: string; email: string; name?: string; picture?: string } {
  if (!payload) {
    throw ApiError.unauthorized("Google credential missing payload");
  }

  if (!payload.iss || !VALID_GOOGLE_ISSUERS.has(payload.iss)) {
    throw ApiError.unauthorized("Invalid Google token issuer");
  }

  if (payload.aud !== expectedAudience) {
    throw ApiError.unauthorized("Invalid Google token audience");
  }

  if (typeof payload.exp !== "number" || payload.exp * 1000 <= Date.now()) {
    throw ApiError.unauthorized("Google token has expired");
  }

  const sub = typeof payload.sub === "string" ? payload.sub.trim() : "";
  if (!sub) {
    throw ApiError.unauthorized("Google credential missing subject identifier");
  }

  const rawEmail = typeof payload.email === "string" ? payload.email.toLowerCase().trim() : "";
  if (!rawEmail) {
    throw ApiError.unauthorized("Google credential missing email");
  }

  if (payload.email_verified !== true) {
    throw ApiError.unauthorized("Google email address is not verified");
  }

  return {
    sub,
    email: rawEmail,
    name: payload.name,
    picture: payload.picture,
  };
}

/**
 * Resolves a local user from already-validated Google identity claims.
 * Uses Google's stable `sub` as the primary identity and refuses to silently
 * overwrite an existing account linked to a different `googleId`.
 */
export async function resolveUserFromVerifiedGoogleClaims(claims: {
  sub: string;
  email: string;
  name?: string;
  picture?: string;
}) {
  // 1. Primary lookup by stable Google subject identifier (sub)
  let user = await User.findOne({ googleId: claims.sub });
  if (user) {
    user.name = claims.name ?? user.name;
    user.profileImage = claims.picture ?? user.profileImage;
    await user.save();
    return user;
  }

  // 2. Fallback lookup by verified normalized email
  const existingByEmail = await User.findOne({ email: claims.email });
  if (existingByEmail) {
    // Never silently replace a different existing Google identity by email match
    if (existingByEmail.googleId && existingByEmail.googleId !== claims.sub) {
      throw ApiError.conflict(
        "An account with this email is already linked to a different Google identity."
      );
    }

    // Legacy account without a googleId: safe to link now that email_verified === true
    existingByEmail.googleId = claims.sub;
    existingByEmail.name = claims.name ?? existingByEmail.name;
    existingByEmail.profileImage = claims.picture ?? existingByEmail.profileImage;
    await existingByEmail.save();
    return existingByEmail;
  }

  // 3. Provision a brand-new user and personal workspace
  user = await User.create({
    googleId: claims.sub,
    email: claims.email,
    name: claims.name ?? claims.email.split("@")[0],
    profileImage: claims.picture,
  });

  // Every new user gets a personal workspace automatically so they can
  // start chatting immediately (see workspace.service.ts).
  const { createPersonalWorkspace } = await import("../workspace/workspace.service");
  await createPersonalWorkspace(user._id.toString());

  return user;
}

/** Verifies the Google ID token the frontend received from Google
 * Identity Services, then finds or creates the matching local user. */
export async function loginWithGoogleIdToken(idToken: string) {
  const ticket = await client
    .verifyIdToken({ idToken, audience: env.googleClientId })
    .catch(() => {
      throw ApiError.unauthorized("Invalid Google credential");
    });

  const claims = validateGoogleIdTokenPayload(ticket.getPayload(), env.googleClientId);
  return resolveUserFromVerifiedGoogleClaims(claims);
}
