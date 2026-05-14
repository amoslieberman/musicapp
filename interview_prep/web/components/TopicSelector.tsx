'use client';

import { useState } from 'react';
import { TOPICS, type TopicCategory } from '@/lib/topics';

interface TopicSelectorProps {
  onSelectTopic: (topicId: string, subjectId: string) => void;
  onRandom: () => void;
}

export default function TopicSelector({
  onSelectTopic,
  onRandom,
}: TopicSelectorProps) {
  const [expandedTopic, setExpandedTopic] = useState<string | null>(null);

  const toggleTopic = (topicId: string) => {
    setExpandedTopic(expandedTopic === topicId ? null : topicId);
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2 mb-6">
        <button
          onClick={onRandom}
          className="flex-1 rounded-lg bg-green-600 px-4 py-3 font-medium text-white hover:bg-green-700 transition-colors"
        >
          🎲 Random Topic
        </button>
      </div>

      <div className="space-y-2">
        {TOPICS.map((topic) => (
          <div key={topic.id} className="border border-gray-200 rounded-lg overflow-hidden bg-white">
            {/* Topic Header */}
            <button
              onClick={() => toggleTopic(topic.id)}
              className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors"
            >
              <div className="flex-1 text-left">
                <h3 className="font-semibold text-gray-900">{topic.name}</h3>
                <p className="text-sm text-gray-500 mt-1">{topic.description}</p>
              </div>
              <span className="ml-2 text-gray-400 text-lg">
                {expandedTopic === topic.id ? '▼' : '▶'}
              </span>
            </button>

            {/* Subjects List */}
            {expandedTopic === topic.id && (
              <div className="border-t border-gray-200 bg-gray-50 py-2">
                {topic.subjects.map((subject) => (
                  <button
                    key={subject.id}
                    onClick={() => onSelectTopic(topic.id, subject.id)}
                    className="w-full px-6 py-2 text-left hover:bg-blue-100 transition-colors flex items-start gap-3"
                  >
                    <span className="text-blue-600 mt-0.5">•</span>
                    <div>
                      <p className="font-medium text-gray-900 text-sm">
                        {subject.name}
                      </p>
                      <p className="text-xs text-gray-600 mt-0.5">
                        {subject.description}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
