import type { ResolvedTheme } from '@/types/settings';

/** Diagram kinds Mermaid recognises, used to spot a diagram fence early. */
const DIAGRAM_KEYWORDS = [
  'graph',
  'flowchart',
  'sequenceDiagram',
  'classDiagram',
  'stateDiagram',
  'erDiagram',
  'journey',
  'gantt',
  'pie',
  'quadrantChart',
  'requirementDiagram',
  'gitGraph',
  'mindmap',
  'timeline',
  'sankey',
  'xychart',
  'block',
  'packet',
  'architecture',
];

/** True when a fenced block's info string asks for a diagram. */
export function isMermaidFence(language: string | undefined): boolean {
  return language === 'mermaid';
}

/** A rough check that source looks like a diagram, for nicer error messages. */
export function looksLikeMermaid(source: string): boolean {
  const first = source.trim().split('\n')[0] ?? '';
  return DIAGRAM_KEYWORDS.some((keyword) => first.startsWith(keyword));
}

/**
 * Mermaid is loaded on first use.
 *
 * It is by far the largest optional dependency in the app — bigger than the
 * Markdown pipeline that hosts it — and most documents contain no diagrams at
 * all. A static import would put it in every session's download.
 */
type MermaidModule = typeof import('mermaid');

let mermaidPromise: Promise<MermaidModule['default']> | null = null;
let configuredTheme: ResolvedTheme | null = null;

/**
 * Read a CSS custom property, falling back when the document is unavailable.
 *
 * Mermaid cannot use CSS variables — it bakes colours into the SVG — so the
 * theme has to be resolved to literals at render time. Without this a diagram
 * keeps Mermaid's own palette and sits in the page looking imported.
 */
function cssVar(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value.length > 0 ? value : fallback;
}

function themeVariables(theme: ResolvedTheme) {
  const dark = theme === 'dark';

  return {
    background: cssVar('--bg-surface', dark ? '#1a1a1e' : '#ffffff'),
    primaryColor: cssVar('--bg-elevated', dark ? '#26262b' : '#fafafa'),
    primaryTextColor: cssVar('--text-primary', dark ? '#e8e8ed' : '#18181b'),
    primaryBorderColor: cssVar('--border-prominent', dark ? '#3e3e46' : '#d4d4d8'),
    secondaryColor: cssVar('--accent-muted', dark ? '#2a2540' : '#ede9fe'),
    tertiaryColor: cssVar('--bg-elevated', dark ? '#26262b' : '#fafafa'),
    lineColor: cssVar('--text-tertiary', dark ? '#7a7a86' : '#71717a'),
    textColor: cssVar('--text-primary', dark ? '#e8e8ed' : '#18181b'),
    // Mermaid's default is a light grey chip that reads as a highlight on a
    // dark diagram; matching the surface makes edge labels sit on the line.
    edgeLabelBackground: cssVar('--bg-surface', dark ? '#1a1a1e' : '#ffffff'),
    nodeTextColor: cssVar('--text-primary', dark ? '#e8e8ed' : '#18181b'),
    mainBkg: cssVar('--bg-elevated', dark ? '#26262b' : '#fafafa'),
    nodeBorder: cssVar('--border-prominent', dark ? '#3e3e46' : '#d4d4d8'),
    clusterBkg: cssVar('--bg-surface', dark ? '#1a1a1e' : '#ffffff'),
    clusterBorder: cssVar('--border-subtle', dark ? '#2e2e35' : '#e5e5e7'),
    titleColor: cssVar('--text-primary', dark ? '#e8e8ed' : '#18181b'),
    errorBkgColor: cssVar('--error', '#f87171'),
    errorTextColor: cssVar('--text-primary', dark ? '#e8e8ed' : '#18181b'),
  };
}

async function loadMermaid(theme: ResolvedTheme) {
  mermaidPromise ??= import('mermaid').then((module) => module.default);
  const mermaid = await mermaidPromise;

  // Re-initialising on every render would reset diagram ids; only a theme
  // change actually needs it.
  if (configuredTheme !== theme) {
    mermaid.initialize({
      startOnLoad: false,
      // 'strict' escapes text in the rendered SVG and forbids click handlers
      // and inline scripts — the diagram source comes from a file the user
      // opened, which is untrusted input like any other.
      securityLevel: 'strict',
      theme: 'base',
      themeVariables: themeVariables(theme),
      fontFamily: 'var(--font-sans, ui-sans-serif, system-ui, sans-serif)',
      // The app's own container scrolls; letting Mermaid size to the viewport
      // produces diagrams wider than the pane they live in.
      flowchart: { useMaxWidth: true },
      sequence: { useMaxWidth: true },
      gantt: { useMaxWidth: true },
    });
    configuredTheme = theme;
  }

  return mermaid;
}

/** Test helper — forgets the loaded module and its configuration. */
export function resetMermaid(): void {
  mermaidPromise = null;
  configuredTheme = null;
}

/**
 * Render diagram source to SVG markup.
 *
 * Rejects with Mermaid's own parse error, which names the offending line — far
 * more useful to someone fixing a diagram than "invalid syntax".
 */
export async function renderMermaid(
  id: string,
  source: string,
  theme: ResolvedTheme,
): Promise<string> {
  const mermaid = await loadMermaid(theme);

  try {
    const { svg } = await mermaid.render(id, source);
    return svg;
  } catch (error) {
    // A failed render can leave Mermaid's temporary element in the document.
    document.getElementById(`d${id}`)?.remove();
    throw error instanceof Error ? error : new Error('The diagram could not be drawn.');
  }
}
