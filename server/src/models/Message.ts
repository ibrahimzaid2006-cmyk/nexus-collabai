import { Schema, model, Types, Document } from "mongoose";
import { IDocumentChunk } from "../modules/ai/context/documentRetrieval";

export type MessageRole = "user" | "assistant" | "system";

export interface IMessageAttachment {
  url: string;
  publicId: string;
  mimeType: string;
  size: number;
  name?: string;
  extractedText?: string;
  chunks?: IDocumentChunk[];
  status?: string;
}

export interface IAIMetadata {
  provider?: string;
  model?: string;
  tokensUsed?: number;
  latency?: number;
  fallbackFrom?: string;
  status?: string;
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
      name: String,
      extractedText: String,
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
      status: String,
    },
  ],
  aiMetadata: {
    provider: String,
    model: String,
    tokensUsed: Number,
    latency: Number,
    fallbackFrom: String,
    status: String,
  },
  createdAt: { type: Date, default: () => new Date() },
});

messageSchema.index({ chatId: 1, createdAt: 1 });
messageSchema.index({ branchId: 1, createdAt: 1 });
messageSchema.index({ chatId: 1, branchId: 1, createdAt: 1 });
messageSchema.index({ senderId: 1 });

export const Message = model<IMessage>("Message", messageSchema);
