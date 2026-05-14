import Fastify from 'fastify';
import cors from '@fastify/cors';
import { questionRoutes } from './routes/question.js';
import { answerRoutes } from './routes/answer.js';
import { statsRoutes } from './routes/stats.js';
import { learningRoutes } from './routes/learning.js';
import { ensureHistoryDir } from './utils/history.js';

const fastify = Fastify({ logger: true });

async function start() {
  try {
    // Initialize history directory
    await ensureHistoryDir();

    // Register CORS
    await fastify.register(cors, {
      origin: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    });

    // Register routes
    await fastify.register(questionRoutes);
    await fastify.register(answerRoutes);
    await fastify.register(statsRoutes);
    await fastify.register(learningRoutes);

    // Start server
    await fastify.listen({ port: 3001, host: '0.0.0.0' });
    console.log('API server running at http://localhost:3001');
    console.log('OpenAI API Key configured:', !!process.env.OPENAI_API_KEY);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

start();
