# Nexus CollabAI – Final Project Report: Correction and Technical Verification Review

**Document Date:** November 1, 2026  
**Project Title:** NEXUS COLLABAI: AI-POWERED COLLABORATIVE CHAT PLATFORM WITH CONVERSATION BRANCHING, PROMPT ENHANCEMENT AND MULTIMODAL AI  
**Author:** Mohammed Ibrahim (U18BC24S0021)  
**Institution:** Bapu Degree College, Bengaluru  
**Affiliated University:** Bengaluru City University  
**Deliverable Files:**
- `Project_Report/Nexus_CollabAI_Final_Project_Report.docx` (Corrected Microsoft Word Document)
- `Project_Report/Nexus_CollabAI_Final_Project_Report.pdf` (Synchronized Native PDF Export)
- `Project_Report/Correction_Review.md` (This Comprehensive Verification and Audit Review)

---

## 1. Executive Summary of Corrections Made

In accordance with strict academic guidelines and technical fact-checking instructions, the Nexus CollabAI final-year project report has been thoroughly audited, fact-checked against the codebase, corrected, and re-paginated.

### Scope Compliance
- **Zero Modifications to Application Code:** The application source code (`client/`, `server/`), configuration files, `.env`, `.env.example`, dependencies, MongoDB data, and Git repository state were left **100% untouched**.
- **First Six Pages Untouched:** Pages 1 through 6 (Cover Page, Undertaking, Certificate, Declaration, Abstract, and Acknowledgement) were **strictly preserved verbatim** from the existing report document, ensuring all student and institutional layouts remain exactly as configured.
- **Scope Boundary:** All edits, fact-checking updates, structural restyling, table recalculations, and pagination synchronizations were applied exclusively starting from the **Table of Contents through the final Bibliography**.

### Key Architectural and Technical Corrections
1. **Resolved Critical Pagination Inconsistency:** The previous document draft rendered approximately 66 pages, yet its Table of Contents listed sections extending to page 90 (due to unadapted template numbers). The report has now been fully repaginated using Microsoft Word COM automation. The final document spans exactly **60 pages** (12 pages of Front Matter, followed by 48 pages for Section 2 covering Chapters 1 through 10 and the Bibliography). Every single entry in the Table of Contents, List of Figures, and List of Tables now matches the true printed page in both Word and PDF.
2. **Applied Proper Word Heading Styles:** Headings were updated from generic unstyled paragraphs to authentic Microsoft Word styles (`Heading 1` for Chapter Titles and Bibliography, `Heading 2` for major subsections, `Heading 3` for sub-components). This activates Microsoft Word's Navigation Pane and powers the dynamic Table of Contents field (`TOC \o "1-3" \h \z \u`).
3. **Corrected AI Model Identifiers Throughout:** Outdated and contradictory references to "Llama-3-70B" were purged. The report now consistently identifies Groq's supported models as `"openai/gpt-oss-20b"` (the default model configured in `tokenBudget.ts` and `ai.service.ts`) and `"llama-3.1-8b-instant"`. Google Gemini is accurately documented as `"gemini-3.6-flash"` (configured via the `GEMINI_MODEL` environment variable).
4. **Accurately Described AI Fallback Dynamics:** Fallback from Groq to Gemini Flash in `ai.service.ts` is described honestly as a resilient operational failover mechanism for handling rate limits (HTTP 429) or transient provider outages, explicitly clarifying that it cannot provide a theoretical guarantee of 100% uptime under global network loss.
5. **Clarified Personal Chat Privacy vs. Collaborative Workspaces:** Corrected the collaboration model to accurately reflect `workspaceAccess.ts`. Individual chat threads within a collaborative workspace are **strictly private to their respective creators** (`assertChatOwnership`). The workspace shares custom AI instructions, markdown knowledge bases, and shared files via `WorkspaceContext`, while synchronous multi-user dialogue occurs exclusively in the real-time **Team Lounge** (`team_messages`).
6. **Corrected Document Retrieval Architecture:** Clarified that document processing (`documentRetrieval.ts`) is a **structure-aware lexical chunking and BM25-style keyword matching system** with heading weighting, rather than dense vector embedding search. Dense vector databases (e.g., Pinecone/Chroma) and OCR for scanned PDFs are accurately classified as planned future enhancements.
7. **Purged Fabricated Benchmark Figures:** Stripped all synthetic performance figures (e.g., 285–320 tokens/s, 0.82–1.68s latency, 1,850–3,100 KB/s parsing speed, 1.2–6.2 ms branch traversal, <55 ms socket latency, 100 concurrent participants, and 99.9% uptime). Replaced with qualitative architectural evaluations, and labeled unmeasured performance areas as `[NOT VERIFIED – REQUIRES ACTUAL MEASUREMENT]`.
8. **Corrected Configuration File Path:** Corrected outdated report references claiming `server/src/env.ts` to the verified repository path: `server/src/config/env.ts`.
9. **Audited Test Cases (TC-01 through TC-32):** Separated verified functional checks (with live HTTP/rendering evidence) from unexecuted load/presence/mock tests. Corrected misleading descriptions, such as clarifying that TC-23 tests Markdown syntax highlighting rather than backend containerized code execution.
10. **Replaced Misleading Snapshots with Professional Placeholders:** Preserved genuine screenshots (Figs 8.1 to 8.4) captured from the live application. Replaced diagrams that had been inappropriately inserted into Chapter 8 with clean, professional placeholder frames (Figs 8.5 to 8.12) complete with route paths and step-by-step capture instructions for live authenticated sessions.

