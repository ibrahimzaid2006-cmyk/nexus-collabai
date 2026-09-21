import { OAuth2Client } from "google-auth-library";
import { env } from "../../config/env";
import { User } from "../../models";
import { ApiError } from "../../utils/ApiError";

const client = new OAuth2Client(env.googleClientId);

/** Verifies the Google ID token the frontend received from Google
 * Identity Services, then finds or creates the matching local user. */
export async function loginWithGoogleIdToken(idToken: string) {
  const ticket = await client
    .verifyIdToken({ idToken, audience: env.googleClientId })
    .catch(() => {
      throw ApiError.unauthorized("Invalid Google credential");
    });

  const payload = ticket.getPayload();
  if (!payload?.sub || !payload.email) {
    throw ApiError.unauthorized("Google credential missing required fields");
  }

  let user = await User.findOne({ googleId: payload.sub });
  if (!user) {
    // A user may have signed up earlier under the same email through a
    // different flow; keep googleId as the source of truth going forward.
    user = await User.create({
      googleId: payload.sub,
      email: payload.email,
      name: payload.name ?? payload.email.split("@")[0],
      profileImage: payload.picture,
    });

    // Every new user gets a personal workspace automatically so they can
    // start chatting immediately (see workspace.service.ts).
    const { createPersonalWorkspace } = await import("../workspace/workspace.service");
    await createPersonalWorkspace(user._id.toString());
  } else {
    user.name = payload.name ?? user.name;
    user.profileImage = payload.picture ?? user.profileImage;
    await user.save();
  }

  return user;
}
