export interface TopicSubject {
  id: string;
  name: string;
  description: string;
}

export interface TopicCategory {
  id: string;
  name: string;
  description: string;
  subjects: TopicSubject[];
}

export const TOPICS: TopicCategory[] = [
  {
    id: 'applied_ai',
    name: 'Applied AI & LLMs',
    description: 'Practical AI, transformers, prompting, and LLM applications',
    subjects: [
      { id: 'llm_fundamentals', name: 'LLM Fundamentals', description: 'Transformers, tokenization, attention, context windows' },
      { id: 'prompt_engineering', name: 'Prompt Engineering', description: 'Zero-shot, few-shot, chain-of-thought, system prompts' },
      { id: 'claude_api', name: 'Claude API & Features', description: 'Vision, tool_use, streaming, caching, thinking' },
      { id: 'rag', name: 'RAG Systems', description: 'Retrieval-augmented generation, embeddings, vector databases' },
      { id: 'finetuning', name: 'Fine-tuning & Training', description: 'Fine-tuning vs in-context learning, LoRA, data preparation' },
      { id: 'production_ml', name: 'Production & Deployment', description: 'Monitoring, latency, costs, error handling, fallbacks' },
      { id: 'evaluation', name: 'Evaluation & Testing', description: 'Metrics, BLEU, ROUGE, human evaluation, automated testing' },
      { id: 'agentic_systems', name: 'Agentic Systems', description: 'Autonomous agents, reasoning loops, tool selection, memory' },
    ],
  },
  {
    id: 'python',
    name: 'Python Programming',
    description: 'Core Python, OOP, data processing, async, testing',
    subjects: [
      { id: 'core_python', name: 'Core Python & Syntax', description: 'Decorators, generators, comprehensions, *args, **kwargs' },
      { id: 'oop', name: 'Object-Oriented Programming', description: 'Inheritance, polymorphism, MRO, abstract classes, mixins' },
      { id: 'stdlib', name: 'Standard Library', description: 'Collections, itertools, functools, contextlib, pathlib' },
      { id: 'data_processing', name: 'Data Processing', description: 'NumPy, Pandas, broadcasting, vectorization, optimization' },
      { id: 'async', name: 'Async & Concurrency', description: 'asyncio, event loop, threading, multiprocessing, race conditions' },
      { id: 'testing', name: 'Testing & Debugging', description: 'pytest, fixtures, mocks, parametrization, profiling' },
      { id: 'performance', name: 'Performance & Optimization', description: 'Profiling, caching, memory optimization, complexity analysis' },
      { id: 'web_frameworks', name: 'Web Frameworks', description: 'FastAPI, Flask, dependency injection, middleware, validation' },
    ],
  },
  {
    id: 'claude_integration',
    name: 'Claude & LLM Integration',
    description: 'Building with Claude API, practical patterns, applications',
    subjects: [
      { id: 'api_basics', name: 'API Basics', description: 'Client setup, sync/async, error handling, retries, token tracking' },
      { id: 'building_apps', name: 'Building Applications', description: 'Chatbots, multi-turn conversations, Q&A, document analysis' },
      { id: 'advanced_features', name: 'Advanced Features', description: 'Vision, tool_use, thinking, streaming, extended thinking' },
      { id: 'production_patterns', name: 'Production Patterns', description: 'Exponential backoff, batching, caching, timeouts, circuit breakers' },
      { id: 'agents', name: 'Agentic Systems', description: 'Autonomous agents, reasoning loops, planning, memory, evaluation' },
      { id: 'use_cases', name: 'Real-World Use Cases', description: 'Code review, data analysis, tutoring, summarization, support' },
    ],
  },
  {
    id: 'data_structures',
    name: 'Data Structures',
    description: 'Arrays, linked lists, trees, graphs, hash tables',
    subjects: [
      { id: 'arrays_strings', name: 'Arrays & Strings', description: 'Reversal, two-pointers, sliding window, prefix sums' },
      { id: 'linked_lists', name: 'Linked Lists', description: 'Cycle detection, reversal, middle finding, merging' },
      { id: 'stacks_queues', name: 'Stacks & Queues', description: 'LIFO/FIFO, min stack, balanced parentheses, priority queues' },
      { id: 'trees', name: 'Trees', description: 'Traversals, BST, balancing, LCA, serialization, tries' },
      { id: 'graphs', name: 'Graphs', description: 'DFS, BFS, Dijkstra, topological sort, MST, cycle detection' },
      { id: 'hash_tables', name: 'Hash Tables & Sets', description: 'Hash functions, collisions, load factors, bloom filters' },
      { id: 'heaps', name: 'Heaps & Priority Queues', description: 'Min/max heap, heapify, K largest, merge K lists' },
      { id: 'advanced', name: 'Advanced Structures', description: 'Segment trees, union-find, Fenwick trees, suffix arrays' },
    ],
  },
  {
    id: 'algorithms',
    name: 'Algorithms',
    description: 'Sorting, searching, DP, greedy, graph algorithms',
    subjects: [
      { id: 'sorting_searching', name: 'Sorting & Searching', description: 'Quicksort, mergesort, binary search, Kth element' },
      { id: 'dynamic_programming', name: 'Dynamic Programming', description: 'Memoization, tabulation, knapsack, LCS, edit distance' },
      { id: 'greedy', name: 'Greedy Algorithms', description: 'Activity selection, interval scheduling, Huffman coding, MST' },
      { id: 'backtracking', name: 'Backtracking & Recursion', description: 'N-Queens, permutations, Sudoku, word search' },
      { id: 'strings', name: 'String Algorithms', description: 'KMP, Rabin-Karp, pattern matching, palindromes' },
      { id: 'graph_advanced', name: 'Graph Algorithms (Advanced)', description: 'Bellman-Ford, Floyd-Warshall, max flow, bipartite matching' },
      { id: 'number_theory', name: 'Number Theory & Bit Manipulation', description: 'GCD, primes, modular arithmetic, XOR, bit tricks' },
      { id: 'optimization', name: 'Optimization Techniques', description: 'Binary lifting, memoization, meet-in-middle, complexity' },
    ],
  },
  {
    id: 'system_design',
    name: 'System Design',
    description: 'Design patterns, scalability, distributed systems',
    subjects: [
      { id: 'design_patterns', name: 'Design Patterns', description: 'Caching (LRU), rate limiting, pub/sub, counters, chat' },
      { id: 'scalability', name: 'Scalability & Distribution', description: 'Distributed algorithms, load balancing, sharding, replication' },
      { id: 'databases', name: 'Database Design', description: 'SQL vs NoSQL, indexing, transactions, consistency models' },
    ],
  },
  {
    id: 'practical_projects',
    name: 'Practical Projects',
    description: 'End-to-end implementations combining concepts',
    subjects: [
      { id: 'python_dsa', name: 'Python + Data Structures', description: 'LRU cache, word frequency, autocomplete, rate limiter' },
      { id: 'python_algo', name: 'Python + Algorithms', description: 'Search engine, pathfinding, spell checker, parser' },
      { id: 'claude_data', name: 'Claude + Data Processing', description: 'Data labeling, validation, transformation, quality checks' },
      { id: 'claude_algo', name: 'Claude + Code Analysis', description: 'Algorithm explanation, optimization, complexity analysis' },
    ],
  },
];

export function getTopicById(id: string): TopicCategory | undefined {
  return TOPICS.find(t => t.id === id);
}

export function getSubjectById(topicId: string, subjectId: string): TopicSubject | undefined {
  const topic = getTopicById(topicId);
  return topic?.subjects.find(s => s.id === subjectId);
}
