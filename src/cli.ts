#!/usr/bin/env node

import type { ParsedArgs } from './types.js';

function parseArgs(args: string[]): ParsedArgs {
  const [command, ...rest] = args.slice(2);
  return {
    command,
    args: rest,
  };
}

async function main() {
  const parsed = parseArgs(process.argv);

  if (!parsed.command || parsed.command === 'help') {
    console.log('Usage: my-cli <command> [args]');
    console.log('\nCommands:');
    console.log('  help    Show this help message');
    process.exit(0);
  }

  console.error(`Unknown command: ${parsed.command}`);
  process.exit(1);
}

main().catch((error) => {
  console.error('Error:', error instanceof Error ? error.message : error);
  process.exit(1);
});
