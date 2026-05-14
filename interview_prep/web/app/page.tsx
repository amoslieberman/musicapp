'use client';

import { useState } from 'react';
import TopicSelector from '@/components/TopicSelector';
import QuestionCard from '@/components/QuestionCard';
import AnswerTextarea from '@/components/AnswerTextarea';
import FeedbackPanel from '@/components/FeedbackPanel';
import { TOPICS } from '@/lib/topics';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

interface AnswerFeedback {
  strengths: string[];
  gaps: string[];
  score: number;
  suggestion: string;
}

interface ReviewData {
  feedback: AnswerFeedback;
  perfectAnswer: string;
}

type Phase = 'selecting' | 'questioning' | 'answering' | 'reviewing';

export default function Home() {
  const [phase, setPhase] = useState<Phase>('selecting');
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [question, setQuestion] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [review, setReview] = useState<ReviewData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleApiError = async (response: Response): Promise<string> => {
    try {
      const errorData = await response.json();
      return errorData.error || `HTTP ${response.status}`;
    } catch {
      return `HTTP ${response.status}: ${response.statusText}`;
    }
  };

  const fetchQuestion = async (topic: string, subject: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `${API_URL}/question?topic=${topic}&subject=${subject}`
      );
      if (!response.ok) {
        const errorMsg = await handleApiError(response);
        throw new Error(errorMsg);
      }
      const data = await response.json();
      setQuestion(data.question);
      setSelectedTopic(topic);
      setSelectedSubject(subject);
      setAnswer('');
      setReview(null);
      setPhase('questioning');
    } catch (err) {
      console.error('Error fetching question:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(`Failed to load question: ${errorMessage}`);
      setPhase('selecting');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectTopic = (topicId: string, subjectId: string) => {
    fetchQuestion(topicId, subjectId);
  };

  const handleRandom = () => {
    const randomTopic = TOPICS[Math.floor(Math.random() * TOPICS.length)];
    const randomSubject =
      randomTopic.subjects[
        Math.floor(Math.random() * randomTopic.subjects.length)
      ];
    fetchQuestion(randomTopic.id, randomSubject.id);
  };

  const handleSubmitAnswer = async () => {
    if (!answer.trim() || !question || !selectedTopic || !selectedSubject) {
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch(`${API_URL}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: selectedTopic,
          subject: selectedSubject,
          question,
          answer,
        }),
      });

      if (!response.ok) {
        const errorMsg = await handleApiError(response);
        throw new Error(errorMsg);
      }

      const data = await response.json();
      setReview({
        feedback: data.feedback,
        perfectAnswer: data.perfectAnswer,
      });
      setPhase('reviewing');
    } catch (err) {
      console.error('Error submitting answer:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(`Failed to evaluate answer: ${errorMessage}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNextQuestion = () => {
    if (selectedTopic && selectedSubject) {
      fetchQuestion(selectedTopic, selectedSubject);
    }
  };

  const handleChangeTopic = () => {
    setPhase('selecting');
    setQuestion(null);
    setAnswer('');
    setReview(null);
    setSelectedTopic(null);
    setSelectedSubject(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        {/* Header */}
        <div className="mb-12 flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-gray-900 mb-2">
              Interview Prep
            </h1>
            <p className="text-gray-600">
              Practice with adaptive questions that learn from your performance
            </p>
          </div>
          <div className="flex gap-3 h-fit">
            <a
              href="/learning"
              className="rounded-lg bg-green-600 px-6 py-3 font-medium text-white hover:bg-green-700 transition-colors"
            >
              📚 Learning Paths
            </a>
            <a
              href="/stats"
              className="rounded-lg bg-purple-600 px-6 py-3 font-medium text-white hover:bg-purple-700 transition-colors"
            >
              📊 View Progress
            </a>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 rounded-lg bg-red-50 border border-red-200 p-4 text-red-700">
            {error}
          </div>
        )}

        {/* Phase: Topic Selection */}
        {phase === 'selecting' && (
          <div>
            <TopicSelector
              onSelectTopic={handleSelectTopic}
              onRandom={handleRandom}
            />
          </div>
        )}

        {/* Phase: Question & Answer */}
        {(phase === 'questioning' || phase === 'answering' || phase === 'reviewing') && (
          <div className="space-y-8">
            <QuestionCard
              question={question}
              isLoading={isLoading}
              onNextQuestion={handleNextQuestion}
            />

            {phase !== 'reviewing' && (
              <AnswerTextarea
                value={answer}
                onChange={setAnswer}
                onSubmit={handleSubmitAnswer}
                isSubmitting={isSubmitting}
              />
            )}

            {phase === 'reviewing' && review && (
              <>
                <FeedbackPanel feedback={review.feedback} perfectAnswer={review.perfectAnswer} />
                <div className="flex gap-4">
                  <button
                    onClick={handleNextQuestion}
                    className="flex-1 rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700"
                  >
                    Next Question
                  </button>
                  <button
                    onClick={handleChangeTopic}
                    className="flex-1 rounded-lg bg-gray-600 px-6 py-3 font-medium text-white hover:bg-gray-700"
                  >
                    Change Topic
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
