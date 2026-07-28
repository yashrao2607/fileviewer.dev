import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { whenSchemaEngineReady } from '@/lib/validators/json';
import { getAnalysisContext, resetAnalysisContext, setAnalysisContext } from './analysisContext';
import { allDiagnostics, analyzeDocument, countDiagnostics } from './analyzeDocument';

beforeAll(async () => {
  // Ajv is code-split; schema assertions need it resolved.
  await whenSchemaEngineReady();
});

afterEach(resetAnalysisContext);

describe('analysisContext', () => {
  it('starts empty and round-trips a value', () => {
    expect(getAnalysisContext()).toEqual({});

    setAnalysisContext({ jsonSchema: '{"type":"object"}' });
    expect(getAnalysisContext().jsonSchema).toBe('{"type":"object"}');

    resetAnalysisContext();
    expect(getAnalysisContext()).toEqual({});
  });
});

describe('analyzeDocument', () => {
  it('merges parser errors with validator findings', () => {
    const result = analyzeDocument('json', '{"a":1,"a":2}');

    expect(result.errors).toHaveLength(0);
    expect(result.warnings.some((w) => w.code === 'json.duplicate-key')).toBe(true);
    expect(result.data).toEqual({ a: 2 });
  });

  it('keeps parser errors when the document does not parse', () => {
    const result = analyzeDocument('json', '{invalid');
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('orders diagnostics by position', () => {
    const yaml = 'a:\n  b: 1\nc:\n    d: 2\ne: *missing\n';
    const result = analyzeDocument('yaml', yaml);

    const lines = allDiagnostics(result).map((d) => d.line);
    expect([...lines].sort((x, y) => x - y)).toEqual(lines);
  });

  it('de-duplicates a problem reported by both layers', () => {
    const result = analyzeDocument('csv', 'a,b\n1\n');
    const columnErrors = allDiagnostics(result).filter((d) => d.message.includes('column'));

    const keys = columnErrors.map((d) => `${d.line}:${d.column}:${d.message}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('applies a configured JSON Schema', () => {
    setAnalysisContext({
      jsonSchema: JSON.stringify({ type: 'object', required: ['name'] }),
    });

    const result = analyzeDocument('json', '{"other":1}', getAnalysisContext());
    expect(result.errors.some((e) => e.code === 'json.schema')).toBe(true);
  });

  it('ignores the schema for non-JSON formats', () => {
    const context = { jsonSchema: JSON.stringify({ type: 'object', required: ['name'] }) };
    const result = analyzeDocument('yaml', 'other: 1\n', context);

    expect(result.errors).toHaveLength(0);
  });

  it('skips validation entirely on a very large document', () => {
    // Cheaper to say nothing than to walk 12 MB on every keystroke.
    const huge = `${'x,y\n'.repeat(3_000_000)}`;
    const result = analyzeDocument('csv', huge);

    expect(result.warnings.some((w) => w.code === 'validation.skipped')).toBe(true);
  });

  it('caps the diagnostic list', () => {
    const ragged = Array.from({ length: 400 }, (_, i) => `${i}`).join('\n');
    const result = analyzeDocument('csv', `a,b\n${ragged}\n`);

    expect(result.errors.length).toBeLessThanOrEqual(200);
  });
});

describe('countDiagnostics', () => {
  it('counts each severity', () => {
    const result = analyzeDocument('json', '{"a":1,"a":2}');
    const counts = countDiagnostics(result);

    expect(counts.warnings).toBeGreaterThan(0);
    expect(counts.errors).toBe(0);
    expect(counts.total).toBe(counts.errors + counts.warnings + counts.infos);
  });

  it('handles an absent parse result', () => {
    expect(countDiagnostics(undefined)).toEqual({
      errors: 0,
      warnings: 0,
      infos: 0,
      total: 0,
    });
    expect(allDiagnostics(undefined)).toEqual([]);
  });
});
