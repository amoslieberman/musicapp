# Interview Prep Question Categories

## 1. Applied AI & Large Language Models

### 1.1 LLM Fundamentals
- Explain how transformer architecture works
- What is tokenization and why does it matter?
- Difference between base models and instruction-tuned models
- What are tokens and how do they affect costs?
- Explain attention mechanism in transformers
- What is the context window and why is it limited?
- How does autoregressive generation work?
- What are embeddings and how are they used?

### 1.2 Prompt Engineering & Prompting Strategies
- What is prompt engineering and why is it important?
- Explain the difference between zero-shot and few-shot prompting
- What is chain-of-thought prompting and when should you use it?
- How do you structure effective system prompts?
- What's the difference between in-context learning and fine-tuning?
- How do you handle hallucinations in LLM outputs?
- Explain temperature and top_p parameters
- When should you use structured output vs free text?

### 1.3 Claude-Specific Features & API Usage
- How do you use Claude's vision capabilities to analyze images?
- Explain the tool_use feature and when you'd implement it
- What is prompt caching and how does it save costs?
- How do you implement streaming responses?
- What is the thinking feature and when is it useful?
- Explain vision + tool_use combinations
- How do you handle file uploads and batch processing?
- What are the rate limits and how do you handle them?

### 1.4 Retrieval-Augmented Generation (RAG)
- What is RAG and why is it better than fine-tuning for some use cases?
- How do you build a vector database for RAG?
- Explain embedding similarity and cosine distance
- How do you chunk documents for RAG systems?
- What's the difference between dense and sparse retrieval?
- How do you evaluate retrieval quality?
- What are common failure modes in RAG pipelines?
- How do you handle temporal freshness in RAG?

### 1.5 Fine-tuning vs In-Context Learning
- When should you fine-tune vs use in-context learning?
- What data do you need for effective fine-tuning?
- How do you evaluate if fine-tuning improved performance?
- What are the costs of fine-tuning vs using base models?
- Explain LoRA (Low-Rank Adaptation)
- How do you prevent overfitting in fine-tuning?
- What metrics matter when evaluating fine-tuned models?

### 1.6 Production ML & LLM Deployment
- How do you monitor LLM application quality in production?
- What latency targets are realistic for LLM APIs?
- How do you handle rate limiting and backpressure?
- Explain different deployment options (API vs self-hosted)
- How do you version prompts and models?
- What are the operational costs of LLM applications?
- How do you implement fallback strategies?

### 1.7 Evaluation & Testing
- How do you evaluate LLM output quality at scale?
- What metrics work for text generation tasks?
- How do you test for hallucinations and factuality?
- Explain BLEU, ROUGE, and other NLG metrics
- How do you set up human evaluation workflows?
- What's the role of automated vs human evaluation?
- How do you measure latency and throughput?

### 1.8 Advanced RAG & Knowledge Systems
- How do you implement multi-hop reasoning in RAG?
- Explain hybrid search (dense + sparse)
- How do you handle long document summarization?
- What's the best way to structure a knowledge graph?
- How do you implement semantic caching?
- Explain reranking and why it matters
- How do you handle domain-specific knowledge?

## 2. Python Programming

### 2.1 Core Python & Syntax
- Explain decorators and how you'd implement one
- What are generators and yield, and when do you use them?
- Explain list comprehensions vs generator expressions
- What's the difference between *args and **kwargs?
- How does Python's GIL (Global Interpreter Lock) work?
- Explain descriptors and properties
- What's metaclass and when would you use one?
- Explain async/await syntax and when it's useful

### 2.2 Object-Oriented Programming (OOP)
- Explain inheritance, polymorphism, and encapsulation
- What's the difference between class methods and static methods?
- How do you implement the MRO (Method Resolution Order)?
- Explain composition vs inheritance
- How do you implement abstract base classes?
- What's monkey patching and is it a good idea?
- How do you handle private attributes in Python?
- Explain mixin patterns

