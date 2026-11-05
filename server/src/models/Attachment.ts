import { Schema, model, Types, Document } from "mongoose";
import { IDocumentChunk } from "../modules/ai/context/documentRetrieval";

export interface IAttachment extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  chatId: Types.ObjectId | null;
  messageId: Types.ObjectId | null;
  url: string;
  publicId: string;
  mimeType: string;
  size: number;
  name?: string;
  extractedText?: string;
  chunks?: IDocumentChunk[];
  status?: "processed" | "scanned_or_empty" | "error";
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
  name: { type: String, default: "" },
  extractedText: { type: String, default: "" },
  chunks: [
    {
      chunkIndex: Number,
      heading: String,
      pageOrSlide: Number,
      sheetName: String,
      text: String,
      tokenCount: Number,
    },
  ],
  status: { type: String, enum: ["processed", "scanned_or_empty", "error"], default: "processed" },
  createdAt: { type: Date, default: () => new Date() },
});

attachmentSchema.index({ userId: 1, createdAt: -1 });
attachmentSchema.index({ chatId: 1, createdAt: 1 });

export const Attachment = model<IAttachment>("Attachment", attachmentSchema);
