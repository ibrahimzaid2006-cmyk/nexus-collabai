import { Schema, model, Types, Document } from "mongoose";

export interface IAIGeneration extends Omit<Document, "model"> {
  _id: Types.ObjectId;
  messageId: Types.ObjectId;
  provider: string;
  model: string;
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
  inputTokens: Number,
  outputTokens: Number,
  latencyMs: { type: Number, required: true },
  status: { type: String, enum: ["success", "error"], required: true },
  createdAt: { type: Date, default: () => new Date() },
});

export const AIGeneration = model<IAIGeneration>("AIGeneration", aiGenerationSchema);
