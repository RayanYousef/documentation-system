#!/usr/bin/env node
// Command line of the docs server: passes the real outside world to main() and keeps `start` running
// until Ctrl+C, then stops every plugin before exiting.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { main } from './main.js';

const run = (command: readonly string[], opts: { cwd: string; env: Record<string, string> }) => new Promise<{ code: number; output: string }>((resolve) => {
  const child = spawn(command[0]!, command.slice(1), { cwd: opts.cwd, env: { ...process.env, ...opts.env }, shell: process.platform === 'win32' });
  let output = '';
  const keep = (b: Buffer) => { output = (output + b.toString('utf8')).slice(-20000); };
  child.stdout.on('data', keep);
  child.stderr.on('data', keep);
  child.on('error', (e) => resolve({ code: 1, output: e.message }));
  child.on('close', (code) => resolve({ code: code ?? 1, output }));
});

const result = await main(process.argv.slice(2), {
  env: process.env,
  fetch: globalThis.fetch.bind(globalThis),
  now: () => Date.now(),
  log: (line) => console.log(line),
  run,
  async readSecret(prompt) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try { return await rl.question(prompt); } finally { rl.close(); }
  },
});

if (result.started) {
  const stop = async () => {
    await result.started!.app.dispose();
    process.exit(0);
  };
  process.once('SIGINT', () => void stop());
  process.once('SIGTERM', () => void stop());
} else {
  process.exitCode = result.code;
}
