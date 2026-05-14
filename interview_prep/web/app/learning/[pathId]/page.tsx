'use client';

import { useState, useEffect, useRef, use } from 'react';
import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

interface LearningMessage {
  type: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface Subsection {
  id: string;
  title: string;
  content: string;
}

interface LearningSection {
  id: string;
  title: string;
  description: string;
  content: string;
  subsections: Subsection[];
  messages: LearningMessage[];
  createdAt: string;
  updatedAt: string;
}

interface LearningPath {
  id: string;
  topic: string;
  userPrompt: string;
  sections: LearningSection[];
  currentSectionId: string;
  createdAt: string;
  updatedAt: string;
}

export default function LearningPathPage({ params }: { params: Promise<{ pathId: string }> }) {
  const { pathId } = use(params);
  const [learningPath, setLearningPath] = useState<LearningPath | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [expandedSubsections, setExpandedSubsections] = useState<Set<string>>(new Set());
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchLearningPath();
  }, [pathId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [learningPath?.currentSectionId]);

  const fetchLearningPath = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_URL}/learning/${pathId}`);
      if (!response.ok) {
        throw new Error('Failed to fetch learning path');
      }
      const data = await response.json();
      setLearningPath(data);
    } catch (err) {
      console.error('Error fetching learning path:', err);
      setError('Failed to load learning path');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !learningPath) return;

    setIsAsking(true);
    setError(null);
    const currentSection = learningPath.sections.find((s) => s.id === learningPath.currentSectionId);
    if (!currentSection) return;

    try {
      const url = `${API_URL}/learning/${pathId}/section/${learningPath.currentSectionId}/ask`;
      console.log('Asking question, URL:', url);

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: response.statusText }));
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      const data = await response.json();
      setLearningPath(data.learningPath);
      setQuestion('');
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      console.error('Error asking question:', errorMessage, err);
      setError(`Failed to answer question: ${errorMessage}`);
    } finally {
      setIsAsking(false);
    }
  };

  const toggleSubsection = (subsectionId: string) => {
    setExpandedSubsections((prev) => {
      const next = new Set(prev);
      if (next.has(subsectionId)) {
        next.delete(subsectionId);
      } else {
        next.add(subsectionId);
      }
      return next;
    });
  };

  const handleSectionChange = async (sectionId: string) => {
    try {
      const url = `${API_URL}/learning/${pathId}/section/${sectionId}`;
      console.log('Switching section, URL:', url);
      console.log('API_URL:', API_URL, 'pathId:', pathId, 'sectionId:', sectionId);

      const response = await fetch(url, {
        method: 'PUT',
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: response.statusText }));
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      const data = await response.json();
      setLearningPath(data);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      console.error('Error switching section:', errorMessage, err);
      setError(`Failed to switch section: ${errorMessage}`);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <p className="text-gray-600 text-lg">Loading learning path...</p>
      </div>
    );
  }

  if (!learningPath) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600 mb-4">Learning path not found</p>
          <Link href="/learning" className="text-blue-600 hover:text-blue-700">
            Back to Learning Paths
          </Link>
        </div>
      </div>
    );
  }

  const currentSection = learningPath.sections.find((s) => s.id === learningPath.currentSectionId);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <Link href="/learning" className="text-blue-600 hover:text-blue-700 text-sm mb-2 inline-block">
                ← Learning Paths
              </Link>
              <h1 className="text-2xl font-bold text-gray-900">{learningPath.topic}</h1>
            </div>
            <div className="text-sm text-gray-600">
              Section {learningPath.sections.findIndex((s) => s.id === learningPath.currentSectionId) + 1} of{' '}
              {learningPath.sections.length}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Sections Navigation */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 space-y-2">
              <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide mb-4">Sections</h2>
              {learningPath.sections.map((section, idx) => (
                <button
                  key={section.id}
                  onClick={() => handleSectionChange(section.id)}
                  className={`w-full text-left px-4 py-3 rounded-lg transition-colors ${
                    section.id === learningPath.currentSectionId
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'
                  }`}
                >
                  <div className="text-sm font-semibold">{idx + 1}. {section.title}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3">
            {error && (
              <div className="mb-6 rounded-lg bg-red-50 border border-red-200 p-4 text-red-700">
                {error}
              </div>
            )}

            {currentSection && (
              <div className="space-y-6">
                {/* Section Header */}
                <div className="rounded-lg bg-white border border-gray-200 p-6 shadow-sm">
                  <h2 className="text-3xl font-bold text-gray-900 mb-2">{currentSection.title}</h2>
                  <p className="text-gray-600">{currentSection.description}</p>
                </div>

                {/* Section Content */}
                <div className="rounded-lg bg-white border border-gray-200 p-6 shadow-sm space-y-6">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-3">Overview</h3>
                    <div className="whitespace-pre-wrap text-gray-700 leading-relaxed bg-gray-50 p-4 rounded-lg">
                      {currentSection.content}
                    </div>
                  </div>

                  {/* Subsections */}
                  {currentSection.subsections && currentSection.subsections.length > 0 && (
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900 mb-3">Deep Dive Topics</h3>
                      <div className="space-y-3">
                        {currentSection.subsections.map((subsection) => (
                          <div key={subsection.id} className="border border-gray-200 rounded-lg overflow-hidden">
                            <button
                              onClick={() => toggleSubsection(subsection.id)}
                              className="w-full px-4 py-3 text-left font-semibold text-gray-900 hover:bg-blue-50 transition-colors flex items-center justify-between bg-gray-50 border-b border-gray-200"
                            >
                              <span>{subsection.title}</span>
                              <span className={`text-blue-600 transform transition-transform ${expandedSubsections.has(subsection.id) ? 'rotate-180' : ''}`}>
                                ▼
                              </span>
                            </button>
                            {expandedSubsections.has(subsection.id) && (
                              <div className="px-4 py-4 bg-white">
                                <div className="whitespace-pre-wrap text-gray-700 leading-relaxed">
                                  {subsection.content}
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Q&A Section */}
                <div className="rounded-lg bg-white border border-gray-200 p-6 shadow-sm">
                  <h3 className="text-xl font-bold text-gray-900 mb-4">Questions & Answers</h3>

                  {/* Messages */}
                  <div className="space-y-4 mb-6 max-h-96 overflow-y-auto bg-gray-50 p-4 rounded-lg">
                    {currentSection.messages.length === 0 ? (
                      <p className="text-gray-500 text-sm italic">
                        Ask a question about this section to get started!
                      </p>
                    ) : (
                      currentSection.messages.map((msg, idx) => (
                        <div key={idx} className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                              msg.type === 'user'
                                ? 'bg-blue-600 text-white rounded-br-none'
                                : 'bg-gray-200 text-gray-900 rounded-bl-none'
                            }`}
                          >
                            <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                          </div>
                        </div>
                      ))
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Question Input */}
                  <form onSubmit={handleAskQuestion} className="space-y-3">
                    <textarea
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="Ask a question about this section..."
                      rows={3}
                      className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                      disabled={isAsking}
                    />
                    <button
                      type="submit"
                      disabled={isAsking || !question.trim()}
                      className="w-full rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {isAsking ? 'Getting answer...' : 'Ask Question'}
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
