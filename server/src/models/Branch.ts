import { Schema, model, Types, Document } from "mongoose";

export type BranchVisibility = "private" | "shared";

export interface IBranch extends Document {
  _id: Types.ObjectId;
  chatId: Types.ObjectId;
  parentBranchId: Types.ObjectId | null;
  forkMessageId: Types.ObjectId;
  createdBy: Types.ObjectId;
  name: string;
  description?: string;
  visibility: BranchVisibility;
  createdAt: Date;
}

const branchSchema = new Schema<IBranch>({
  chatId: { type: Schema.Types.ObjectId, ref: "Chat", required: true, index: true },
  parentBranchId: { type: Schema.Types.ObjectId, ref: "Branch", default: null, index: true },
  forkMessageId: { type: Schema.Types.ObjectId, ref: "Message", required: true },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, default: "", trim: true, maxlength: 500 },
  visibility: { type: String, enum: ["private", "shared"], default: "private" },
  createdAt: { type: Date, default: () => new Date() },
});

branchSchema.index({ chatId: 1, createdAt: 1 });
branchSchema.index({ chatId: 1, parentBranchId: 1 });

export const Branch = model<IBranch>("Branch", branchSchema);
