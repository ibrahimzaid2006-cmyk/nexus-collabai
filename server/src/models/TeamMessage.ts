import { Schema, model, Types, Document } from "mongoose";

export interface ITeamMessageAttachment {
  url: string;
  publicId: string;
  mimeType: string;
  size: number;
  name?: string;
  extractedText?: string;
  status?: string;
}

export interface ITeamAIMetadata {
  provider?: string;
  model?: string;
  tokensUsed?: number;
  latency?: number;
}

export interface ITeamMessage extends Document {
  _id: Types.ObjectId;
  workspaceId: Types.ObjectId;
  senderId: Types.ObjectId | null;
  role: "user" | "assistant";
  content: string;
  isAiResponse: boolean;
  attachments?: ITeamMessageAttachment[];
  aiMetadata?: ITeamAIMetadata;
  createdAt: Date;
  updatedAt: Date;
}

const teamMessageSchema = new Schema<ITeamMessage>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    senderId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    role: { type: String, enum: ["user", "assistant"], required: true, default: "user" },
    content: { type: String, required: true, maxlength: 8000 },
    isAiResponse: { type: Boolean, default: false },
    attachments: [
      {
        url: { type: String, required: true },
        publicId: { type: String, required: true },
        mimeType: { type: String, required: true },
        size: { type: Number, required: true },
        name: { type: String, default: "" },
        extractedText: { type: String, default: "" },
        status: { type: String, default: "processed" },
      },
    ],
    aiMetadata: {
      provider: String,
      model: String,
      tokensUsed: Number,
      latency: Number,
    },
    createdAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true }
);

teamMessageSchema.index({ workspaceId: 1, createdAt: -1 });
teamMessageSchema.index({ workspaceId: 1, createdAt: 1 });

export const TeamMessage = model<ITeamMessage>("TeamMessage", teamMessageSchema);

