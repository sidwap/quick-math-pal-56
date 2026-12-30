import { describe, expect, it } from 'vitest';
import { parseLiveTypingTests } from '@/utils/liveTypingTests';

describe('parseLiveTypingTests', () => {
  it('parses the daily API array format', () => {
    const result = parseLiveTypingTests([
      { id: 42, title: 'Daily passage', passage_text: 'A sample passage.', difficulty: 'H' },
    ]);

    expect(result).toEqual({
      tests: [{ id: '42', title: 'Daily passage', content: 'A sample passage.', difficulty: 'H' }],
      skippedCount: 0,
      invalidResponse: false,
    });
  });

  it('accepts wrapped responses and alternate passage fields', () => {
    const result = parseLiveTypingTests({
      data: { results: [{ test_id: 'p-7', name: 'Wrapped passage', passage: 'Passage text.', difficulty: 'easy' }] },
    });

    expect(result.tests).toEqual([
      { id: 'p-7', title: 'Wrapped passage', content: 'Passage text.', difficulty: 'E' },
    ]);
    expect(result.invalidResponse).toBe(false);
  });

  it('skips rows without usable passage content instead of throwing', () => {
    const result = parseLiveTypingTests([
      { id: 1, title: 'Missing text', passage_text: undefined },
      { id: 2, passage_text: '   ' },
      { id: 3, passage_text: 'Usable text.' },
    ]);

    expect(result.tests).toEqual([
      { id: '3', title: 'Passage 3', content: 'Usable text.', difficulty: 'M' },
    ]);
    expect(result.skippedCount).toBe(2);
  });

  it('marks an unsupported response shape', () => {
    expect(parseLiveTypingTests({ message: 'not a test list' })).toEqual({
      tests: [],
      skippedCount: 0,
      invalidResponse: true,
    });
  });
});