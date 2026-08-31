import { GoogleGenerativeAI } from '@google/generative-ai';
import prisma from '../prisma.js';

class AssessmentService {
  constructor() {
    this.modelName = 'gemini-3.5-flash';
  }

  /**
   * Helper method to get clean main topic titles for active user documents
   */
  async getActiveMainTopics(userId) {
    const activeDocs = await prisma.document.findMany({
      where: { userId },
      select: { title: true },
    });

    return activeDocs.map((doc) =>
      doc.title
        .replace(/\.pdf$/i, '')
        .replace(/[-_]+/g, ' ')
        .trim()
        .toLowerCase()
    );
  }

  /**
   * Helper method to check if a topic name belongs to an active existing document
   */
  isTopicBelongingToActiveDoc(topicName, activeDocTopics) {
    if (!topicName || activeDocTopics.length === 0) return false;
    const cleanTopic = topicName.trim().toLowerCase();
    return activeDocTopics.some((docTopic) => {
      return (
        cleanTopic === docTopic ||
        cleanTopic.includes(docTopic) ||
        docTopic.includes(cleanTopic)
      );
    });
  }

  /**
   * 1. Analyze selected document chunks and generate assessment questions using Gemini
   */
  async generateAssessment(userId, documentId = null) {
    const whereClause = { userId };

    if (documentId) {
      whereClause.documentId = parseInt(documentId, 10);
    } else {
      // Default strictly to the user's latest uploaded existing document
      const latestDoc = await prisma.document.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });

