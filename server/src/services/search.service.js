import prisma from '../prisma.js';
import embeddingService from './embedding.service.js';

class SearchService {
  /**
   * Calculate cosine similarity between two float vectors
   * @param {number[]} vecA 
   * @param {number[]} vecB 
   * @returns {number} Similarity score between 0.0 and 1.0
   */
  calculateCosineSimilarity(vecA, vecB) {
    if (!vecA || !vecB || vecA.length === 0 || vecB.length === 0 || vecA.length !== vecB.length) {
      return 0;
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }

    if (normA === 0 || normB === 0) return 0;
    const similarity = dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
    return Math.max(0, Math.min(1, Number(similarity.toFixed(4))));
  }

  /**
   * Perform user-isolated semantic search using query embeddings and vector similarity
   * @param {number} userId Authenticated user ID (User isolation)
   * @param {string} query Search query string
   * @param {number} limit Maximum number of results (default: 5)
   */
  async semanticSearch(userId, query, limit = 5) {
    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      const error = new Error('Search query string is required.');
      error.statusCode = 400;
      throw error;
    }

    const cleanQuery = query.trim();

    // 1. Generate embedding vector for query
    const queryVector = await embeddingService.generateEmbedding(cleanQuery);

    // 2. Fetch document chunks belonging ONLY to authenticated user (User Isolation)
    const userChunks = await prisma.documentChunk.findMany({
      where: { userId },
      include: {
        document: {
          select: {
            id: true,
            title: true,
            filename: true,
          },
        },
      },
    });

    if (userChunks.length === 0) {
      return {
        query: cleanQuery,
        resultCount: 0,
        results: [],
      };
    }

    // 3. Compute cosine similarity for each chunk
    const scoredChunks = userChunks.map((chunk) => {
      let similarity = 0;

      if (chunk.embedding && Array.isArray(chunk.embedding) && chunk.embedding.length > 0) {
        similarity = this.calculateCosineSimilarity(queryVector, chunk.embedding);
      } else {
        // Fallback text match scoring if embedding is missing
        const textLower = chunk.content.toLowerCase();
        const queryLower = cleanQuery.toLowerCase();
        similarity = textLower.includes(queryLower) ? 0.75 : 0.1;
      }

      return {
        chunkId: chunk.id,
        chunkIndex: chunk.chunkIndex,
        pageNumber: chunk.pageNumber,
        content: chunk.content,
        similarityScore: similarity,
        document: chunk.document,
      };
    });

    // 4. Sort by similarity score descending and pick top `limit`
    scoredChunks.sort((a, b) => b.similarityScore - a.similarityScore);
    const topResults = scoredChunks.slice(0, limit);

    return {
      query: cleanQuery,
      resultCount: topResults.length,
      results: topResults,
    };
  }
}

export default new SearchService();
