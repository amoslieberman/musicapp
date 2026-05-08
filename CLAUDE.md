# Architecture & Development Guide

## Project Overview
A TypeScript CLI tool designed for extensibility and maintainability. The architecture prioritizes clear separation of concerns and comprehensive testing from day one.

## Directory Structure
```
src/
  cli.ts          # Entry point, argument parsing, user interface
  index.ts        # Main exports
  commands/       # Command implementations
  utils/          # Shared utilities and helpers
  types.ts        # Shared type definitions

tests/
  unit/           # Unit tests for individual functions
  integration/    # Integration tests for commands
  fixtures/       # Test data and mocks
```

## Core Principles
1. **Strict TypeScript**: All code is fully typed with strict mode enabled
2. **Test-First**: Tests written before or alongside implementation
3. **Single Responsibility**: Each module has one clear purpose
4. **Clear Naming**: Functions, variables, and types use descriptive names
5. **No Comments**: Code should be self-documenting; comments only for non-obvious constraints
6. **Regular Commits**: Every meaningful change gets its own commit with a clear message

## Testing Strategy
- **Unit tests**: Test individual functions in isolation
- **Integration tests**: Test commands end-to-end
- **Coverage target**: Maintain >80% code coverage
- Test framework: Vitest

## Code Style
- Format: Prettier (auto-formatted on save)
- Lint: ESLint with TypeScript support
- Error handling: Throw specific errors, handle at command boundary

## Commit Strategy
After each change:
- Commits should describe *why*, not just *what*
- One logical change per commit
- Include test additions/updates in the same commit as implementation
- Use conventional commit format: `feat:`, `fix:`, `test:`, `docs:`, `refactor:`

## Development Workflow
1. Create a feature or fix
2. Write/update tests
3. Run `npm test` to verify
4. Build with `npm run build`
5. Create a commit
6. Repeat

## When to Refactor
Refactor only when:
- Code duplication appears (3+ similar patterns)
- A module exceeds clear responsibility boundaries
- A change requires understanding code in multiple places

Don't refactor for hypothetical future needs.
