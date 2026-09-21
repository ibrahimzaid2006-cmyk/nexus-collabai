import { Schema, model, Types, Document } from "mongoose";
import { WorkspaceRole } from "./WorkspaceMember";

export interface IInvitation extends Document {
  _id: Types.ObjectId;
  workspaceId: Types.ObjectId;
  invitedBy: Types.ObjectId;
  email?: string;
  tokenHash: string;
  type: "email" | "link";
  maxUses: number;
  usedCount: number;
  role: WorkspaceRole;
  expiresAt: Date;
  acceptedAt: Date | null;
  createdAt: Date;
}

const invitationSchema = new Schema<IInvitation>({
  workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
  invitedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  email: { type: String, lowercase: true, trim: true },
  // Only the hash is stored; the raw token is emailed/shared once and never persisted.
  tokenHash: { type: String, required: true, unique: true },
  type: { type: String, enum: ["email", "link"], default: "email" },
  maxUses: { type: Number, default: 1 },
  usedCount: { type: Number, default: 0 },
  role: { type: String, enum: ["admin", "member"], default: "member" },
  expiresAt: { type: Date, required: true },
  acceptedAt: { type: Date, default: null },
  createdAt: { type: Date, default: () => new Date() },
});

export const Invitation = model<IInvitation>("Invitation", invitationSchema);
