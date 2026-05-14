'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

interface LearningPathSummary {
  id: string;
  topic: string;
  createdAt: string;
}

export default function LearningPage() {
  const [paths, setPaths] = useState<LearningPathSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [topic, setTopic] = useState('');
  const [userPrompt, setUserPrompt] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    fetchPaths();
  }, []);

  const fetchPaths = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_URL}/learning`);
      if (!response.ok) {
        throw new Error('Failed to fetch learning paths');
      }
      const data = await response.json();
      setPaths(data);
    } catch (err) {
      console.error('Error fetching paths:', err);
      setError('Failed to load learning paths');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreatePath = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || !userPrompt.trim()) {
      setError('Please fill in all fields');
      return;
    }

    setIsCreating(true);
    setError(null);

    try {
      const response = await fetch(`${API_URL}/learning`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, userPrompt }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create learning path');
      }

      const newPath = await response.json();
      setPaths([newPath, ...paths]);
      setTopic('');
      setUserPrompt('');
      setShowForm(false);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(`Failed to create path: ${errorMessage}`);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-gray-900">Learning Paths</h1>
            <p className="mt-2 text-gray-600">
              Create structured learning paths for any topic and learn interactively
            </p>
          </div>
          <Link
            href="/"
            className="rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700"
          >
            ← Back Home
          </Link>
        </div>

        {error && (
          <div className="mb-6 rounded-lg bg-red-50 border border-red-200 p-4 text-red-700">
            {error}
          </div>
        )}

        {/* Create New Path Form */}
        {!showForm ? (
          <div className="mb-8">
            <button
              onClick={() => setShowForm(true)}
              className="w-full rounded-lg bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 font-medium text-white hover:from-blue-700 hover:to-blue-800 transition-all text-lg"
            >
              + Create New Learning Path
            </button>
          </div>
        ) : (
          <div className="mb-8 rounded-lg bg-white border border-gray-200 p-6 shadow-sm">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">New Learning Path</h2>
            <form onSubmit={handleCreatePath} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Topic
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., React Hooks, System Design, Advanced Python"
                  className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  disabled={isCreating}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Your Learning Goal
                </label>
                <textarea
                  value={userPrompt}
                  onChange={(e) => setUserPrompt(e.target.value)}
                  placeholder="What specifically do you want to learn? e.g., 'I want to master useState and useEffect for managing component state and side effects' or 'Learn how to design a scalable social media platform'"
                  rows={4}
                  className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  disabled={isCreating}
                />
              </div>

              <div className="flex gap-4">
                <button
                  type="submit"
                  disabled={isCreating}
                  className="flex-1 rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isCreating ? 'Generating...' : 'Create Path'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  disabled={isCreating}
                  className="flex-1 rounded-lg border border-gray-300 px-6 py-3 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Learning Paths List */}
        {isLoading ? (
          <div className="text-center py-12">
            <p className="text-gray-600">Loading learning paths...</p>
          </div>
        ) : paths.length === 0 ? (
          <div className="rounded-lg bg-white border border-gray-200 p-12 text-center">
            <p className="text-gray-600 mb-4">No learning paths yet. Create your first one!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {paths.map((path) => (
              <Link
                key={path.id}
                href={`/learning/${path.id}`}
                className="rounded-lg bg-white border border-gray-200 p-6 shadow-sm hover:shadow-md hover:border-blue-300 transition-all"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="text-xl font-bold text-gray-900">{path.topic}</h3>
                    <p className="text-sm text-gray-600 mt-1">
                      Created {new Date(path.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="text-blue-600 text-2xl">→</div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
