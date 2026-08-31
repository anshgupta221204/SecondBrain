import { GoogleGenerativeAI } from '@google/generative-ai';
import searchService from './search.service.js';

class RAGService {
  constructor() {
    this.modelName = 'gemini-3.5-flash';
    // Tuned top match threshold based on empirical vector similarity scores (25%)
    this.topMatchThreshold = 0.25;
    this.minChunkThreshold = 0.15;
  }

  /**
   * Perform RAG question-answering with semantic chunk retrieval and Gemini grounding
   * @param {number} userId Authenticated user ID
   * @param {string} question User question string
   */
  async generateRAGResponse(userId, question) {
    if (!question || typeof question !== 'string' || question.trim().length === 0) {
      const error = new Error('Question string is required.');
      error.statusCode = 400;
      throw error;
    }

    const cleanQuestion = question.trim();

    // 1. Retrieve relevant personal document chunks via Semantic Search (User Isolation)
    const searchResults = await searchService.semanticSearch(userId, cleanQuestion, 4);
    const rawChunks = searchResults.results || [];

    // 2. Reject genuinely unrelated queries whose top match is weak (< 25% similarity)
    const topMatch = rawChunks[0];
    if (!topMatch || typeof topMatch.similarityScore !== 'number' || topMatch.similarityScore < this.topMatchThreshold) {
      return {
        question: cleanQuestion,
        answer: "I couldn't find sufficient information in your uploaded documents to answer this question.",
        sources: [],
      };
    }

    // 3. Keep relevant chunks meeting the minimum chunk threshold (>= 15% similarity)
    const relevantChunks = rawChunks.filter(
      (chunk) => typeof chunk.similarityScore === 'number' && chunk.similarityScore >= this.minChunkThreshold
    );

    if (relevantChunks.length === 0) {
      return {
        question: cleanQuestion,
        answer: "I couldn't find sufficient information in your uploaded documents to answer this question.",
        sources: [],
      };
    }

    // 4. Format source citations & context for sufficiently relevant chunks
    const sources = relevantChunks.map((res) => ({
      documentId: res.document?.id,
      documentTitle: res.document?.title || 'Document',
      chunkIndex: res.chunkIndex,
      pageNumber: res.pageNumber,
      similarityScore: res.similarityScore,
      contentSnippet: res.content.length > 200 ? res.content.substring(0, 200) + '...' : res.content,
    }));

    const contextText = relevantChunks
      .map(
        (res, idx) =>
          `[Source ${idx + 1}: "${res.document?.title || 'Document'}"${res.pageNumber ? `, Page ${res.pageNumber}` : ''}]\n${res.content}`
      )
      .join('\n\n');

    // 5. Grounded Prompt for Gemini enforcing concise, question-specific natural language answers
    const prompt = `You are Knowledge OS AI Assistant. Your task is to generate a concise, clear, natural-language answer to the user's specific question, grounded STRICTLY in the provided context from their personal documents.

CRITICAL INSTRUCTIONS:
1. Answer ONLY the user's exact question: "${cleanQuestion}".
2. Do NOT copy, dump, or reproduce the entire raw PDF chunk.
3. Do NOT include unrelated surrounding questions (such as Q2, Q3, etc.), lists of HTTP methods, or extra sections from the context UNLESS explicitly requested by the user.
4. Synthesize a concise 2-4 sentence explanation in your own words based strictly on the context.
5. Do NOT use outside knowledge or assume details not present in the context.
6. If the context does not contain enough information to answer the question, return ONLY: "I couldn't find sufficient information in your uploaded documents to answer this question."

Context:
${contextText}

User Question: ${cleanQuestion}`;

    // 6. Call Gemini LLM with server-side API Key
    const apiKey = process.env.GEMINI_API_KEY;
    let answerText = '';

    if (apiKey && apiKey.trim().length > 0 && !apiKey.includes('YOUR_GEMINI_API_KEY')) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey.trim());
        const model = genAI.getGenerativeModel({ model: this.modelName });
        const result = await model.generateContent(prompt);
        const response = await result.response;
        answerText = response.text();
      } catch (err) {
        console.warn(`[RAGService] Gemini API call failed (${err.message}). Using clean context summary fallback.`);
      }
    }

    // Clean fallback answer generation if API key is invalid or rate-limited
    if (!answerText) {
      let rawText = relevantChunks[0].content;
      
      // Isolate specific Q1 answer if Q&A formatted chunk
      const q1Pos = rawText.indexOf('Q1');
      if (q1Pos !== -1) {
        const q2Pos = rawText.indexOf('Q2');
        if (q2Pos !== -1) {
          rawText = rawText.substring(q1Pos, q2Pos);
        }
      }

      const cleanContent = rawText
        .replace(/^.*?Q\d+\s+.*?\n/is, '')
        .replace(/^.*Interview Questions and Answers:\s*/i, '')
        .replace(/Notes\t\d+.*/gi, '')
        .trim();

      answerText = cleanContent || relevantChunks[0].content.substring(0, 300);
    }

    return {
      question: cleanQuestion,
      answer: answerText.trim(),
      sources,
    };
  }
}

export default new RAGService();
