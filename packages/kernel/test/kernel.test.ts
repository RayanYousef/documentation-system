import { test } from 'vitest';
import assert from 'node:assert/strict';
import { applyPatches, boot, KernelError, Pipeline, Registry, resolveRows, Signal, type Plugin, type Row } from '../src/index.js';

declare module '../src/index.js' {
  interface Services {
    greeter: { greet(who: string): string };
    channels: Registry<{ id: string }>;
  }
}

const greeter: Plugin = {
  name: 'greeter',
  apply(ctx) {
    ctx.provide('greeter', { greet: (who) => `Hello, ${who}!` });
  },
};

function consumer(log: string[]): Plugin {
  return {
    name: 'consumer',
    requires: ['greeter'],
    apply(ctx) {
      log.push(ctx.get('greeter').greet('world'));
      ctx.effect(() => () => void log.push('consumer undone'));
    },
  };
}

const rejectsWith = (code: string) => (error: unknown) => error instanceof KernelError && error.code === code;

test('starts by dependency, not by row order', async () => {
  const log: string[] = [];
  const app = await boot([
    { id: 'consumer', plugin: consumer(log) },
    { id: 'greeter', plugin: greeter },
  ]);
  assert.deepEqual(log, ['Hello, world!']);
  assert.equal(app.get('greeter').greet('x'), 'Hello, x!');
  await app.dispose();
});

test('a missing provider fails the boot and names the row and the key', async () => {
  const log: string[] = [];
  await assert.rejects(boot([{ id: 'consumer', plugin: consumer(log) }]), (error: unknown) => {
    assert.ok(error instanceof KernelError);
    assert.equal(error.code, 'UNMET_REQUIREMENT');
    assert.match(error.message, /row "consumer" \(consumer\) waits for: greeter/);
    return true;
  });
});

test('a failed boot undoes the rows that already started', async () => {
  const log: string[] = [];
  const failing: Plugin = { name: 'failing', requires: ['greeter'], apply: () => { throw new Error('boom'); } };
  await assert.rejects(
    boot([
      { id: 'greeter', plugin: greeter },
      { id: 'consumer', plugin: consumer(log) },
      { id: 'failing', plugin: failing },
    ]),
    rejectsWith('PLUGIN_FAILED'),
  );
  assert.deepEqual(log, ['Hello, world!', 'consumer undone']);
});

test('a disabled row is reported as disabled and does not start', async () => {
  const log: string[] = [];
  const app = await boot([
    { id: 'greeter', plugin: greeter },
    { id: 'consumer', plugin: consumer(log), disabled: true },
  ]);
  assert.deepEqual(log, []);
  assert.equal(app.status().find((row) => row.id === 'consumer')?.state, 'disabled');
  await app.dispose();
});

test('duplicate row ids, duplicate providers and bad config are errors', async () => {
  await assert.rejects(boot([{ id: 'a', plugin: greeter }, { id: 'a', plugin: greeter }]), rejectsWith('DUPLICATE_ROW'));
  await assert.rejects(boot([{ id: 'a', plugin: greeter }, { id: 'b', plugin: greeter }]), rejectsWith('DUPLICATE_SERVICE'));
  const strict: Plugin<{ port: number }> = {
    name: 'strict',
    parseConfig(raw) {
      const port = (raw as { port?: unknown } | undefined)?.port;
      if (typeof port !== 'number') throw new Error('port must be a number');
      return { port };
    },
    apply() {},
  };
  await assert.rejects(boot([{ id: 'strict', plugin: strict, config: { port: 'x' } }]), (error: unknown) => {
    assert.ok(error instanceof KernelError);
    assert.equal(error.code, 'INVALID_CONFIG');
    assert.match(error.message, /Row "strict"/);
    return true;
  });
});

test('reading a service that was not declared is an error', async () => {
  const sneaky: Plugin = { name: 'sneaky', apply: (ctx) => void ctx.get('greeter') };
  await assert.rejects(boot([{ id: 'greeter', plugin: greeter }, { id: 'sneaky', plugin: sneaky }]), rejectsWith('UNDECLARED_SERVICE'));
});

test('unloading a provider unloads its dependents first, and they restart when the key returns', async () => {
  const log: string[] = [];
  const app = await boot([
    { id: 'greeter', plugin: greeter },
    { id: 'consumer', plugin: consumer(log) },
  ]);
  await app.unload('greeter');
  assert.deepEqual(log, ['Hello, world!', 'consumer undone']);
  const consumerStatus = app.status().find((row) => row.id === 'consumer');
  assert.equal(consumerStatus?.state, 'waiting');
  assert.deepEqual(consumerStatus?.waitingFor, ['greeter']);
  assert.throws(() => app.get('greeter'), rejectsWith('UNMET_REQUIREMENT'));

  await app.load({ id: 'greeter-2', plugin: greeter });
  assert.deepEqual(log, ['Hello, world!', 'consumer undone', 'Hello, world!']);
  await app.dispose();
});

