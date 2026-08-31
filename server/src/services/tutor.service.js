import { GoogleGenerativeAI } from '@google/generative-ai';
import prisma from '../prisma.js';

class TutorService {
  constructor() {
    this.modelName = 'gemini-3.5-flash';
  }

  /**
   * 1. Start a new AI Tutor session or resume an existing active session per user + topic
   */
  async startSession(userId, topic) {
    if (!topic || typeof topic !== 'string' || topic.trim().length === 0) {
      const error = new Error('Topic string is required.');
      error.statusCode = 400;
      throw error;
    }

    const cleanTopic = topic.trim();

    // Check if an existing ACTIVE session for this user and topic already exists
    const existingActiveSession = await prisma.tutorSession.findFirst({
      where: {
        userId,
        topic: { equals: cleanTopic, mode: 'insensitive' },
        status: 'ACTIVE',
      },
      orderBy: { updatedAt: 'desc' },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
        practiceQuestions: { orderBy: { id: 'asc' } },
      },
    });

    if (existingActiveSession) {
      return {
        sessionId: existingActiveSession.id,
        topic: existingActiveSession.topic,
        currentScore: existingActiveSession.currentScore,
        status: existingActiveSession.status,
        explanation: existingActiveSession.messages[0]?.text || '',
        messages: existingActiveSession.messages,
        practiceQuestions: existingActiveSession.practiceQuestions.map((pq) => ({
          id: pq.id,
          questionText: pq.questionText,
          userAnswer: pq.userAnswer,
          isCorrect: pq.isCorrect,
          scoreEarned: pq.scoreEarned,
          feedback: pq.feedback,
        })),
      };
    }

    // Fetch user's current topic mastery score from PostgreSQL
    const progress = await prisma.userTopicProgress.findFirst({
      where: {
        userId,
        topic: {
          contains: cleanTopic,
          mode: 'insensitive',
        },
      },
    });

    const currentScore = progress ? progress.masteryScore : 0.0;
    const scoreLevel = currentScore < 30 ? 'Beginner (0-30%)' : currentScore < 70 ? 'Intermediate (30-70%)' : 'Advanced (70%+)';

    // Prompt Gemini to generate lesson explanation & 2 practice questions
    const prompt = `You are a personalized AI Tutor. Teach the topic "${cleanTopic}" to a student whose current mastery level is ${scoreLevel} (Score: ${currentScore}%).

Instructions:
1. Provide a clear, step-by-step explanation suitable for their ${scoreLevel} level.
2. Include at least 1 simple real-world example.
3. Provide 2 short practice questions with comprehensive expected sample answers.

Return ONLY a raw JSON object with NO markdown formatting, NO code blocks:
{
  "explanation": "Clear explanation text with real-world examples...",
  "practiceQuestions": [
    {
      "questionText": "Short practice question 1?",
      "sampleAnswer": "Comprehensive expected answer for question 1."
    },
    {
      "questionText": "Short practice question 2?",
      "sampleAnswer": "Comprehensive expected answer for question 2."
    }
  ]
}`;

    let lessonData = null;
    const apiKey = process.env.GEMINI_API_KEY;

