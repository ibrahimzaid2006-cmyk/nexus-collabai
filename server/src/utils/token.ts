import crypto from "crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env";

export interface SessionTokenPayload {
  userId: string;
}

export function signSessionToken(payload: SessionTokenPayload): string {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: env.jwtExpiresIn as jwt.SignOptions["expiresIn"] });
}

export function verifySessionToken(token: string): SessionTokenPayload {
  return jwt.verify(token, env.jwtSecret) as SessionTokenPayload;
}

/** Generates a URL-safe invitation token and returns both the raw value
 * (sent to the user, never stored) and its SHA-256 hash (stored in the DB). */
export function generateInviteToken(): { raw: string; hash: string } {
  const raw = crypto.randomBytes(32).toString("hex");
  const hash = crypto.createHash("sha256").update(raw).digest("hex");
  return { raw, hash };
}

export function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}
