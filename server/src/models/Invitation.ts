import { Schema, model, Types, Document } from "mongoose";
import { WorkspaceRole } from "./WorkspaceMember";

export type InvitationStatus = "pending" | "accepted" | "revoked";

export interface IInvitation extends Document {
  _id: Types.ObjectId;
  workspaceId: Types.ObjectId;
  invitedBy: Types.ObjectId;
  email: string;
  tokenHash: string;
  type: "email" | "link";
  maxUses: number;
  usedCount: number;
  role: WorkspaceRole;
  status: InvitationStatus;
  expiresAt: Date;
  acceptedAt: Date | null;
  acceptedBy: Types.ObjectId | null;
  revokedAt: Date | null;
  createdAt: Date;
}

const invitationSchema = new Schema<IInvitation>({
  workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
  invitedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  // Only the SHA-256 hash is stored; raw token is shared in the link and never persisted.
  tokenHash: { type: String, required: true, unique: true },
  type: { type: String, enum: ["email", "link"], default: "email" },
  maxUses: { type: Number, default: 1 },
  usedCount: { type: Number, default: 0 },
  role: { type: String, enum: ["admin", "member"], default: "member" },
  status: { type: String, enum: ["pending", "accepted", "revoked"], default: "pending", index: true },
  expiresAt: { type: Date, required: true, index: true },
  acceptedAt: { type: Date, default: null },
  acceptedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  revokedAt: { type: Date, default: null },
  createdAt: { type: Date, default: () => new Date() },
});

invitationSchema.index({ workspaceId: 1, email: 1, status: 1 });

export const Invitation = model<IInvitation>("Invitation", invitationSchema);
