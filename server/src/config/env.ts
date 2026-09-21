import dotenv from "dotenv";

dotenv.config();

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;

  if (value === undefined || value.trim() === "") {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",

  port: Number(process.env.PORT ?? 5000),

  mongoUri: required("MONGODB_URI"),

  googleClientId: required("GOOGLE_CLIENT_ID"),

  jwtSecret: required("JWT_SECRET"),

  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",

  geminiApiKey: process.env.GEMINI_API_KEY ?? "",

  // Current model configured for this project
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-2.0-flash",

  groqApiKey: process.env.GROQ_API_KEY ?? "",

  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME ?? "",
    apiKey: process.env.CLOUDINARY_API_KEY ?? "",
    apiSecret: process.env.CLOUDINARY_API_SECRET ?? "",
  },

  clientUrl: process.env.CLIENT_URL ?? "http://localhost:5173",

  isProd: process.env.NODE_ENV === "production",
};