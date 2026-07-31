/**
 * Parse a simple "key: value" list (one pair per line) into a flat record.
 * Values are coerced to boolean/number when they look like one, otherwise kept as string.
 * Throws a plain Error if a line has no colon or an empty key — callers should
 * wrap that into a domain-specific ValidationError subclass.
 */
export const parseKeyValueLines = (raw: string): Record<string, string | number | boolean | null> => {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {};
  }

  return trimmed.split('\n').reduce((acc: Record<string, string | number | boolean | null>, line) => {
    const separatorIndex = line.indexOf(':');
    if (separatorIndex === -1) {
      throw new Error(`Invalid line, expected "key: value": "${line}"`);
    }

    const key = line.slice(0, separatorIndex).trim();
    const value = line.slice(separatorIndex + 1).trim();

    if (!key) {
      throw new Error(`Invalid line, missing key: "${line}"`);
    }

    acc[key] = coerceValue(value);
    return acc;
  }, {});
};

function coerceValue(value: string): string | number | boolean | null {
  if (value === '') return null;
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (!Number.isNaN(Number(value))) return Number(value);
  return value;
}

export default { parseKeyValueLines };
