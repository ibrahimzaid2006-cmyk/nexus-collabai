import { estimateTokenCount } from "./tokenBudget";

export interface IDocumentChunk {
  chunkIndex: number;
  heading?: string;
  pageOrSlide?: number;
  sheetName?: string;
  text: string;
  tokenCount: number;
}

export interface DocumentSource {
  name: string;
  mimeType: string;
  size?: number;
  extractedText?: string;
  chunks?: IDocumentChunk[];
}

const STOP_WORDS = new Set([
  "a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are", "aren't",
  "as", "at", "be", "because", "been", "before", "being", "below", "between", "both", "but", "by",
  "can", "can't", "cannot", "could", "couldn't", "did", "didn't", "do", "does", "doesn't", "doing",
  "don't", "down", "during", "each", "few", "for", "from", "further", "had", "hadn't", "has", "hasn't",
  "have", "haven't", "having", "he", "he'd", "he'll", "he's", "her", "here", "here's", "hers", "herself",
  "him", "himself", "his", "how", "how's", "i", "i'd", "i'll", "i'm", "i've", "if", "in", "into", "is",
  "isn't", "it", "it's", "its", "itself", "let's", "me", "more", "most", "mustn't", "my", "myself",
  "no", "nor", "not", "of", "off", "on", "once", "only", "or", "other", "ought", "our", "ours",
  "ourselves", "out", "over", "own", "same", "shan't", "she", "she'd", "she'll", "she's", "should",
  "shouldn't", "so", "some", "such", "than", "that", "that's", "the", "their", "theirs", "them",
  "themselves", "then", "there", "there's", "these", "they", "they'd", "they'll", "they're", "they've",
  "this", "those", "through", "to", "too", "under", "until", "up", "very", "was", "wasn't", "we",
  "we'd", "we'll", "we're", "we've", "were", "weren't", "what", "what's", "when", "when's", "where",
  "where's", "which", "while", "who", "who's", "whom", "why", "why's", "with", "won't", "would",
  "wouldn't", "you", "you'd", "you'll", "you're", "you've", "your", "yours", "yourself", "yourselves",
  "please", "give", "tell", "explain", "know", "want", "like"
]);

/**
 * Tokenizes text into normalized search terms.
 */
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

/**
 * Splits extracted document text into semantic, structured chunks.
 * Preserves headings, sheet names, slide numbers, and page context.
 */