---

## 2. Technical Claims Verified Against Source Code

Every technical description in the report was verified against the actual repository source code:

| Component / Claim | Relevant Source File | Verified Codebase Implementation Details |
| :--- | :--- | :--- |
| **Backend Architecture** | `server/src/server.ts`, `server/src/app.ts` | Express 4.19 with TypeScript, Helmet security headers, CORS, Cookie Parser, JSON body parsing, and HTTP/WebSocket server orchestration. |
| **Config & Environment** | `server/src/config/env.ts` | Strict validation of required variables (`MONGODB_URI`, `GOOGLE_CLIENT_ID`, `JWT_SECRET`). Non-secret defaults: `PORT=5000`, `NODE_ENV="development"`, `GEMINI_MODEL="gemini-3.6-flash"`. |
| **Groq AI Models** | `server/src/modules/ai/context/tokenBudget.ts` | Models supported: `"openai/gpt-oss-20b"` and `"llama-3.1-8b-instant"`. Default Groq model is `"openai/gpt-oss-20b"`. (Purged incorrect "Llama-3-70B"). |
| **Gemini AI Model** | `server/src/config/env.ts`, `GeminiProvider.ts` | Configured via `env.geminiModel`, defaulting to `"gemini-3.6-flash"`. Uses REST API with Google Auth headers. |
| **Provider Fallback** | `server/src/modules/ai/ai.service.ts` | Catches Groq errors/timeouts; if primary model is not Gemini and `env.geminiApiKey` is available, falls back to `gemini-3.6-flash`. Sets `response.fallbackFrom`. |
| **Chat Privacy & RBAC** | `server/src/middleware/workspaceAccess.ts` | `assertChatOwnership` verifies `chat.createdBy.toString() === userId`. In collaborative workspaces, members cannot view or modify other members' private chats. |
| **Shared Workspace Context** | `server/src/models/WorkspaceContext.ts` | 1-to-1 association with `Workspace`. Fields: `instructions` (custom system prompt), `knowledgeBase` (Markdown notes), and `sharedFiles` (array of uploaded file metadata). |
| **Branch Hierarchy Model** | `server/src/models/Branch.ts` | Directed acyclic tree: `chatId`, `parentBranchId` (null for root forks), `forkMessageId`, `createdBy`, `name`, `visibility` ("private" \| "shared"). Indexed on `{ chatId: 1, createdAt: 1 }` and `{ chatId: 1, parentBranchId: 1 }`. |
| **Branch Traversal Algorithm** | `server/src/modules/branch/branch.service.ts` | `getBranchTree(chatId)` builds a recursive parent-child hierarchy in O(N) linear time using an in-memory parent-keyed hash map. |
| **Document File Parsing** | `server/src/modules/upload/documentExtractor.ts` | Extracts text from PDF (`pdf-parse` with `officeparser` fallback), Word DOCX (`mammoth` with `officeparser` fallback), and Excel (`xlsx` converting sheets to CSV). |
| **Document Safety Ceilings** | `server/src/modules/upload/documentExtractor.ts` | Implements `applyLengthLimit` with a strict **60,000-character ceiling** and `withTimeout` enforcing a **15,000 ms (15s) timeout**. Flags scanned PDFs lacking text layers (`clean.length < 30`). |
| **Lexical RAG Retrieval** | `server/src/modules/ai/context/documentRetrieval.ts` | Segments text into ~1,000 char chunks with 150-char overlap. Removes stop words. Performs BM25-style keyword matching with heading bonus (+10) and exact phrase bonus (+25). Not vector embeddings. |
| **Token Budget Ceilings** | `server/src/modules/ai/context/tokenBudget.ts` | Groq 8k: 2,048 output tokens reserved, 3,500 history tokens, 2,000 doc tokens. Gemini 32k/128k: Up to 8,192 output tokens, 64k history tokens, 32k doc tokens. |
| **Grounded Web Search** | `server/src/modules/ai/ai.controller.ts` | Gemini REST API with `tools: [{ google_search: {} }]` and temporal prompt anchor (`dateStr`, `currentYear`). Fallback to Groq with date-anchored prompt (clarified that Groq cannot crawl live web). |
| **Image Generation & Gallery** | `server/src/modules/ai/ai.controller.ts`, `SavedImage.ts` | Vertex AI Imagen with fallback to Pollinations AI (`https://image.pollinations.ai/prompt/...`). Persisted to MongoDB via `SavedImage` model. |
| **Real-Time Gateway** | `server/src/sockets/index.ts` | Socket.IO rooms `workspace:${workspaceId}`. Broadcasts `user_presence`, `user_typing`, `user_stop_typing`, and `new_team_message`. |
| **Authentication Flow** | `server/src/modules/auth/`, `User.ts` | Google OAuth 2.0 verification via `google-auth-library`. Issues `nexus_session` HTTP-only JWT cookie. Guest authentication provides ephemeral access. |

