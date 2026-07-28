import { inferShape, isNullable, type Shape, withoutNull } from './inferShape';

export const JSON_SCHEMA_DIALECT = 'https://json-schema.org/draft/2020-12/schema';

type SchemaNode = Record<string, unknown>;

/**
 * Generate a JSON Schema (draft 2020-12) describing sample data.
 *
 * Inference is descriptive, not prescriptive: it reports what the sample
 * contains. Every key present in the sample is marked required, which is the
 * useful default for "does the next payload match the one I just looked at?".
 */
export function inferJsonSchema(data: unknown, title?: string): SchemaNode {
  return {
    $schema: JSON_SCHEMA_DIALECT,
    ...(title ? { title } : {}),
    ...shapeToSchema(inferShape(data)),
  };
}

function shapeToSchema(shape: Shape): SchemaNode {
  if (isNullable(shape) && shape.kind === 'union') {
    const inner = shapeToSchema(withoutNull(shape));
    const type = inner.type;

    // `["string", "null"]` is more readable than an anyOf for the common case.
    if (typeof type === 'string') return { ...inner, type: [type, 'null'] };
    return { anyOf: [inner, { type: 'null' }] };
  }

  switch (shape.kind) {
    case 'null':
      return { type: 'null' };
    case 'boolean':
      return { type: 'boolean' };
    case 'integer':
      return { type: 'integer' };
    case 'number':
      return { type: 'number' };
    case 'string':
      return shape.format ? { type: 'string', format: shape.format } : { type: 'string' };

    case 'array':
      return shape.items ? { type: 'array', items: shapeToSchema(shape.items) } : { type: 'array' };

    case 'object': {
      const properties: SchemaNode = {};
      const required: string[] = [];

      for (const [key, field] of shape.fields) {
        properties[key] = shapeToSchema(field.shape);
        if (field.required) required.push(key);
      }

      return {
        type: 'object',
        properties,
        ...(required.length > 0 ? { required } : {}),
      };
    }

    case 'union':
      return { anyOf: shape.options.map(shapeToSchema) };

    case 'unknown':
      return {};
  }
}

/** Convenience wrapper: JSON text in, formatted schema text out. */
export function inferJsonSchemaFromText(content: string, title?: string): string {
  const data = JSON.parse(content);
  return `${JSON.stringify(inferJsonSchema(data, title), null, 2)}\n`;
}
