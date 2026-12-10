/**
 * Minimal plugin kernel. Zero dependencies. Copy it into `packages/kernel/src/` when the stack has no
 * maintained plugin framework. It holds services by typed key, starts each plugin when the services it
 * requires exist, and undoes everything a plugin registered when the plugin unloads.
 *
 * Every wiring mistake is a thrown KernelError that names the row. Nothing is skipped silently.
 * Copied from the ray-building-extensible-apps skill. Tests: test/kernel.test.ts.
 */

export type Dispose = () => void | Promise<void>;

/** Each capability adds its key here by declaration merging, in the package that defines the contract. */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface Services {}
export type ServiceKey = keyof Services & string;

export type KernelErrorCode =
  | 'DUPLICATE_ROW'
  | 'UNKNOWN_ROW'
  | 'UNKNOWN_PLUGIN'
  | 'INVALID_CONFIG'
  | 'DUPLICATE_SERVICE'
  | 'UNDECLARED_SERVICE'
  | 'UNMET_REQUIREMENT'
  | 'PLUGIN_FAILED'
  | 'DISPOSE_FAILED';

export class KernelError extends Error {
  readonly code: KernelErrorCode;
  constructor(code: KernelErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'KernelError';
    this.code = code;
  }
}

export interface PluginContext {
  /** The id of the config row this plugin instance was started from. */
  readonly rowId: string;
  /** Publish a service. A second provider for the same key throws DUPLICATE_SERVICE. */
  provide<K extends ServiceKey>(key: K, impl: Services[K]): void;
  /** Read a service listed in `requires` (or provided by this plugin). Anything else throws UNDECLARED_SERVICE. */
  get<K extends ServiceKey>(key: K): Services[K];
  /** Own a resource. The returned undo function runs when this plugin unloads, newest first. */
  effect(setup: () => Dispose | void): void;
}

export interface Plugin<C = undefined> {
  readonly name: string;
  readonly requires?: readonly ServiceKey[];
  /** Validate raw config and apply defaults. Throwing fails the boot with INVALID_CONFIG and the row id. */
  parseConfig?(raw: unknown): C;
  apply(ctx: PluginContext, config: C): void | Promise<void>;
  /**
   * Runs once every row has started. Check here anything that depends on what OTHER rows registered
   * (for example that a named registry entry exists), so the result never depends on row order.
   * Throwing fails the boot with PLUGIN_FAILED and the row id.
   */
  check?(ctx: PluginContext, config: C): void | Promise<void>;
}

/** One line of the application: which plugin, under which stable id, with which config. */
export interface Row {
  readonly id: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a row list holds plugins of many config types
  readonly plugin: Plugin<any>;
  readonly config?: unknown;
  readonly disabled?: boolean;
}

export type RowState = 'disabled' | 'waiting' | 'active' | 'unloaded';
export interface RowStatus {
  readonly id: string;
  readonly plugin: string;
  readonly state: RowState;
  /** Required keys that have no provider. Empty unless the row is waiting. */
  readonly waitingFor: readonly string[];
  readonly provides: readonly string[];
}

export interface App {
  get<K extends ServiceKey>(key: K): Services[K];
  /** The effective state of every row, with the reason a row is not running. */
  status(): readonly RowStatus[];
  /** Start one more row. Throws UNMET_REQUIREMENT when it cannot start now. */
  load(row: Row): Promise<void>;
  /** Unload a row. Rows that require a service it provides are unloaded first and wait for the key to return. */
  unload(id: string): Promise<void>;
  /** Unload everything, dependents before providers, and wait until it is finished. */
  dispose(): Promise<void>;
}

interface Slot {
  row: Row;
  state: RowState;
  config: unknown;
  disposers: Dispose[];
  provides: Set<string>;
  ctx?: PluginContext;
  checked: boolean;
}

