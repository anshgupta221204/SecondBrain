import { GoogleGenerativeAI } from '@google/generative-ai';
import prisma from '../prisma.js';

class GapService {
  constructor() {
    this.modelName = 'gemini-3.5-flash';
  }

  /**
   * Analyze learning goal, break down concepts, compare against UserTopicProgress, and generate prioritized gaps
   */
  async analyzeGoalGaps(userId, goalText) {
    if (!goalText || typeof goalText !== 'string' || goalText.trim().length === 0) {
      const error = new Error('Learning goal text is required.');
      error.statusCode = 400;
      throw error;
    }

    const cleanGoal = goalText.trim();

    // 1. Fetch user's actual topic progress from PostgreSQL (User Isolation)
    const userProgressList = await prisma.userTopicProgress.findMany({
      where: { userId },
    });

    // Map user progress for quick lookup
    const progressMap = new Map();
    userProgressList.forEach((p) => {
      progressMap.set(p.topic.toLowerCase(), p);
    });

    // 2. Use Gemini to break down goal into core concepts/topics
    const prompt = `You are a learning curriculum expert. Break down the following learning goal into 4 to 5 essential core topics or concepts.

Learning Goal: "${cleanGoal}"

Return ONLY a raw JSON array of 4-5 objects with NO markdown formatting, NO code blocks:
[
  {
    "topic": "Core Topic Name",
    "description": "Brief description of why this concept matters."
  }
]`;

    let extractedTopics = [];
    const apiKey = process.env.GEMINI_API_KEY;

    if (apiKey && apiKey.trim().length > 0 && !apiKey.includes('YOUR_GEMINI_API_KEY')) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: this.modelName });
        const result = await model.generateContent(prompt);
        const responseText = (await result.response).text().trim();
        const cleanJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
        extractedTopics = JSON.parse(cleanJson);
      } catch (err) {
        console.warn(`[GapService] Gemini concept breakdown failed (${err.message}). Using fallback concept breakdown.`);
      }
    }

    // Fallback topic breakdown if offline or unconfigured
    if (!Array.isArray(extractedTopics) || extractedTopics.length === 0) {
      const goalKeyword = cleanGoal.replace(/^(I want to learn|Learn|Master|Understand)\s+/i, '').trim();
      extractedTopics = [
        { topic: `${goalKeyword} Architecture & Core Principles`, description: `Fundamental building blocks and system architecture of ${goalKeyword}.` },
        { topic: `${goalKeyword} Configuration & Operations`, description: `Practical setups, parameters, and daily operations in ${goalKeyword}.` },
        { topic: `${goalKeyword} Advanced Workloads & Optimization`, description: `Performance optimization, scaling, and advanced configurations.` },
        { topic: `${goalKeyword} Security & Best Practices`, description: `Security controls, authorization, and industry best practices.` },
      ];
    }

    // 3. Compare each extracted topic against user's demonstrated UserTopicProgress
    const analyzedGaps = extractedTopics.map((item) => {
      const topicLower = item.topic.toLowerCase();

      // Look for exact or partial topic match in user's demonstrated progress
      let matchedProgress = progressMap.get(topicLower);
      if (!matchedProgress) {
        // Try substring match across existing user topics
        for (let [existingTopic, pObj] of progressMap.entries()) {
          if (topicLower.includes(existingTopic) || existingTopic.includes(topicLower)) {
            matchedProgress = pObj;
            break;
          }
        }
      }

      const score = matchedProgress ? matchedProgress.masteryScore : 0.0;
      let status = 'NOT_DEMONSTRATED';
      let priorityOrder = 1; // Priority #1 (High) for unassessed
      let recommendation = `No demonstrated score found for "${item.topic}". Upload relevant study materials or complete an assessment to demonstrate mastery.`;

      if (score >= 75.0) {
        status = 'STRONG';
        priorityOrder = 3; // Priority #3 (Low) for strong topics
        recommendation = `Strong mastery demonstrated (${score}%). Maintain proficiency with advanced practice.`;
      } else if (score > 0.0) {
        status = 'NEEDS_IMPROVEMENT';
        priorityOrder = 2; // Priority #2 (Medium) for topics needing improvement
        recommendation = `Current score is ${score}%. Review fundamentals and re-take assessments to boost mastery to 75%+.`;
      }

      return {
        topic: item.topic,
        status,
        currentScore: score,
        priorityOrder,
        recommendation,
        description: item.description,
      };
    });

    // 4. Sort gaps by priorityOrder ASC (Priority #1 = Not Demonstrated / Needs Improvement first)
    analyzedGaps.sort((a, b) => a.priorityOrder - b.priorityOrder);

    // 5. Save LearningGoal & LearningGaps in PostgreSQL
    const goalRecord = await prisma.learningGoal.create({
      data: {
        userId,
        goalText: cleanGoal,
        gaps: {
          create: analyzedGaps.map((gap) => ({
            userId,
            topic: gap.topic,
            status: gap.status,
            currentScore: gap.currentScore,
            priorityOrder: gap.priorityOrder,
            recommendation: gap.recommendation,
          })),
        },
      },
      include: {
        gaps: {
          orderBy: { priorityOrder: 'asc' },
        },
      },
    });

    return {
      goalId: goalRecord.id,
      goalText: goalRecord.goalText,
      createdAt: goalRecord.createdAt,
      totalTopics: goalRecord.gaps.length,
      gaps: goalRecord.gaps.map((g) => ({
        id: g.id,
        topic: g.topic,
        status: g.status,
        currentScore: g.currentScore,
        priorityOrder: g.priorityOrder,
        recommendation: g.recommendation,
      })),
    };
  }

  /**
   * Fetch saved learning goal history for user
   */
  async getUserGoalHistory(userId) {
    const goals = await prisma.learningGoal.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        gaps: {
          orderBy: { priorityOrder: 'asc' },
        },
      },
    });

    return goals.map((g) => ({
      id: g.id,
      goalText: g.goalText,
      createdAt: g.createdAt,
      gapCount: g.gaps.length,
      gaps: g.gaps.map((gap) => ({
        id: gap.id,
        topic: gap.topic,
        status: gap.status,
        currentScore: gap.currentScore,
        priorityOrder: gap.priorityOrder,
        recommendation: gap.recommendation,
      })),
    }));
  }
}

export default new GapService();
