import { describe, expect, it } from 'vitest';
import { convert } from '@/lib/conversion/conversionEngine';
import { CONVERSION_MATRIX } from '@/lib/formats/conversionMatrix';
import type { FileFormat } from '@/types/file';
import { PAIR_CONTENT, pairKey } from './pages/conversionContent';

/**
 * The worked examples on the conversion pages, checked against the converter.
 *
 * These examples exist to make twenty near-identical generated pages genuinely
 * distinct, but the moment a page shows "here is what this tool produces" it has
 * made a testable claim. An example that drifts from the real output is worse
 * than no example: it is a documented lie about the product, and the sort a
 * reader discovers by pasting the input and getting something else.
 */
describe('conversion page examples', () => {
  it('has content for every pair the engine supports, and no others', () => {
    const keys = new Set(Object.keys(PAIR_CONTENT));
    const supported = new Set(CONVERSION_MATRIX.map((entry) => pairKey(entry.from, entry.to)));

    expect([...keys].sort()).toEqual([...supported].sort());
  });

  it.each(CONVERSION_MATRIX.map((entry) => [pairKey(entry.from, entry.to), entry] as const))(
    'documents the real output for %s',
    (key, entry) => {
      const content = PAIR_CONTENT[key];
      if (!content) throw new Error(`no content for ${key}`);

      const result = convert(
        content.example.input,
        entry.from as FileFormat,
        entry.to as FileFormat,
      );

      expect(result.errors, `${key} failed to convert`).toEqual([]);
      expect(result.output?.trim(), key).toBe(content.example.output.trim());
    },
  );

  it('keeps every example small enough to read at a glance', () => {
    for (const [key, content] of Object.entries(PAIR_CONTENT)) {
      // An example longer than this stops being an example and becomes filler
      // that happens to be unique, which is the thing the examples replaced.
      expect(content.example.input.split('\n').length, `${key} input`).toBeLessThanOrEqual(8);
      expect(content.example.output.split('\n').length, `${key} output`).toBeLessThanOrEqual(12);
    }
  });
});