### 2.3 Standard Library & Built-ins
- Explain collections.defaultdict vs dict
- When would you use collections.Counter?
- What's the difference between itertools.combinations and permutations?
- How do you use functools.lru_cache for memoization?
- Explain the difference between map(), filter(), and reduce()
- When would you use contextlib?
- How do you use pathlib for file operations?
- Explain the logging module best practices

### 2.4 Data Processing (NumPy, Pandas)
- Explain NumPy arrays vs Python lists
- How do you use broadcasting in NumPy?
- What's the difference between copy() and view() in NumPy?
- Explain pandas DataFrame operations (groupby, apply, transform)
- How do you handle missing data in pandas?
- What's the difference between .loc[] and .iloc[]?
- How do you optimize pandas operations for large datasets?
- Explain vectorization and why it matters for performance

### 2.5 Async & Concurrency
- Explain the event loop in asyncio
- When should you use asyncio vs threading vs multiprocessing?
- How do you handle errors in async code?
- Explain asyncio.gather() vs asyncio.create_task()
- What are race conditions and how do you prevent them?
- How do you implement connection pooling in async code?
- Explain the difference between coroutines and tasks
- How do you debug async code?

### 2.6 Testing & Debugging
- Explain unit testing with pytest
- What's the difference between mocks and stubs?
- How do you use fixtures in pytest?
- Explain parametrized testing
- How do you achieve good test coverage?
- What's the purpose of integration tests vs unit tests?
- How do you debug performance issues in Python?
- Explain profiling tools (cProfile, line_profiler)

### 2.7 Performance & Optimization
- How do you identify bottlenecks in Python code?
- When would you use Cython or Numba?
- Explain the difference between list.append() vs list.extend()
- How do you optimize memory usage?
- What's the performance difference between dict lookups and list searches?
- Explain the time complexity of common operations
- How do you implement caching strategies?
- When should you use PyPy instead of CPython?

### 2.8 Web Frameworks (FastAPI/Flask)
- Explain dependency injection in FastAPI
- How do you handle database connections in web apps?
- What's the difference between sync and async views?
- How do you implement authentication/authorization?
- Explain middleware and how you'd create custom middleware
- How do you validate request data?
- Explain error handling and custom error responses
- How do you implement rate limiting?

### 2.9 Python Best Practices
- Explain PEP 8 and code style
- When should you use type hints?
- How do you structure a Python project?
- Explain virtual environments and package management
- What's the purpose of __init__.py files?
- How do you handle imports and circular dependencies?
- Explain the difference between packages and modules
- When should you use relative vs absolute imports?

## 3. Claude & LLM API Integration (Practical Examples)

### 3.1 Basic API Usage
- How do you initialize the Claude client in Python?
- Explain the difference between sync and async API calls
- How do you handle API errors and retries?
- What parameters affect token usage and cost?
- How do you stream responses and process them incrementally?
- Explain the message format and roles (user, assistant, system)
- How do you track token usage?
- What's the difference between different Claude models?

### 3.2 Building Applications with Claude
- How would you build a chatbot using Claude?
- Explain implementing multi-turn conversations
- How do you maintain conversation context?
- How would you build a document Q&A system using Claude + RAG?
- Explain implementing tool use (function calling)
- How would you build a code generation tool?
- How do you use Claude for content classification?
- Explain building a research assistant

### 3.3 Advanced Claude Features
- How do you use vision to analyze images with Claude?
- Explain implementing tool_use for complex tasks
- How do you structure tools and tool calls?
- What is prompt caching and how do you implement it?
- Explain the thinking feature for complex reasoning
- How do you use extended thinking for hard problems?
- How do you combine vision + tools + thinking?

### 3.4 Production Patterns
- How do you implement exponential backoff for API calls?
- Explain batching requests for cost optimization
- How do you cache responses to avoid redundant API calls?
- How do you implement timeouts and handle slow responses?
- Explain handling rate limits gracefully
- How do you monitor API usage and costs?
- What are circuit breaker patterns for API calls?
- How do you implement fallback models?