test('unload runs undo functions newest first and waits for async ones', async () => {
  const log: string[] = [];
  const plugin: Plugin = {
    name: 'ordered',
    apply(ctx) {
      ctx.effect(() => () => void log.push('first registered'));
      ctx.effect(() => async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        log.push('second registered');
      });
    },
  };
  const app = await boot([{ id: 'ordered', plugin }]);
  await app.unload('ordered');
  assert.deepEqual(log, ['second registered', 'first registered']);
});

test('a registry entry is removed when its plugin unloads', async () => {
  const channels: Plugin = { name: 'channels', apply: (ctx) => ctx.provide('channels', new Registry('channel')) };
  const sms: Plugin = {
    name: 'sms',
    requires: ['channels'],
    apply: (ctx) => ctx.effect(() => ctx.get('channels').register({ id: 'sms' })),
  };
  const app = await boot([{ id: 'channels', plugin: channels }, { id: 'sms', plugin: sms }]);
  assert.deepEqual(app.get('channels').list().map((entry) => entry.id), ['sms']);
  await app.unload('sms');
  assert.deepEqual(app.get('channels').list(), []);
  await app.load({ id: 'sms-again', plugin: sms });
  assert.equal(app.get('channels').has('sms'), true);
  await app.dispose();
});

test('load rejects a row that cannot start, and leaves no trace of it', async () => {
  const app = await boot([]);
  await assert.rejects(app.load({ id: 'consumer', plugin: consumer([]) }), rejectsWith('UNMET_REQUIREMENT'));
  assert.deepEqual(app.status(), []);
});

test('applyPatches replaces, disables and inserts by id, later layers win', () => {
  const base = [
    { id: 'email', plugin: 'notify-email', config: { from: 'a@example.test' } },
    { id: 'sms', plugin: 'notify-sms' },
  ];
  const rows = applyPatches(
    base,
    [{ id: 'sms', disabled: true }, { insert: [{ id: 'audit', plugin: 'audit-log' }] }],
    [{ id: 'email', config: { from: 'b@example.test' } }],
  );
  assert.deepEqual(rows, [
    { id: 'email', plugin: 'notify-email', config: { from: 'b@example.test' } },
    { id: 'sms', plugin: 'notify-sms', disabled: true },
    { id: 'audit', plugin: 'audit-log' },
  ]);
  assert.equal(Object.hasOwn(base[1]!, 'disabled'), false);
});

test('a patch for an unknown row, or a duplicate insert, is an error', () => {
  const base = [{ id: 'email', plugin: 'notify-email' }];
  assert.throws(() => applyPatches(base, [{ id: 'emial', disabled: true }]), rejectsWith('UNKNOWN_ROW'));
  assert.throws(() => applyPatches(base, [{ insert: [{ id: 'email', plugin: 'x' }] }]), rejectsWith('DUPLICATE_ROW'));
});

test('resolveRows rejects a plugin name that is not in the catalog', () => {
  const rows: Row[] = resolveRows([{ id: 'g', plugin: 'greeter' }], { greeter });
  assert.equal(rows[0]!.plugin, greeter);
  assert.throws(() => resolveRows([{ id: 'g', plugin: 'greter' }], { greeter }), rejectsWith('UNKNOWN_PLUGIN'));
});

test('Registry rejects duplicates without changing the existing entry', () => {
  const registry = new Registry<{ id: string; n: number }>('thing');
  const undo = registry.register({ id: 'a', n: 1 });
  assert.throws(() => registry.register({ id: 'a', n: 2 }), /Duplicate thing id "a"/);
  assert.equal(registry.get('a').n, 1);
  assert.throws(() => registry.get('b'), /Unknown thing id "b"\. Registered: a\./);
  undo();
  assert.deepEqual(registry.list(), []);
});

test('Signal: a throwing listener is reported and the others still run', async () => {
  const errors: unknown[] = [];
  const seen: string[] = [];
  const signal = new Signal<string>((error) => errors.push(error));
  signal.on(() => { throw new Error('bad listener'); });
  const undo = signal.on((value) => void seen.push(value));
  await signal.emit('one');
  undo();
  await signal.emit('two');
  assert.deepEqual(seen, ['one']);
  assert.equal(errors.length, 2);
});

