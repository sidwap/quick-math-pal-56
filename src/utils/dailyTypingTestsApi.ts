import { fetchWithSignature } from '@/utils/apiSignature';
import {
  parseLiveTypingTestSummaries,
  parseLiveTypingTests,
  type LiveTypingTestRecord,
} from '@/utils/liveTypingTests';

const DAILY_TESTS_API = 'https://typingdata.testingsd9.workers.dev';
const DETAIL_REQUEST_CONCURRENCY = 5;

export interface DailyTypingTestsResult {
  tests: LiveTypingTestRecord[];
  skippedCount: number;
  listedCount: number;
  invalidResponse: boolean;
}

export const fetchDailyTypingTests = async (
  listUrlPath: string,
  secretKey: string,
): Promise<DailyTypingTestsResult> => {
  const listResponse = await fetchWithSignature(DAILY_TESTS_API, listUrlPath, secretKey);
  if (!listResponse.ok) throw new Error('Failed to fetch daily test list');

  const listPayload: unknown = await listResponse.json();
  const summaries = parseLiveTypingTestSummaries(listPayload);
  if (summaries.invalidResponse) {
    return { tests: [], skippedCount: 0, listedCount: 0, invalidResponse: true };
  }

  const tests: Array<LiveTypingTestRecord | undefined> = new Array(summaries.tests.length);
  const pending: Array<{ index: number; id: string }> = [];
  let skippedCount = summaries.skippedCount;

  summaries.tests.forEach((summary, index) => {
    if (summary.content) {
      tests[index] = {
        id: summary.id,
        title: summary.title,
        content: summary.content,
        difficulty: summary.difficulty,
      };
    } else {
      pending.push({ index, id: summary.id });
    }
  });

  let nextPendingIndex = 0;
  const loadDetails = async () => {
    while (nextPendingIndex < pending.length) {
      const pendingIndex = nextPendingIndex;
      nextPendingIndex += 1;
      const item = pending[pendingIndex];

      try {
        const detailPath = `/?id=${encodeURIComponent(item.id)}`;
        const detailResponse = await fetchWithSignature(DAILY_TESTS_API, detailPath, secretKey);
        if (!detailResponse.ok) {
          skippedCount += 1;
          continue;
        }

        const detailPayload: unknown = await detailResponse.json();
        const detailTests = parseLiveTypingTests(detailPayload).tests;
        const detail = detailTests.find((test) => test.id === item.id) ?? detailTests[0];

        if (!detail?.content.trim()) {
          skippedCount += 1;
          continue;
        }

        const summary = summaries.tests[item.index];
        tests[item.index] = {
          id: summary.id,
          title: summary.title || detail.title,
          content: detail.content,
          difficulty: summary.difficulty || detail.difficulty,
        };
      } catch {
        skippedCount += 1;
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(DETAIL_REQUEST_CONCURRENCY, pending.length) }, () => loadDetails()),
  );

  return {
    tests: tests.filter((test): test is LiveTypingTestRecord => Boolean(test)),
    skippedCount,
    listedCount: summaries.tests.length + summaries.skippedCount,
    invalidResponse: false,
  };
};