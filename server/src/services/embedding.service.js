import { GoogleGenerativeAI } from '@google/generative-ai';

class EmbeddingService {
  constructor() {
    this.modelName = 'text-embedding-004';
  }

  /**
   * Deterministic 768-dim fallback vector generator
   */
  generateFallbackEmbedding(text, dimensions = 768) {
    const vector = new Array(dimensions).fill(0);
    const cleanText = (text || '').toLowerCase().replace(/[^a-z0-9 ]/g, '');
    const words = cleanText.split(/\s+/).filter(Boolean);

    words.forEach((word) => {
      let hash = 0;
      for (let i = 0; i < word.length; i++) {
        hash = (hash << 5) - hash + word.charCodeAt(i);
        hash |= 0;
      }
      const idx = Math.abs(hash) % dimensions;
      vector[idx] += 1;
    });

    const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    if (magnitude > 0) {
      for (let i = 0; i < dimensions; i++) {
        vector[i] = Number((vector[i] / magnitude).toFixed(6));
      }
    } else {
      vector[0] = 1.0;
    }

    return vector;
  }

  /**
   * Generate 768-dim embedding vector for text using Google Gemini API with fallback
   * @param {string} text 
   * @returns {Promise<number[]>} 768-dim array of floats
   */
  async generateEmbedding(text) {
    const apiKey = process.env.GEMINI_API_KEY;

    if (apiKey && apiKey.startsWith('AIzaSy')) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: this.modelName });
        const result = await model.embedContent(text);
        
        if (result && result.embedding && Array.isArray(result.embedding.values)) {
          return result.embedding.values;
        }
      } catch (error) {
        console.warn(`[EmbeddingService] Google API embedding failed (${error.message}). Using fallback vector representation.`);
      }
    }

    // Fallback vector generation
    return this.generateFallbackEmbedding(text, 768);
  }
}

export default new EmbeddingService();