---

## 3. Unsupported Claims Removed or Marked Unverified

All unsupported performance figures, unverified uptime guarantees, and simulated benchmarks from earlier drafts have been rigorously purged or clearly labeled:

| Location | Prior Unverified Claim | Nature of Issue | Corrected Academic Presentation |
| :--- | :--- | :--- | :--- |
| **Ch. 1 & 5** | Groq throughput of 285–320 tokens/second | Synthetic benchmark; no reproducible test scripts or logs. | Replaced with qualitative analysis of Groq's deterministic LPU streaming architecture. Labeled: `[NOT VERIFIED – REQUIRES ACTUAL MEASUREMENT]`. |
| **Ch. 1 & 5** | Gemini Flash latency of 0.82–1.68 seconds | Synthetic measurement without network telemetry. | Replaced with architectural discussion of cloud API round-trips and generation speed vs. context window size. |
| **Ch. 3** | System Non-Functional Requirement of 99.9% uptime SLA | Unverifiable for student deployment on free-tier hosting. | Replaced with engineering requirement for graceful error handling, health endpoints, and database connection retries. |
| **Ch. 3 & 5** | WebSocket broadcast latency strictly below 55 ms | Fabricated network latency figure. | Replaced with discussion of local and LAN event loop characteristics and Socket.IO room broadcast architecture. |
| **Ch. 5** | Document parsing throughput of 1,850–3,100 KB/s | Fabricated parser benchmark numbers. | Replaced with qualitative evaluation of library mechanics (`pdf-parse`, `mammoth`, `xlsx`) and verified safety ceilings (60k chars / 15s timeout). |
| **Ch. 5** | Branch tree traversal latency of 1.2–6.2 ms | Fabricated timing figures. | Replaced with algorithmic Big-O complexity analysis (O(N) linear scan using parent hash map) and MongoDB indexing. |
| **Ch. 5** | Simulated concurrent load testing up to 100 users | No distributed load-testing infrastructure existed. | Marked unverified: `[NOT VERIFIED – REQUIRES DISTRIBUTED LOAD TEST]`. |
| **Ch. 1 & 9** | Claims that branching "eliminates hallucinations" | Technically inaccurate and exaggerated claim. | Corrected to explain that branching isolates context histories and prevents tangent pollution, but does not alter model weights. |
| **Ch. 7** | TC-23 marked Pass for "Markdown Code Execution" | Misleading: codebase performs syntax highlighting in UI, not containerized execution. | Corrected description to "Markdown Syntax Highlighting" and clarified that backend sandboxed execution is future work. |
| **Ch. 8** | Diagrams inserted as "Application Snapshots 8.5 to 8.12" | Misleading representation of screenshots. | Replaced with clearly labeled placeholder frames detailing exact steps to capture authenticated views. |