### 3.5 Building Agentic Systems
- Explain autonomous agents and how to structure them
- How do you implement reasoning loops in agents?
- Explain tool selection and planning
- How do you handle agent hallucinations?
- Explain long-running agent workflows
- How do you implement memory for agents?
- How do you test and evaluate agents?
- Explain multi-agent systems

### 3.6 Real-World Use Cases
- How would you build a code reviewer using Claude?
- Explain building a data analyst (query database, analyze, explain)
- How would you implement a tutoring system?
- Explain building a summarization system for documents
- How would you build a customer support chatbot?
- Explain implementing a research paper analyzer
- How would you build a content creator?
- Explain building a data extraction system

## 4. Data Structures

### 4.1 Arrays & Strings
- How do you reverse an array in-place?
- Explain the two-pointer technique
- How do you find duplicates efficiently?
- Explain sliding window technique
- How do you handle string manipulation efficiently?
- What's the difference between mutable and immutable strings?
- Explain prefix sums and their applications
- How do you rotate an array efficiently?

### 4.2 Linked Lists
- Explain singly vs doubly linked lists
- How do you detect a cycle in a linked list?
- Explain reversing a linked list
- How do you find the middle of a linked list?
- Explain merging two sorted linked lists
- How do you remove duplicates from linked lists?
- Explain LRU cache implementation
- How do you perform operations without modifying structure?

### 4.3 Stacks & Queues
- Explain stack vs queue use cases
- How do you implement a stack using arrays vs linked lists?
- Explain the difference between LIFO and FIFO
- How would you implement a min stack (O(1) min)?
- How do you check for balanced parentheses?
- Explain monotonic stacks
- How do you implement a queue using stacks?
- Explain priority queues and heap implementations

### 4.4 Trees
- Explain binary trees vs binary search trees
- How do you traverse a tree (inorder, preorder, postorder)?
- Explain level-order traversal
- How do you find the lowest common ancestor?
- Explain tree balancing (AVL, Red-Black trees)
- How do you serialize/deserialize a tree?
- Explain binary indexed trees (Fenwick trees)
- How do you implement a trie for prefix searching?

### 4.5 Graphs
- Explain adjacency list vs adjacency matrix
- How do you implement DFS and BFS?
- Explain Dijkstra's algorithm
- How do you detect cycles in graphs?
- Explain topological sorting
- How do you find strongly connected components?
- Explain minimum spanning trees (Kruskal's, Prim's)
- How do you implement A* pathfinding?

### 4.6 Hash Tables & Sets
- Explain hash functions and collisions
- How do you implement a hash table from scratch?
- Explain open addressing vs chaining
- What's the load factor and when do you resize?
- How do you handle anagrams using hash tables?
- Explain bloom filters
- How do you use hash tables for caching?
- Explain consistent hashing

### 4.7 Heaps & Priority Queues
- Explain min-heap vs max-heap
- How do you implement a heap using arrays?
- Explain heap operations (insert, delete, heapify)
- How do you find K largest elements?
- Explain merge K sorted lists using heaps
- How do you implement a priority queue?
- What's the time complexity of heap operations?
- Explain median finder using two heaps

### 4.8 Advanced Data Structures
- Explain segment trees and their applications
- How do you use union-find for connected components?
- Explain Fenwick trees (binary indexed trees)
- How do you implement a suffix array?
- Explain skip lists for probabilistic balancing
- How do you use B-trees in databases?
- Explain quadtrees and octrees
- How do you implement a rope data structure?

## 5. Algorithms

### 5.1 Sorting & Searching
- Explain quicksort and average vs worst case
- How do you implement mergesort?
- Explain when to use different sorting algorithms
- How do you implement binary search?
- Explain linear vs binary search tradeoffs
- How do you handle duplicates in binary search?
- Explain counting sort and radix sort
- How do you find Kth smallest element?

### 5.2 Dynamic Programming
- Explain memoization vs tabulation
- How do you identify DP problems?
- Explain the knapsack problem variants
- How do you solve longest common subsequence?
- Explain coin change problem
- How do you count ways to climb stairs?
- Explain edit distance (Levenshtein distance)
- How do you solve matrix chain multiplication?

