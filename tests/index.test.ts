import { describe, expect, test } from 'bun:test';

import { parseSnowflakeDate } from '~/lib/hidden';

describe('parseSnowflakeDate', () => {
  test('returns null for empty input', () => {
    expect(parseSnowflakeDate(null)).toBeNull();
    expect(parseSnowflakeDate(undefined)).toBeNull();
    expect(parseSnowflakeDate('')).toBeNull();
  });

  test('parses a valid 64-bit Discord snowflake', () => {
    const formatted = parseSnowflakeDate('175928847299117063');
    expect(typeof formatted).toBe('string');
    expect(formatted!.length).toBeGreaterThan(0);
  });

  test('returns null for invalid snowflake strings', () => {
    expect(parseSnowflakeDate('not-a-snowflake')).toBeNull();
  });
});
