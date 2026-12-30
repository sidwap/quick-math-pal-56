import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchDailyTypingTests } from '@/utils/dailyTypingTestsApi';

const jsonResponse = (payload: unknown) => ({
  ok: true,
  json: async () => payload,
}) as Response;

describe('fetchDailyTypingTests', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads each listed passage by ID and signs both requests', async () => {
    const requests: Array<{ url: string; headers: HeadersInit }> = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      requests.push({ url, headers: init?.headers ?? {} });
      if (url.endsWith('/?language=1&created_at=2026-12-30')) {
        return jsonResponse([
          { id: 43897, title: 'Chand - Manushya Ki Smriti Ka Purana Saathi', language: 3, difficulty: 'M' },
        ]);
      }
      if (url.endsWith('/?id=43897')) {
        return jsonResponse({
          id: 43897,
          title: 'Chand - Manushya Ki Smriti Ka Purana Saathi',
          passage_text: 'यह चाँद के बारे में एक अनुच्छेद है।',
          language: 3,
          difficulty: 'M',
        });
      }
      throw new Error(`Unexpected request: ${url}`);
    }));

    const result = await fetchDailyTypingTests('/?language=1&created_at=2026-12-30', 'test-secret');

    expect(result.tests).toEqual([
      {
        id: '43897',
        title: 'Chand - Manushya Ki Smriti Ka Purana Saathi',
        content: 'यह चाँद के बारे में एक अनुच्छेद है।',
        difficulty: 'M',
      },
    ]);
    expect(requests.map(({ url }) => url)).toEqual([
      'https://typingdata.testingsd9.workers.dev/?language=1&created_at=2026-12-30',
      'https://typingdata.testingsd9.workers.dev/?id=43897',
    ]);
    for (const request of requests) {
      const headers = new Headers(request.headers);
      expect(headers.get('X-Signature')).toMatch(/^[a-f0-9]{32}$/);
      expect(headers.get('X-Timestamp')).toMatch(/^\d+$/);
    }
  });

  it('keeps passage text inline when the list response still includes it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse([
      { id: 42, title: 'Inline passage', passage_text: 'Already present.', difficulty: 'H' },
    ])));

    const result = await fetchDailyTypingTests('/?language=1&created_at=2026-12-30', 'test-secret');

    expect(result.tests[0]?.content).toBe('Already present.');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});