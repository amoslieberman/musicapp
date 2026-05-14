'use client';

import { useState } from 'react';
import { Question } from '@/types';

interface TipsPanelProps {
  tips: Question['tips'];
}

export default function TipsPanel({ tips }: TipsPanelProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center gap-3 px-8 py-6 hover:bg-gray-50"
      >
        <span className="text-xl text-gray-600">
          {isOpen ? '▼' : '▶'}
        </span>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
          Tips & Learning
        </h2>
      </button>

      {isOpen && (
        <div className="border-t border-gray-200 px-8 py-6">
          <div className="space-y-4">
            {tips.map((tip, index) => (
              <div key={index} className="space-y-2">
                <h3 className="font-semibold text-gray-900">
                  • {tip.heading}
                </h3>
                <p className="ml-6 text-gray-600 text-sm leading-relaxed">
                  {tip.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
