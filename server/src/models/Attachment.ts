import { Schema, model, Types, Document } from "mongoose";

export interface IAttachment extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  chatId: Types.ObjectId | null;
  messageId: Types.ObjectId | null;
  url: string;
  publicId: string;
  mimeType: string;
  size: number;
  createdAt: Date;
}

const attachmentSchema = new Schema<IAttachment>({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  chatId: { type: Schema.Types.ObjectId, ref: "Chat", default: null },
  messageId: { type: Schema.Types.ObjectId, ref: "Message", default: null },
  url: { type: String, required: true },
  publicId: { type: String, required: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  createdAt: { type: Date, default: () => new Date() },
});

export const Attachment = model<IAttachment>("Attachment", attachmentSchema);