test('Pipeline: middleware can continue, short-circuit, and must not call next twice', async () => {
  const pipeline = new Pipeline<number, string>();
  const core = async (n: number) => `core ${n}`;
  assert.equal(await pipeline.run(1, core), 'core 1');

  const undoWrap = pipeline.use(async (_n, next) => `wrapped(${await next()})`);
  assert.equal(await pipeline.run(2, core), 'wrapped(core 2)');

  const undoDeny = pipeline.use(async (n, next) => (n > 10 ? 'denied' : next()));
  assert.equal(await pipeline.run(11, core), 'wrapped(denied)');
  assert.equal(await pipeline.run(3, core), 'wrapped(core 3)');
  undoDeny();
  undoWrap();

  pipeline.use(async (_n, next) => { await next(); return next(); });
  await assert.rejects(pipeline.run(4, core), /next\(\) was called twice/);
});

test('resolveRows does not accept an inherited property name as a plugin', () => {
  assert.throws(() => resolveRows([{ id: 'x', plugin: 'toString' }], { greeter }), rejectsWith('UNKNOWN_PLUGIN'));
});

test('config given to a plugin that takes none is an error', async () => {
  await assert.rejects(boot([{ id: 'greeter', plugin: greeter, config: { loud: true } }]), (error: unknown) => {
    assert.ok(error instanceof KernelError);
    assert.equal(error.code, 'INVALID_CONFIG');
    assert.match(error.message, /Row "greeter".*takes no config/);
    return true;
  });
});

test('a cleanup failure after a failed start is reported together with the first failure', async () => {
  const leaky: Plugin = {
    name: 'leaky',
    apply(ctx) {
      ctx.effect(() => () => { throw new Error('cannot release'); });
      throw new Error('cannot start');
    },
  };
  await assert.rejects(boot([{ id: 'leaky', plugin: leaky }]), (error: unknown) => {
    assert.ok(error instanceof KernelError);
    assert.equal(error.code, 'DISPOSE_FAILED');
    assert.match(error.message, /cannot start/);
    assert.match(error.message, /cannot release/);
    return true;
  });
});

test('check runs after every row has started, so it does not depend on row order', async () => {
  const channels: Plugin = { name: 'channels', apply: (ctx) => ctx.provide('channels', new Registry('channel')) };
  const email: Plugin = { name: 'email', requires: ['channels'], apply: (ctx) => ctx.effect(() => ctx.get('channels').register({ id: 'email' })) };
  const needsEmail: Plugin = {
    name: 'needs-email',
    requires: ['channels'],
    apply() {},
    check: (ctx) => void ctx.get('channels').get('email'),
  };
  const app = await boot([
    { id: 'channels', plugin: channels },
    { id: 'needs-email', plugin: needsEmail },
    { id: 'email', plugin: email },
  ]);
  await app.dispose();

  await assert.rejects(
    boot([{ id: 'channels', plugin: channels }, { id: 'needs-email', plugin: needsEmail }]),
    (error: unknown) => {
      assert.ok(error instanceof KernelError);
      assert.equal(error.code, 'PLUGIN_FAILED');
      assert.match(error.message, /Row "needs-email".*failed its check after start.*Unknown channel id "email"/);
      return true;
    },
  );
});

test('load undoes a row whose check fails', async () => {
  const channels: Plugin = { name: 'channels', apply: (ctx) => ctx.provide('channels', new Registry('channel')) };
  const log: string[] = [];
  const failing: Plugin = {
    name: 'failing-check',
    requires: ['channels'],
    apply: (ctx) => ctx.effect(() => () => void log.push('undone')),
    check: () => { throw new Error('not ready'); },
  };
  const app = await boot([{ id: 'channels', plugin: channels }]);
  await assert.rejects(app.load({ id: 'failing', plugin: failing }), rejectsWith('PLUGIN_FAILED'));
  assert.deepEqual(log, ['undone']);
  assert.deepEqual(app.status().map((row) => row.id), ['channels']);
  await app.dispose();
});

test('Signal: removing a listener waits for its running call, and skips its queued call', async () => {
  const signal = new Signal<string>(() => {});
  const log: string[] = [];
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const undoSlow = signal.on(async () => {
    log.push('slow started');
    await gate;
    log.push('slow finished');
  });
  const undoLate = signal.on(() => void log.push('late called'));

  const emitting = signal.emit('x');
  await Promise.resolve();
  await undoLate();
  let removed = false;
  const removing = Promise.resolve(undoSlow()).then(() => { removed = true; });
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(removed, false);
  release();
  await removing;
  await emitting;
  assert.deepEqual(log, ['slow started', 'slow finished']);
});
