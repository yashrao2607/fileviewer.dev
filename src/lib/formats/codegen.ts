import { inferShape, isNullable, type Shape, withoutNull } from './inferShape';

export const CODEGEN_TARGETS = ['typescript', 'go', 'rust', 'python'] as const;
export type CodegenTarget = (typeof CODEGEN_TARGETS)[number];

export const CODEGEN_LABELS: Record<CodegenTarget, string> = {
  typescript: 'TypeScript',
  go: 'Go',
  rust: 'Rust',
  python: 'Python',
};

/** Monaco language id used to preview generated code. */
export const CODEGEN_LANGUAGES: Record<CodegenTarget, string> = {
  typescript: 'typescript',
  go: 'plaintext',
  rust: 'plaintext',
  python: 'plaintext',
};

/**
 * Named types collected while walking a shape.
 *
 * Nested objects are hoisted into their own declarations rather than inlined:
 * inline anonymous structs are invalid in Go and Rust, and unreadable in
 * TypeScript beyond one level.
 */
interface TypeCollector {
  declarations: { name: string; shape: Shape }[];
  usedNames: Set<string>;
}

function pascalCase(value: string): string {
  const cleaned = value.replace(/[^\w\s-]/g, ' ');
  const parts = cleaned.split(/[\s_\-.]+/).filter(Boolean);
  const joined = parts.map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join('');
  const safe = joined.replace(/^\d+/, '');
  return safe.length > 0 ? safe : 'Value';
}

function snakeCase(value: string): string {
  return (
    value
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .replace(/[^\w]+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '')
      .toLowerCase() || 'field'
  );
}

/** Reserve a unique type name, suffixing on collision. */
function reserve(collector: TypeCollector, preferred: string): string {
  const base = pascalCase(preferred);
  if (!collector.usedNames.has(base)) {
    collector.usedNames.add(base);
    return base;
  }

  let counter = 2;
  while (collector.usedNames.has(`${base}${counter}`)) counter++;
  const name = `${base}${counter}`;
  collector.usedNames.add(name);
  return name;
}

/** True when a key can be written bare in TypeScript / Python / Go tags. */
function isSafeIdentifier(key: string): boolean {
  return /^[A-Za-z_$][\w$]*$/.test(key);
}

// ---------------------------------------------------------------------------
// TypeScript
// ---------------------------------------------------------------------------

function tsType(shape: Shape, name: string, collector: TypeCollector): string {
  if (isNullable(shape) && shape.kind === 'union') {
    return `${tsType(withoutNull(shape), name, collector)} | null`;
  }

  switch (shape.kind) {
    case 'null':
      return 'null';
    case 'boolean':
      return 'boolean';
    case 'integer':
    case 'number':
      return 'number';
    case 'string':
      return 'string';
    case 'unknown':
      return 'unknown';
    case 'array':
      return shape.items ? `${tsType(shape.items, `${name}Item`, collector)}[]` : 'unknown[]';
    case 'union':
      return shape.options.map((option) => tsType(option, name, collector)).join(' | ');
    case 'object': {
      if (shape.fields.size === 0) return 'Record<string, unknown>';
      const typeName = reserve(collector, name);
      collector.declarations.push({ name: typeName, shape });
      return typeName;
    }
  }
}

