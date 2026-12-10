// Everything the server takes from the outside world. The entry point receives it, so tests pass fakes
// (a fetch that answers like Google, a build command that fails) without any switch in the code.

export interface CommandResult { code: number; output: string }

export interface World {
  /** Environment variables (secrets are read from here by name, never from config). */
  env: Readonly<Record<string, string | undefined>>;
  fetch: typeof fetch;
  /** Milliseconds since the epoch. */
  now(): number;
  /** Folder that relative paths in the config file are resolved against (the config file's folder). */
  baseDir: string;
  /** Status lines for the person running the server. */
  log(line: string): void;
  /** Runs a command (the site build) and resolves its exit code and combined output. */
  run(command: readonly string[], opts: { cwd: string; env: Record<string, string> }): Promise<CommandResult>;
}