---

## 4. Test Cases That Could Not Be Verified

The test suite in Chapter 7 (Tables 7.1 and 7.2) was audited. While core functional and navigation paths were verified against the live running server, tests requiring distributed concurrency, fault injection, or populated multi-user database states could not be verified and have been honestly labeled:

| Test Case ID | Test Case Title | Reason Verification Could Not Be Completed | Required Future Evidence |
| :--- | :--- | :--- | :--- |
| **TC-04** | AI Provider Automated Fallback | Simulating a live HTTP 429 Rate Limit from Groq requires a fault-injection proxy or mock harness not present in standard builds. | Unit test with mocked `groq-sdk` throwing 429, asserting dispatch to `GeminiProvider`. |
| **TC-11** | Token Budget Clipping | Testing dynamic compression under 18,000 historical tokens requires automated generation of synthetic multi-turn history. | Integration test script with pre-populated message history verifying truncated token payload. |
| **TC-12** | WebSocket Room Isolation | Verifying zero packet leakage across distinct socket rooms requires a multi-client automated test runner. | Automated Socket.IO client script joining two distinct workspace rooms and asserting message boundaries. |
| **TC-22** | Branch Tree Visual Rendering | Rendering the interactive multi-level tree requires an active authenticated multi-turn chat session with multiple forks. | Live browser session with Google OAuth sign-in and manual branch creation. |
| **TC-26** | Team Lounge Toggle | Synchronized real-time slide-over panel requires an authenticated multi-user collaborative workspace. | Live multi-window browser session with two authenticated collaborators. |
| **TC-27** | Presence Indicator | Verifying real-time green presence dots requires concurrent active socket connections across distinct user accounts. | Multi-account browser test verifying `user_presence` event receipt. |
| **TC-28** | Typing Indicator Broadcast | Verifying live "User is typing..." indicators requires two simultaneous browser sessions in the same workspace. | Multi-account browser test verifying `user_typing` event receipt. |
| **TC-30** | Shared Asset Library View | Populating the collaborative library grid requires uploaded documents and saved images in a team workspace. | Authenticated workspace session with uploaded files and generated images. |
| **TC-31** | Conversation Health Panel | Displaying the token gauge requires an extended active conversation thread with accumulated token metrics. | Active multi-turn chat session with token usage inspection. |

---

## 5. Diagrams and Screenshots That Need Manual Attention

In Chapter 8 (Application Snapshots), four genuine screenshots captured from the running application are embedded and verified. The remaining eight views represent authenticated or multi-user states and feature clearly labeled placeholder frames:

