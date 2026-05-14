import { promises as fs } from 'fs';
import path from 'path';

export interface SessionRecord {
  id: string;
  question: string;
  answer: string;
  feedback: {
    strengths: string[];
    gaps: string[];
    score: number;
    suggestion: string;
  };
  timestamp: string;
}

export interface TopicStats {
  topic: string;
  subject: string;
  sessions: SessionRecord[];
  stats: {
    avgScore: number;
    sessionCount: number;
    commonGaps: string[];
    lastAttempt: string;
  };
}

export interface SummaryStats {
  totalSessions: number;
  overallScore: number;
  lastUpdated: string;
  topicStats: {
    [key: string]: {
      avgScore: number;
      sessionCount: number;
      lastAttempt: string;
    };
  };
}

const HISTORY_DIR = path.join(process.cwd(), 'history');
const SUMMARY_FILE = path.join(HISTORY_DIR, 'summary.json');

export async function ensureHistoryDir() {
  try {
    await fs.mkdir(HISTORY_DIR, { recursive: true });
  } catch (error) {
    console.error('Error creating history directory:', error);
  }
}

export async function getTopicFilePath(topic: string, subject: string): Promise<string> {
  const topicDir = path.join(HISTORY_DIR, topic);
  await fs.mkdir(topicDir, { recursive: true });
  return path.join(topicDir, `${subject}.json`);
}

export async function loadTopicHistory(topic: string, subject: string): Promise<TopicStats> {
  try {
    const filePath = await getTopicFilePath(topic, subject);
    const content = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    // File doesn't exist yet
    return {
      topic,
      subject,
      sessions: [],
      stats: {
        avgScore: 0,
        sessionCount: 0,
        commonGaps: [],
        lastAttempt: '',
      },
    };
  }
}

export async function saveSession(
  topic: string,
  subject: string,
  question: string,
  answer: string,
  feedback: {
    strengths: string[];
    gaps: string[];
    score: number;
    suggestion: string;
  }
): Promise<SessionRecord> {
  const history = await loadTopicHistory(topic, subject);

  const session: SessionRecord = {
    id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    question,
    answer,
    feedback,
    timestamp: new Date().toISOString(),
  };

  history.sessions.push(session);

  // Recalculate stats
  const scores = history.sessions.map(s => s.feedback.score);
  const allGaps: { [key: string]: number } = {};

  history.sessions.forEach(s => {
    s.feedback.gaps.forEach(gap => {
      allGaps[gap] = (allGaps[gap] || 0) + 1;
    });
  });

  history.stats = {
    avgScore: scores.reduce((a, b) => a + b, 0) / scores.length,
    sessionCount: history.sessions.length,
    commonGaps: Object.entries(allGaps)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([gap]) => gap),
    lastAttempt: session.timestamp,
  };

  // Save topic file
  const filePath = await getTopicFilePath(topic, subject);
  await fs.writeFile(filePath, JSON.stringify(history, null, 2));

  // Update summary
  await updateSummary();

  return session;
}

export async function getSummary(): Promise<SummaryStats> {
  try {
    const content = await fs.readFile(SUMMARY_FILE, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    return {
      totalSessions: 0,
      overallScore: 0,
      lastUpdated: new Date().toISOString(),
      topicStats: {},
    };
  }
}

export async function updateSummary(): Promise<void> {
  try {
    // Read all topic files
    const entries = await fs.readdir(HISTORY_DIR, { withFileTypes: true });
    const topicStats: { [key: string]: { avgScore: number; sessionCount: number; lastAttempt: string } } = {};
    let totalSessions = 0;
    let totalScore = 0;

    for (const entry of entries) {
      if (entry.isDirectory()) {
        const topic = entry.name;
        const topicDir = path.join(HISTORY_DIR, topic);
        const files = await fs.readdir(topicDir);

        for (const file of files) {
          const filePath = path.join(topicDir, file);
          try {
            const content = await fs.readFile(filePath, 'utf-8');
            const data = JSON.parse(content) as TopicStats;

            if (data.stats.sessionCount > 0) {
              const key = `${topic}/${file.replace('.json', '')}`;
              topicStats[key] = {
                avgScore: data.stats.avgScore,
                sessionCount: data.stats.sessionCount,
                lastAttempt: data.stats.lastAttempt,
              };
              totalSessions += data.stats.sessionCount;
              totalScore += data.stats.avgScore * data.stats.sessionCount;
            }
          } catch (error) {
            console.error(`Error reading ${filePath}:`, error);
          }
        }
      }
    }

    const summary: SummaryStats = {
      totalSessions,
      overallScore: totalSessions > 0 ? totalScore / totalSessions : 0,
      lastUpdated: new Date().toISOString(),
      topicStats,
    };

    await fs.writeFile(SUMMARY_FILE, JSON.stringify(summary, null, 2));
  } catch (error) {
    console.error('Error updating summary:', error);
  }
}

export async function getRecentHistory(topic: string, subject: string, limit: number = 5): Promise<SessionRecord[]> {
  const history = await loadTopicHistory(topic, subject);
  return history.sessions.slice(-limit);
}

export function formatHistoryForPrompt(history: TopicStats): string {
  if (history.stats.sessionCount === 0) {
    return 'No previous attempts on this topic.';
  }

  const recentSessions = history.sessions.slice(-3);
  const recentScores = recentSessions.map(s => s.feedback.score).join(', ');

  return `
User's History on "${history.subject}":
- Total attempts: ${history.stats.sessionCount}
- Average score: ${history.stats.avgScore.toFixed(1)}/10
- Recent scores: ${recentScores}
- Common gaps: ${history.stats.commonGaps.join(', ')}
${recentSessions.length > 0 ? `- Last attempt: ${new Date(recentSessions[recentSessions.length - 1].timestamp).toLocaleDateString()}` : ''}
  `.trim();
}
