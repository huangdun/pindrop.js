import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Store } from '../../src/core/store';
import { EventEmitter } from '../../src/core/events';
import type { Comment, Anchor, CommentScope } from '../../src/core/types';

function makeAnchor(): Anchor {
  return { selector: '#test', offsetX: 0.5, offsetY: 0.5, viewportX: 0.5, viewportY: 0.5 };
}

function makeComment(overrides: Partial<Comment> = {}): Comment {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    anchor: makeAnchor(),
    author: 'Test',
    text: 'Hello',
    createdAt: now,
    updatedAt: now,
    resolved: false,
    unread: false,
    replies: [],
    ...overrides,
  };
}

describe('Store', () => {
  let store: Store;
  let events: EventEmitter;

  beforeEach(() => {
    events = new EventEmitter();
    store = new Store(events);
  });

  it('starts with empty comments', () => {
    expect(store.getComments()).toEqual([]);
  });

  it('adds a comment and emits event', () => {
    const listener = vi.fn();
    events.on('comment:add', listener);
    const comment = makeComment();
    store.addComment(comment);
    expect(store.getComments()).toHaveLength(1);
    expect(listener).toHaveBeenCalledWith(comment);
  });

  it('returns comments sorted by createdAt', () => {
    const older = makeComment({ createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' });
    const newer = makeComment({ createdAt: '2026-01-02T00:00:00Z', updatedAt: '2026-01-02T00:00:00Z' });
    store.addComment(newer);
    store.addComment(older);
    const comments = store.getComments();
    expect(comments[0].id).toBe(older.id);
    expect(comments[1].id).toBe(newer.id);
  });

  it('resolves a comment and emits event', () => {
    const comment = makeComment();
    store.addComment(comment);
    const listener = vi.fn();
    events.on('comment:resolve', listener);
    store.resolveComment(comment.id, 'Reviewer');
    const resolved = store.getComment(comment.id)!;
    expect(resolved.resolved).toBe(true);
    expect(resolved.resolvedBy).toBe('Reviewer');
    expect(resolved.resolvedAt).toBeDefined();
    expect(listener).toHaveBeenCalled();
  });

  it('reopens a resolved comment and emits event', () => {
    const comment = makeComment({ resolved: true });
    store.addComment(comment);
    const listener = vi.fn();
    events.on('comment:reopen', listener);
    store.reopenComment(comment.id);
    expect(store.getComment(comment.id)!.resolved).toBe(false);
    expect(listener).toHaveBeenCalled();
  });

  it('adds a reply and emits event', () => {
    const comment = makeComment();
    store.addComment(comment);
    const listener = vi.fn();
    events.on('reply:add', listener);
    const reply = {
      id: crypto.randomUUID(),
      author: 'Replier',
      text: 'Hi',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.addReply(comment.id, reply);
    expect(store.getComment(comment.id)!.replies).toHaveLength(1);
    expect(listener).toHaveBeenCalledWith({ comment: expect.any(Object), reply });
  });

  it('updates scope when moving an anchor', () => {
    const comment = makeComment();
    const newAnchor = makeAnchor();
    const scope: CommentScope = { view: 'checkout' };
    store.addComment(comment);
    store.moveAnchor(comment.id, newAnchor, scope);
    expect(store.getComment(comment.id)!.scope).toEqual(scope);
  });

  it('replaceAll sets all comments at once', () => {
    const c1 = makeComment();
    const c2 = makeComment();
    store.replaceAll([c1, c2]);
    expect(store.getComments()).toHaveLength(2);
  });

  it('defers adapter saves until the initial load has settled', async () => {
    const remote = makeComment({ text: 'Remote' });
    let resolveLoad!: (comments: Comment[]) => void;
    const save = vi.fn(async (_comments: Comment[]) => { });
    const adapter = {
      load: () => new Promise<Comment[]>((resolve) => { resolveLoad = resolve; }),
      save,
    };

    const ready = store.enablePersistence('race-test', adapter);

    // Mutation arrives while load is still in flight — must not save a partial set
    const local = makeComment({ text: 'Local' });
    store.addComment(local);
    expect(save).not.toHaveBeenCalled();

    resolveLoad([remote]);
    await ready;

    // One flushed save containing both the loaded and the locally-added comment
    expect(save).toHaveBeenCalledTimes(1);
    const saved = save.mock.calls[0][0] as Comment[];
    expect(saved.map((c: Comment) => c.id).sort()).toEqual([local.id, remote.id].sort());
  });

  it('replaceAll can skip persistence for authoritative remote state', async () => {
    const save = vi.fn(async (_comments: Comment[]) => { });
    const adapter = { load: async (): Promise<Comment[]> => [], save };
    await store.enablePersistence('no-echo-test', adapter);

    store.replaceAll([makeComment()], { persist: false });
    expect(save).not.toHaveBeenCalled();

    store.replaceAll([makeComment()]);
    expect(save).toHaveBeenCalledTimes(1);
  });
});
