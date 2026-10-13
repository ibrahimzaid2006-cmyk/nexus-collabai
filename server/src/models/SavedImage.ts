import { Schema, model, Types, Document } from "mongoose";

export interface ISavedImage extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  workspaceId: Types.ObjectId | null;
  title: string;
  prompt: string;
  url: string;
  publicId?: string;
  format?: string;
  dimensions?: {
    width: number;
    height: number;
  };
  size?: number;
  source: "generator" | "chat" | "upload";
  createdAt: Date;
  updatedAt: Date;
}

const savedImageSchema = new Schema<ISavedImage>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", default: null, index: true },
    title: { type: String, required: true, trim: true },
    prompt: { type: String, required: true, trim: true },
    url: { type: String, required: true },
    publicId: { type: String, default: null },
    format: { type: String, default: "png" },
    dimensions: {
      width: { type: Number, default: 768 },
      height: { type: Number, default: 768 },
    },
    size: { type: Number, default: 0 },
    source: {
      type: String,
      enum: ["generator", "chat", "upload"],
      default: "generator",
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for fast sorting and retrieval
savedImageSchema.index({ userId: 1, createdAt: -1 });
savedImageSchema.index({ workspaceId: 1, createdAt: -1 });
savedImageSchema.index({ userId: 1, url: 1 });

export const SavedImage = model<ISavedImage>("SavedImage", savedImageSchema);

