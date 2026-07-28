/**
 * Structural type inference over sample data.
 *
 * One inference pass feeds every generator — JSON Schema, TypeScript, Go, Rust
 * and Python — so they can never disagree about the shape of the same document.
 */

export type StringFormat = 'date' | 'date-time' | 'uri' | 'email' | 'uuid' | null;

export type Shape =
  | { kind: 'null' }
  | { kind: 'boolean' }
  | { kind: 'integer' }
  | { kind: 'number' }
  | { kind: 'string'; format: StringFormat }
  | { kind: 'array'; items: Shape | null }
  | { kind: 'object'; fields: Map<string, { shape: Shape; required: boolean }> }
  | { kind: 'union'; options: Shape[] }
  | { kind: 'unknown' };

const DATE_TIME = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const URI = /^https?:\/\/\S+$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function detectStringFormat(value: string): StringFormat {
  if (DATE_TIME.test(value)) return 'date-time';
  if (DATE.test(value)) return 'date';
  if (UUID.test(value)) return 'uuid';
  if (URI.test(value)) return 'uri';
  if (EMAIL.test(value)) return 'email';
  return null;
}

/** Guard against pathological nesting in adversarial input. */
const MAX_DEPTH = 24;

/** Number of array elements sampled when unifying element types. */
const ARRAY_SAMPLE = 200;

export function inferShape(value: unknown, depth = 0): Shape {
  if (depth > MAX_DEPTH) return { kind: 'unknown' };

  if (value === null || value === undefined) return { kind: 'null' };
  if (typeof value === 'boolean') return { kind: 'boolean' };
  if (typeof value === 'number') {
    return { kind: Number.isInteger(value) ? 'integer' : 'number' };
  }
  if (typeof value === 'string') return { kind: 'string', format: detectStringFormat(value) };

  if (Array.isArray(value)) {
    if (value.length === 0) return { kind: 'array', items: null };

    // Unify across a sample rather than trusting element 0: real payloads have
    // optional fields that only appear in later records.
    const shapes = value.slice(0, ARRAY_SAMPLE).map((item) => inferShape(item, depth + 1));
    return { kind: 'array', items: shapes.reduce(mergeShapes) };
  }

  if (typeof value === 'object') {
    const fields = new Map<string, { shape: Shape; required: boolean }>();
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      fields.set(key, { shape: inferShape(entry, depth + 1), required: true });
    }
    return { kind: 'object', fields };
  }

  return { kind: 'unknown' };
}

/**
 * Combine two shapes into one that describes both.
 *
 * Objects merge field-by-field: a key missing from either side becomes
 * optional, which is how an array of records with sparse fields is described
 * accurately instead of as a union of near-identical objects.
 */
export function mergeShapes(a: Shape, b: Shape): Shape {
  if (a.kind === b.kind) {
    if (a.kind === 'object' && b.kind === 'object') {
      const fields = new Map<string, { shape: Shape; required: boolean }>();
      const keys = new Set([...a.fields.keys(), ...b.fields.keys()]);

      for (const key of keys) {
        const left = a.fields.get(key);
        const right = b.fields.get(key);

        if (left && right) {
          fields.set(key, {
            shape: mergeShapes(left.shape, right.shape),
            required: left.required && right.required,
          });
        } else {
          const present = (left ?? right) as { shape: Shape; required: boolean };
          fields.set(key, { shape: present.shape, required: false });
        }
      }

      return { kind: 'object', fields };
    }

    if (a.kind === 'array' && b.kind === 'array') {
      const items =
        a.items && b.items ? mergeShapes(a.items, b.items) : (a.items ?? b.items ?? null);
      return { kind: 'array', items };
    }

    if (a.kind === 'string' && b.kind === 'string') {
      return { kind: 'string', format: a.format === b.format ? a.format : null };
    }

    return a;
  }

  // An integer is a number; widen rather than producing a union.
  if (
    (a.kind === 'integer' && b.kind === 'number') ||
    (a.kind === 'number' && b.kind === 'integer')
  ) {
    return { kind: 'number' };
  }

  // null unified with anything means "this value is nullable".
  if (a.kind === 'null') return unionOf(b, a);
  if (b.kind === 'null') return unionOf(a, b);

  return unionOf(a, b);
}

function unionOf(a: Shape, b: Shape): Shape {
  const options = [
    ...(a.kind === 'union' ? a.options : [a]),
    ...(b.kind === 'union' ? b.options : [b]),
  ];

  const seen = new Set<string>();
  const unique = options.filter((option) => {
    const key = shapeKey(option);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return unique.length === 1 ? (unique[0] as Shape) : { kind: 'union', options: unique };
}

/** Cheap structural identity, used only for de-duplicating union members. */
function shapeKey(shape: Shape): string {
  switch (shape.kind) {
    case 'object':
      return `object(${[...shape.fields.keys()].sort().join(',')})`;
    case 'array':
      return `array(${shape.items ? shapeKey(shape.items) : ''})`;
    case 'union':
      return `union(${shape.options.map(shapeKey).sort().join('|')})`;
    default:
      return shape.kind;
  }
}

/** True when a shape may be null, so generators can mark it optional. */
export function isNullable(shape: Shape): boolean {
  if (shape.kind === 'null') return true;
  return shape.kind === 'union' && shape.options.some((option) => option.kind === 'null');
}

/** The shape with any null member removed. */
export function withoutNull(shape: Shape): Shape {
  if (shape.kind !== 'union') return shape;

  const options = shape.options.filter((option) => option.kind !== 'null');
  if (options.length === 0) return { kind: 'null' };
  return options.length === 1 ? (options[0] as Shape) : { kind: 'union', options };
}