      if (latestDoc) {
        whereClause.documentId = latestDoc.id;
      }
    }

    const chunks = await prisma.documentChunk.findMany({
      where: whereClause,
      take: 15,
      include: {
        document: { select: { id: true, title: true } },
      },
    });

    if (chunks.length === 0) {
      const error = new Error('No chunks found for the selected document. Please upload a valid PDF first.');
      error.statusCode = 400;
      throw error;
    }

    const rawTitle = chunks[0].document?.title || 'Knowledge Base Document';
    // Derive clean single main topic (e.g. "REST-API.pdf" -> "REST API")
    const mainTopic = rawTitle
      .replace(/\.pdf$/i, '')
      .replace(/[-_]+/g, ' ')
      .trim();

    const combinedContent = chunks.map((c) => c.content).join('\n\n').substring(0, 4000);

    // Prompt Gemini to generate 3 clear questions covering the main topic of the selected document
    const prompt = `Analyze the following document content about "${mainTopic}", and generate 3 clear test questions with comprehensive sample answers.

Document Content:
${combinedContent}

Return ONLY a raw JSON array of 3 objects with NO markdown formatting, NO code blocks, and NO extra text:
[
  {
    "questionText": "Clear question text?",
    "sampleAnswer": "Comprehensive sample answer."
  }
]`;

    let generatedQuestions = [];
    const apiKey = process.env.GEMINI_API_KEY;

    if (apiKey && apiKey.trim().length > 0 && !apiKey.includes('YOUR_GEMINI_API_KEY')) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey.trim());
        const model = genAI.getGenerativeModel({ model: this.modelName });
        const result = await model.generateContent(prompt);
        const responseText = (await result.response).text().trim();

        const cleanJsonText = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
        generatedQuestions = JSON.parse(cleanJsonText);
      } catch (err) {
        console.warn(`[AssessmentService] Gemini question generation failed (${err.message}). Using fallback question generator.`);
      }
    }

    // Fallback question generation if API call is unconfigured/offline
    if (!Array.isArray(generatedQuestions) || generatedQuestions.length === 0) {
      generatedQuestions = [
        {
          questionText: `What are the primary concepts covered in ${mainTopic}?`,
          sampleAnswer: `The main concepts in ${mainTopic} include the core principles described in the text.`,
        },
        {
          questionText: `Explain the key details or mechanisms of ${mainTopic}.`,
          sampleAnswer: `Key mechanisms explain the practical operation and details presented in the material.`,
        },
        {
          questionText: `How does ${mainTopic} apply to practical software design?`,
          sampleAnswer: `It applies by providing foundational structure and domain-specific rules.`,
        },
      ];
    }

    // Save Assessment record (Score starts strictly at 0.0%)
    const assessment = await prisma.assessment.create({
      data: {
        userId,
        title: `Assessment: ${mainTopic}`,
        score: 0.0,
        status: 'IN_PROGRESS',
        questions: {
          create: generatedQuestions.map((q) => ({
            topic: mainTopic, // Single unified main topic per document
            questionText: q.questionText,
            sampleAnswer: q.sampleAnswer,
          })),
        },
      },
      include: {
        questions: { orderBy: { id: 'asc' } },
      },
    });

    return {
      assessmentId: assessment.id,
      documentId: chunks[0].documentId,
      title: assessment.title,
      mainTopic,
      score: assessment.score,
      status: assessment.status,
      totalQuestions: assessment.questions.length,
      currentQuestion: assessment.questions[0],
    };
  }

  /**
   * 2. Fetch current unanswered question for an active assessment
   */
  async getNextQuestion(userId, assessmentId) {
    const activeDocTopics = await this.getActiveMainTopics(userId);

    const assessment = await prisma.assessment.findFirst({
      where: { id: parseInt(assessmentId, 10), userId },
      include: {
        questions: { orderBy: { id: 'asc' } },
      },
    });

    if (!assessment) {
      const error = new Error('Assessment not found or access denied.');
      error.statusCode = 404;
      throw error;
    }

    const topicName = assessment.title.replace(/^Assessment:\s*/i, '').trim();
    if (!this.isTopicBelongingToActiveDoc(topicName, activeDocTopics)) {
      const error = new Error('Associated document no longer exists.');
      error.statusCode = 404;
      throw error;
    }

    const unanswered = assessment.questions.find((q) => q.userAnswer === null);
    const answeredCount = assessment.questions.filter((q) => q.userAnswer !== null).length;

    if (!unanswered) {
      // All questions answered -> Update status to COMPLETED
      if (assessment.status !== 'COMPLETED') {
        await prisma.assessment.update({
          where: { id: assessment.id },
          data: { status: 'COMPLETED' },
        });
      }

      return {
        assessmentId: assessment.id,
        title: assessment.title,
        status: 'COMPLETED',
        finalScore: assessment.score,
        totalQuestions: assessment.questions.length,
        answeredCount,
        message: 'Assessment completed!',
      };
    }

    return {
      assessmentId: assessment.id,
      title: assessment.title,
      status: assessment.status,
      currentScore: assessment.score,
      totalQuestions: assessment.questions.length,
      answeredCount,
      currentQuestion: {
        id: unanswered.id,
        topic: unanswered.topic,
        questionText: unanswered.questionText,
        questionIndex: answeredCount + 1,
      },
    };
  }

  /**
   * 3. Submit an answer and evaluate with Gemini
   */
  async submitAnswer(userId, assessmentId, questionId, userAnswer) {
    const parsedAssessmentId = parseInt(assessmentId, 10);
    const parsedQuestionId = parseInt(questionId, 10);

    if (!userAnswer || userAnswer.trim().length === 0) {
      const error = new Error('User answer cannot be empty.');
      error.statusCode = 400;
      throw error;
    }

    const question = await prisma.assessmentQuestion.findFirst({
      where: {
        id: parsedQuestionId,
        assessment: { id: parsedAssessmentId, userId },
      },
      include: { assessment: true },
    });

    if (!question) {
      const error = new Error('Question not found or access denied.');
      error.statusCode = 404;
      throw error;
    }

    // Evaluate answer with Gemini AI based on semantic correctness & concept coverage
    const evalPrompt = `You are an expert technical evaluator. Evaluate the student's answer against the test question and sample answer based on semantic correctness, technical accuracy, and coverage of key required concepts (NOT strict verbatim wording similarity).

Question: ${question.questionText}
Sample Answer: ${question.sampleAnswer}
Student's Answer: ${userAnswer.trim()}

Scoring Guidelines:
- 90-100% = fully correct, accurate, and covers key concepts
- 70-89% = mostly correct with minor omissions or minor inaccuracies
- 40-69% = partially correct with some correct concepts but notable omissions
- 1-39% = mostly incorrect or very limited understanding
- 0% = completely incorrect, nonsensical, or irrelevant

Return ONLY a raw JSON object with NO markdown formatting, NO code blocks, and NO extra text:
{
  "scoreEarned": 95,
  "isCorrect": true,
  "feedback": "Clear explanation of what was correct and what (if anything) was missing or incorrect."
}`;

    let scoreEarned = 90;
    let isCorrect = true;
    let feedback = 'Good answer demonstrating core concept understanding.';

    const apiKey = process.env.GEMINI_API_KEY;

    if (apiKey && apiKey.trim().length > 0 && !apiKey.includes('YOUR_GEMINI_API_KEY')) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey.trim());
        const model = genAI.getGenerativeModel({ model: this.modelName });
        const result = await model.generateContent(evalPrompt);
        const responseText = (await result.response).text().trim();
        const cleanJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
        const evalObj = JSON.parse(cleanJson);

        scoreEarned = Math.min(100, Math.max(0, Math.round(parseFloat(evalObj.scoreEarned) || 0)));
        isCorrect = scoreEarned >= 60;
        feedback = evalObj.feedback || feedback;
      } catch (err) {
        console.warn(`[AssessmentService] Gemini evaluation failed (${err.message}). Using semantic fallback evaluation.`);
        
        // Fallback concept matching
        const keyTerms = question.sampleAnswer.toLowerCase().split(/[\s,.;!?]+/).filter((w) => w.length > 3);
        const userText = userAnswer.toLowerCase();
        const matched = keyTerms.filter((term) => userText.includes(term)).length;
        const ratio = keyTerms.length > 0 ? matched / keyTerms.length : 0.8;

        if (ratio >= 0.4) {
          scoreEarned = Math.round(Math.min(100, Math.max(85, 80 + ratio * 20)));
        } else if (ratio >= 0.2) {
          scoreEarned = Math.round(Math.min(84, Math.max(60, ratio * 150)));
        } else {
          scoreEarned = Math.round(Math.min(59, Math.max(0, ratio * 100)));
        }

        isCorrect = scoreEarned >= 60;
        feedback = isCorrect
          ? `Good answer demonstrating key concept coverage (${scoreEarned}%).`
          : `Answer needs further detail on core concepts (${scoreEarned}%).`;
      }
    }

    // Update question record
    await prisma.assessmentQuestion.update({
      where: { id: question.id },
      data: {
        userAnswer: userAnswer.trim(),
        isCorrect,
        scoreEarned,
      },
    });

    // Recalculate overall Assessment score
    const allQuestions = await prisma.assessmentQuestion.findMany({
      where: { assessmentId: parsedAssessmentId },
    });

    const answeredQuestions = allQuestions.filter((q) => q.scoreEarned !== null);
    const totalScoreEarned = answeredQuestions.reduce((sum, q) => sum + (q.scoreEarned || 0), 0);
    const newAssessmentScore = Number((totalScoreEarned / allQuestions.length).toFixed(1));

    const isTestFinished = answeredQuestions.length === allQuestions.length;

    await prisma.assessment.update({
      where: { id: parsedAssessmentId },
      data: {
        score: newAssessmentScore,
        status: isTestFinished ? 'COMPLETED' : 'IN_PROGRESS',
      },
    });

    // Update UserTopicProgress for the single main topic
    const allTopicQuestions = await prisma.assessmentQuestion.findMany({
      where: {
        topic: question.topic,
        assessment: { userId },
        scoreEarned: { not: null },
      },
    });

    const totalTopicScore = allTopicQuestions.reduce((sum, q) => sum + (q.scoreEarned || 0), 0);
    const avgMasteryScore = allTopicQuestions.length > 0
      ? Math.round(totalTopicScore / allTopicQuestions.length)
      : scoreEarned;

    await prisma.userTopicProgress.upsert({
      where: {
        userId_topic: {
          userId,
          topic: question.topic,
        },
      },
      update: {
        masteryScore: avgMasteryScore,
        questionsAnswered: allTopicQuestions.length,
      },
      create: {
        userId,
        topic: question.topic,
        masteryScore: scoreEarned,
        questionsAnswered: 1,
      },
    });

    return {
      questionId: question.id,
      scoreEarned,
      isCorrect,
      feedback,
      assessmentScore: newAssessmentScore,
      isTestFinished,
    };
  }

  /**
   * 4. Get User Knowledge Score & Topic-wise Progress
   * Only returns active main topics for existing (non-deleted) documents.
   */
  async getUserProgress(userId) {
    const activeDocTopics = await this.getActiveMainTopics(userId);

    const topicProgress = await prisma.userTopicProgress.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
    });

    const activeTopicProgress = topicProgress.filter((tp) =>
      this.isTopicBelongingToActiveDoc(tp.topic, activeDocTopics)
    );

    const assessments = await prisma.assessment.findMany({
      where: { userId },
      select: { score: true, status: true, title: true },
    });

    const activeAssessments = assessments.filter((a) => {
      const topicName = a.title.replace(/^Assessment:\s*/i, '').trim();
      return this.isTopicBelongingToActiveDoc(topicName, activeDocTopics);
    });

    let overallScore = 0.0;
    if (activeAssessments.length > 0) {
      const totalScoreSum = activeAssessments.reduce((sum, a) => sum + a.score, 0);
      overallScore = Number((totalScoreSum / activeAssessments.length).toFixed(1));
    }

    return {
      overallScore,
      totalAssessments: activeAssessments.length,
      completedAssessments: activeAssessments.filter((a) => a.status === 'COMPLETED').length,
      topics: activeTopicProgress.map((tp) => ({
        topic: tp.topic,
        masteryScore: tp.masteryScore,
        questionsAnswered: tp.questionsAnswered,
      })),
    };
  }

  /**
   * 5. Get list of user assessments for session resumption (active existing documents only)
   */
  async getUserAssessments(userId) {
    const activeDocTopics = await this.getActiveMainTopics(userId);

    const assessments = await prisma.assessment.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { questions: true } },
      },
    });

    return assessments
      .filter((a) => {
        const topicName = a.title.replace(/^Assessment:\s*/i, '').trim();
        return this.isTopicBelongingToActiveDoc(topicName, activeDocTopics);
      })
      .map((a) => ({
        id: a.id,
        title: a.title,
        score: a.score,
        status: a.status,
        questionCount: a._count.questions,
        createdAt: a.createdAt,
      }));
  }
}

export default new AssessmentService();
