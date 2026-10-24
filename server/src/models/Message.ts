import { Schema, model, Types, Document } from "mongoose";

export type MessageRole = "user" | "assistant" | "system";

export interface IMessageAttachment {
  url: string;
  publicId: string;
  mimeType: string;
  size: number;
}

export interface IAIMetadata {
  provider?: string;
  model?: string;
  tokensUsed?: number;
  latency?: number;
}

export interface IMessage extends Document {
  _id: Types.ObjectId;
  chatId: Types.ObjectId;
  branchId: Types.ObjectId | null;
  senderId: Types.ObjectId | null;
  role: MessageRole;
  content: string;
  attachments: IMessageAttachment[];
  aiMetadata?: IAIMetadata;
  createdAt: Date;
}

const messageSchema = new Schema<IMessage>({
  chatId: { type: Schema.Types.ObjectId, ref: "Chat", required: true },
  // null branchId means the message lives on the chat's main line.
  branchId: { type: Schema.Types.ObjectId, ref: "Branch", default: null },
  senderId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  role: { type: String, enum: ["user", "assistant", "system"], required: true },
  content: { type: String, required: true },
  attachments: [
    {
      url: String,
      publicId: String,
      mimeType: String,
      size: Number,
    },
  ],
  aiMetadata: {
    provider: String,
    model: String,
    tokensUsed: Number,
    latency: Number,
  },
  createdAt: { type: Date, default: () => new Date() },
});

messageSchema.index({ chatId: 1, createdAt: 1 });
messageSchema.index({ branchId: 1, createdAt: 1 });
messageSchema.index({ chatId: 1, branchId: 1, createdAt: 1 });
messageSchema.index({ senderId: 1 });

export const Message = model<IMessage>("Message", messageSchema);
