import { Schema, model, Types, Document } from "mongoose";

export interface ISharedFile {
  url: string;
  publicId: string;
  fileName: string;
  mimeType: string;
  size: number;
  uploadedBy: Types.ObjectId;
  uploadedAt: Date;
}

export interface IWorkspaceContext extends Document {
  _id: Types.ObjectId;
  workspaceId: Types.ObjectId;
  instructions: string;        // custom AI instructions
  knowledgeBase: string;       // shared notes/docs markdown
  sharedFiles: ISharedFile[];
  updatedAt: Date;
}

const sharedFileSchema = new Schema<ISharedFile>({
  url: { type: String, required: true },
  publicId: { type: String, required: true },
  fileName: { type: String, required: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  uploadedAt: { type: Date, default: () => new Date() },
});

const workspaceContextSchema = new Schema<IWorkspaceContext>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, unique: true, index: true },
    instructions: { type: String, default: "" },
    knowledgeBase: { type: String, default: "" },
    sharedFiles: [sharedFileSchema],
  },
  { timestamps: true }
);

export const WorkspaceContext = model<IWorkspaceContext>("WorkspaceContext", workspaceContextSchema);
