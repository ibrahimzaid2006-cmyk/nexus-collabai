import { Schema, model, Types, Document } from "mongoose";

export interface IAIGeneration extends Omit<Document, "model"> {
  _id: Types.ObjectId;
  messageId: Types.ObjectId;
  provider: string;
  model: string;
  fallbackFrom?: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs: number;
  status: "success" | "error";
  createdAt: Date;
}

const aiGenerationSchema = new Schema<IAIGeneration>({
  messageId: { type: Schema.Types.ObjectId, ref: "Message", required: true },
  provider: { type: String, required: true },
  model: { type: String, required: true },
  fallbackFrom: String,
  inputTokens: Number,
  outputTokens: Number,
  latencyMs: { type: Number, required: true },
  status: { type: String, enum: ["success", "error"], required: true },
  createdAt: { type: Date, default: () => new Date() },
});

aiGenerationSchema.index({ messageId: 1 });
aiGenerationSchema.index({ createdAt: -1 });

export const AIGeneration = model<IAIGeneration>("AIGeneration", aiGenerationSchema);
