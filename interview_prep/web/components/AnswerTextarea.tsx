'use client';

import { useState } from 'react';

interface AnswerTextareaProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
}

export default function AnswerTextarea({
  value,
  onChange,
  onSubmit,
  isSubmitting,
}: AnswerTextareaProps) {
  const [charCount, setCharCount] = useState(0);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    onChange(text);
    setCharCount(text.length);
  };

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-8 shadow-sm">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-gray-500">
        Your Answer
      </h2>
      <textarea
        value={value}
        onChange={handleChange}
        placeholder="Type your answer here. Take your time and be thorough..."
        className="mb-4 h-48 w-full resize-none rounded-lg border border-gray-300 bg-gray-50 p-4 font-sans text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-200"
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400">
          {charCount} characters
        </span>
        <button
          onClick={onSubmit}
          disabled={isSubmitting || value.trim().length === 0}
          className="rounded-md bg-blue-600 px-6 py-2 font-medium text-white hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
        >
          {isSubmitting ? 'Submitting...' : 'Submit Answer'}
        </button>
      </div>
    </div>
  );
}
