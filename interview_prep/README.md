# Interview Prep - Adaptive System

An intelligent interview preparation tool with OpenAI-powered adaptive question generation and file system-based history tracking.

## Architecture

```
Frontend (Next.js)
├─ Topic Selector (hardcoded tree)
├─ Question Display
├─ Answer Input
└─ Feedback Panel

Backend (Fastify)
├─ /question (generates adaptive questions using OpenAI + history)
├─ /answer (evaluates answers using OpenAI, saves to history)
└─ File System History
   ├─ summary.json (overall stats)
   └─ {topic}/{subject}.json (topic-specific history)
```

## Stack

- **Frontend**: Next.js 14+ (App Router) + TypeScript + Tailwind CSS
- **Backend**: Fastify + TypeScript
- **LLM**: OpenAI GPT-4o
- **Storage**: File system (history folder)

## Getting Started

### Prerequisites
- Node.js 18+
- OpenAI API key

### 1. Set API Keys

**API Key:**
```bash
# api/.env.local
OPENAI_API_KEY=sk-your-key-here
```

**Frontend:**
```bash
# web/.env.local
NEXT_PUBLIC_API_URL=http://localhost:3001
```

### 2. Install Dependencies

```bash
cd ~/development/interview_prep
npm run install:all
```

### 3. Start Development

```bash
npm run dev
```

- Frontend: http://localhost:3000
- API: http://localhost:3001

## How It Works

### 1. Select a Topic
- Browse the **6 major categories** and **40+ subcategories**
- Or click **"🎲 Random Topic"** for a surprise

Example categories:
- Applied AI & LLMs (Claude API, prompting, RAG, agents)
- Python Programming (OOP, async, data processing, testing)
- Data Structures & Algorithms
- System Design
- And more...

### 2. Get an Adaptive Question
- Frontend: `GET /question?topic=python&subject=async_programming`
- Backend:
  1. Loads your history for that topic/subject
  2. Summarizes: scores, gaps, recent attempts
  3. Sends to OpenAI: **topic + your history context**
  4. OpenAI generates a targeted question
  5. Returns question to frontend

**History context example:**
```
User's History on "async_programming":
- Total attempts: 5
- Average score: 6.8/10
- Recent scores: 6, 7, 5
- Common gaps: Error handling, Event loop understanding
- Last attempt: 5/12/2025
```

### 3. Answer the Question
- Type your response in the textarea
- Click "Submit Answer"

### 4. Get Intelligent Feedback
- Frontend: `POST /answer` with question + your answer
- Backend:
  1. Sends to OpenAI: "Evaluate this answer"
  2. OpenAI returns JSON feedback:
     ```json
     {
       "strengths": ["Good understanding of asyncio basics", "Mentioned event loop"],
       "gaps": ["Didn't explain error handling", "Missing context manager patterns"],
       "score": 7,
       "suggestion": "Research asyncio exception handling patterns next"
     }
     ```
  3. Saves to file system history
  4. Returns feedback to frontend

### 5. Review & Improve
- See your score, strengths, gaps, and next steps
- Click "Next Question" to get another adaptive question (with updated history context)
- Click "Change Topic" to switch areas

## File System History Structure

```
history/
├── summary.json
│   {
│     "totalSessions": 45,
│     "overallScore": 7.2,
│     "lastUpdated": "2025-05-12T...",
│     "topicStats": {
│       "python/async_programming": {
│         "avgScore": 6.8,
│         "sessionCount": 5,
│         "lastAttempt": "2025-05-12T..."
│       }
│     }
│   }
├── python/
│   ├── async_programming.json
│   ├── oop.json
│   └── ...
├── applied_ai/
│   ├── llm_fundamentals.json
│   └── ...
└── algorithms/
    └── ...
```

**Each topic file contains:**
```json
{
  "topic": "python",
  "subject": "async_programming",
  "sessions": [
    {
      "id": "uuid",
      "question": "Explain the asyncio event loop...",
      "answer": "The event loop is...",
      "feedback": {
        "strengths": [...],
        "gaps": [...],
        "score": 7,
        "suggestion": "..."
      },
      "timestamp": "2025-05-12T14:30:00Z"
    }
  ],
  "stats": {
    "avgScore": 6.8,
    "sessionCount": 5,
    "commonGaps": ["Error handling", "Event loop"],
    "lastAttempt": "2025-05-12T14:30:00Z"
  }
}
```

