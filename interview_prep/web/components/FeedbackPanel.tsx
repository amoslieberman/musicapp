'use client';

import { useState } from 'react';

interface Feedback {
  strengths: string[];
  gaps: string[];
  score: number;
  suggestion: string;
}

interface FeedbackPanelProps {
  feedback: Feedback;
  perfectAnswer: string;
}

export default function FeedbackPanel({ feedback, perfectAnswer }: FeedbackPanelProps) {
  const [showPerfectAnswer, setShowPerfectAnswer] = useState(false);
  const getScoreColor = (score: number) => {
    if (score >= 8) return 'text-green-600 bg-green-50';
    if (score >= 6) return 'text-blue-600 bg-blue-50';
    if (score >= 4) return 'text-yellow-600 bg-yellow-50';
    return 'text-red-600 bg-red-50';
  };

  return (
    <div className="rounded-lg bg-white border border-gray-200 p-8 shadow-sm space-y-6">
      {/* Score */}
      <div className={`rounded-lg p-6 ${getScoreColor(feedback.score)} text-center`}>
        <p className="text-sm font-semibold uppercase tracking-wide mb-2">
          Score
        </p>
        <p className="text-5xl font-bold">{feedback.score}</p>
        <p className="text-sm mt-2">out of 10</p>
      </div>

      {/* Strengths */}
      <div>
        <h3 className="font-semibold text-gray-900 mb-3">✅ Strengths</h3>
        <ul className="space-y-2">
          {feedback.strengths.map((strength, idx) => (
            <li key={idx} className="flex gap-3">
              <span className="text-green-600 font-bold mt-0.5">•</span>
              <span className="text-gray-700">{strength}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Gaps */}
      <div>
        <h3 className="font-semibold text-gray-900 mb-3">🎯 Areas for Improvement</h3>
        <ul className="space-y-2">
          {feedback.gaps.map((gap, idx) => (
            <li key={idx} className="flex gap-3">
              <span className="text-orange-600 font-bold mt-0.5">•</span>
              <span className="text-gray-700">{gap}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Suggestion */}
      <div className="rounded-lg bg-blue-50 border border-blue-200 p-4">
        <h4 className="font-semibold text-blue-900 mb-2">💡 Next Steps</h4>
        <p className="text-blue-800 text-sm">{feedback.suggestion}</p>
      </div>

      {/* Perfect Answer */}
      <div>
        <button
          onClick={() => setShowPerfectAnswer(!showPerfectAnswer)}
          className="w-full rounded-lg bg-purple-50 border border-purple-200 p-4 text-left hover:bg-purple-100 transition-colors"
        >
          <h4 className="font-semibold text-purple-900 flex items-center gap-2">
            <span>{showPerfectAnswer ? '▼' : '▶'}</span>
            🎓 Model Answer
          </h4>
        </button>
        {showPerfectAnswer && (
          <div className="mt-4 rounded-lg bg-gray-50 border border-gray-200 p-4 whitespace-pre-wrap text-gray-700 text-sm leading-relaxed">
            {perfectAnswer}
          </div>
        )}
      </div>
    </div>
  );
}