function tsInterface(name: string, shape: Shape, collector: TypeCollector): string {
  if (shape.kind !== 'object') return '';

  const lines = [`export interface ${name} {`];
  for (const [key, field] of shape.fields) {
    const property = isSafeIdentifier(key) ? key : JSON.stringify(key);
    const optional = field.required ? '' : '?';
    lines.push(
      `  ${property}${optional}: ${tsType(field.shape, `${name}${pascalCase(key)}`, collector)};`,
    );
  }
  lines.push('}');
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Go
// ---------------------------------------------------------------------------

function goType(shape: Shape, name: string, collector: TypeCollector): string {
  if (isNullable(shape) && shape.kind === 'union') {
    const inner = goType(withoutNull(shape), name, collector);
    // Pointers express "may be absent" for value types; slices and maps are
    // already nilable.
    return inner.startsWith('[]') || inner.startsWith('map[') ? inner : `*${inner}`;
  }

  switch (shape.kind) {
    case 'null':
      return 'interface{}';
    case 'boolean':
      return 'bool';
    case 'integer':
      return 'int64';
    case 'number':
      return 'float64';
    case 'string':
      return 'string';
    case 'unknown':
    case 'union':
      return 'interface{}';
    case 'array':
      return shape.items ? `[]${goType(shape.items, `${name}Item`, collector)}` : '[]interface{}';
    case 'object': {
      if (shape.fields.size === 0) return 'map[string]interface{}';
      const typeName = reserve(collector, name);
      collector.declarations.push({ name: typeName, shape });
      return typeName;
    }
  }
}

function goStruct(name: string, shape: Shape, collector: TypeCollector): string {
  if (shape.kind !== 'object') return '';

  const lines = [`type ${name} struct {`];
  for (const [key, field] of shape.fields) {
    const goField = pascalCase(key);
    const omit = field.required ? '' : ',omitempty';
    lines.push(
      `\t${goField} ${goType(field.shape, `${name}${goField}`, collector)} \`json:"${key}${omit}"\``,
    );
  }
  lines.push('}');
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Rust
// ---------------------------------------------------------------------------

function rustType(shape: Shape, name: string, collector: TypeCollector): string {
  if (isNullable(shape) && shape.kind === 'union') {
    return `Option<${rustType(withoutNull(shape), name, collector)}>`;
  }

  switch (shape.kind) {
    case 'null':
      return 'Option<serde_json::Value>';
    case 'boolean':
      return 'bool';
    case 'integer':
      return 'i64';
    case 'number':
      return 'f64';
    case 'string':
      return 'String';
    case 'unknown':
    case 'union':
      return 'serde_json::Value';
    case 'array':
      return shape.items
        ? `Vec<${rustType(shape.items, `${name}Item`, collector)}>`
        : 'Vec<serde_json::Value>';
    case 'object': {
      if (shape.fields.size === 0) return 'serde_json::Map<String, serde_json::Value>';
      const typeName = reserve(collector, name);
      collector.declarations.push({ name: typeName, shape });
      return typeName;
    }
  }
}

function rustStruct(name: string, shape: Shape, collector: TypeCollector): string {
  if (shape.kind !== 'object') return '';

  const lines = ['#[derive(Debug, Clone, Serialize, Deserialize)]', `pub struct ${name} {`];
  for (const [key, field] of shape.fields) {
    const rustField = snakeCase(key);
    // serde needs an explicit rename whenever the idiomatic name differs.
    if (rustField !== key) lines.push(`    #[serde(rename = "${key}")]`);
    if (!field.required)
      lines.push('    #[serde(default, skip_serializing_if = "Option::is_none")]');

    const inner = rustType(field.shape, `${name}${pascalCase(key)}`, collector);
    const type = field.required || inner.startsWith('Option<') ? inner : `Option<${inner}>`;
    lines.push(`    pub ${rustField}: ${type},`);
  }
  lines.push('}');
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Python
// ---------------------------------------------------------------------------

function pythonType(shape: Shape, name: string, collector: TypeCollector): string {
  if (isNullable(shape) && shape.kind === 'union') {
    return `Optional[${pythonType(withoutNull(shape), name, collector)}]`;
  }

  switch (shape.kind) {
    case 'null':
      return 'None';
    case 'boolean':
      return 'bool';
    case 'integer':
      return 'int';
    case 'number':
      return 'float';
    case 'string':
      return 'str';
    case 'unknown':
      return 'Any';
    case 'union':
      return `Union[${shape.options.map((option) => pythonType(option, name, collector)).join(', ')}]`;
    case 'array':
      return shape.items
        ? `List[${pythonType(shape.items, `${name}Item`, collector)}]`
        : 'List[Any]';
    case 'object': {
      if (shape.fields.size === 0) return 'Dict[str, Any]';
      const typeName = reserve(collector, name);
      collector.declarations.push({ name: typeName, shape });
      return typeName;
    }
  }
}

function pythonDataclass(name: string, shape: Shape, collector: TypeCollector): string {
  if (shape.kind !== 'object') return '';

  const lines = ['@dataclass', `class ${name}:`];
  const required: string[] = [];
  const optional: string[] = [];

  for (const [key, field] of shape.fields) {
    const attribute = snakeCase(key);
    const type = pythonType(field.shape, `${name}${pascalCase(key)}`, collector);
    // Fields with defaults must follow fields without them.
    if (field.required) required.push(`    ${attribute}: ${type}`);
    else
      optional.push(
        `    ${attribute}: Optional[${type.replace(/^Optional\[(.*)\]$/, '$1')}] = None`,
      );
  }

  const body = [...required, ...optional];
  lines.push(...(body.length > 0 ? body : ['    pass']));
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

const HEADERS: Record<CodegenTarget, string> = {
  typescript: '',
  go: 'package main\n',
  rust: 'use serde::{Deserialize, Serialize};\n',
  python:
    'from dataclasses import dataclass\nfrom typing import Any, Dict, List, Optional, Union\n',
};

/**
 * Generate type declarations for `data` in the requested language.
 *
 * Declarations are emitted root-first, then each hoisted nested type in the
 * order it was discovered, so the output reads top-down.
 */
export function generateTypes(data: unknown, target: CodegenTarget, rootName = 'Root'): string {
  const collector: TypeCollector = { declarations: [], usedNames: new Set() };
  const shape = inferShape(data);

  // An array at the root describes its element type; that is the useful name.
  const isRootArray = shape.kind === 'array';
  const effective = isRootArray && shape.items ? shape.items : shape;

  const emitters = {
    typescript: { type: tsType, declare: tsInterface },
    go: { type: goType, declare: goStruct },
    rust: { type: rustType, declare: rustStruct },
    python: { type: pythonType, declare: pythonDataclass },
  } as const;

  const { type: typeOf, declare } = emitters[target];

  const rootType = typeOf(effective, rootName, collector);
  const blocks: string[] = [];

  // Process the queue; declarations can append more as they are emitted.
  const emitted = new Set<string>();
  while (collector.declarations.length > 0) {
    const next = collector.declarations.shift();
    if (!next || emitted.has(next.name)) continue;
    emitted.add(next.name);
    const block = declare(next.name, next.shape, collector);
    if (block) blocks.push(block);
  }

  // Declarations are discovered outside-in but read better root-first.
  const header = HEADERS[target];
  const alias = buildRootAlias(target, rootName, rootType, effective, isRootArray);

  return [header, ...blocks.reverse(), alias].filter(Boolean).join('\n\n').concat('\n');
}

/** A named alias for the root when the root is not itself an object. */
function buildRootAlias(
  target: CodegenTarget,
  rootName: string,
  rootType: string,
  shape: Shape,
  isRootArray: boolean,
): string {
  const name = pascalCase(rootName);

  if (!isRootArray) {
    // The root object already produced a declaration under this name.
    return shape.kind === 'object' && shape.fields.size > 0 ? '' : aliasFor(target, name, rootType);
  }

  const collectionName = `${name}List`;
  switch (target) {
    case 'typescript':
      return `export type ${collectionName} = ${rootType}[];`;
    case 'go':
      return `type ${collectionName} []${rootType}`;
    case 'rust':
      return `pub type ${collectionName} = Vec<${rootType}>;`;
    case 'python':
      return `${snakeCase(collectionName)}: List[${rootType}]`;
  }
}

function aliasFor(target: CodegenTarget, name: string, type: string): string {
  switch (target) {
    case 'typescript':
      return `export type ${name} = ${type};`;
    case 'go':
      return `type ${name} = ${type}`;
    case 'rust':
      return `pub type ${name} = ${type};`;
    case 'python':
      return `${name} = ${type}`;
  }
}

/** Generate types straight from JSON text. Throws if the text is not JSON. */
export function generateTypesFromJson(
  content: string,
  target: CodegenTarget,
  rootName = 'Root',
): string {
  return generateTypes(JSON.parse(content), target, rootName);
}
