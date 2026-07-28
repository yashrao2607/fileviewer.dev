import { positionToLineColumn } from '@/lib/formats/position';
import type { ValidationError } from '@/types/file';

/** Elements that need no closing tag when the document is really HTML. */
const VOID_ELEMENTS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
]);

interface TagToken {
  name: string;
  kind: 'open' | 'close' | 'self';
  start: number;
}

/**
 * Scan element tags, skipping regions where `<` is not markup.
 *
 * Comments, CDATA sections, processing instructions and the DOCTYPE all
 * contain angle brackets that are not tags; a naive regex over the whole
 * document reports phantom mismatches inside them.
 */
export function scanTags(content: string): TagToken[] {
  const tokens: TagToken[] = [];
  let index = 0;

  while (index < content.length) {
    const next = content.indexOf('<', index);
    if (next === -1) break;

    if (content.startsWith('<!--', next)) {
      const end = content.indexOf('-->', next + 4);
      index = end === -1 ? content.length : end + 3;
      continue;
    }

    if (content.startsWith('<![CDATA[', next)) {
      const end = content.indexOf(']]>', next + 9);
      index = end === -1 ? content.length : end + 3;
      continue;
    }

    if (content.startsWith('<?', next)) {
      const end = content.indexOf('?>', next + 2);
      index = end === -1 ? content.length : end + 2;
      continue;
    }

    if (content.startsWith('<!', next)) {
      const end = content.indexOf('>', next + 2);
      index = end === -1 ? content.length : end + 1;
      continue;
    }

    const end = content.indexOf('>', next);
    if (end === -1) break;

    const inner = content.slice(next + 1, end);
    const match = /^(\/?)\s*([A-Za-z_][\w.:-]*)/.exec(inner);

    if (match?.[2]) {
      const isClosing = match[1] === '/';
      const isSelfClosing = inner.trimEnd().endsWith('/');
      tokens.push({
        name: match[2],
        kind: isClosing ? 'close' : isSelfClosing ? 'self' : 'open',
        start: next,
      });
    }

    index = end + 1;
  }

  return tokens;
}

/**
 * Check that every element is closed, in the right order.
 *
 * `fast-xml-parser` reports the first structural failure; this reports each
 * mismatch with its own location so a document with several problems can be
 * fixed in one pass.
 */
export function checkTagBalance(content: string): ValidationError[] {
  const errors: ValidationError[] = [];
  const stack: TagToken[] = [];

  for (const token of scanTags(content)) {
    if (token.kind === 'self') continue;

    if (token.kind === 'open') {
      // In HTML-flavoured markup a void element never closes.
      if (VOID_ELEMENTS.has(token.name.toLowerCase())) continue;
      stack.push(token);
      continue;
    }

    const open = stack.pop();
    const { line, column } = positionToLineColumn(content, token.start);

    if (!open) {
      errors.push({
        type: 'error',
        message: `Closing tag </${token.name}> has no matching opening tag.`,
        line,
        column,
        position: token.start,
        length: token.name.length + 3,
        code: 'xml.unexpected-close',
      });
      continue;
    }

    if (open.name !== token.name) {
      errors.push({
        type: 'error',
        message: `Expected </${open.name}> but found </${token.name}>.`,
        line,
        column,
        position: token.start,
        length: token.name.length + 3,
        code: 'xml.mismatched-tag',
      });
      // Push it back: the closing tag was wrong, the element is still open.
      stack.push(open);
    }

    if (errors.length >= 20) break;
  }

  for (const unclosed of stack.slice(-10)) {
    const { line, column } = positionToLineColumn(content, unclosed.start);
    errors.push({
      type: 'error',
      message: `Tag <${unclosed.name}> is never closed.`,
      line,
      column,
      position: unclosed.start,
      length: unclosed.name.length + 2,
      code: 'xml.unclosed-tag',
    });
  }

  return errors;
}

/** Warn about a document with more than one root element. */
export function checkSingleRoot(content: string): ValidationError[] {
  const tokens = scanTags(content);
  let depth = 0;
  let roots = 0;
  let secondRoot: TagToken | null = null;

  for (const token of tokens) {
    if (token.kind === 'self') {
      if (depth === 0) {
        roots++;
        if (roots === 2) secondRoot = token;
      }
      continue;
    }

    if (token.kind === 'open') {
      if (depth === 0) {
        roots++;
        if (roots === 2) secondRoot = token;
      }
      depth++;
    } else if (depth > 0) {
      depth--;
    }
  }

  if (roots <= 1 || !secondRoot) return [];

  const { line, column } = positionToLineColumn(content, secondRoot.start);
  return [
    {
      type: 'error',
      message: `An XML document must have exactly one root element; <${secondRoot.name}> is a second one.`,
      line,
      column,
      position: secondRoot.start,
      code: 'xml.multiple-roots',
    },
  ];
}

export function validateXml(content: string): ValidationError[] {
  const balance = checkTagBalance(content);
  // Root counting is only meaningful once the tags actually nest correctly.
  if (balance.length > 0) return balance;
  return checkSingleRoot(content);
}
