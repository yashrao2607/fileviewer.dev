import type { ValidationError } from '@/types/file';

/**
 * Strip comments and quoted scalars from a line so `&`/`*`/`#` inside string
 * values are not mistaken for structure.
 */
function structuralPart(line: string): string {
  let result = '';
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (quote) {
      if (char === quote) quote = null;
      // Quoted content is replaced with a space so column offsets survive.
      result += ' ';
      continue;
    }

    if (char === '"' || char === "'") {
      quote = char;
      result += ' ';
      continue;
    }

    // A `#` starts a comment only when preceded by whitespace or line start.
    if (char === '#' && (i === 0 || /\s/.test(line[i - 1] ?? ' '))) break;

    result += char;
  }

  return result;
}

/**
 * Flag inconsistent block indentation.
 *
 * YAML is indentation-significant, and mixing 2- and 4-space steps is a common
 * source of documents that parse but nest differently than intended. Only the
 * *step* between successive levels is checked — absolute depth naturally varies.
 */
export function checkYamlIndentation(content: string): ValidationError[] {
  const lines = content.split('\n');
  const steps = new Map<number, number>();

  let previousIndent = 0;
  let tabLine: number | null = null;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i] ?? '';
    const line = structuralPart(raw);
    if (line.trim().length === 0) continue;

    // Tabs are illegal for YAML indentation, full stop.
    if (tabLine === null && /^\s*\t/.test(raw)) tabLine = i + 1;

    const indent = line.search(/\S/);
    if (indent < 0) continue;

    if (indent > previousIndent) {
      const step = indent - previousIndent;
      steps.set(step, (steps.get(step) ?? 0) + 1);
    }
    previousIndent = indent;
  }

  const errors: ValidationError[] = [];

  if (tabLine !== null) {
    errors.push({
      type: 'error',
      message: 'Tabs cannot be used for indentation in YAML — use spaces.',
      line: tabLine,
      column: 1,
      code: 'yaml.tab-indent',
    });
  }

  if (steps.size > 1) {
    const sizes = [...steps.keys()].sort((a, b) => a - b);
    errors.push({
      type: 'warning',
      message: `Mixed indentation steps (${sizes.join(', ')} spaces). Pick one width for the whole file.`,
      line: 1,
      column: 1,
      code: 'yaml.mixed-indent',
    });
  }

  return errors;
}

/**
 * Detect aliases (`*name`) with no matching anchor (`&name`) defined earlier,
 * and anchors that are never referenced.
 *
 * The parser resolves aliases silently or fails opaquely; naming the specific
 * dangling reference is far more actionable.
 */
export function checkYamlAnchors(content: string): ValidationError[] {
  const errors: ValidationError[] = [];
  const lines = content.split('\n');

  const anchors = new Map<string, number>();
  const usedAnchors = new Set<string>();

  const anchorPattern = /(^|[\s[{,])&([A-Za-z0-9_][\w.-]*)/g;
  const aliasPattern = /(^|[\s[{,:])\*([A-Za-z0-9_][\w.-]*)/g;

  for (let i = 0; i < lines.length; i++) {
    const line = structuralPart(lines[i] ?? '');

    anchorPattern.lastIndex = 0;
    let anchorMatch = anchorPattern.exec(line);
    while (anchorMatch !== null) {
      const name = anchorMatch[2];
      if (name && !anchors.has(name)) anchors.set(name, i + 1);
      anchorMatch = anchorPattern.exec(line);
    }

    aliasPattern.lastIndex = 0;
    let aliasMatch = aliasPattern.exec(line);
    while (aliasMatch !== null) {
      const name = aliasMatch[2];
      if (name) {
        usedAnchors.add(name);
        const definedOn = anchors.get(name);
        // An alias may only refer to an anchor that appears earlier.
        if (definedOn === undefined) {
          errors.push({
            type: 'error',
            message: `Alias *${name} has no anchor &${name} defined before it.`,
            line: i + 1,
            column: (aliasMatch.index ?? 0) + (aliasMatch[1]?.length ?? 0) + 1,
            length: name.length + 1,
            code: 'yaml.dangling-alias',
          });
        }
      }
      aliasMatch = aliasPattern.exec(line);
    }
  }

  for (const [name, line] of anchors) {
    if (!usedAnchors.has(name)) {
      errors.push({
        type: 'info',
        message: `Anchor &${name} is never referenced.`,
        line,
        column: 1,
        code: 'yaml.unused-anchor',
      });
    }
  }

  return errors;
}

/** Semantic YAML checks layered on top of the parser's own diagnostics. */
export function validateYaml(content: string): ValidationError[] {
  return [...checkYamlIndentation(content), ...checkYamlAnchors(content)];
}
