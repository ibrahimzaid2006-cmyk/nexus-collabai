import { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/ApiError";
import { verifySessionToken } from "../utils/token";
import { User } from "../models";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

const COOKIE_NAME = "nexus_session";

/** Requires a valid session cookie (or Bearer token as a fallback) and
 * attaches req.userId. Does not verify the user still exists in the DB
 * on every request — see requireUser for endpoints that need the full doc. */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const cookieToken = req.cookies?.[COOKIE_NAME];
  const header = req.headers.authorization;
  const bearerToken = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  const token = cookieToken ?? bearerToken;

  if (!token) {
    next(ApiError.unauthorized("Authentication required"));
    return;
  }

  try {
    const payload = verifySessionToken(token);
    req.userId = payload.userId;
    next();
  } catch {
    next(ApiError.unauthorized("Invalid or expired session"));
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const cookieToken = req.cookies?.[COOKIE_NAME];
  const header = req.headers.authorization;
  const bearerToken = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  const token = cookieToken ?? bearerToken;

  if (token) {
    try {
      const payload = verifySessionToken(token);
      req.userId = payload.userId;
    } catch {
      // Stale or invalid session token ignored in optionalAuth
    }
  }
  next();
}

/** Loads the authenticated user document, guarding against a stale/deleted
 * account still carrying a valid token. */
export async function requireUser(req: Request, _res: Response, next: NextFunction) {
  try {
    if (!req.userId) throw ApiError.unauthorized("Authentication required");
    const user = await User.findById(req.userId);
    if (!user) throw ApiError.unauthorized("User no longer exists");
    (req as Request & { user?: typeof user }).user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export const SESSION_COOKIE_NAME = COOKIE_NAME;