export function chunkDocument(
  extractedText: string,
  filename: string,
  mimeType: string
): IDocumentChunk[] {
  if (!extractedText || extractedText.trim().length === 0) {
    return [];
  }

  const cleanText = extractedText.trim();
  const chunks: IDocumentChunk[] = [];
  const TARGET_CHUNK_CHARS = 1000;
  const CHUNK_OVERLAP_CHARS = 150;

  // Split into logical blocks based on document structure
  let rawBlocks: Array<{ heading?: string; pageOrSlide?: number; sheetName?: string; text: string }> = [];

  if (mimeType.includes("spreadsheet") || filename.endsWith(".xlsx") || filename.endsWith(".csv") || filename.endsWith(".xls")) {
    // Spreadsheet parsing: divide by sheet sections
    const sheetRegex = /--- Sheet: ([^\n\r]+) ---/g;
    const sheetMatches = Array.from(cleanText.matchAll(sheetRegex));

    if (sheetMatches.length > 0) {
      for (let i = 0; i < sheetMatches.length; i++) {
        const currentMatch = sheetMatches[i];
        const sheetTitle = currentMatch[1].trim();
        const startIdx = currentMatch.index! + currentMatch[0].length;
        const endIdx = i < sheetMatches.length - 1 ? sheetMatches[i + 1].index! : cleanText.length;
        const sheetBody = cleanText.substring(startIdx, endIdx).trim();

        // Split sheet rows into chunks of ~25 rows to retain table headers
        const lines = sheetBody.split("\n").filter((l) => l.trim().length > 0);
        const header = lines[0] || "";
        const rowBatchSize = 25;

        for (let r = 1; r < lines.length; r += rowBatchSize) {
          const batchRows = lines.slice(r, r + rowBatchSize);
          const chunkBody = `${header}\n${batchRows.join("\n")}`.trim();
          rawBlocks.push({
            sheetName: sheetTitle,
            heading: `Sheet: ${sheetTitle} (Rows ${r}-${r + batchRows.length - 1})`,
            text: chunkBody,
          });
        }

        if (lines.length <= 1) {
          rawBlocks.push({ sheetName: sheetTitle, heading: `Sheet: ${sheetTitle}`, text: sheetBody });
        }
      }
    }
  } else if (cleanText.includes("--- Slide ") || cleanText.includes("[Slide ")) {
    // Presentation parsing: divide by slide markers
    const slideRegex = /(?:--- Slide |\[Slide )(\d+)[\]\-:]/g;
    const slideMatches = Array.from(cleanText.matchAll(slideRegex));

    if (slideMatches.length > 0) {
      for (let i = 0; i < slideMatches.length; i++) {
        const slideNum = parseInt(slideMatches[i][1], 10);
        const startIdx = slideMatches[i].index!;
        const endIdx = i < slideMatches.length - 1 ? slideMatches[i + 1].index! : cleanText.length;
        const slideText = cleanText.substring(startIdx, endIdx).trim();
        rawBlocks.push({ pageOrSlide: slideNum, heading: `Slide ${slideNum}`, text: slideText });
      }
    }
  }

  // Default / Word / PDF / Markdown / Code block partitioning
  if (rawBlocks.length === 0) {
    // Look for clear headings or double linebreaks
    const sectionSplits = cleanText.split(/\n\s*(?:(?=#{1,4}\s)|(?=[A-Z0-9\s.:-]{3,40}\n={3,})|(?=\b(?:Chapter|Section|Module)\s+\d+[:.]))/gi);

    for (const sec of sectionSplits) {
      const trimmedSec = sec.trim();
      if (!trimmedSec) continue;

      // Extract section title from first line if it looks like a heading
      const firstLine = trimmedSec.split("\n")[0].trim().replace(/^#{1,4}\s*/, "");
      const isLikelyHeading = firstLine.length < 80 && (firstLine.endsWith(":") || /^[A-Z0-9\s._-]+$/.test(firstLine));
      const sectionHeading = isLikelyHeading ? firstLine : undefined;

      if (trimmedSec.length <= TARGET_CHUNK_CHARS + 200) {
        rawBlocks.push({ heading: sectionHeading, text: trimmedSec });
      } else {
        // Sub-chunk by paragraphs with overlap
        const paragraphs = trimmedSec.split(/\n\n+/);
        let currentChunk = "";

        for (const p of paragraphs) {
          const cleanP = p.trim();
          if (!cleanP) continue;

          if (currentChunk.length + cleanP.length + 2 <= TARGET_CHUNK_CHARS) {
            currentChunk += (currentChunk ? "\n\n" : "") + cleanP;
          } else {
            if (currentChunk) {
              rawBlocks.push({ heading: sectionHeading, text: currentChunk });
              // Create overlap by taking the tail of currentChunk
              const overlap = currentChunk.slice(-CHUNK_OVERLAP_CHARS);
              currentChunk = overlap + "\n\n" + cleanP;
            } else {
              // Paragraph itself is larger than TARGET_CHUNK_CHARS; split by sentences
              const sentences = cleanP.match(/[^.!?]+[.!?]+(\s|$)/g) || [cleanP];
              let subChunk = "";
              for (const s of sentences) {
                if (subChunk.length + s.length <= TARGET_CHUNK_CHARS) {
                  subChunk += s;
                } else {
                  if (subChunk) rawBlocks.push({ heading: sectionHeading, text: subChunk.trim() });
                  subChunk = s;
                }
              }
              if (subChunk) currentChunk = subChunk.trim();
            }
          }
        }
        if (currentChunk) {
          rawBlocks.push({ heading: sectionHeading, text: currentChunk });
        }
      }
    }
  }

  // Fallback if no blocks were produced
  if (rawBlocks.length === 0) {
    let offset = 0;
    while (offset < cleanText.length) {
      const slice = cleanText.substring(offset, offset + TARGET_CHUNK_CHARS);
      rawBlocks.push({ text: slice });
      offset += TARGET_CHUNK_CHARS - CHUNK_OVERLAP_CHARS;
    }
  }

  // Assign sequential indices and compute token counts
  for (let i = 0; i < rawBlocks.length; i++) {
    const block = rawBlocks[i];
    const text = block.text.trim();
    if (!text) continue;
    chunks.push({
      chunkIndex: i,
      heading: block.heading,
      pageOrSlide: block.pageOrSlide,
      sheetName: block.sheetName,
      text,
      tokenCount: estimateTokenCount(text),
    });
  }

  return chunks;
}

/**
 * Evaluates whether a user prompt is asking for a summary/overview of the document.
 */
export function isSummaryRequest(query: string): boolean {
  const q = query.toLowerCase();
  return (
    q.includes("summar") ||
    q.includes("what is inside") ||
    q.includes("explain what is") ||
    q.includes("overview") ||
    q.includes("table of contents") ||
    q.includes("key points") ||
    q.includes("tell me about the document") ||
    q.includes("read the file") ||
    q.includes("brief me") ||
    q.includes("synopsis")
  );
}

/**
 * Checks if the user explicitly indicated they do not need the document in this turn.
 * e.g., "there is no need for you to know my project" or "ignore the document"
 */
export function isDocumentExclusionRequest(query: string): boolean {
  const q = query.toLowerCase();
  return (
    q.includes("no need for you to know my project") ||
    q.includes("ignore the document") ||
    q.includes("ignore the attached") ||
    q.includes("don't use the document") ||
    q.includes("without using the document") ||
    q.includes("forget the report")
  );
}

/**
 * Retrieves the most relevant document chunks for the user's query within a token budget.
 */
export function retrieveRelevantChunks(
  userQuery: string,
  documents: DocumentSource[],
  maxTokensBudget: number
): {
  contextString: string;
  totalTokens: number;
  retrievedChunksCount: number;
} {
  if (!documents || documents.length === 0) {
    return { contextString: "", totalTokens: 0, retrievedChunksCount: 0 };
  }

  // If user explicitly asks to ignore the document for this specific turn,
  // do not spend thousands of tokens injecting document chunks.
  if (isDocumentExclusionRequest(userQuery)) {
    const docNames = documents.map((d) => d.name).join(", ");
    const minimalRef = `[Note: User requested a general response without referencing attached project document(s): ${docNames}]`;
    return {
      contextString: minimalRef,
      totalTokens: estimateTokenCount(minimalRef),
      retrievedChunksCount: 0,
    };
  }

  const queryTerms = tokenize(userQuery);
  const isGlobalSummary = isSummaryRequest(userQuery) || queryTerms.length === 0;

  // Ensure every document has chunks populated
  const allChunksWithDoc: Array<{ doc: DocumentSource; chunk: IDocumentChunk; score: number }> = [];

  for (const doc of documents) {
    let chunks = doc.chunks;
    if (!chunks || chunks.length === 0) {
      if (doc.extractedText) {
        chunks = chunkDocument(doc.extractedText, doc.name, doc.mimeType);
        doc.chunks = chunks; // Cache for subsequent turns
      } else {
        continue;
      }
    }

    const totalDocChunks = chunks.length;

    for (const chunk of chunks) {
      let score = 0;

      if (isGlobalSummary) {
        // In summary mode, give higher priority to initial chunks (intro/abstract),
        // major section heads, and final concluding chunks
        if (chunk.chunkIndex === 0) score += 20; // First chunk / title / abstract
        else if (chunk.chunkIndex === 1) score += 12;
        else if (chunk.chunkIndex === totalDocChunks - 1) score += 10; // Conclusion
        else if (chunk.heading) score += 8; // Named sections
        else score += 2;
      } else {
        // BM25-style keyword matching + phrase proximity scoring
        const chunkLower = chunk.text.toLowerCase();
        const headingLower = (chunk.heading || "").toLowerCase();

        // Exact multi-word query match bonus
        const cleanQuery = userQuery.trim().toLowerCase();
        if (cleanQuery.length > 5 && chunkLower.includes(cleanQuery)) {
          score += 25;
        }

        // Heading relevance bonus
        for (const term of queryTerms) {
          if (headingLower.includes(term)) {
            score += 10;
          }
        }

        // Body terms matching
        let termMatchCount = 0;
        for (const term of queryTerms) {
          const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const occurrences = (chunkLower.match(new RegExp(`\\b${escaped}\\b`, "g")) || []).length;
          if (occurrences > 0) {
            termMatchCount++;
            score += Math.min(occurrences * 2, 6);
          }
        }

        // Boost chunks matching multiple distinct query terms
        if (termMatchCount >= 2) {
          score += termMatchCount * 4;
        }

        // Slight bonus for earlier introductory context
        if (chunk.chunkIndex === 0) {
          score += 1.5;
        }
      }

      allChunksWithDoc.push({ doc, chunk, score });
    }
  }

  if (allChunksWithDoc.length === 0) {
    return { contextString: "", totalTokens: 0, retrievedChunksCount: 0 };
  }

  // Sort by score descending to pick top candidates
  allChunksWithDoc.sort((a, b) => b.score - a.score);

  // If no chunks scored well on specific query, provide the intro chunks as fallback
  if (!isGlobalSummary && allChunksWithDoc[0]?.score <= 2) {
    for (const item of allChunksWithDoc) {
      if (item.chunk.chunkIndex < 2) item.score += 10;
    }
    allChunksWithDoc.sort((a, b) => b.score - a.score);
  }

  // Greedily collect top chunks up to token budget
  const selected: Array<{ doc: DocumentSource; chunk: IDocumentChunk }> = [];
  let currentTokens = 0;

  for (const item of allChunksWithDoc) {
    const chunkTokens = item.chunk.tokenCount || estimateTokenCount(item.chunk.text);
    if (currentTokens + chunkTokens <= maxTokensBudget) {
      selected.push({ doc: item.doc, chunk: item.chunk });
      currentTokens += chunkTokens;
    }
  }

  // Re-sort selected chunks by original document and chunkIndex order
  selected.sort((a, b) => {
    if (a.doc.name !== b.doc.name) return a.doc.name.localeCompare(b.doc.name);
    return a.chunk.chunkIndex - b.chunk.chunkIndex;
  });

  // Format into clear context tags with precise source references
  const formattedSections: string[] = [];
  for (const item of selected) {
    const headingInfo = item.chunk.heading ? ` | Section: ${item.chunk.heading}` : "";
    const pageInfo = item.chunk.pageOrSlide ? ` | Page/Slide: ${item.chunk.pageOrSlide}` : "";
    const sheetInfo = item.chunk.sheetName ? ` | Sheet: ${item.chunk.sheetName}` : "";

    formattedSections.push(
      `[Source: ${item.doc.name}${headingInfo}${sheetInfo}${pageInfo} (Chunk #${item.chunk.chunkIndex + 1})]\n` +
      `${item.chunk.text}`
    );
  }

  const finalContext =
    `<attached_document_context>\n` +
    `[DOCUMENT REFERENCE EXCERPTS - Relevant content retrieved based on current request]\n\n` +
    `${formattedSections.join("\n\n---\n\n")}\n\n` +
    `[END OF RETRIEVED DOCUMENT EXCERPTS]\n` +
    `</attached_document_context>`;

  return {
    contextString: finalContext,
    totalTokens: estimateTokenCount(finalContext),
    retrievedChunksCount: selected.length,
  };
}