/** Start an application from its rows. Rejects, after undoing what started, if any enabled row cannot run. */
export async function boot(rows: readonly Row[]): Promise<App> {
  const slots = new Map<string, Slot>();
  const services = new Map<string, { impl: unknown; owner: string }>();

  const add = (row: Row): Slot => {
    if (slots.has(row.id)) throw new KernelError('DUPLICATE_ROW', `Two rows share the id "${row.id}".`);
    let config: unknown;
    try {
      if (!row.plugin.parseConfig && row.config !== undefined) throw new Error('this plugin takes no config');
      config = row.plugin.parseConfig?.(row.config);
    } catch (cause) {
      throw new KernelError('INVALID_CONFIG', `Row "${row.id}" (${row.plugin.name}) has invalid config: ${message(cause)}`, { cause });
    }
    const slot: Slot = { row, state: row.disabled ? 'disabled' : 'waiting', config, disposers: [], provides: new Set(), checked: false };
    slots.set(row.id, slot);
    return slot;
  };

  const missing = (slot: Slot): string[] => (slot.row.plugin.requires ?? []).filter((key) => !services.has(key));

  const teardown = async (slot: Slot, next: RowState): Promise<void> => {
    const failures: unknown[] = [];
    for (const dispose of slot.disposers.splice(0).reverse()) {
      try {
        await dispose();
      } catch (error) {
        failures.push(error);
      }
    }
    slot.provides.clear();
    slot.ctx = undefined;
    slot.checked = false;
    slot.state = next;
    if (failures.length > 0) {
      throw new KernelError('DISPOSE_FAILED', `Row "${slot.row.id}" failed while unloading: ${failures.map(message).join('; ')}`, { cause: failures[0] });
    }
  };

  const start = async (slot: Slot): Promise<void> => {
    const declared = new Set<string>(slot.row.plugin.requires ?? []);
    const ctx: PluginContext = {
      rowId: slot.row.id,
      provide(key, impl) {
        const existing = services.get(key);
        if (existing) {
          throw new KernelError('DUPLICATE_SERVICE', `Row "${slot.row.id}" provides "${key}", already provided by row "${existing.owner}".`);
        }
        services.set(key, { impl, owner: slot.row.id });
        slot.provides.add(key);
        slot.disposers.push(() => void services.delete(key));
      },
      get(key) {
        if (!declared.has(key) && !slot.provides.has(key)) {
          throw new KernelError('UNDECLARED_SERVICE', `Row "${slot.row.id}" reads "${key}" but does not list it in requires.`);
        }
        return services.get(key)!.impl as Services[typeof key];
      },
      effect(setup) {
        const dispose = setup();
        if (dispose) slot.disposers.push(dispose);
      },
    };
    try {
      await slot.row.plugin.apply(ctx, slot.config);
      slot.ctx = ctx;
      slot.state = 'active';
    } catch (cause) {
      await undoAfter(cause, () => teardown(slot, 'waiting'));
      if (cause instanceof KernelError) throw cause;
      throw new KernelError('PLUGIN_FAILED', `Row "${slot.row.id}" (${slot.row.plugin.name}) failed to start: ${message(cause)}`, { cause });
    }
  };

  /** Run the post-boot check of every row that started since the last call. */
  const verify = async (): Promise<void> => {
    for (const slot of slots.values()) {
      if (slot.state !== 'active' || slot.checked || !slot.ctx) continue;
      slot.checked = true;
      try {
        await slot.row.plugin.check?.(slot.ctx, slot.config);
      } catch (cause) {
        throw new KernelError('PLUGIN_FAILED', `Row "${slot.row.id}" (${slot.row.plugin.name}) failed its check after start: ${message(cause)}`, { cause });
      }
    }
  };

  /** Start every waiting row whose requirements are met, repeating until nothing more can start. */
  const settle = async (): Promise<void> => {
    for (let progressed = true; progressed; ) {
      progressed = false;
      for (const slot of slots.values()) {
        if (slot.state === 'waiting' && missing(slot).length === 0) {
          await start(slot);
          progressed = true;
        }
      }
    }
  };

  const unload = async (id: string, next: RowState): Promise<void> => {
    const slot = slots.get(id);
    if (!slot) throw new KernelError('UNKNOWN_ROW', `No row with id "${id}".`);
    if (slot.state !== 'active') {
      if (next === 'unloaded' && slot.state === 'waiting') slot.state = 'unloaded';
      return;
    }
    for (const other of [...slots.values()].reverse()) {
      if (other !== slot && other.state === 'active' && (other.row.plugin.requires ?? []).some((key) => slot.provides.has(key))) {
        await unload(other.row.id, 'waiting');
      }
    }
    await teardown(slot, next);
  };

  const dispose = async (): Promise<void> => {
    const failures: unknown[] = [];
    for (const slot of [...slots.values()].reverse()) {
      try {
        await unload(slot.row.id, 'unloaded');
      } catch (error) {
        failures.push(error);
      }
    }
    if (failures.length > 0) throw failures[0];
  };

  const unmet = (): string[] =>
    [...slots.values()]
      .filter((slot) => slot.state === 'waiting')
      .map((slot) => `row "${slot.row.id}" (${slot.row.plugin.name}) waits for: ${missing(slot).join(', ')}`);

  try {
    for (const row of rows) add(row);
    await settle();
    const waiting = unmet();
    if (waiting.length > 0) throw new KernelError('UNMET_REQUIREMENT', `Boot did not finish. ${waiting.join('; ')}.`);
    await verify();
  } catch (error) {
    await undoAfter(error, dispose);
    throw error;
  }

  return {
    get(key) {
      const entry = services.get(key);
      if (!entry) throw new KernelError('UNMET_REQUIREMENT', `No active row provides "${key}".`);
      return entry.impl as Services[typeof key];
    },
    status() {
      return [...slots.values()].map((slot) => ({
        id: slot.row.id,
        plugin: slot.row.plugin.name,
        state: slot.state,
        waitingFor: slot.state === 'waiting' ? missing(slot) : [],
        provides: [...slot.provides],
      }));
    },
    async load(row) {
      const slot = add(row);
      try {
        await settle();
        if (slot.state === 'waiting') {
          throw new KernelError('UNMET_REQUIREMENT', `Row "${row.id}" (${row.plugin.name}) waits for: ${missing(slot).join(', ')}.`);
        }
        await verify();
      } catch (error) {
        await undoAfter(error, async () => {
          await unload(row.id, 'unloaded');
          slots.delete(row.id);
        });
        throw error;
      }
    },
    unload: (id) => unload(id, 'unloaded'),
    dispose,
  };
}

