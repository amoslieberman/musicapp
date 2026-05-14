'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

interface TopicStat {
  avgScore: number;
  sessionCount: number;
  lastAttempt: string;
}

interface Summary {
  totalSessions: number;
  overallScore: number;
  lastUpdated: string;
  topicStats: { [key: string]: TopicStat };
}

export default function StatsPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_URL}/stats`);
      if (!response.ok) {
        throw new Error('Failed to fetch stats');
      }
      const data = await response.json();
      setSummary(data);
    } catch (err) {
      console.error('Error fetching stats:', err);
      setError('Failed to load stats. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 8) return 'text-green-600 bg-green-50';
    if (score >= 6) return 'text-blue-600 bg-blue-50';
    if (score >= 4) return 'text-yellow-600 bg-yellow-50';
    return 'text-red-600 bg-red-50';
  };

  const getScoreBadgeColor = (score: number) => {
    if (score >= 8) return 'bg-green-100 text-green-700';
    if (score >= 6) return 'bg-blue-100 text-blue-700';
    if (score >= 4) return 'bg-yellow-100 text-yellow-700';
    return 'bg-red-100 text-red-700';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-gray-900">Progress Dashboard</h1>
            <p className="mt-2 text-gray-600">Track your interview preparation progress</p>
          </div>
          <Link
            href="/"
            className="rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700"
          >
            ← Back to Practice
          </Link>
        </div>

        {error && (
          <div className="mb-6 rounded-lg bg-red-50 border border-red-200 p-4 text-red-700">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="text-center py-12">
            <p className="text-gray-600">Loading your progress...</p>
          </div>
        ) : summary ? (
          <div className="space-y-8">
            {/* Overall Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Overall Score */}
              <div className={`rounded-lg p-6 text-center ${getScoreColor(summary.overallScore)}`}>
                <p className="text-sm font-semibold uppercase tracking-wide mb-2">
                  Overall Score
                </p>
                <p className="text-5xl font-bold">{summary.overallScore.toFixed(1)}</p>
                <p className="text-sm mt-2">out of 10</p>
              </div>

              {/* Total Sessions */}
              <div className="rounded-lg bg-white border border-gray-200 p-6 text-center shadow-sm">
                <p className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-2">
                  Total Attempts
                </p>
                <p className="text-5xl font-bold text-blue-600">{summary.totalSessions}</p>
                <p className="text-sm text-gray-600 mt-2">questions answered</p>
              </div>

              {/* Topics Covered */}
              <div className="rounded-lg bg-white border border-gray-200 p-6 text-center shadow-sm">
                <p className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-2">
                  Topics Covered
                </p>
                <p className="text-5xl font-bold text-purple-600">
                  {Object.keys(summary.topicStats).length}
                </p>
                <p className="text-sm text-gray-600 mt-2">different topics</p>
              </div>
            </div>

            {/* Topic Breakdown */}
            {Object.keys(summary.topicStats).length > 0 && (
              <div className="rounded-lg bg-white border border-gray-200 p-8 shadow-sm">
                <h2 className="text-2xl font-bold text-gray-900 mb-6">Performance by Topic</h2>
                <div className="space-y-4">
                  {Object.entries(summary.topicStats)
                    .sort(([, a], [, b]) => b.avgScore - a.avgScore)
                    .map(([topicPath, stats]) => {
                      const [topic, subject] = topicPath.split('/');
                      const lastAttemptDate = new Date(stats.lastAttempt);
                      const daysAgo = Math.floor(
                        (Date.now() - lastAttemptDate.getTime()) / (1000 * 60 * 60 * 24)
                      );

                      return (
                        <div
                          key={topicPath}
                          className="flex items-center justify-between p-4 rounded-lg bg-gray-50 border border-gray-200 hover:bg-gray-100 transition-colors"
                        >
                          <div className="flex-1">
                            <h3 className="font-semibold text-gray-900 capitalize">
                              {topic.replace(/_/g, ' ')} → {subject.replace(/_/g, ' ')}
                            </h3>
                            <p className="text-sm text-gray-600 mt-1">
                              {stats.sessionCount} attempt{stats.sessionCount !== 1 ? 's' : ''}{' '}
                              •{' '}
                              {daysAgo === 0
                                ? 'Today'
                                : daysAgo === 1
                                ? 'Yesterday'
                                : `${daysAgo} days ago`}
                            </p>
                          </div>

                          {/* Score Bar */}
                          <div className="flex items-center gap-4">
                            <div className="w-32">
                              <div className="h-2 bg-gray-300 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-gradient-to-r from-blue-500 to-blue-600"
                                  style={{ width: `${(stats.avgScore / 10) * 100}%` }}
                                />
                              </div>
                            </div>
                            <div
                              className={`px-3 py-1 rounded-full font-semibold text-sm ${getScoreBadgeColor(
                                stats.avgScore
                              )}`}
                            >
                              {stats.avgScore.toFixed(1)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Last Updated */}
            <div className="text-center text-sm text-gray-600">
              Last updated: {new Date(summary.lastUpdated).toLocaleString()}
            </div>
          </div>
        ) : (
          <div className="rounded-lg bg-white border border-gray-200 p-12 text-center">
            <p className="text-gray-600 mb-4">
              No practice sessions yet. Start practicing to see your progress!
            </p>
            <Link href="/" className="inline-block rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700">
              Start Practicing
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