### 5.3 Greedy Algorithms
- When should you use greedy vs DP?
- Explain the activity selection problem
- How do you solve the interval scheduling problem?
- Explain Huffman coding
- How do you implement fractional knapsack?
- Explain minimum spanning tree greedy approaches
- How do you solve the greedy jumping game?
- Explain why greedy doesn't always work

### 5.4 Backtracking & Recursion
- Explain when to use backtracking
- How do you solve N-Queens problem?
- Explain permutations and combinations
- How do you solve Sudoku solver?
- Explain word search in grid
- How do you implement recursive tree traversal?
- Explain tail recursion optimization
- How do you prevent stack overflow in recursion?

### 5.5 String Algorithms
- Explain KMP (Knuth-Morris-Pratt) algorithm
- How do you implement string matching?
- Explain Rabin-Karp rolling hash
- How do you find all occurrences of pattern?
- Explain longest palindromic substring
- How do you implement word break problem?
- Explain regular expression matching
- How do you handle string compression?

### 5.6 Graph Algorithms (Advanced)
- Explain Bellman-Ford algorithm
- How do you find all shortest paths?
- Explain Floyd-Warshall algorithm
- How do you implement max flow algorithms?
- Explain bipartite matching
- How do you find bridges and articulation points?
- Explain Euler paths and Hamiltonian paths
- How do you solve traveling salesman problem?

### 5.7 Number Theory & Bit Manipulation
- Explain GCD and LCM
- How do you check if number is prime?
- Explain modular arithmetic
- How do you count bits efficiently?
- Explain XOR properties and tricks
- How do you check single number appearing once?
- Explain power of two checking
- How do you implement bit reversal?

### 5.8 Optimization & Advanced Topics
- Explain binary lifting and sparse tables
- How do you optimize recursive solutions?
- Explain meet-in-the-middle technique
- How do you use memoization effectively?
- Explain complexity analysis and Big O notation
- How do you optimize space complexity?
- Explain amortized time complexity
- How do you handle TLE (Time Limit Exceeded)?

## 6. System Design (Brief Category)

### 6.1 Design Patterns for Data Structures
- How would you design a caching system (LRU)?
- Explain designing a rate limiter
- How would you design a pub/sub system?
- Explain designing a distributed counter
- How would you design a chat system?
- Explain designing a URL shortener
- How would you design a search engine?
- Explain designing a recommendation system

### 6.2 Scalability Considerations
- How do you scale algorithms for large inputs?
- Explain distributed algorithms
- How do you handle concurrent access?
- Explain consistency vs availability tradeoffs
- How do you implement load balancing?
- Explain sharding strategies
- How do you handle data replication?
- Explain eventual consistency

## 7. Mixed Practical Questions

### 7.1 Python + Data Structures
- Implement a LRU cache in Python
- Build a word frequency counter
- Implement autocomplete using tries
- Build a rate limiter using token bucket
- Implement a thread-safe queue
- Build a time-based cache
- Implement consistent hashing
- Build a sparse matrix

### 7.2 Python + Algorithms
- Implement quicksort with random pivot
- Build a search engine using inverted index
- Implement A* pathfinding
- Build a spell checker
- Implement edit distance algorithm
- Build a dependency resolver
- Implement a parser for expressions
- Build a topological sort for build systems

### 7.3 Claude + Data Processing
- Use Claude to analyze structured data
- Build a data labeling system with Claude
- Implement data validation with Claude
- Build a data transformation tool
- Implement anomaly detection explanation
- Build a data quality checker
- Implement schema generation from examples
- Build a data documentation generator

### 7.4 Claude + Python Algorithms
- Use Claude to generate algorithm explanations
- Build a code optimization suggester
- Implement algorithm complexity analyzer
- Build a solution verifier
- Implement test case generator
- Build a debugging assistant
- Implement complexity calculator
- Build a code review bot for algorithms
