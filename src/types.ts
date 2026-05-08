export interface CommandResult {
  success: boolean;
  message: string;
}

export interface ParsedArgs {
  command?: string;
  args: string[];
}
