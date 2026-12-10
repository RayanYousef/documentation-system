// Strict readers for plugin config: unknown keys and wrong types stop the start and name the key.
import path from 'node:path';

export class ConfigError extends Error {}

export type Raw = Record<string, unknown>;

/** The config object of a row; `allowed` lists every key it may have. A missing config is {}. */
export function configObject(raw: unknown, plugin: string, allowed: readonly string[]): Raw {
  if (raw === undefined) return {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new ConfigError(`${plugin}: config must be an object`);
  const unknown = Object.keys(raw).filter((k) => !allowed.includes(k));
  if (unknown.length) throw new ConfigError(`${plugin}: unknown config key(s) ${unknown.map((k) => `"${k}"`).join(', ')}; allowed: ${allowed.join(', ') || 'none'}`);
  return raw as Raw;
}

export function str(o: Raw, key: string, plugin: string, fallback?: string): string {
  const v = o[key];
  if (v === undefined && fallback !== undefined) return fallback;
  if (typeof v !== 'string' || !v.trim()) throw new ConfigError(`${plugin}: "${key}" must be a non-empty string`);
  return v;
}

export function optionalStr(o: Raw, key: string, plugin: string): string | undefined {
  return o[key] === undefined ? undefined : str(o, key, plugin);
}

export function bool(o: Raw, key: string, plugin: string, fallback: boolean): boolean {
  const v = o[key];
  if (v === undefined) return fallback;
  if (typeof v !== 'boolean') throw new ConfigError(`${plugin}: "${key}" must be true or false`);
  return v;
}

export function int(o: Raw, key: string, plugin: string, fallback: number, min: number, max: number): number {
  const v = o[key];
  if (v === undefined) return fallback;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) throw new ConfigError(`${plugin}: "${key}" must be a whole number from ${min} to ${max}`);
  return v;
}

export function oneOf<T extends string>(o: Raw, key: string, plugin: string, values: readonly T[], fallback: T): T {
  const v = o[key];
  if (v === undefined) return fallback;
  if (typeof v !== 'string' || !values.includes(v as T)) throw new ConfigError(`${plugin}: "${key}" must be one of ${values.join(', ')}`);
  return v as T;
}

export function strList(o: Raw, key: string, plugin: string): string[] {
  const v = o[key];
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.some((x) => typeof x !== 'string' || !x.trim())) throw new ConfigError(`${plugin}: "${key}" must be a list of non-empty strings`);
  return v as string[];
}

/** A path from config, resolved against the folder of the config file. */
export const pathIn = (baseDir: string, p: string): string => path.resolve(baseDir, p);