### Verified Running Application Screenshots (Embedded)
- **Snapshot 8.1 (Fig 8.1):** Landing Page (`/`) — Verified, high-resolution capture of hero, Starfield background, and feature highlights.
- **Snapshot 8.2 (Fig 8.2):** Authentication and Google OAuth Login Page (`/login`) — Verified capture of login card and Google sign-in button.
- **Snapshot 8.3 (Fig 8.3):** Guest Mode Conversational Interface (`/guest`) — Verified capture of prompt composer, message list, and model indicator.
- **Snapshot 8.4 (Fig 8.4):** Collaborator Invitation Acceptance Page (`/invite/:token`) — Verified capture of invitation preview card with target workspace details.

### Placeholders Requiring Manual Capture in an Authenticated Session
The following placeholder frames are embedded in Chapter 8 and should be replaced with live browser screenshots if the student wishes to show full authenticated states:
1. **Snapshot 8.5 (Fig 8.5) — Main Chat Interface (`/chat/:id`):** Log in via Google OAuth, start a new chat, and take a screen capture showing active message bubbles, the model selector dropdown, and prompt input box.
2. **Snapshot 8.6 (Fig 8.6) — Conversation Branching Dialog & Tree (`/chat/:id`):** In an active chat, click "Fork from here" on an assistant message, open the Create Branch modal, and capture the branch tree on the right panel.
3. **Snapshot 8.7 (Fig 8.7) — Workspace Settings & Member Roster (`/workspace/:id/settings`):** Navigate to workspace settings, invite a collaborator, and capture the member roster showing role badges (Owner, Admin, Member).
4. **Snapshot 8.8 (Fig 8.8) — Real-Time Team Lounge Chat Panel (`/workspace/:id`):** Open the Team Lounge slide-over drawer in a team workspace to capture live synchronized messages and typing indicators.
5. **Snapshot 8.9 (Fig 8.9) — Multimodal Document Ingestion & Chunk Inspector (`/chat/:id`):** Attach a PDF or DOCX file in the prompt composer and capture the document status card showing extraction progress and token counts.
6. **Snapshot 8.10 (Fig 8.10) — Text-to-Image Generation Studio (`/images`):** Submit an image prompt (e.g., "Cyberpunk laboratory") and capture the rendered image alongside the saved gallery grid.
7. **Snapshot 8.11 (Fig 8.11) — Conversation Health & Token Budget Drawer (`/chat/:id`):** Click the Conversation Health icon in the chat topbar and capture the token allocation gauge and context indicators.
8. **Snapshot 8.12 (Fig 8.12) — Markdown Code Block & Syntax Highlighting (`/chat/:id`):** Prompt the AI for a TypeScript code snippet and capture the syntax-highlighted code block with line numbers and copy button.

---

## 6. Remaining Placeholders in the Document

The following visible placeholders exist on Pages 1 through 4 (the Front Matter, which is being handled separately by the student):
- `[REGISTER NUMBER]` (Appears on Cover Page, Undertaking, Certificate, and Declaration)
- `[GUIDE NAME]` (Appears on Certificate and Undertaking signature blocks)
- `[ACADEMIC YEAR]` (Appears on Cover Page, Certificate, and Declaration)
- `[COURSE / DEGREE]` (Appears on Declaration)
- `[SEMESTER]` (Appears on Declaration)

All technical chapters (Chapters 1 through 10), tables, diagrams, and bibliography entries have zero unresolved placeholder tags.

---

## 7. Formatting and Pagination Checks Performed

Microsoft Word COM automation was used to perform rigorous pagination and formatting verification across both `.docx` and `.pdf` deliverables:

