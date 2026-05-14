import { FastifyInstance } from 'fastify';
import { generateQuestion } from '../utils/openai.js';
import { loadTopicHistory, formatHistoryForPrompt } from '../utils/history.js';

export async function questionRoutes(fastify: FastifyInstance) {
  fastify.get<{ Querystring: { topic: string; subject: string } }>(
    '/question',
    async (request, reply) => {
      try {
        const { topic, subject } = request.query;

        if (!topic || !subject) {
          return reply.code(400).send({
            error: 'Missing topic or subject query parameters',
          });
        }

        // Load history to provide context
        const history = await loadTopicHistory(topic, subject);
        const historyContext = formatHistoryForPrompt(history);

        // Generate question using Claude
        const question = await generateQuestion(topic, subject, historyContext);

        return reply.send({
          question,
          topic,
          subject,
        });
      } catch (error) {
        console.error('Error generating question:', error);
        return reply.code(500).send({
          error: 'Failed to generate question',
        });
      }
    }
  );
}
