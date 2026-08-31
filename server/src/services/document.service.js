import { createRequire } from 'module';
import prisma from '../prisma.js';
import embeddingService from './embedding.service.js';

const require = createRequire(import.meta.url);
const pdfParseModule = require('pdf-parse');
// Support modern PDFParse class or legacy pdfParse function
const PDFParse = pdfParseModule.PDFParse || pdfParseModule;

class DocumentService {
  /**
   * Clean common PDF font/encoding artifacts (e.g. \uFFFD replacement chars, PUA font codepoints)
   * while keeping normal readable text, punctuation, whitespace, and UTF-8 characters intact.
   * @param {string} str
   * @returns {string}
   */
  sanitizeText(str) {
    if (!str || typeof str !== 'string') return '';
    return str
      .replace(/\uE081/g, '(') // Notion PDF open parenthesis
      .replace(/\uE082/g, ')') // Notion PDF close parenthesis
      .replace(/\uE084/g, '.') // Notion PDF dot
      .replace(/\uFFFD/g, '')  // Strip replacement characters (\uFFFD / )
      .replace(/\u0000/g, '')  // Strip NULL bytes (0x00)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, '') // Strip unprintable control characters
      .replace(/[\uE000-\uF8FF]/g, '') // Strip unmapped Private Use Area glyphs
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]{2,}/g, ' ');
  }


  /**
   * Helper method to split text into overlapping chunks
   * @param {string} text Full text to split
   * @param {number} chunkSize Target chunk length in characters (default: 800)
   * @param {number} chunkOverlap Overlap between consecutive chunks (default: 100)
   * @param {number|null} pageNum Associated page number if page-specific
   */
  createChunksFromText(text, chunkSize = 800, chunkOverlap = 100, pageNum = null) {
    const chunks = [];
    const cleanText = this.sanitizeText(text).trim();

    if (!cleanText) return chunks;

    let start = 0;
    while (start < cleanText.length) {
      let end = start + chunkSize;

      // Try not to cut words in half if possible
      if (end < cleanText.length) {
        const nextSpace = cleanText.indexOf(' ', end);
        if (nextSpace !== -1 && nextSpace - end < 50) {
          end = nextSpace;
        }
      }

      const content = cleanText.substring(start, end).trim();
      if (content.length > 0) {
        chunks.push({
          content,
          pageNumber: pageNum,
        });
      }

      start += chunkSize - chunkOverlap;
    }

    return chunks;
  }

  /**
   * Extract text from PDF buffer and process into chunks preserving page info
   * @param {Buffer} buffer 
   */
  async parsePdfBuffer(buffer) {
    let rawFullText = '';
    let pageCount = 1;
    let pageItems = [];

    if (typeof PDFParse === 'function' && PDFParse.prototype && PDFParse.prototype.load) {
      // PDFParse Class API (v5+)
      const uint8Array = new Uint8Array(buffer);
      const parser = new PDFParse(uint8Array);
      await parser.load();
      const result = await parser.getText();
      rawFullText = result.text || '';
      pageCount = result.total || (result.pages ? result.pages.length : 1);
      pageItems = result.pages || [];
    } else {
      // Fallback function API
      const result = await PDFParse(buffer);
      rawFullText = result.text || '';
      pageCount = result.numpages || 1;
    }

    const fullText = this.sanitizeText(rawFullText);
    let allChunkObjects = [];

    if (pageItems && pageItems.length > 0) {
      // Process page by page to preserve page numbers
      pageItems.forEach((p) => {
        const pageText = this.sanitizeText(p.text || '');
        const pageChunks = this.createChunksFromText(pageText, 800, 100, p.num || p.page || null);
        allChunkObjects.push(...pageChunks);
      });
    } else {
      // Fallback if full text stream extracted
      const fallbackChunks = this.createChunksFromText(fullText, 800, 100, 1);
      allChunkObjects.push(...fallbackChunks);
    }

    return {
      text: fullText,
      pageCount,
      chunks: allChunkObjects,
    };
  }

  /**
   * Process uploaded PDF file and store Document + DocumentChunks in DB
   */
  async processAndSaveDocument(userId, file) {
    if (!file || !file.buffer) {
      const error = new Error('No PDF file provided.');
      error.statusCode = 400;
      throw error;
    }

    const cleanTitle = this.sanitizeText(file.originalname).trim() || 'Untitled.pdf';

    // 1. Parse PDF buffer
    const parsedData = await this.parsePdfBuffer(file.buffer);

    // 2. Save Document record
    const document = await prisma.document.create({
      data: {
        userId,
        title: cleanTitle,
        filename: cleanTitle,
        fileSize: file.size,
        pageCount: parsedData.pageCount,
      },
    });

    // 3. Save DocumentChunk records with generated vector embeddings
    if (parsedData.chunks.length > 0) {
      const chunkDataToInsert = await Promise.all(
        parsedData.chunks.map(async (chunk, index) => {
          const cleanChunkContent = this.sanitizeText(chunk.content);
          const embedding = await embeddingService.generateEmbedding(cleanChunkContent);
          return {
            documentId: document.id,
            userId,
            content: cleanChunkContent,
            chunkIndex: index + 1,
            pageNumber: chunk.pageNumber,
            embedding,
          };
        })
      );

      await prisma.documentChunk.createMany({
        data: chunkDataToInsert,
      });
    }

    // 4. Return document details with chunk summary
    return {
      id: document.id,
      title: document.title,
      filename: document.filename,
      fileSize: document.fileSize,
      pageCount: document.pageCount,
      chunkCount: parsedData.chunks.length,
      createdAt: document.createdAt,
    };
  }

  /**
   * Get list of documents owned by authenticated user
   */
  async getUserDocuments(userId) {
    const documents = await prisma.document.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { chunks: true },
        },
      },
    });

    return documents.map((doc) => ({
      id: doc.id,
      title: doc.title,
      filename: doc.filename,
      fileSize: doc.fileSize,
      pageCount: doc.pageCount,
      chunkCount: doc._count.chunks,
      createdAt: doc.createdAt,
    }));
  }

  /**
   * Get specific document with chunks owned by authenticated user (Enforces User Isolation)
   */
  async getDocumentById(userId, documentId) {
    const document = await prisma.document.findFirst({
      where: {
        id: documentId,
        userId, // Guarantees user isolation
      },
      include: {
        chunks: {
          orderBy: { chunkIndex: 'asc' },
          select: {
            id: true,
            chunkIndex: true,
            pageNumber: true,
            content: true,
            createdAt: true,
          },
        },
      },
    });

    if (!document) {
      const error = new Error('Document not found or access denied.');
      error.statusCode = 404;
      throw error;
    }

    return document;
  }

  /**
   * Delete document owned by authenticated user (Enforces User Isolation)
   */
  async deleteDocument(userId, documentId) {
    const existingDoc = await prisma.document.findFirst({
      where: { id: documentId, userId },
    });

    if (!existingDoc) {
      const error = new Error('Document not found or access denied.');
      error.statusCode = 404;
      throw error;
    }

    await prisma.document.delete({
      where: { id: documentId },
    });

    return { message: 'Document deleted successfully.' };
  }
}

export default new DocumentService();
