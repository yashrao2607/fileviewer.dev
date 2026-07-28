import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONVERSION_OPTIONS } from '@/lib/conversion/conversionEngine';
import { EMPTY_QUERY } from '@/lib/query/queryEngine';
import { useConversionStore } from './conversionStore';
import { useDiffStore } from './diffStore';
import { useGraphStore, ZOOM_BOUNDS } from './graphStore';
import { sortedQueries, useQueryStore } from './queryStore';
import { MAX_SCHEMAS, useSchemaStore } from './schemaStore';

beforeEach(() => {
  localStorage.clear();

  useGraphStore.setState({
    zoom: 1,
    pan: { x: 0, y: 0 },
    selectedNodeId: null,
    hoveredNodeId: null,
    focusNodeId: null,
    layout: 'force',
    filter: '',
    highlighted: new Set(),
    isLayoutRunning: false,
  });
  useConversionStore.setState({
    targetFormat: 'json',
    options: DEFAULT_CONVERSION_OPTIONS,
    history: [],
  });
  useDiffStore.setState({
    mode: 'split',
    activeChangeIndex: 0,
    contextLines: 3,
    collapseUnchanged: true,
    showUnchangedInStructural: false,
    resolutions: {},
  });
  useSchemaStore.setState({
    draft: '',
    source: 'inline',
    activeSchemaId: null,
    schemas: [],
    validations: [],
  });
  useQueryStore.setState({ draft: EMPTY_QUERY, explorerExpression: '$', saved: [], history: [] });
});

describe('graphStore', () => {
  it('clamps zoom to a range that stays legible', () => {
    useGraphStore.getState().setZoom(50);
    expect(useGraphStore.getState().zoom).toBe(ZOOM_BOUNDS.max);

    useGraphStore.getState().setZoom(0);
    expect(useGraphStore.getState().zoom).toBe(ZOOM_BOUNDS.min);
  });

  it('zooms multiplicatively and clamps the result', () => {
    useGraphStore.getState().zoomBy(2);
    expect(useGraphStore.getState().zoom).toBe(2);

    useGraphStore.getState().zoomBy(100);
    expect(useGraphStore.getState().zoom).toBe(ZOOM_BOUNDS.max);
  });

  it('accumulates panning', () => {
    useGraphStore.getState().panBy(10, -5);
    useGraphStore.getState().panBy(5, 5);
    expect(useGraphStore.getState().pan).toEqual({ x: 15, y: 0 });
  });

  it('recentres the camera when focusing a node', () => {
    useGraphStore.getState().setZoom(3);
    useGraphStore.getState().panBy(100, 100);
    useGraphStore.getState().focusOn('$.a');

    const state = useGraphStore.getState();
    expect(state.focusNodeId).toBe('$.a');
    expect(state.selectedNodeId).toBe('$.a');
    expect(state.zoom).toBe(1);
    expect(state.pan).toEqual({ x: 0, y: 0 });
  });

  it('stores query highlights as a set', () => {
    useGraphStore.getState().setHighlighted(['$.a', '$.b', '$.a']);
    expect(useGraphStore.getState().highlighted.size).toBe(2);
  });
});

describe('conversionStore', () => {
  it('merges option patches without dropping the rest', () => {
    useConversionStore.getState().setOptions({ indent: 4 });

    const options = useConversionStore.getState().options;
    expect(options.indent).toBe(4);
    expect(options.includeNulls).toBe(DEFAULT_CONVERSION_OPTIONS.includeNulls);
  });

  it('records the newest conversion first and caps the history at 50', () => {
    for (let index = 0; index < 55; index++) {
      useConversionStore.getState().recordConversion({
        sourceFile: `file-${index}.json`,
        sourceFormat: 'json',
        targetFormat: 'yaml',
        wasLossless: true,
        warningCount: 0,
        durationMs: 1,
        succeeded: true,
      });
    }

    const history = useConversionStore.getState().history;
    expect(history).toHaveLength(50);
    expect(history[0]?.sourceFile).toBe('file-54.json');
  });

  it('keeps the history out of localStorage, because it names files', () => {
    useConversionStore.getState().recordConversion({
      sourceFile: 'secret-client-data.json',
      sourceFormat: 'json',
      targetFormat: 'csv',
      wasLossless: false,
      warningCount: 1,
      durationMs: 2,
      succeeded: true,
    });

    expect(JSON.stringify(localStorage)).not.toContain('secret-client-data');
  });
});

describe('diffStore', () => {
  it('wraps around at either end of the change list', () => {
    useDiffStore.getState().stepChange(-1, 5);
    expect(useDiffStore.getState().activeChangeIndex).toBe(4);

    useDiffStore.getState().stepChange(1, 5);
    expect(useDiffStore.getState().activeChangeIndex).toBe(0);
  });

  it('does nothing when there are no changes to step through', () => {
    useDiffStore.getState().stepChange(1, 0);
    expect(useDiffStore.getState().activeChangeIndex).toBe(0);
  });

  it('clamps the context-line setting', () => {
    useDiffStore.getState().setContextLines(-4);
    expect(useDiffStore.getState().contextLines).toBe(0);

    useDiffStore.getState().setContextLines(999);
    expect(useDiffStore.getState().contextLines).toBe(20);
  });

  it('remembers accept and reject decisions per line', () => {
    useDiffStore.getState().resolve(7, 'accepted');
    useDiffStore.getState().resolve(9, 'rejected');

    expect(useDiffStore.getState().resolutions).toEqual({ 7: 'accepted', 9: 'rejected' });

    useDiffStore.getState().clearResolutions();
    expect(useDiffStore.getState().resolutions).toEqual({});
  });
});

