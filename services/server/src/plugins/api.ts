// The content and comments endpoints the built site talks to (HttpContentBackend, HttpCommentStore):
//   POST /api/content/rpc        every ContentBackend method
//   POST /api/content/comments   CommentStore read and write
// Who may do what is decided here, from the session: readers read, editors change. The author of every
// change is the signed-in person, whatever the browser sent.
import type { IncomingMessage } from 'node:http';
import { ContentError, type Author, type CommentStore, type ContentBackend } from '@platform/contracts';
import { createCommentRpcHandler, createContentRpcHandler } from '@platform/content/node';
import type { Plugin } from '@platform/kernel';
import { bool, configObject, oneOf } from '../config.js';
import { requestToken } from '../http.js';
import type { ContentChange, ServerIdentity, SessionService } from '../services.js';
import '../services.js';

export const READ_METHODS = ['listVersions', 'listPages', 'readPage', 'listAssets', 'search', 'getAsset'] as const;
const CHANGE_KIND: Record<string, ContentChange['kind']> = {
  writePage: 'page', createPage: 'page', deletePage: 'page', renamePage: 'page', uploadAsset: 'asset', publishVersion: 'version',
};

type Readers = 'public' | 'signed-in';

function who(req: IncomingMessage, sessions: SessionService): ServerIdentity | null {
  return sessions.verify(requestToken(req));
}

/** Refuses a change by someone who may not make it, with the reason in plain words. */
function mayChange(identity: ServerIdentity | null): Author {
  if (!identity) throw new ContentError('FORBIDDEN', 'Sign in to change the docs.');
  if (identity.role !== 'editor') throw new ContentError('FORBIDDEN', 'Your account can read the docs but not change them. Ask the docs owner for editor access.');
  return { name: identity.name, email: identity.email };
}

function mayRead(identity: ServerIdentity | null, readers: Readers): void {
  if (readers === 'signed-in' && !identity) throw new ContentError('FORBIDDEN', 'Sign in to read the docs.');
}

/** The backend as one request may use it: reads checked against `readers`, changes made by the signed-in editor. */
export function backendFor(backend: ContentBackend, identity: ServerIdentity | null, opts: { readers: Readers; publish: boolean; changed(c: ContentChange): void }): ContentBackend {
  return new Proxy(backend, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver) as unknown;
      if (typeof value !== 'function' || typeof prop !== 'string') return value;
      return async (...args: unknown[]) => {
        const kind = CHANGE_KIND[prop];
        if (!kind) { mayRead(identity, opts.readers); return (value as (...a: unknown[]) => unknown).apply(target, args); }
        const author = mayChange(identity);
        if (prop === 'publishVersion' && !opts.publish) throw new ContentError('FORBIDDEN', 'Publishing a version is turned off on this server.');
        const last = args.length - 1;
        args[last] = { ...(args[last] as object), author };
        const result = await (value as (...a: unknown[]) => Promise<unknown>).apply(target, args);
        opts.changed({ kind, by: author.email });
        return result;
      };
    },
  });
}

export function storeFor(store: CommentStore, identity: ServerIdentity | null, opts: { readers: Readers; changed(c: ContentChange): void }): CommentStore {
  return {
    id: store.id,
    read: async (page) => { mayRead(identity, opts.readers); return store.read(page); },
    write: async (page, file, writeOpts) => {
      const author = mayChange(identity);
      const result = await store.write(page, file, { ...writeOpts, author });
      opts.changed({ kind: 'comment', by: author.email });
      return result;
    },
  };
}

export function contentApiPlugin(): Plugin<{ readers: Readers; publish: boolean }> {
  return {
    name: 'content-api',
    requires: ['routes', 'sessions', 'content', 'contentChanged'],
    parseConfig(raw) {
      const o = configObject(raw, 'content-api', ['readers', 'publish']);
      return { readers: oneOf(o, 'readers', 'content-api', ['public', 'signed-in'] as const, 'public'), publish: bool(o, 'publish', 'content-api', true) };
    },
    apply(ctx, config) {
      const sessions = ctx.get('sessions');
      const backend = ctx.get('content');
      const signal = ctx.get('contentChanged');
      const changed = (c: ContentChange) => { void signal.emit(c); };
      ctx.effect(() => ctx.get('routes').register({
        id: 'content:rpc', method: 'POST', path: '/api/content/rpc',
        handle: (req, res) => createContentRpcHandler(backendFor(backend, who(req, sessions), { ...config, changed }))(req, res),
      }));
    },
  };
}

export function commentsApiPlugin(): Plugin<{ readers: Readers }> {
  return {
    name: 'comments-api',
    requires: ['routes', 'sessions', 'comments', 'contentChanged'],
    parseConfig(raw) {
      const o = configObject(raw, 'comments-api', ['readers']);
      return { readers: oneOf(o, 'readers', 'comments-api', ['public', 'signed-in'] as const, 'public') };
    },
    apply(ctx, config) {
      const sessions = ctx.get('sessions');
      const store = ctx.get('comments');
      const signal = ctx.get('contentChanged');
      const changed = (c: ContentChange) => { void signal.emit(c); };
      ctx.effect(() => ctx.get('routes').register({
        id: 'content:comments', method: 'POST', path: '/api/content/comments',
        handle: (req, res) => createCommentRpcHandler(storeFor(store, who(req, sessions), { ...config, changed }))(req, res),
      }));
    },
  };
}