// ---------------------------------------------------------------------------------------------------
// Config rows and layers
// ---------------------------------------------------------------------------------------------------

/** A row as written in a config file: the plugin is named, not imported. */
export interface RowSpec {
  readonly id: string;
  readonly plugin: string;
  readonly config?: unknown;
  readonly disabled?: boolean;
}

/** Change one existing row by id, or insert new rows. A patch replaces `config` whole. */
export type PatchItem =
  | { readonly id: string; readonly config?: unknown; readonly disabled?: boolean }
  | { readonly insert: readonly RowSpec[] };

/** Apply layers in order (later wins). An unknown id or a duplicate insert throws; it is never skipped. */
export function applyPatches(base: readonly RowSpec[], ...layers: readonly (readonly PatchItem[])[]): RowSpec[] {
  const rows = base.map((row) => ({ ...row }));
  const indexOf = (id: string): number => rows.findIndex((row) => row.id === id);
  assertUniqueIds(rows);
  for (const layer of layers) {
    for (const item of layer) {
      if ('insert' in item) {
        for (const row of item.insert) {
          if (indexOf(row.id) !== -1) throw new KernelError('DUPLICATE_ROW', `A patch inserts row "${row.id}", which already exists.`);
          rows.push({ ...row });
        }
        continue;
      }
      const index = indexOf(item.id);
      if (index === -1) {
        throw new KernelError('UNKNOWN_ROW', `A patch targets row "${item.id}", which does not exist. Known rows: ${rows.map((row) => row.id).join(', ')}.`);
      }
      rows[index] = {
        ...rows[index]!,
        ...('config' in item ? { config: item.config } : {}),
        ...('disabled' in item ? { disabled: item.disabled } : {}),
      };
    }
  }
  return rows;
}

