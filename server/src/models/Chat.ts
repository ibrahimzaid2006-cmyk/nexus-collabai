import { Schema, model, Types, Document } from "mongoose";

export interface IChat extends Omit<Document, "model"> {
  _id: Types.ObjectId;
  workspaceId: Types.ObjectId;
  createdBy: Types.ObjectId;
  title: string;
  model: string;
  isPinned: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const chatSchema = new Schema<IChat>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, default: "New chat", trim: true },
    model: { type: String, default: "gemini-3.6-flash" },
    isPinned: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

chatSchema.index({ updatedAt: -1 });
chatSchema.index({ workspaceId: 1, createdBy: 1, isPinned: -1, updatedAt: -1 });

export const Chat = model<IChat>("Chat", chatSchema);
