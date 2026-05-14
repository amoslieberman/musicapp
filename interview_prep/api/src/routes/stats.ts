import { FastifyInstance } from 'fastify';
import { getSummary, loadTopicHistory } from '../utils/history.js';

export async function statsRoutes(fastify: FastifyInstance) {
  fastify.get('/stats', async (request, reply) => {
    try {
      const summary = await getSummary();
      return reply.send(summary);
    } catch (error) {
      console.error('Error fetching stats:', error);
      return reply.code(500).send({
        error: 'Failed to fetch stats',
      });
    }
  });

  fastify.get<{ Querystring: { topic: string; subject: string } }>(
    '/stats/topic',
    async (request, reply) => {
      try {
        const { topic, subject } = request.query;
        if (!topic || !subject) {
          return reply.code(400).send({
            error: 'Missing topic or subject query parameter',
          });
        }
        const topicHistory = await loadTopicHistory(topic, subject);
        return reply.send(topicHistory);
      } catch (error) {
        console.error('Error fetching topic stats:', error);
        return reply.code(500).send({
          error: 'Failed to fetch topic stats',
        });
      }
    }
  );
}
