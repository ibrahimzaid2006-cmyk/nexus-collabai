import { Schema, model, Types, Document } from "mongoose";

export type WorkspaceType = "personal" | "collaborative";

export interface IWorkspace extends Document {
  _id: Types.ObjectId;
  name: string;
  ownerId: Types.ObjectId;
  type: WorkspaceType;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

const workspaceSchema = new Schema<IWorkspace>(
  {
    name: { type: String, required: true, trim: true },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: ["personal", "collaborative"], required: true, default: "collaborative" },
    description: { type: String, default: "", maxlength: 500 },
  },
  { timestamps: true }
);

export const Workspace = model<IWorkspace>("Workspace", workspaceSchema);
