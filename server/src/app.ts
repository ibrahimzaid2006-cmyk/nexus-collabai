import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { apiRateLimiter } from "./middleware/rateLimiter";
import { errorHandler, notFoundHandler } from "./middleware/error";

import authRoutes from "./modules/auth/auth.routes";
import usersRoutes from "./modules/users/users.routes";
import workspaceRoutes from "./modules/workspace/workspace.routes";
import chatRoutes from "./modules/chat/chat.routes";
import branchDirectRoutes from "./modules/branch/branch.direct.routes";
import invitationsPublicRoutes from "./modules/collaboration/invitations.public.routes";
import aiRoutes from "./modules/ai/ai.routes";
import uploadRoutes from "./modules/upload/upload.routes";
import promptRoutes from "./modules/prompt/prompt.routes";
import savedImageRoutes from "./modules/savedImages/savedImage.routes";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.clientUrl, credentials: true }));
  app.use(express.json({ limit: "2mb" }));
  app.use(cookieParser());
  app.use(pinoHttp({ logger }));
  app.use(apiRateLimiter);

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.use("/api/auth", authRoutes);
  app.use("/api/users", usersRoutes);
  app.use("/api/workspaces", workspaceRoutes);
  app.use("/api/v1/workspaces", workspaceRoutes);
  app.use("/api/chats", chatRoutes);
  app.use("/api/branches", branchDirectRoutes);
  app.use("/api/invitations", invitationsPublicRoutes);
  app.use("/api/ai", aiRoutes);
  app.use("/api/uploads", uploadRoutes);
  app.use("/api/prompts", promptRoutes);
  app.use("/api/saved-images", savedImageRoutes);
  app.use("/api/v1/saved-images", savedImageRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
