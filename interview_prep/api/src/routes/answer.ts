import { FastifyInstance } from 'fastify';
import { evaluateAnswer, generatePerfectAnswer } from '../utils/openai.js';
import { saveSession } from '../utils/history.js';

export interface AnswerRequest {
  topic: string;
  subject: string;
  question: string;
  answer: string;
}

export async function answerRoutes(fastify: FastifyInstance) {
  fastify.post<{ Body: AnswerRequest }>('/answer', async (request, reply) => {
    try {
      const { topic, subject, question, answer } = request.body;

      if (!topic || !subject || !question || !answer) {
        return reply.code(400).send({
          error: 'Missing required fields: topic, subject, question, answer',
        });
      }

      // Evaluate the answer and generate perfect answer in parallel
      let feedback;
      let perfectAnswer;
      try {
        [feedback, perfectAnswer] = await Promise.all([
          evaluateAnswer(question, answer),
          generatePerfectAnswer(question),
        ]);
      } catch (openaiError) {
        const errorMessage = openaiError instanceof Error ? openaiError.message : 'Unknown OpenAI error';
        console.error('OpenAI evaluation failed:', errorMessage);
        return reply.code(500).send({
          error: `Failed to evaluate answer: ${errorMessage}`,
        });
      }

      // Save to history
      try {
        await saveSession(topic, subject, question, answer, feedback);
      } catch (historyError) {
        const errorMessage = historyError instanceof Error ? historyError.message : 'Unknown history error';
        console.error('History save failed:', errorMessage);
        return reply.code(500).send({
          error: `Answer evaluated but failed to save: ${errorMessage}`,
        });
      }

      return reply.send({
        feedback,
        perfectAnswer,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('Unexpected error in /answer:', errorMessage, error);
      return reply.code(500).send({
        error: `Unexpected error: ${errorMessage}`,
      });
    }
  });
}