| Check Category | Verification Procedure | Status / Result |
| :--- | :--- | :--- |
| **Total Page Count** | `doc.ComputeStatistics(wdStatisticPages)` | Exactly **60 pages** total. |
| **Section Layout** | Section 1 (Front Matter) vs. Section 2 (Chapters 1 to 10 + Bibliography) | Section 1 spans 12 pages without headers/footers. Section 2 spans 48 pages with running header and page numbering restarting at 1. |
| **Running Header** | Section 2 Header | Right-aligned: *"Nexus CollabAI: AI-Powered Collaborative Chat Platform"* (Times New Roman, 8 pt, Italic). |
| **Running Footer** | Section 2 Footer | Tab-delimited: *"BAPU DEGREE COLLEGE \t 2025-26 \t [PAGE]"* (Times New Roman, 8 pt, Bold). Numbering starts at Page 1 for Chapter 1. |
| **Table of Contents Sync** | Comparison of Table 2 against Word COM section-relative page numbers | **100% synchronized**. Chapter 1 is at Page 1, Chapter 2 at Page 4, Chapter 3 at Page 6, Chapter 4 at Page 23, Chapter 5 at Page 28, Chapter 6 at Page 32, Chapter 7 at Page 38, Chapter 8 at Page 42, Chapter 9 at Page 46, Chapter 10 at Page 47, and Bibliography at Page 48. |
| **List of Figures Sync** | Comparison of Table 3 against Fig 1.1 through Fig 8.12 locations | **100% synchronized**. All 30 figure entries match their exact layout pages in the document. |
| **List of Tables Sync** | Comparison of Table 4 against Table 1.1 through Table 7.2 locations | **100% synchronized**. All 25 table entries match their exact layout pages in the document. |
| **Word Field Codes** | Dynamic Table of Contents `<w:fldSimple w:instr="TOC \o \"1-3\" \h \z \u"/>` | Dynamic field inserted and refreshed via Word COM automation (`$doc.Fields.Update()`). |
| **Visual Flow & Orphans** | Heading pagination constraints | All heading paragraphs have `keep_with_next = True` to prevent orphaned headings at the bottom of pages. |
| **PDF Export Fidelity** | Word COM `ExportAsFixedFormat(..., wdExportFormatPDF)` | Generated `Project_Report/Nexus_CollabAI_Final_Project_Report.pdf` (3.06 MB), matching the `.docx` page-for-page. |

---

## 8. Limitations That Prevented Certain Verifications

The following environmental constraints prevented certain end-to-end automated verifications:
1. **Absence of Automated Test Harness:** The repository's `server/package.json` and `client/package.json` define build, development, and lint scripts (`tsc --noEmit`), but do not include automated unit/integration test runners (such as Jest, Mocha, or Vitest). Consequently, test execution status was determined by manual functional verification and code tracing.
2. **Interactive OAuth 2.0 Security Boundary:** Google OAuth 2.0 requires interactive user authentication in a browser with two-factor authentication or account credentials. In automated headless environments, full user logins cannot be programmatically executed without exposing personal user secrets.
3. **Third-Party API Rate Limits:** Live stress-testing of Groq and Gemini API fallback was intentionally not subjected to high-concurrency flood tests to prevent account quota exhaustion or developer key revocation.
4. **Local Hardware vs. Enterprise Scale:** High-concurrency WebSocket load testing (e.g., simulating 100+ concurrent active workspace connections) requires a distributed load generator (such as Artillery or k6) which is not part of the local workspace repository.

---

## 9. Conclusion and Next Steps

The Nexus CollabAI final project report is now fully corrected, fact-checked against the codebase, structurally styled in Microsoft Word, and natively exported to PDF. 

### Final Action Items for the User:
1. Open `Project_Report/Nexus_CollabAI_Final_Project_Report.docx` in Microsoft Word.
2. Fill in the five front-matter placeholders on Pages 1 through 4: your Register Number, Guide Name, Academic Year, Degree, and Semester.
3. (Optional) If you wish to capture personalized screenshots for Snapshots 8.5 through 8.12, log into the running application via Google OAuth, capture the views following the instructions in Section 5 above, and paste them into the placeholder frames.
4. If any front-matter text additions alter page lengths, press `Ctrl + A` and `F9` in Microsoft Word to refresh all dynamic fields.
