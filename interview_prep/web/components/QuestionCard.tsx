'use client';

interface QuestionCardProps {
  question: string | null;
  isLoading: boolean;
  onNextQuestion: () => void;
}

export default function QuestionCard({
  question,
  isLoading,
  onNextQuestion,
}: QuestionCardProps) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-8 shadow-sm">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-gray-500">
        Interview Question
      </h2>
      {isLoading ? (
        <div className="space-y-3">
          <div className="h-6 w-3/4 animate-pulse rounded bg-gray-200"></div>
          <div className="h-6 w-full animate-pulse rounded bg-gray-200"></div>
          <div className="h-6 w-2/3 animate-pulse rounded bg-gray-200"></div>
          <div className="h-6 w-4/5 animate-pulse rounded bg-gray-200"></div>
        </div>
      ) : question ? (
        <div>
          <p className="mb-6 text-lg text-gray-800 leading-relaxed whitespace-pre-wrap">
            {question}
          </p>
          <div className="flex justify-end">
            <button
              onClick={onNextQuestion}
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-md bg-blue-50 px-4 py-2 font-medium text-blue-600 hover:bg-blue-100 disabled:opacity-50"
            >
              🔄 New Question
            </button>
          </div>
        </div>
      ) : (
        <p className="text-gray-400">No question loaded</p>
      )}
    </div>
  );
}
