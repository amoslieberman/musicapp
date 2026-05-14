import { promises as fs } from 'fs';
import path from 'path';
import { randomBytes } from 'crypto';

const LEARNING_DIR = path.join(process.cwd(), 'learning');

function generateId(): string {
  return randomBytes(4).toString('hex');
}

export interface LearningMessage {
  type: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface Subsection {
  id: string;
  title: string;
  content: string;
}

export interface LearningSection {
  id: string;
  title: string;
  description: string;
  content: string;
  subsections: Subsection[];
  messages: LearningMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface LearningPath {
  id: string;
  topic: string;
  userPrompt: string;
  sections: LearningSection[];
  currentSectionId: string;
  createdAt: string;
  updatedAt: string;
}

export async function ensureLearningDir() {
  try {
    await fs.mkdir(LEARNING_DIR, { recursive: true });
  } catch (error) {
    console.error('Error creating learning directory:', error);
  }
}

export async function getLearningFilePath(pathId: string): Promise<string> {
  const learningPathDir = path.join(LEARNING_DIR, pathId);
  await fs.mkdir(learningPathDir, { recursive: true });
  return path.join(learningPathDir, 'path.json');
}

export async function createLearningPath(
  topic: string,
  userPrompt: string,
  sections: Array<{ title: string; description: string; content: string; subsections?: Array<{ title: string; content: string }> }>
): Promise<LearningPath> {
  const id = generateId();
  const now = new Date().toISOString();

  const sectionObjs = sections.map((section) => ({
    id: generateId(),
    title: section.title,
    description: section.description,
    content: section.content,
    subsections: (section.subsections || []).map((sub) => ({
      id: generateId(),
      title: sub.title,
      content: sub.content,
    })),
    messages: [],
    createdAt: now,
    updatedAt: now,
  }));

  const learningPath: LearningPath = {
    id,
    topic,
    userPrompt,
    sections: sectionObjs,
    currentSectionId: sectionObjs[0]?.id || '',
    createdAt: now,
    updatedAt: now,
  };

  const filePath = await getLearningFilePath(id);
  await fs.writeFile(filePath, JSON.stringify(learningPath, null, 2));

  // Add to index
  await addToLearningIndex(id, topic);

  return learningPath;
}

export async function getLearningPath(pathId: string): Promise<LearningPath | null> {
  try {
    const filePath = await getLearningFilePath(pathId);
    const content = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    return null;
  }
}

export async function addMessageToSection(
  pathId: string,
  sectionId: string,
  message: LearningMessage
): Promise<LearningPath | null> {
  try {
    const learningPath = await getLearningPath(pathId);
    if (!learningPath) return null;

    const section = learningPath.sections.find((s) => s.id === sectionId);
    if (!section) return null;

    section.messages.push(message);
    section.updatedAt = new Date().toISOString();
    learningPath.updatedAt = new Date().toISOString();

    const filePath = await getLearningFilePath(pathId);
    await fs.writeFile(filePath, JSON.stringify(learningPath, null, 2));

    return learningPath;
  } catch (error) {
    console.error('Error adding message to section:', error);
    return null;
  }
}

export async function setCurrentSection(
  pathId: string,
  sectionId: string
): Promise<LearningPath | null> {
  try {
    const learningPath = await getLearningPath(pathId);
    if (!learningPath) return null;

    learningPath.currentSectionId = sectionId;
    learningPath.updatedAt = new Date().toISOString();

    const filePath = await getLearningFilePath(pathId);
    await fs.writeFile(filePath, JSON.stringify(learningPath, null, 2));

    return learningPath;
  } catch (error) {
    console.error('Error setting current section:', error);
    return null;
  }
}

export async function listLearningPaths(): Promise<Array<{ id: string; topic: string; createdAt: string }>> {
  try {
    const entries = await fs.readdir(LEARNING_DIR, { withFileTypes: true });
    const paths = [];

    for (const entry of entries) {
      if (entry.isDirectory()) {
        try {
          const filePath = path.join(LEARNING_DIR, entry.name, 'path.json');
          const content = await fs.readFile(filePath, 'utf-8');
          const learningPath = JSON.parse(content) as LearningPath;
          paths.push({
            id: learningPath.id,
            topic: learningPath.topic,
            createdAt: learningPath.createdAt,
          });
        } catch (error) {
          // Skip invalid entries
        }
      }
    }

    return paths.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    console.error('Error listing learning paths:', error);
    return [];
  }
}

async function addToLearningIndex(pathId: string, topic: string): Promise<void> {
  // This is optional for now since listLearningPaths reads directories
}
