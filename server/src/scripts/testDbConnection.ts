import { connectDatabase } from "../config/db";
import { env } from "../config/env";
import mongoose from "mongoose";

async function testDb() {
  console.log("Testing database connection...");
  console.log(`Target port: ${env.port}, Node env: ${env.nodeEnv}`);
  await connectDatabase();
  console.log("Database connected successfully! State:", mongoose.connection.readyState);
  await mongoose.disconnect();
  console.log("Database disconnected cleanly.");
}

testDb().catch((err) => {
  console.error("Database connection failed:", err.message);
  process.exit(1);
});
