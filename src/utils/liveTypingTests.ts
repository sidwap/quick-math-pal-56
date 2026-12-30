export interface LiveTypingTestRecord {
  id: string;
  title: string;
  content: string;
  difficulty: string;
}

export interface LiveTypingTestSummary {
  id: string;
  title: string;
  difficulty: string;
  content?: string;
}

export interface LiveTypingTestParseResult {
  tests: LiveTypingTestRecord[];
  skippedCount: number;
  invalidResponse: boolean;
}

type ApiRecord = Record<string, unknown>;

const textFields = ['passage_text', 'passage', 'content', 'text', 'paragraph_text'] as const;
const idFields = ['id', 'test_id', 'passage_id'] as const;
const titleFields = ['title', 'passage_title', 'name'] as const;

const isRecord = (value: unknown): value is ApiRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const firstNonEmptyText = (record: ApiRecord, fields: readonly string[]): string | null => {
  for (const field of fields) {
    const value = record[field];
    if (typeof value === 'string' && value.trim()) return value;
  }
  return null;
};

const extractRows = (payload: unknown, depth = 0): unknown[] | null => {
  if (Array.isArray(payload)) return payload;
  if (!isRecord(payload) || depth > 3) return null;

  for (const field of ['data', 'results', 'tests', 'passages']) {
    if (Array.isArray(payload[field])) return payload[field] as unknown[];
    const nestedRows = extractRows(payload[field], depth + 1);
    if (nestedRows) return nestedRows;
  }

  return textFields.some((field) => typeof payload[field] === 'string') ? [payload] : null;
};

const normalizeDifficulty = (value: unknown): string => {
  if (typeof value !== 'string' || !value.trim()) return 'M';
  const difficulty = value.trim().toLowerCase();
  if (difficulty === 'easy') return 'E';
  if (difficulty === 'medium') return 'M';
  if (difficulty === 'hard') return 'H';
  return value.trim().toUpperCase();
};

export const parseLiveTypingTests = (payload: unknown): LiveTypingTestParseResult => {
  const rows = extractRows(payload);
  if (!rows) return { tests: [], skippedCount: 0, invalidResponse: true };

  const tests: LiveTypingTestRecord[] = [];
  let skippedCount = 0;

  for (const row of rows) {
    if (!isRecord(row)) {
      skippedCount += 1;
      continue;
    }

    const rawId = idFields.map((field) => row[field]).find(
      (value) => (typeof value === 'string' && value.trim()) || (typeof value === 'number' && Number.isFinite(value)),
    );
    const content = firstNonEmptyText(row, textFields);
    if (rawId === undefined || !content) {
      skippedCount += 1;
      continue;
    }

    const id = String(rawId);
    const title = firstNonEmptyText(row, titleFields) ?? `Passage ${id}`;
    tests.push({
      id,
      title,
      content,
      difficulty: normalizeDifficulty(row.difficulty),
    });
  }

  return { tests, skippedCount, invalidResponse: false };
};

export const parseLiveTypingTestSummaries = (
  payload: unknown,
): { tests: LiveTypingTestSummary[]; skippedCount: number; invalidResponse: boolean } => {
  const rows = extractRows(payload);
  if (!rows) return { tests: [], skippedCount: 0, invalidResponse: true };

  const tests: LiveTypingTestSummary[] = [];
  let skippedCount = 0;

  for (const row of rows) {
    if (!isRecord(row)) {
      skippedCount += 1;
      continue;
    }

    const rawId = idFields.map((field) => row[field]).find(
      (value) => (typeof value === 'string' && value.trim()) || (typeof value === 'number' && Number.isFinite(value)),
    );
    if (rawId === undefined) {
      skippedCount += 1;
      continue;
    }

    const id = String(rawId);
    tests.push({
      id,
      title: firstNonEmptyText(row, titleFields) ?? `Passage ${id}`,
      difficulty: normalizeDifficulty(row.difficulty),
      content: firstNonEmptyText(row, textFields) ?? undefined,
    });
  }

  return { tests, skippedCount, invalidResponse: false };
};