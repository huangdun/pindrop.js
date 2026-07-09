import type { PindropData, Comment, Reply } from '../core/types';

const SUPPORTED_VERSION = 1;

export function validatePindropData(data: unknown): PindropData {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid pindrop data: expected an object');
  }

  const obj = data as Record<string, unknown>;

  // Treat missing version as version 1
  const version = obj.version ?? 1;
  if (typeof version !== 'number' || version > SUPPORTED_VERSION) {
    throw new Error(
      `Unsupported schema version: ${version}. This version of pindrop.js supports version ${SUPPORTED_VERSION}.`
    );
  }

  if (!Array.isArray(obj.comments)) {
    throw new Error('Invalid pindrop data: missing comments array');
  }

  const now = new Date().toISOString();
  const comments = obj.comments.map((comment) => normalizeComment(comment, now));

  return {
    version: 1,
    url: typeof obj.url === 'string' ? obj.url : '',
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : now,
    comments,
  };
}

/** Validates required fields and fills in safe defaults for optional ones,
 *  so hand-edited or truncated files can't produce comments that crash the UI later. */
function normalizeComment(comment: unknown, now: string): Comment {
  if (!comment || typeof comment !== 'object') {
    throw new Error('Invalid comment: expected an object');
  }
  const c = comment as Record<string, unknown>;
  if (typeof c.id !== 'string' || !c.id) {
    throw new Error('Invalid comment: missing id');
  }
  if (!c.anchor || typeof c.anchor !== 'object') {
    throw new Error(`Invalid comment ${c.id}: missing anchor`);
  }
  if (typeof (c.anchor as Record<string, unknown>).selector !== 'string') {
    throw new Error(`Invalid comment ${c.id}: anchor selector must be a string`);
  }
  if (typeof c.text !== 'string') {
    throw new Error(`Invalid comment ${c.id}: missing text`);
  }
  if ('scope' in c && (c.scope === null || typeof c.scope !== 'object' || Array.isArray(c.scope))) {
    throw new Error(`Invalid comment ${c.id}: invalid scope`);
  }
  if (c.replies !== undefined && !Array.isArray(c.replies)) {
    throw new Error(`Invalid comment ${c.id}: replies must be an array`);
  }

  const replies = ((c.replies as unknown[]) ?? []).map((reply) => normalizeReply(reply, c.id as string, now));

  return {
    ...(c as unknown as Comment),
    author: typeof c.author === 'string' && c.author ? c.author : 'Unknown',
    createdAt: typeof c.createdAt === 'string' ? c.createdAt : now,
    updatedAt: typeof c.updatedAt === 'string' ? c.updatedAt : now,
    resolved: c.resolved === true,
    unread: c.unread === true,
    replies,
  };
}

function normalizeReply(reply: unknown, commentId: string, now: string): Reply {
  if (!reply || typeof reply !== 'object') {
    throw new Error(`Invalid comment ${commentId}: reply must be an object`);
  }
  const r = reply as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id) {
    throw new Error(`Invalid comment ${commentId}: reply missing id`);
  }
  if (typeof r.text !== 'string') {
    throw new Error(`Invalid comment ${commentId}: reply ${r.id} missing text`);
  }

  return {
    ...(r as unknown as Reply),
    author: typeof r.author === 'string' && r.author ? r.author : 'Unknown',
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : now,
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : now,
  };
}