## Features

### ✅ Implemented
- **Topic Selector**: 6 categories, 40+ subcategories (all hardcoded in `web/lib/topics.ts`)
- **Adaptive Questions**: OpenAI generates questions targeting user's weak areas
- **Answer Evaluation**: OpenAI scores answers and identifies gaps
- **File System History**: JSON files track all sessions and performance
- **Summary Stats**: Overall score + topic-specific breakdown
- **Smart Context**: OpenAI gets full history when generating questions

### 🔄 Data Flow
1. User selects topic → API gets history for that topic
2. OpenAI sees topic + history context
3. OpenAI generates a question (targets gaps if any)
4. User answers → OpenAI evaluates + identifies new gaps
5. Feedback saved to history
6. Next question uses updated history context

## API Endpoints

### GET /question
```
Query params:
- topic: "python" (required)
- subject: "async_programming" (required)

Response:
{
  "question": "Explain the asyncio event loop...",
  "topic": "python",
  "subject": "async_programming"
}
```

### POST /answer
```
Body:
{
  "topic": "python",
  "subject": "async_programming",
  "question": "Explain the asyncio event loop...",
  "answer": "The event loop is..."
}

Response:
{
  "feedback": {
    "strengths": [...],
    "gaps": [...],
    "score": 7,
    "suggestion": "..."
  }
}
```

## Project Structure

```
interview_prep/
├── web/                      # Next.js frontend
│   ├── app/page.tsx         # Main flow controller
│   ├── components/
│   │   ├── TopicSelector.tsx    # Category browser
│   │   ├── QuestionCard.tsx     # Question display
│   │   ├── AnswerTextarea.tsx   # Input
│   │   └── FeedbackPanel.tsx    # Results display
│   ├── lib/topics.ts        # Hardcoded category tree
│   └── types/index.ts       # TypeScript types
├── api/                      # Fastify backend
│   ├── src/
│   │   ├── index.ts         # Server setup
│   │   ├── routes/
│   │   │   ├── question.ts  # Question generation
│   │   │   └── answer.ts    # Answer evaluation
│   │   └── utils/
│   │       ├── openai.ts    # OpenAI API calls
│   │       └── history.ts   # File system history
│   ├── .env.local           # OpenAI API key
│   └── package.json
├── history/                 # Auto-created file system storage
├── package.json            # Root scripts
└── README.md
```

## Configuration

### Adding Custom Topics

Edit `web/lib/topics.ts`:

```typescript
export const TOPICS: TopicCategory[] = [
  {
    id: 'my_topic',
    name: 'My Topic',
    description: 'Description',
    subjects: [
      { id: 'sub1', name: 'Subtopic 1', description: '...' }
    ]
  }
];
```

### Changing OpenAI Model

Edit `api/src/utils/openai.ts`:
```typescript
const response = await openai.chat.completions.create({
  model: 'gpt-4-turbo',  // Change here
  // ...
});
```

## Troubleshooting

**"Failed to generate question"**
- Check OPENAI_API_KEY in api/.env.local
- Verify API key has credits remaining

**"Cannot reach API"**
- Check API is running on port 3001: `curl http://localhost:3001/question?topic=python&subject=oop`
- Check CORS is enabled in api/src/index.ts

**History not saving**
- Verify `history/` folder exists and is writable
- Check backend logs for file system errors

## Future Enhancements

- [ ] Audio recording (speech-to-text)
- [ ] Progress dashboard with charts
- [ ] Topic recommendations based on weak areas
- [ ] Spaced repetition scheduling
- [ ] Export progress reports
- [ ] Multi-user support
- [ ] Real-time collaborative learning

## Environment Variables

```bash
# api/.env.local
OPENAI_API_KEY=sk-your-key

# web/.env.local
NEXT_PUBLIC_API_URL=http://localhost:3001
```

---

Built with Next.js, Fastify, and OpenAI GPT-4o