describe('schemaStore', () => {
  it('saves a draft into the library and marks it active', () => {
    useSchemaStore.getState().setDraft('{"type":"object"}');
    const id = useSchemaStore.getState().saveSchema('Config');

    const state = useSchemaStore.getState();
    expect(state.schemas).toHaveLength(1);
    expect(state.activeSchemaId).toBe(id);
    expect(state.schemas[0]?.name).toBe('Config');
  });

  it('updates the active entry rather than duplicating it', () => {
    useSchemaStore.getState().setDraft('{"a":1}');
    useSchemaStore.getState().saveSchema('Config');

    useSchemaStore.getState().setDraft('{"a":2}');
    useSchemaStore.getState().saveSchema('Config v2');

    const state = useSchemaStore.getState();
    expect(state.schemas).toHaveLength(1);
    expect(state.schemas[0]?.name).toBe('Config v2');
    expect(state.schemas[0]?.content).toBe('{"a":2}');
  });

  it('loads a schema into the draft and counts the use', () => {
    useSchemaStore.getState().setDraft('{"a":1}');
    const id = useSchemaStore.getState().saveSchema('Config');

    useSchemaStore.getState().setDraft('something else');
    useSchemaStore.getState().loadSchema(id);

    const state = useSchemaStore.getState();
    expect(state.draft).toBe('{"a":1}');
    expect(state.source).toBe('library');
    expect(state.schemas[0]?.useCount).toBe(2);
  });

  it('evicts the least recently used schema past the ceiling', () => {
    for (let index = 0; index < MAX_SCHEMAS + 3; index++) {
      useSchemaStore.setState({ activeSchemaId: null });
      useSchemaStore.getState().setDraft(`{"index":${index}}`);
      useSchemaStore.getState().saveSchema(`Schema ${index}`);
    }

    const schemas = useSchemaStore.getState().schemas;
    expect(schemas).toHaveLength(MAX_SCHEMAS);
    expect(schemas.some((schema) => schema.name === 'Schema 0')).toBe(false);
  });

  it('clears the active id when the active schema is deleted', () => {
    useSchemaStore.getState().setDraft('{}');
    const id = useSchemaStore.getState().saveSchema('Config');

    useSchemaStore.getState().deleteSchema(id);
    expect(useSchemaStore.getState().activeSchemaId).toBeNull();
  });

  it('keeps a bounded validation history, newest first', () => {
    for (let index = 0; index < 35; index++) {
      useSchemaStore.getState().recordValidation({
        schemaId: null,
        schemaName: 'Inline schema',
        dataFile: `file-${index}.json`,
        valid: index % 2 === 0,
        errorCount: index,
      });
    }

    const validations = useSchemaStore.getState().validations;
    expect(validations).toHaveLength(30);
    expect(validations[0]?.dataFile).toBe('file-34.json');
  });
});

describe('queryStore', () => {
  it('patches the draft without replacing the whole query', () => {
    useQueryStore.getState().setDraft({ source: '$.users[*]' });
    useQueryStore.getState().setDraft({ limit: 5 });

    const draft = useQueryStore.getState().draft;
    expect(draft.source).toBe('$.users[*]');
    expect(draft.limit).toBe(5);
  });

  it('saves the current draft under a name', () => {
    useQueryStore.getState().setDraft({ source: '$.users[?(@.age > 18)]' });
    useQueryStore.getState().saveQuery('Adults');

    expect(useQueryStore.getState().saved[0]?.query.source).toBe('$.users[?(@.age > 18)]');
  });

  it('loads a saved query back into the draft', () => {
    useQueryStore.getState().setDraft({ source: '$.a' });
    const id = useQueryStore.getState().saveQuery('A');

    useQueryStore.getState().setDraft({ source: '$.b' });
    useQueryStore.getState().loadQuery(id);

    expect(useQueryStore.getState().draft.source).toBe('$.a');
    expect(useQueryStore.getState().saved[0]?.runCount).toBe(1);
  });

  it('pins and unpins', () => {
    useQueryStore.getState().setDraft({ source: '$.a' });
    const id = useQueryStore.getState().saveQuery('A');

    useQueryStore.getState().togglePin(id);
    expect(useQueryStore.getState().saved[0]?.pinned).toBe(true);

    useQueryStore.getState().togglePin(id);
    expect(useQueryStore.getState().saved[0]?.pinned).toBe(false);
  });

  it('replaces a repeated expression in the history rather than duplicating it', () => {
    useQueryStore.getState().recordRun({ expression: '$.a', matchCount: 1, executionMs: 1 });
    useQueryStore.getState().recordRun({ expression: '$.b', matchCount: 2, executionMs: 1 });
    useQueryStore.getState().recordRun({ expression: '$.a', matchCount: 3, executionMs: 1 });

    const history = useQueryStore.getState().history;
    expect(history).toHaveLength(2);
    expect(history[0]?.expression).toBe('$.a');
    expect(history[0]?.matchCount).toBe(3);
  });

  it('caps the history at 50', () => {
    for (let index = 0; index < 60; index++) {
      useQueryStore.getState().recordRun({
        expression: `$.field${index}`,
        matchCount: 1,
        executionMs: 1,
      });
    }

    expect(useQueryStore.getState().history).toHaveLength(50);
  });
});

describe('sortedQueries', () => {
  it('puts pinned queries first, then the most recently run', () => {
    const base = { query: EMPTY_QUERY, createdAt: 0, runCount: 0 };
    const sorted = sortedQueries([
      { ...base, id: 'a', name: 'A', pinned: false, lastRun: 100 },
      { ...base, id: 'b', name: 'B', pinned: true, lastRun: 1 },
      { ...base, id: 'c', name: 'C', pinned: false, lastRun: 200 },
    ]);

    expect(sorted.map((entry) => entry.id)).toEqual(['b', 'c', 'a']);
  });
});
