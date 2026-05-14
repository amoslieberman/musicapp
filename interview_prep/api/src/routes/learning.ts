import { FastifyInstance } from 'fastify';
import { generateLearningPath, answerLearningQuestion } from '../utils/openai.js';
import {
  createLearningPath as createPath,
  getLearningPath,
  addMessageToSection,
  setCurrentSection,
  listLearningPaths,
  ensureLearningDir,
} from '../utils/learning.js';

export interface CreateLearningPathRequest {
  topic: string;
  userPrompt: string;
}

export interface AskQuestionRequest {
  question: string;
}

export async function learningRoutes(fastify: FastifyInstance) {
  // Initialize learning directory on startup
  await ensureLearningDir();

  // POST /learning - Create a new learning path
  fastify.post<{ Body: CreateLearningPathRequest }>('/learning', async (request, reply) => {
    try {
      const { topic, userPrompt } = request.body;

      if (!topic || !userPrompt) {
        return reply.code(400).send({
          error: 'Missing required fields: topic, userPrompt',
        });
      }

      // Generate learning path structure
      let sections;
      try {
        sections = await generateLearningPath(topic, userPrompt);
      } catch (openaiError) {
        const errorMessage = openaiError instanceof Error ? openaiError.message : 'Unknown OpenAI error';
        console.error('Learning path generation failed:', errorMessage);
        return reply.code(500).send({
          error: `Failed to generate learning path: ${errorMessage}`,
        });
      }

      if (!sections || sections.length === 0) {
        return reply.code(500).send({
          error: 'Failed to generate learning sections',
        });
      }

      // Create the learning path
      const learningPath = await createPath(topic, userPrompt, sections);

      return reply.code(201).send(learningPath);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('Error creating learning path:', errorMessage);
      return reply.code(500).send({
        error: `Failed to create learning path: ${errorMessage}`,
      });
    }
  });

  // GET /learning - List all learning paths
  fastify.get('/learning', async (request, reply) => {
    try {
      const paths = await listLearningPaths();
      return reply.send(paths);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('Error listing learning paths:', errorMessage);
      return reply.code(500).send({
        error: 'Failed to list learning paths',
      });
    }
  });

  // GET /learning/:pathId - Get a specific learning path
  fastify.get<{ Params: { pathId: string } }>('/learning/:pathId', async (request, reply) => {
    try {
      const { pathId } = request.params;
      const learningPath = await getLearningPath(pathId);

      if (!learningPath) {
        return reply.code(404).send({
          error: 'Learning path not found',
        });
      }

      return reply.send(learningPath);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('Error fetching learning path:', errorMessage);
      return reply.code(500).send({
        error: 'Failed to fetch learning path',
      });
    }
  });

  // POST /learning/:pathId/section/:sectionId/ask - Ask a question about a section
  fastify.post<{
    Params: { pathId: string; sectionId: string };
    Body: AskQuestionRequest;
  }>('/learning/:pathId/section/:sectionId/ask', async (request, reply) => {
    try {
      const { pathId, sectionId } = request.params;
      const { question } = request.body;

      if (!question) {
        return reply.code(400).send({
          error: 'Missing question field',
        });
      }

      // Get the learning path
      const learningPath = await getLearningPath(pathId);
      if (!learningPath) {
        return reply.code(404).send({
          error: 'Learning path not found',
        });
      }

      // Find the section
      const section = learningPath.sections.find((s) => s.id === sectionId);
      if (!section) {
        return reply.code(404).send({
          error: 'Section not found',
        });
      }

      // Add user message
      await addMessageToSection(pathId, sectionId, {
        type: 'user',
        content: question,
        timestamp: new Date().toISOString(),
      });

      // Generate AI response
      let aiResponse;
      try {
        aiResponse = await answerLearningQuestion(
          section.title,
          section.content,
          question,
          section.messages.map((m) => ({
            role: m.type,
            content: m.content,
          }))
        );
      } catch (openaiError) {
        const errorMessage = openaiError instanceof Error ? openaiError.message : 'Unknown OpenAI error';
        console.error('Question answering failed:', errorMessage);
        return reply.code(500).send({
          error: `Failed to answer question: ${errorMessage}`,
        });
      }

      // Add AI response
      const updatedPath = await addMessageToSection(pathId, sectionId, {
        type: 'assistant',
        content: aiResponse,
        timestamp: new Date().toISOString(),
      });

      return reply.send({
        response: aiResponse,
        learningPath: updatedPath,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('Error answering question:', errorMessage);
      return reply.code(500).send({
        error: `Failed to answer question: ${errorMessage}`,
      });
    }
  });

  // PUT /learning/:pathId/section/:sectionId - Set current section
  fastify.put<{ Params: { pathId: string; sectionId: string } }>(
    '/learning/:pathId/section/:sectionId',
    async (request, reply) => {
      try {
        const { pathId, sectionId } = request.params;

        const learningPath = await setCurrentSection(pathId, sectionId);
        if (!learningPath) {
          return reply.code(404).send({
            error: 'Learning path not found',
          });
        }

        return reply.send(learningPath);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error('Error setting current section:', errorMessage);
        return reply.code(500).send({
          error: 'Failed to set current section',
        });
      }
    }
  );
}