/** Turn named rows into runnable rows. The catalog is the one place that imports plugin packages. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the catalog holds plugins of many config types
export function resolveRows(specs: readonly RowSpec[], catalog: Readonly<Record<string, Plugin<any>>>): Row[] {
  assertUniqueIds(specs);
  return specs.map((spec) => {
    const plugin = Object.hasOwn(catalog, spec.plugin) ? catalog[spec.plugin] : undefined;
    if (!plugin) {
      throw new KernelError('UNKNOWN_PLUGIN', `Row "${spec.id}" names plugin "${spec.plugin}", which is not in the catalog. Known plugins: ${Object.keys(catalog).join(', ')}.`);
    }
    return { id: spec.id, plugin, config: spec.config, disabled: spec.disabled };
  });
}

function assertUniqueIds(rows: readonly { readonly id: string }[]): void {
  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.id)) throw new KernelError('DUPLICATE_ROW', `Two rows share the id "${row.id}".`);
    seen.add(row.id);
  }
}

// ---------------------------------------------------------------------------------------------------
// Extension points: a registry for many entries, a signal to observe, a pipeline to intercept
// ---------------------------------------------------------------------------------------------------

/** Holds independent entries contributed by many plugins. One entry, one registration. */
export class Registry<T extends { readonly id: string }> {
  private readonly entries = new Map<string, T>();
  private readonly kind: string;
  constructor(kind: string) {
    this.kind = kind;
  }
  /** Add an entry. Returns its undo function; wrap the call in `ctx.effect()`. */
  register(entry: T): Dispose {
    if (this.entries.has(entry.id)) throw new Error(`Duplicate ${this.kind} id "${entry.id}".`);
    this.entries.set(entry.id, entry);
    return () => {
      if (this.entries.get(entry.id) === entry) this.entries.delete(entry.id);
    };
  }
  get(id: string): T {
    const entry = this.entries.get(id);
    if (!entry) throw new Error(`Unknown ${this.kind} id "${id}". Registered: ${[...this.entries.keys()].join(', ') || 'none'}.`);
    return entry;
  }
  has(id: string): boolean {
    return this.entries.has(id);
  }
  list(): readonly T[] {
    return [...this.entries.values()];
  }
}

/** Observe-only event. Every listener runs; one that throws is reported and does not stop the others. */
export class Signal<A> {
  /** Each registration, with the calls to it that are still running. */
  private readonly registrations = new Set<{ listener: (arg: A) => void | Promise<void>; running: Set<Promise<void>> }>();
  private readonly onListenerError: (error: unknown) => void;
  /** `onListenerError` must make the failure visible (log with detail, or record it). It must not discard it. */
  constructor(onListenerError: (error: unknown) => void) {
    this.onListenerError = onListenerError;
  }
  /** Add a listener. The undo function removes it, and waits for any call to it that is still running. */
  on(listener: (arg: A) => void | Promise<void>): Dispose {
    const registration = { listener, running: new Set<Promise<void>>() };
    this.registrations.add(registration);
    return async () => {
      this.registrations.delete(registration);
      await Promise.allSettled(registration.running);
    };
  }
  /** Call every listener in order. A listener removed before its turn is skipped. */
  async emit(arg: A): Promise<void> {
    for (const registration of [...this.registrations]) {
      if (!this.registrations.has(registration)) continue;
      const call = (async () => registration.listener(arg))();
      registration.running.add(call);
      try {
        await call;
      } catch (error) {
        this.onListenerError(error);
      } finally {
        registration.running.delete(call);
      }
    }
  }
}

export type Middleware<A, R> = (arg: A, next: () => Promise<R>) => Promise<R>;

/** Intercepting event. Each middleware calls `next()` to continue, or returns without it to own the result. */
export class Pipeline<A, R> {
  private readonly middlewares: Middleware<A, R>[] = [];
  use(middleware: Middleware<A, R>): Dispose {
    this.middlewares.push(middleware);
    return () => {
      const index = this.middlewares.indexOf(middleware);
      if (index !== -1) this.middlewares.splice(index, 1);
    };
  }
  /** Run the chain in registration order around `core`. A failure in a middleware reaches the caller. */
  run(arg: A, core: (arg: A) => Promise<R>): Promise<R> {
    const chain = [...this.middlewares];
    const step = (index: number): Promise<R> => {
      const middleware = chain[index];
      if (!middleware) return core(arg);
      let called = false;
      return middleware(arg, () => {
        if (called) throw new Error('next() was called twice in one middleware.');
        called = true;
        return step(index + 1);
      });
    };
    return step(0);
  }
}

/** Run `undo` after `error`. If the undo also fails, throw both, so a cleanup failure is never lost. */
async function undoAfter(error: unknown, undo: () => Promise<void>): Promise<void> {
  try {
    await undo();
  } catch (undoError) {
    throw new KernelError('DISPOSE_FAILED', `${message(error)} Cleanup then failed: ${message(undoError)}`, {
      cause: new AggregateError([error, undoError]),
    });
  }
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
