import { describe, it, expect } from 'vitest';
import { validatePindropData } from '../../src/io/schema';

describe('validatePindropData', () => {
  const validData = {
    version: 1,
    url: 'http://localhost',
    createdAt: '2026-01-01T00:00:00Z',
    comments: [],
  };

  it('accepts valid data', () => {
    expect(() => validatePindropData(validData)).not.toThrow();
  });

  it('rejects unsupported version', () => {
    expect(() => validatePindropData({ ...validData, version: 99 })).toThrow('Unsupported schema version');
  });

  it('treats missing version as version 1', () => {
    const { version, ...noVersion } = validData;
    expect(() => validatePindropData(noVersion)).not.toThrow();
  });

  it('rejects non-object input', () => {
    expect(() => validatePindropData('hello')).toThrow();
  });

  it('rejects missing comments array', () => {
    const { comments, ...noComments } = validData;
    expect(() => validatePindropData(noComments)).toThrow();
  });

  it('rejects comment missing id', () => {
    const data = { ...validData, comments: [{ text: 'hi', anchor: {} }] };
    expect(() => validatePindropData(data)).toThrow('missing id');
  });

  it('rejects comment missing anchor', () => {
    const data = { ...validData, comments: [{ id: 'c1', text: 'hi' }] };
    expect(() => validatePindropData(data)).toThrow('missing anchor');
  });

  it('accepts comments with optional scope metadata', () => {
    const data = {
      ...validData,
      comments: [{
        id: 'c1',
        text: 'hi',
        anchor: { selector: '#x', offsetX: 0.5, offsetY: 0.5, viewportX: 0.5, viewportY: 0.5 },
        scope: { view: 'checkout' },
      }],
    };
    expect(() => validatePindropData(data)).not.toThrow();
  });

  it('rejects invalid scope metadata', () => {
    const data = {
      ...validData,
      comments: [{
        id: 'c1',
        text: 'hi',
        anchor: { selector: '#x', offsetX: 0.5, offsetY: 0.5, viewportX: 0.5, viewportY: 0.5 },
        scope: 'checkout',
      }],
    };
    expect(() => validatePindropData(data)).toThrow('invalid scope');
  });

  const anchor = { selector: '#x', offsetX: 0.5, offsetY: 0.5, viewportX: 0.5, viewportY: 0.5 };

  it('rejects non-string anchor selector', () => {
    const data = { ...validData, comments: [{ id: 'c1', text: 'hi', anchor: { ...anchor, selector: 42 } }] };
    expect(() => validatePindropData(data)).toThrow('anchor selector must be a string');
  });

  it('rejects non-array replies', () => {
    const data = { ...validData, comments: [{ id: 'c1', text: 'hi', anchor, replies: 'nope' }] };
    expect(() => validatePindropData(data)).toThrow('replies must be an array');
  });

  it('rejects replies missing id or text', () => {
    const noId = { ...validData, comments: [{ id: 'c1', text: 'hi', anchor, replies: [{ text: 'reply' }] }] };
    expect(() => validatePindropData(noId)).toThrow('reply missing id');

    const noText = { ...validData, comments: [{ id: 'c1', text: 'hi', anchor, replies: [{ id: 'r1' }] }] };
    expect(() => validatePindropData(noText)).toThrow('missing text');
  });

  it('normalizes missing optional fields to safe defaults', () => {
    const data = {
      ...validData,
      comments: [{ id: 'c1', text: 'hi', anchor, replies: [{ id: 'r1', text: 'reply' }] }],
    };
    const result = validatePindropData(data);
    const comment = result.comments[0];
    expect(comment.replies).toEqual([expect.objectContaining({ id: 'r1', text: 'reply', author: 'Unknown' })]);
    expect(comment.author).toBe('Unknown');
    expect(comment.resolved).toBe(false);
    expect(comment.unread).toBe(false);
    expect(typeof comment.createdAt).toBe('string');
    expect(typeof comment.updatedAt).toBe('string');
  });

  it('normalizes missing replies to an empty array', () => {
    const data = { ...validData, comments: [{ id: 'c1', text: 'hi', anchor }] };
    const result = validatePindropData(data);
    expect(result.comments[0].replies).toEqual([]);
  });
});
