import { Question } from '../types/index.js';

const dummyQuestions: Question[] = [
  {
    id: '1',
    topic: 'behavioral',
    subject: 'conflict-resolution',
    question: 'Tell me about a time when you had a disagreement with a team member. How did you handle it?',
    tips: [
      {
        heading: 'Use the STAR method',
        body: 'Situation, Task, Action, Result. This structure helps organize your story clearly.',
      },
      {
        heading: 'Focus on resolution',
        body: 'Show how you worked toward a positive outcome, not just the problem itself.',
      },
      {
        heading: 'Be specific',
        body: 'Use concrete details and numbers where possible to make your answer memorable.',
      },
    ],
  },
  {
    id: '2',
    topic: 'behavioral',
    subject: 'failure-and-growth',
    question: 'Describe a situation where you failed. What did you learn from it?',
    tips: [
      {
        heading: 'Pick a real failure',
        body: 'Avoid trivial mistakes. Choose something meaningful that had real impact.',
      },
      {
        heading: 'Own the mistake',
        body: 'Take responsibility without making excuses. Show maturity and self-awareness.',
      },
      {
        heading: 'Emphasize learning',
        body: 'Clearly articulate what you learned and how you applied that lesson later.',
      },
    ],
  },
  {
    id: '3',
    topic: 'behavioral',
    subject: 'leadership',
    question: 'Give an example of when you led a team or project. What challenges did you face?',
    tips: [
      {
        heading: 'Define your role clearly',
        body: 'Explain your leadership position and scope of responsibility.',
      },
      {
        heading: 'Discuss challenges honestly',
        body: 'Show critical thinking by addressing real obstacles you encountered.',
      },
      {
        heading: 'Highlight team impact',
        body: 'Discuss how your leadership improved outcomes, not just what you did personally.',
      },
    ],
  },
  {
    id: '4',
    topic: 'technical',
    subject: 'system-design',
    question: 'How would you design a URL shortening service like bit.ly? Walk me through your approach.',
    tips: [
      {
        heading: 'Start with requirements',
        body: 'Clarify scope: read/write ratio, scale, consistency needs, geographic distribution.',
      },
      {
        heading: 'Discuss tradeoffs',
        body: 'Database choice, caching strategy, hashing algorithm, collision handling.',
      },
      {
        heading: 'Consider growth',
        body: 'How does your design scale to billions of URLs? Where are bottlenecks?',
      },
    ],
  },
  {
    id: '5',
    topic: 'technical',
    subject: 'databases',
    question: 'When would you use a NoSQL database instead of a relational database? Give examples.',
    tips: [
      {
        heading: 'Know your tradeoffs',
        body: 'SQL: structured, ACID, complex queries. NoSQL: flexible schema, horizontal scaling.',
      },
      {
        heading: 'Real-world examples',
        body: 'Document stores (MongoDB), key-value (Redis), graph (Neo4j), time-series (InfluxDB).',
      },
      {
        heading: 'Practical scenarios',
        body: 'When do you choose each? Examples: user profiles (SQL), user sessions (NoSQL).',
      },
    ],
  },
  {
    id: '6',
    topic: 'frontend',
    subject: 'react',
    question: 'Explain how React hooks work. What problem do they solve compared to class components?',
    tips: [
      {
        heading: 'Know the lifecycle',
        body: 'useState for state, useEffect for side effects, useContext for global state.',
      },
      {
        heading: 'Advantages of hooks',
        body: 'Code reuse through custom hooks, simpler logic, no "this" binding issues.',
      },
      {
        heading: 'Common pitfalls',
        body: 'Dependency arrays, closure issues, rules of hooks - be ready to discuss these.',
      },
    ],
  },
  {
    id: '7',
    topic: 'frontend',
    subject: 'performance',
    question: 'How would you optimize the performance of a React application that has become slow?',
    tips: [
      {
        heading: 'Start with measurement',
        body: 'Use DevTools, Lighthouse, profiler to identify actual bottlenecks, not guesses.',
      },
      {
        heading: 'Key optimization strategies',
        body: 'Code splitting, lazy loading, memoization, virtual lists, reducing re-renders.',
      },
      {
        heading: 'Bundle analysis',
        body: 'Be familiar with tools like webpack-bundle-analyzer and strategies to reduce bundle size.',
      },
    ],
  },
  {
    id: '8',
    topic: 'backend',
    subject: 'rest-api-design',
    question: 'What makes a good REST API? How would you design the endpoints for a blog platform?',
    tips: [
      {
        heading: 'REST principles',
        body: 'Stateless, resource-oriented, use HTTP methods correctly (GET, POST, PUT, DELETE).',
      },
      {
        heading: 'Endpoint design',
        body: '/posts, /posts/:id, /posts/:id/comments. Keep it intuitive and consistent.',
      },
      {
        heading: 'Best practices',
        body: 'Versioning, status codes, error handling, pagination, filtering, authentication.',
      },
    ],
  },
  {
    id: '9',
    topic: 'algorithms',
    subject: 'arrays-and-strings',
    question: 'Given an array of integers, find two numbers that add up to a target sum. What is your approach?',
    tips: [
      {
        heading: 'Clarify the problem',
        body: 'Can there be duplicates? Must return indices or values? Are there constraints on space?',
      },
      {
        heading: 'Optimize the solution',
        body: 'Brute force is O(n²). Two pointers or hash map gets you to O(n). Explain the tradeoff.',
      },
      {
        heading: 'Consider edge cases',
        body: 'Empty array, duplicate values, negative numbers, same element twice.',
      },
    ],
  },
  {
    id: '10',
    topic: 'algorithms',
    subject: 'trees-and-graphs',
    question: 'How would you determine if a binary tree is balanced? Explain your algorithm.',
    tips: [
      {
        heading: 'Define balanced',
        body: 'Heights of left and right subtrees differ by at most 1 at each node.',
      },
      {
        heading: 'Efficient solution',
        body: 'Use DFS with early termination. Time: O(n), Space: O(h). Naive approach is O(n²).',
      },
      {
        heading: 'Code it up',
        body: 'Be ready to write clean, tested code. Handle null pointers and edge cases.',
      },
    ],
  },
  {
    id: '11',
    topic: 'devops',
    subject: 'docker',
    question: 'Explain how Docker works and why it is useful. How would you containerize a Node.js application?',
    tips: [
      {
        heading: 'Understand containers',
        body: 'Lightweight, isolated environments that package code and dependencies together.',
      },
      {
        heading: 'Key concepts',
        body: 'Images, containers, registries, layers. Know the difference between RUN, CMD, ENTRYPOINT.',
      },
      {
        heading: 'Best practices',
        body: 'Multi-stage builds, minimal base images, .dockerignore, security considerations.',
      },
    ],
  },
  {
    id: '12',
    topic: 'devops',
    subject: 'ci-cd',
    question: 'What is a CI/CD pipeline and how would you set one up for a web application?',
    tips: [
      {
        heading: 'Understand the flow',
        body: 'Continuous Integration: code pushed → tests run → merge. Continuous Deployment: auto deploy.',
      },
      {
        heading: 'Key stages',
        body: 'Build, test, security scanning, staging deployment, production deployment.',
      },
      {
        heading: 'Tools and strategies',
        body: 'GitHub Actions, Jenkins, GitLab CI. Feature flags, blue-green deployment, rollback strategy.',
      },
    ],
  },
];

export function getQuestion(): Question {
  const randomIndex = Math.floor(Math.random() * dummyQuestions.length);
  return dummyQuestions[randomIndex];
}
