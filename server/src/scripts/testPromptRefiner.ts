import { enhancePrompt } from "../modules/prompt/prompt.service";
import { env } from "../config/env";

async function runPromptRefinerTests() {
  console.log("==================================================");
  console.log("   NEXUS COLLABAI PROMPT REFINER VERIFICATION     ");
  console.log("==================================================\n");

  let allPassed = true;

  function verifyEnding(result: string, testName: string) {
    const trimmed = result.trim();
    const len = trimmed.length;
    const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
    
    // Check if it ends with a punctuation mark or closing character
    const lastChar = trimmed.slice(-1);
    const validEndings = [".", "!", "?", "\"", "```", ")", "]", ">", ":"];
    const endsWell = validEndings.includes(lastChar) || /[a-zA-Z0-9]$/.test(lastChar);
    
    // Check for abrupt truncation signs
    const endsWithCutoff = /(?:and|or|but|with|the|in|at|to|for|such as|-)$/i.test(trimmed);

    console.log(`[${testName}] Result Statistics:`);
    console.log(`   - Word Count: ${wordCount}`);
    console.log(`   - Character Count: ${len}`);
    console.log(`   - Ends cleanly: ${endsWell && !endsWithCutoff}`);
    console.log(`   - Preview start: "${trimmed.slice(0, 90).replace(/\n/g, " ")}..."`);
    console.log(`   - Preview end: "...${trimmed.slice(-90).replace(/\n/g, " ")}"`);

    if (endsWithCutoff || len < 20) {
      console.error(`❌ FAILED: ${testName} appears truncated or too short!`);
      allPassed = false;
    } else {
      console.log(`✅ PASSED: ${testName} completed with full ending.\n`);
    }
  }

  // TEST 1: Short, simple prompt
  console.log("--- TEST 1: Short, simple prompt ---");
  const shortPrompt = "Build a todo app in React";
  console.log(`Input: "${shortPrompt}"`);
  try {
    const res1 = await enhancePrompt(shortPrompt);
    verifyEnding(res1, "TEST 1 (Short Prompt)");
  } catch (err: any) {
    console.error("❌ TEST 1 Failed with error:", err.message);
    allPassed = false;
  }

  // TEST 2: Long, detailed prompt
  console.log("--- TEST 2: Long, detailed prompt ---");
  const longPrompt =
    "Design a scalable, production-grade microservices architecture for an e-commerce platform. " +
    "The system must handle high traffic events such as Black Friday with up to 100,000 concurrent active users. " +
    "Include dedicated services for User Authentication (JWT + OAuth2), Product Catalog (MongoDB + Redis caching), " +
    "Order Processing (Event-driven with Kafka and transactional outbox pattern), Payment Gateway integration " +
    "(Stripe and PayPal with webhook idempotency), and Inventory Management with distributed locking to prevent overselling. " +
    "Describe database indexing, schema design, API gateway routing with rate limiting, containerization with Kubernetes, " +
    "observability with Prometheus and Grafana, and CI/CD pipelines with zero-downtime blue-green deployments.";
  console.log(`Input length: ${longPrompt.length} characters`);
  try {
    const res2 = await enhancePrompt(longPrompt);
    verifyEnding(res2, "TEST 2 (Long Prompt)");
  } catch (err: any) {
    console.error("❌ TEST 2 Failed with error:", err.message);
    allPassed = false;
  }

  // TEST 3: Prompt containing multiple requirements and bullet points
  console.log("--- TEST 3: Multi-requirement bulleted prompt ---");
  const bulletPrompt =
    "Create an enterprise real-time collaboration whiteboard application with the following requirements:\n" +
    "- Canvas rendering using HTML5 Canvas or WebGL with 60 FPS performance\n" +
    "- Real-time multi-user cursor tracking and shape synchronization using WebSockets or WebRTC\n" +
    "- Conflict-free Replicated Data Types (CRDT) like Yjs or Automerge for concurrent shape editing\n" +
    "- Infinite canvas with pan, zoom (10% to 500%), and minimap preview\n" +
    "- Undo / Redo history stack with branching undo trees\n" +
    "- Export to high-resolution PNG, SVG, and vectorized PDF\n" +
    "- Role-based access control with Viewer, Editor, and Admin permissions\n" +
    "- End-to-end encryption for private workspace boards";
  console.log(`Input: 8 bullet points (${bulletPrompt.length} chars)`);
  try {
    const res3 = await enhancePrompt(bulletPrompt);
    verifyEnding(res3, "TEST 3 (Bulleted Prompt)");
  } catch (err: any) {
    console.error("❌ TEST 3 Failed with error:", err.message);
    allPassed = false;
  }

  // TEST 4: Repeated refinement requests
  console.log("--- TEST 4: Repeated refinement requests ---");
  try {
    const p1 = "Write a Python script to scrape stock prices and send Telegram alerts";
    const p2 = "Explain how PostgreSQL MVCC handles write-write conflicts";
    console.log("Executing consecutive requests...");
    const r1 = await enhancePrompt(p1);
    verifyEnding(r1, "TEST 4 (Request A)");
    const r2 = await enhancePrompt(p2);
    verifyEnding(r2, "TEST 4 (Request B)");
  } catch (err: any) {
    console.error("❌ TEST 4 Failed with error:", err.message);
    allPassed = false;
  }

  // TEST 5: Provider specific testing (Gemini and Groq)
  console.log("--- TEST 5: Supported Provider Verification ---");
  if (env.geminiApiKey) {
    console.log("Testing with Gemini Provider...");
    try {
      const gRes = await enhancePrompt("Develop an automated testing suite using Playwright and Vitest", {
        provider: "gemini",
      });
      verifyEnding(gRes, "TEST 5 (Gemini Provider)");
    } catch (err: any) {
      console.error("❌ Gemini provider test failed:", err.message);
      allPassed = false;
    }
  }

  if (env.groqApiKey) {
    console.log("Testing with Groq Provider...");
    try {
      const qRes = await enhancePrompt("Develop an automated testing suite using Playwright and Vitest", {
        provider: "groq",
      });
      verifyEnding(qRes, "TEST 5 (Groq Provider)");
    } catch (err: any) {
      console.error("❌ Groq provider test failed:", err.message);
      allPassed = false;
    }
  } else {
    console.log("Note: Groq API key is not configured in environment, skipped Groq live call.");
  }

  console.log("==================================================");
  if (allPassed) {
    console.log("🎉 ALL PROMPT REFINER VERIFICATION TESTS PASSED!");
  } else {
    console.log("⚠️ SOME TESTS FAILED. Inspect output above.");
  }
  console.log("==================================================");

  process.exit(allPassed ? 0 : 1);
}

runPromptRefinerTests().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});

