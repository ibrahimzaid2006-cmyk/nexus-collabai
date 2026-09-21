import { Schema, model, Types, Document } from "mongoose";

export interface IUser extends Document {
  _id: Types.ObjectId;
  googleId: string;
  name: string;
  email: string;
  profileImage?: string;
  bio?: string;
  preferences: {
    theme: "dark" | "light" | "system";
    notifications: { email: boolean; inApp: boolean };
    language: string;
    defaultModel: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    googleId: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    profileImage: { type: String },
    bio: { type: String, default: "", maxlength: 300 },
    preferences: {
      theme: { type: String, enum: ["dark", "light", "system"], default: "dark" },
      notifications: {
        email: { type: Boolean, default: true },
        inApp: { type: Boolean, default: true },
      },
      language: { type: String, default: "en" },
      defaultModel: { type: String, default: "gemini-2.0-flash" },
    },
  },
  { timestamps: true }
);

export const User = model<IUser>("User", userSchema);