    if (apiKey && apiKey.trim().length > 0 && !apiKey.includes('YOUR_GEMINI_API_KEY')) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey.trim());
        const model = genAI.getGenerativeModel({ model: this.modelName });
        const result = await model.generateContent(prompt);
        const responseText = (await result.response).text().trim();
        const cleanJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
        lessonData = JSON.parse(cleanJson);
      } catch (err) {
        console.warn(`[TutorService] Gemini tutoring generation failed (${err.message}). Using fallback lesson generator.`);
      }
    }

    // Fallback lesson generation if offline or unconfigured
    if (!lessonData || !lessonData.explanation) {
      lessonData = {
        explanation: `Welcome to learning **${cleanTopic}**!\n\nAt a ${scoreLevel} level, key concepts include understanding foundational rules, component roles, and practical configuration steps.\n\n*Example:* Consider how components communicate in a production environment to ensure high availability.`,
        practiceQuestions: [
          {
            questionText: `What is the primary function and purpose of ${cleanTopic}?`,
            sampleAnswer: `The primary function of ${cleanTopic} is to manage system resources, enforce standard interfaces, and streamline execution.`,
          },
          {
            questionText: `Give a practical example scenario where ${cleanTopic} is applied in software engineering.`,
            sampleAnswer: `It is applied in software engineering to decouple client components, isolate runtimes, and maintain consistency across environments.`,
          },
        ],
      };
    }

    // Save TutorSession, initial TutorMessage, and TutorPracticeQuestions in PostgreSQL
    const session = await prisma.tutorSession.create({
      data: {
        userId,
        topic: cleanTopic,
        currentScore,
        status: 'ACTIVE',
        messages: {
          create: [
            {
              sender: 'tutor',
              text: lessonData.explanation,
            },
          ],
        },
        practiceQuestions: {
          create: (lessonData.practiceQuestions || []).map((pq) => ({
            questionText: pq.questionText,
            sampleAnswer: pq.sampleAnswer,
          })),
        },
      },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
        practiceQuestions: { orderBy: { id: 'asc' } },
      },
    });

    return {
      sessionId: session.id,
      topic: session.topic,
      currentScore: session.currentScore,
      status: session.status,
      explanation: lessonData.explanation,
      messages: session.messages,
      practiceQuestions: session.practiceQuestions.map((pq) => ({
        id: pq.id,
        questionText: pq.questionText,
        userAnswer: pq.userAnswer,
        isCorrect: pq.isCorrect,
        scoreEarned: pq.scoreEarned,
        feedback: pq.feedback,
      })),
    };
  }

  /**
   * 2. Ask follow-up question during tutor session
   */
  async askFollowUp(userId, sessionId, questionText) {
    const parsedSessionId = parseInt(sessionId, 10);
    if (!questionText || questionText.trim().length === 0) {
      const error = new Error('Follow-up question cannot be empty.');
      error.statusCode = 400;
      throw error;
    }

    const session = await prisma.tutorSession.findFirst({
      where: { id: parsedSessionId, userId },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!session) {
      const error = new Error('Tutor session not found or access denied.');
      error.statusCode = 404;
      throw error;
    }

    // Save user's message
    await prisma.tutorMessage.create({
      data: {
        sessionId: parsedSessionId,
        sender: 'user',
        text: questionText.trim(),
      },
    });

    // Generate Tutor answer via Gemini
    const historyText = session.messages.map((m) => `${m.sender.toUpperCase()}: ${m.text}`).join('\n');
    const prompt = `You are a friendly, expert AI Tutor teaching the topic "${session.topic}".

Lesson & Conversation History:
${historyText}

STUDENT QUESTION: "${questionText.trim()}"

Provide a clear, encouraging answer with simple examples:`;

    let replyText = '';
    const apiKey = process.env.GEMINI_API_KEY;

    if (apiKey && apiKey.trim().length > 0 && !apiKey.includes('YOUR_GEMINI_API_KEY')) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey.trim());
        const model = genAI.getGenerativeModel({ model: this.modelName });
        const result = await model.generateContent(prompt);
        replyText = (await result.response).text().trim();
      } catch (err) {
        console.warn(`[TutorService] Gemini follow-up failed (${err.message}). Using fallback tutor reply.`);
      }
    }

    if (!replyText) {
      replyText = `Great follow-up question about ${session.topic}! Regarding "${questionText.trim()}", the key concept is to focus on core operational rules and clear component boundaries.`;
    }

    // Save tutor's response
    const tutorMsg = await prisma.tutorMessage.create({
      data: {
        sessionId: parsedSessionId,
        sender: 'tutor',
        text: replyText,
      },
    });

    return {
      messageId: tutorMsg.id,
      sender: 'tutor',
      text: tutorMsg.text,
    };
  }

  /**
   * 3. Submit and evaluate practice question answer & update UserTopicProgress
   */
  async submitPracticeAnswer(userId, sessionId, questionId, userAnswer) {
    const parsedSessionId = parseInt(sessionId, 10);
    const parsedQuestionId = parseInt(questionId, 10);

    if (!userAnswer || typeof userAnswer !== 'string' || userAnswer.trim().length === 0) {
      const error = new Error('Answer cannot be empty.');
      error.statusCode = 400;
      throw error;
    }

    const question = await prisma.tutorPracticeQuestion.findFirst({
      where: {
        id: parsedQuestionId,
        session: { id: parsedSessionId, userId },
      },
      include: { session: true },
    });

    if (!question) {
      const error = new Error('Practice question not found or access denied.');
      error.statusCode = 404;
      throw error;
    }

    const cleanAns = userAnswer.trim();
    const lowerAns = cleanAns.toLowerCase();

    // List of uninformative non-answers
    const nonAnswerPatterns = [
      'idk',
      "i don't know",
      'i dont know',
      'dont know',
      'don t know',
      'no idea',
      'dunno',
      'na',
      'n/a',
      'none',
      'nothing',
      'pass',
      'skip',
      'whatever',
      'who knows',
    ];

    const isNonAnswer = nonAnswerPatterns.some((pattern) => lowerAns === pattern || lowerAns.startsWith(pattern + ' '));

    let scoreEarned = 0;
    let isCorrect = false;
    let feedback = '';

    if (isNonAnswer || lowerAns.length < 3) {
      scoreEarned = 0;
      isCorrect = false;
      feedback = "Answer indicates lack of knowledge ('I don't know'). Score: 0%. Review the lesson content and try again.";
    } else {
      // Evaluate answer via Gemini with strict concept scoring rules
      const evalPrompt = `You are an expert technical evaluator. Evaluate a student's answer to a practice question on "${question.session.topic}".

Question: ${question.questionText}
Sample Answer: ${question.sampleAnswer}
Student's Answer: ${cleanAns}

Scoring Guidelines:
- 90-100% = fully correct, accurate, and covers key required concepts
- 70-89% = mostly correct with minor omissions or minor inaccuracies
- 40-69% = partially correct with some correct concepts but notable omissions
- 1-39% = mostly incorrect or very limited understanding
- 0% = completely incorrect, nonsensical, uninformative (e.g. "idk"), or irrelevant

Return ONLY a raw JSON object with NO markdown formatting, NO code blocks:
{
  "scoreEarned": 95,
  "isCorrect": true,
  "feedback": "Detailed feedback on what was correct and what (if anything) was missing."
}`;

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
          feedback = evalObj.feedback || (isCorrect ? 'Good answer!' : 'Review key concepts.');
        } catch (err) {
          console.warn(`[TutorService] Gemini practice eval failed (${err.message}). Using fallback evaluation.`);
        }
      }

      // Safe fallback evaluator if Gemini is offline/rate-limited (NEVER returns a default 80% score!)
      if (!feedback) {
        const keyTerms = question.sampleAnswer.toLowerCase().split(/[\s,.;!?]+/).filter((w) => w.length > 3);
        const matchedTerms = keyTerms.filter((term) => lowerAns.includes(term)).length;
        const ratio = keyTerms.length > 0 ? matchedTerms / keyTerms.length : 0.0;

        if (ratio >= 0.65) {
          scoreEarned = 90;
          isCorrect = true;
          feedback = 'Fully correct answer demonstrating key concept coverage (90%).';
        } else if (ratio >= 0.35) {
          scoreEarned = 75;
          isCorrect = true;
          feedback = 'Mostly correct answer with minor omissions (75%).';
        } else if (ratio >= 0.15) {
          scoreEarned = 50;
          isCorrect = false;
          feedback = 'Partially correct answer (50%). Review sample answer for full concepts.';
        } else {
          scoreEarned = 0;
          isCorrect = false;
          feedback = 'Incorrect or irrelevant answer (0%). Please review the lesson content.';
        }
      }
    }

    // Save evaluation result
    await prisma.tutorPracticeQuestion.update({
      where: { id: question.id },
      data: {
        userAnswer: cleanAns,
        isCorrect,
        scoreEarned,
        feedback,
      },
    });

    // Update UserTopicProgress ONLY with valid demonstrated performance
    const existingProgress = await prisma.userTopicProgress.findUnique({
      where: {
        userId_topic: {
          userId,
          topic: question.session.topic,
        },
      },
    });

    let newMasteryScore = scoreEarned;
    let questionsAnsweredCount = 1;

    if (existingProgress) {
      const prevTotalScore = existingProgress.masteryScore * existingProgress.questionsAnswered;
      questionsAnsweredCount = existingProgress.questionsAnswered + 1;
      newMasteryScore = Math.round((prevTotalScore + scoreEarned) / questionsAnsweredCount);
    }

    const updatedProgress = await prisma.userTopicProgress.upsert({
      where: {
        userId_topic: {
          userId,
          topic: question.session.topic,
        },
      },
      update: {
        masteryScore: newMasteryScore,
        questionsAnswered: questionsAnsweredCount,
      },
      create: {
        userId,
        topic: question.session.topic,
        masteryScore: scoreEarned,
        questionsAnswered: 1,
      },
    });

    // Update TutorSession currentScore
    await prisma.tutorSession.update({
      where: { id: parsedSessionId },
      data: { currentScore: updatedProgress.masteryScore },
    });

    return {
      questionId: question.id,
      userAnswer: cleanAns,
      scoreEarned,
      isCorrect,
      feedback,
      currentScore: updatedProgress.masteryScore,
    };
  }

  /**
   * 4. Get active session details
   */
  async getSession(userId, sessionId) {
    const parsedSessionId = parseInt(sessionId, 10);
    const session = await prisma.tutorSession.findFirst({
      where: { id: parsedSessionId, userId },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
        practiceQuestions: { orderBy: { id: 'asc' } },
      },
    });

    if (!session) {
      const error = new Error('Tutor session not found or access denied.');
      error.statusCode = 404;
      throw error;
    }

    return {
      sessionId: session.id,
      topic: session.topic,
      currentScore: session.currentScore,
      status: session.status,
      messages: session.messages,
      practiceQuestions: session.practiceQuestions.map((pq) => ({
        id: pq.id,
        questionText: pq.questionText,
        userAnswer: pq.userAnswer,
        isCorrect: pq.isCorrect,
        scoreEarned: pq.scoreEarned,
        feedback: pq.feedback,
      })),
    };
  }

  /**
   * 5. Get list of user tutor sessions (filtered by active documents & grouped by topic)
   */
  async getUserSessions(userId) {
    // 1. Fetch active existing documents owned by the user
    const activeDocs = await prisma.document.findMany({
      where: { userId },
      select: { title: true },
    });

    const activeDocTopics = activeDocs.map((doc) =>
      doc.title
        .replace(/\.pdf$/i, '')
        .replace(/[-_]+/g, ' ')
        .trim()
        .toLowerCase()
    );

    const sessions = await prisma.tutorSession.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        topic: true,
        currentScore: true,
        status: true,
        updatedAt: true,
      },
    });

    // Filter out sessions whose associated document no longer exists
    const activeSessions = sessions.filter((s) => {
      if (activeDocTopics.length === 0) return false;
      const cleanTopic = s.topic.trim().toLowerCase();
      return activeDocTopics.some(
        (docTopic) => cleanTopic.includes(docTopic) || docTopic.includes(cleanTopic)
      );
    });

    // Group by topic (case-insensitive) and return latest session per active topic for current user
    const topicMap = new Map();
    for (const s of activeSessions) {
      const key = s.topic.trim().toLowerCase();
      if (!topicMap.has(key)) {
        topicMap.set(key, s);
      }
    }

    return Array.from(topicMap.values());
  }
}

export default new TutorService();
