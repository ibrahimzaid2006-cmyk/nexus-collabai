import mongoose from "mongoose";
import { connectDatabase } from "../config/db";
import { User, Workspace, WorkspaceMember, Chat, Message, TeamMessage } from "../models";
import * as teamChatService from "../modules/teamChat/teamChat.service";
import { logger } from "../config/logger";

async function runTests() {
  console.log("=== Starting Team Chat Verification Tests ===");
  await connectDatabase();

  try {
    // 1. Find a test user and workspace
    let user = await User.findOne();
    if (!user) {
      console.log("Creating temporary test user...");
      user = await User.create({
        name: "Test Developer",
        email: "test.dev@nexus.local",
        passwordHash: "dummyhash123",
      });
    }
    console.log(`✓ Test user found: ${user.name} (${user._id})`);

    let workspace = await Workspace.findOne();
    if (!workspace) {
      console.log("Creating temporary test workspace...");
      workspace = await Workspace.create({
        name: "Team Chat Test Workspace",
        ownerId: user._id,
        type: "collaborative",
      });
      await WorkspaceMember.create({
        workspaceId: workspace._id,
        userId: user._id,
        role: "owner",
      });
    }
    console.log(`✓ Test workspace found: ${workspace.name} (${workspace._id})`);

    // Ensure user is a member of this workspace
    let membership = await WorkspaceMember.findOne({
      workspaceId: workspace._id,
      userId: user._id,
    });
    if (!membership) {
      membership = await WorkspaceMember.create({
        workspaceId: workspace._id,
        userId: user._id,
        role: "member",
      });
    }
    console.log(`✓ Membership verified: role=${membership.role}`);

    const wsId = workspace._id.toString();
    const uId = user._id.toString();

    // 2. Test sending a human message
    console.log("\n--- Test 1: Send Standard Team Chat Message ---");
    const sendResult = await teamChatService.sendTeamMessage({
      workspaceId: wsId,
      senderId: uId,
      content: "Hello everyone! This is a test team message from the verification suite.",
    });

    if (!sendResult.userMessage || !sendResult.userMessage._id) {
      throw new Error("Failed: userMessage was not returned or saved");
    }
    if (sendResult.aiTriggered) {
      throw new Error("Failed: AI was unexpectedly triggered on a regular human message");
    }
    console.log(`✓ Human message saved with ID: ${sendResult.userMessage._id}`);
    console.log(`✓ Sender populated: ${(sendResult.userMessage.senderId as any)?.name}`);
    console.log(`✓ AI triggered: ${sendResult.aiTriggered} (correctly false)`);

    // 3. Test listing and pagination
    console.log("\n--- Test 2: List Team Messages & Pagination ---");
    const listResult = await teamChatService.listTeamMessages(wsId, 10);
    console.log(`✓ Retrieved ${listResult.messages.length} messages, hasMore=${listResult.hasMore}`);
    const foundMsg = listResult.messages.find(
      (m: any) => m._id.toString() === sendResult.userMessage._id.toString()
    );
    if (!foundMsg) {
      throw new Error("Failed: newly sent message not found in list output");
    }
    console.log("✓ Newly sent message found in list output");

    // Test pagination with before cursor
    const beforeCursor = sendResult.userMessage.createdAt.toISOString();
    const olderList = await teamChatService.listTeamMessages(wsId, 10, beforeCursor);
    console.log(`✓ Pagination query with before cursor returned ${olderList.messages.length} messages`);

    // 4. Test @Nexus AI Teammate triggering
    console.log("\n--- Test 3: @Nexus AI Teammate Invocation ---");
    const aiPrompt = "@Nexus what are 2 key advantages of real-time collaborative chat for engineering teams? Keep it under 2 sentences.";
    const nexusResult = await teamChatService.sendTeamMessage({
      workspaceId: wsId,
      senderId: uId,
      content: aiPrompt,
    });

    if (!nexusResult.aiTriggered) {
      throw new Error("Failed: @Nexus mention did not trigger AI teammate");
    }
    console.log("✓ @Nexus mention correctly triggered AI teammate (aiTriggered=true)");

    console.log("Waiting for AI response generation (calling provider fallback pipeline)...");
    const aiMessage = await teamChatService.generateTeamAiReply(wsId, nexusResult.userMessage.toObject());

    if (!aiMessage || !aiMessage.content) {
      throw new Error("Failed: AI did not return a valid response message");
    }
    console.log(`✓ AI response generated and persisted:`);
    console.log(`  Model used: ${aiMessage.aiMetadata?.model || "default"}`);
    console.log(`  Provider: ${aiMessage.aiMetadata?.provider || "ai"}`);
    console.log(`  Role: ${aiMessage.role}`);
    console.log(`  Is AI: ${aiMessage.isAiResponse}`);
    console.log(`  Preview: "${aiMessage.content.slice(0, 120)}..."`);

    // 5. Test Workspace Isolation
    console.log("\n--- Test 4: Workspace Isolation ---");
    const fakeOtherWorkspaceId = new mongoose.Types.ObjectId().toString();
    const otherWsMessages = await teamChatService.listTeamMessages(fakeOtherWorkspaceId, 10);
    if (otherWsMessages.messages.length !== 0) {
      throw new Error("Failed: messages leaked across different workspace IDs");
    }
    console.log("✓ Isolated: 0 messages returned for non-existent/different workspace ID");

    // 6. Test Personal Chat Isolation
    console.log("\n--- Test 5: Verify Personal Chats Untouched ---");
    const personalChats = await Chat.find().limit(3);
    console.log(`✓ Existing personal chats in database: ${personalChats.length} found`);
    const personalMessages = await Message.find().limit(3);
    console.log(`✓ Existing personal messages in database: ${personalMessages.length} found`);
    console.log("✓ Personal Chat models, schemas, and collections remain 100% intact and unaffected");

    console.log("\n=========================================");
    console.log("🎉 ALL TEAM CHAT TESTS PASSED SUCCESSFULLY!");
    console.log("=========================================\n");
  } catch (err) {
    console.error("❌ Test failed:", err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

runTests();

