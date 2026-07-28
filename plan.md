# fileview.dev — Production Implementation Plan

> **Product:** A unified, privacy-first, client-side file viewer for JSON, YAML, XML, CSV, and Markdown  
> **Target audience:** Developers aged 20-30 (Gen Z & Millennial power users)  
> **Design philosophy:** "Clean minimalism with maximalist personality" — Linear-level precision + playful personality  
> **Verified market gap:** No single tool handles all 5 formats with modern design, Cmd+K, client-side privacy, and large file support

---

## Full Roadmap — 5 Phases Overview

| Phase | Name | Focus | Outcome |
|-------|------|-------|---------|
| **1** | **Foundation & Core Shell** | Project setup, design system, layout shell, file loading, command palette | User can load any file and see it in a code editor with syntax highlighting |
| **2** | **Code Editor & Syntax Validation** | Monaco deep integration, multi-format validation, error squiggles, read/write toggle | Full code editing experience with inline validation for all 5 formats |
| **3** | **Structured Views (Tree, Table, Preview)** | JSON/YAML/XML tree view, CSV table with virtual scroll, Markdown live preview, view switcher | Multiple data representations with seamless view switching |
| **4** | **Advanced Features & Cross-Format** | Graph visualization, cross-format conversion, diffing, schema validation, visual querying | Power-user features that differentiate from competitors |
| **5** | **Polish, Performance & Production** | Web Workers, PWA/offline, responsive design, theming engine, analytics, premium tiers | Production-ready, performant, monetizable product |

---

## PHASE 1: FOUNDATION & CORE SHELL

### Overview

Phase 1 establishes the entire architectural foundation. By the end, a user can:
1. Open the app in a browser
2. Drag & drop or browse for any file (.json, .yaml, .yml, .xml, .csv, .md)
3. See it rendered in a Monaco code editor with correct syntax highlighting (format auto-detected)
4. Use `Cmd+K` to search files and actions
5. Switch between dark/light themes
6. Have their preferences persisted across sessions

**Duration estimate:** 3-4 weeks (single full-stack developer or small team)  
**Stack:** React + TypeScript + Vite + Tailwind CSS + Radix UI + Shadcn/ui + Monaco Editor + Framer Motion

---

### PART 1.1: Project Scaffolding & Architecture

#### 1.1.1 Tech Stack Decisions (Research-Backed)

| Choice | Selected | Why |
|--------|----------|-----|
| **Framework** | React 19 + TypeScript (strict) | Shadcn/ui ecosystem, TanStack Table, vast ecosystem. The 20-30 demographic knows this stack. |
| **Build tool** | Vite 6 | Fastest DX for development. Native ESM. HMR in milliseconds. |
| **Styling** | Tailwind CSS v4 | Utility-first. Shadcn/ui dependency. JIT compiler = instant feedback. |
| **UI Components** | Shadcn/ui (Radix primitives) | What this demographic recognizes. Accessible. CSS variable theming. Copy-paste model. |
| **Code Editor** | Monaco Editor (via `@monaco-editor/react`) | VS Code engine = familiarity. Language services for validation. YAML/JSON/XML/CSV/MD support. |
| **Animations** | Framer Motion | Spring physics for micro-interactions. Used by Linear. `prefers-reduced-motion` support. |
| **Icons** | Lucide React | Matching Shadcn/ui ecosystem. Clean line style. Tree-shakeable. |
| **Routing** | React Router v7 (or TanStack Router) | File-based routing. URL state for opened files. |
| **State Management** | Zustand (global) + React Query (async) | Lightweight. No boilerplate. Persistent store for settings. |
| **Virtual Scrolling** | TanStack Virtual (or react-window) | For tree view and CSV table in Phase 3. |
| **Table** | TanStack Table | Virtualized, sortable, filterable. Best-in-class React table. |
| **Testing** | Vitest + React Testing Library + Playwright | Unit, integration, E2E. |
| **Linting** | Biome (or ESLint + Prettier) | Fast, unified formatter + linter. |

#### 1.1.2 Project Structure

```
fileview.dev/
├── index.html
├── vite.config.ts
├── tsconfig.json
├── tailwind.config.ts
├── postcss.config.js
├── package.json
├── public/
│   ├── favicon.svg
│   ├── og-image.png
│   └── manifest.json
├── src/
│   ├── main.tsx                    # React entry point
│   ├── App.tsx                     # Root component with router
│   ├── vite-env.d.ts
│   │
│   ├── components/                 # Shared UI components (Shadcn + custom)
│   │   ├── ui/                     # Shadcn/ui primitives (button, dialog, etc.)
│   │   ├── layout/                 # App shell components
│   │   │   ├── TopBar.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   ├── MainContent.tsx
│   │   │   ├── StatusBar.tsx
│   │   │   └── SplitPane.tsx
│   │   ├── file/                   # File-related components
│   │   │   ├── FileIcon.tsx
│   │   │   ├── FileBadge.tsx
│   │   │   └── FileDropzone.tsx
│   │   ├── editor/                 # Code editor components
│   │   │   ├── MonacoWrapper.tsx
│   │   │   ├── EditorToolbar.tsx
│   │   │   └── ViewSwitcher.tsx
│   │   ├── palette/                # Command palette
│   │   │   ├── CommandPalette.tsx
│   │   │   ├── PaletteItem.tsx
│   │   │   └── PaletteActions.ts
│   │   ├── tree/                   # Tree view components (Phase 3)
│   │   ├── table/                  # Table view components (Phase 3)
│   │   ├── graph/                  # Graph view components (Phase 4)
│   │   └── preview/               # Markdown preview (Phase 3)
│   │
│   ├── hooks/                      # Custom React hooks
│   │   ├── useFileLoader.ts        # File loading logic
│   │   ├── useFormatDetection.ts   # Auto-detect file format
│   │   ├── useTheme.ts             # Theme toggle + persistence
│   │   ├── useCommandPalette.ts    # Command palette state
│   │   ├── useSplitPane.ts         # Resizable pane logic
│   │   └── useKeyboard.ts         # Keyboard shortcut registration
│   │
│   ├── stores/                     # Zustand stores
│   │   ├── fileStore.ts            # Opened files, active file, content
│   │   ├── settingsStore.ts        # Theme, preferences, layout
│   │   └── editorStore.ts         # Editor state (readonly, word wrap, etc.)
│   │
│   ├── lib/                        # Utility functions
│   │   ├── formats/                # Format-specific logic
│   │   │   ├── detectFormat.ts     # Format detection from extension + content
│   │   │   ├── json.ts             # JSON parse/validate with error position
│   │   │   ├── yaml.ts             # YAML parse/validate
│   │   │   ├── xml.ts             # XML parse/validate
│   │   │   ├── csv.ts             # CSV parse (Papa Parse wrapper)
│   │   │   └── markdown.ts        # MD parse (marked/remark wrapper)
│   │   ├── validators/             # Validation logic per format
│   │   ├── converters/             # Cross-format conversion (Phase 4)
│   │   ├── clipboard.ts           # Copy to clipboard utilities
│   │   ├── fileSize.ts            # Human-readable file size
│   │   └── constants.ts           # App-wide constants
│   │
│   ├── types/                      # TypeScript type definitions
│   │   ├── file.ts                 # FileFormat, FileData, FileTab types
│   │   ├── editor.ts               # Editor settings types
│   │   └── settings.ts            # App settings types
│   │
│   ├── providers/                  # React context providers
│   │   ├── ThemeProvider.tsx       # Dark/light mode context
│   │   └── FileProvider.tsx        # File context provider
│   │
│   └── styles/                     # Global styles
│       ├── globals.css             # Tailwind directives + CSS variables
│       ├── themes/                 # Theme CSS variable files
│       │   ├── dark.css
│       │   └── light.css
│       └── monaco-themes.ts       # Monaco editor theme definitions
│
├── tests/                          # Test files
│   ├── unit/
│   ├── integration/
│   └── e2e/
│
└── .github/                        # CI/CD
    ├── workflows/
    │   ├── ci.yml                  # Lint, type-check, test on PR
    │   └── deploy.yml             # Deploy to Vercel/Cloudflare Pages
    └── dependabot.yml
```

#### 1.1.3 State Architecture (Zustand Stores)

**fileStore.ts** — Core file state:
```typescript
interface FileTab {
  id: string;                    // Unique ID (crypto.randomUUID())
  name: string;                  // Display name
  path?: string;                 // Original file path (if available)
  format: FileFormat;            // 'json' | 'yaml' | 'xml' | 'csv' | 'markdown'
  content: string;               // Raw text content
  originalContent: string;       // Original content (for dirty detection)
  isDirty: boolean;              // Has been modified?
  size: number;                  // File size in bytes
  encoding?: string;             // Detected encoding (CSV)
  parseResult?: ParseResult;     // Parsed data + any errors
  createdAt: number;             // When the tab was opened
}

interface FileStore {
  tabs: FileTab[];
  activeTabId: string | null;
  
  // Actions
  openFile: (source: FileSource) => Promise<void>;
  closeTab: (id: string) => void;
  setActiveTab: (id: string) => void;
  updateContent: (id: string, content: string) => void;
  markClean: (id: string) => void;
  reorderTabs: (fromIndex: number, toIndex: number) => void;
  
  // Computed
  activeTab: FileTab | null;
  tabCount: number;
}

type FileSource = 
  | { type: 'drag-drop'; file: File }
  | { type: 'browse'; file: File }
  | { type: 'paste'; content: string; name: string }
  | { type: 'url'; url: string }
  | { type: 'sample'; sampleId: string };
```

**settingsStore.ts** — Persistent preferences:
```typescript
interface SettingsStore {
  theme: 'dark' | 'light' | 'system';
  accentColor: string;            // CSS variable override
  fontSize: number;               // 12-24
  lineHeight: number;             // 1.2-2.0
  wordWrap: boolean;
  tabSize: number;                // 2 or 4
  minimap: boolean;
  lineNumbers: boolean;
  reducedMotion: boolean;
  autoDetectFormat: boolean;
  defaultView: ViewMode;          // 'code' | 'tree' | 'table' | 'preview'
  sidebarWidth: number;
  
  // Actions
  updateSetting: <K>(key: K, value: SettingsStore[K]) => void;
  resetAll: () => void;
}
```

**editorStore.ts** — Transient editor state:
```typescript
interface EditorStore {
  isReadonly: boolean;
  cursorPosition: { line: number; column: number };
  validationErrors: ValidationError[];
  syntaxErrors: SyntaxError[];
  
  // Actions
  setReadonly: (value: boolean) => void;
  setCursorPosition: (pos: CursorPosition) => void;
  setErrors: (errors: ValidationError[]) => void;
  clearErrors: () => void;
}
```

**Cross-Store Coordination:**

Stores react to changes in other stores via Zustand subscriptions (not cross-store imports):

```typescript
// stores/coordination.ts
// When activeTab changes: reset cursor position
useFileStore.subscribe(
  (s) => s.activeTabId,
  () => useEditorStore.getState().setCursorPosition({ line: 1, column: 1 })
);

// When fontSize changes: update Monaco
useSettingsStore.subscribe(
  (s) => s.fontSize,
  (fontSize) => useEditorStore.getState().editorRef?.updateOptions({ fontSize })
);

// When format changes: switch default view
useFileStore.subscribe(
  (s) => s.activeTab?.format,
  (format) => { if (format) useViewStore.getState().setActiveView(getDefaultViewForFormat(format)); }
);

// Debounced persistence (500ms)
useSettingsStore.subscribe((s) => s, debounce((s) => {
  localStorage.setItem('fileview-settings', JSON.stringify(s));
}, 500));
```

**Event bus for cross-cutting concerns:**

```typescript
// lib/events/eventBus.ts
type AppEvent =
  | { type: 'file:loaded' | 'file:closed' | 'file:error'; tabId: string }
  | { type: 'view:switched'; view: ViewType }
  | { type: 'theme:changed'; theme: string }
  | { type: 'error:boundary'; component: string; error: Error };

class EventBus {
  private listeners = new Set<(e: AppEvent) => void>();
  subscribe(l: (e: AppEvent) => void) { this.listeners.add(l); return () => this.listeners.delete(l); }
  emit(e: AppEvent) { this.listeners.forEach(l => l(e)); }
}
export const appEvents = new EventBus();
```

#### 1.1.4 Initialization Flow

```
App mounts
  ├── Initialize Zustand stores
  ├── Load persisted settings from localStorage
  ├── Detect system theme preference
  ├── Register global keyboard shortcuts
  ├── Start service worker (for PWA later)
  └── Render empty state (drop zone)
        │
When user loads a file:
  ├── [idle] → [loading] — FileReader reads file (chunked streaming for >100MB)
  │   ├── <100MB: FileReader.readAsText() full read
  │   ├── >=100MB: File.slice() 16MB chunks
  │   └── Progress: FileReader.onprogress + sigmoid fallback for !lengthComputable
  │
  ├── [loading] → [detecting] — detectFormat()
  │   ├── Check magic bytes (reject extension/content conflict)
  │   ├── Encode detection: BOM → UTF-8 strict → Latin-1 fallback
  │   └── Then extension + content pattern matching
  │
  ├── [detecting] → [parsing] — Format-specific parser
  │   ├── <50MB: sync; >=50MB: Web Worker
  │   └── If parse errors → [parsing] → [error] (inline squiggles + status bar)
  │
  ├── [parsing] → [ready] — Success: configure Monaco + update URL hash
  └── [error] → User edits → [parsing] again (live re-validation)
```

#### 1.1.5 Error Handling Strategy

**Error Boundary Hierarchy:**

```
App (top-level) → "Reload?" + Sentry report
├── Sidebar — degrades gracefully
├── TabBar — single tab crash doesn't affect others
│   └── FileTab × N — per-tab isolation
├── ViewSwitcher — one view crash → other views still accessible
│   ├── CodeView (Monaco — notorious for crashes on malformed content)
│   ├── TreeView
│   ├── TableView
│   ├── MarkdownPreview (XSS/sanitization isolation)
│   └── GraphCanvas (WebGL crash isolation)
├── CommandPalette — modal crash → dismiss
└── ToastContainer — indestructible
```

```typescript
class ErrorBoundary extends React.Component<{name: string; fallback?: ReactNode}, {hasError: boolean}> {
  state = { hasError: false, error: null };
  static getDerivedStateFromError(error: Error) { return { hasError: true, error }; }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(`[ErrorBoundary:${this.props.name}]`, error);
    window.__SENTRY__?.captureException?.(error, { tags: { component: this.props.name } });
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div className="flex flex-col items-center justify-center p-8">
          <AlertTriangle className="w-8 h-8 text-destructive mb-2" />
          <p className="text-xs text-muted-foreground mb-3">{this.props.name} encountered an error.</p>
          <button onClick={() => this.setState({ hasError: false, error: null })}
            className="px-3 py-1 text-xs bg-muted rounded-md">Try again</button>
        </div>
      );
    }
    return this.props.children;
  }
}
```

| Error Type | Where | User Experience |
|------------|-------|----------------|
| **File too large** (>50MB default, configurable) | `useFileLoader.ts` | Toast notification: "File too large (52MB). Max: 50MB. Pro tip: Enable large file mode in settings." |
| **Unsupported format** | `detectFormat.ts` | Toast: "Couldn't detect file format. Supported: .json, .yaml, .yml, .xml, .csv, .md" |
| **Parse error** (invalid JSON/YAML/XML) | Format parser | Squiggly underline at error position in Monaco + error count in status bar + first error in tooltip |
| **Empty file** | `useFileLoader.ts` | Show empty state with format-specific message: "Empty JSON file. Start typing or paste data." |
| **File read error** | FileReader API | Toast: "Couldn't read file. It may be locked by another application." |
| **URL fetch error** | `openFile({type:'url'})` | Toast with specific error (network, CORS, not found, etc.) |

#### 1.1.6 Success Criteria for Part 1.1

- [ ] `npm run dev` starts app in <2 seconds
- [ ] TypeScript strict mode passes with zero errors
- [ ] All Zustand stores initialized with correct defaults
- [ ] Settings persist to localStorage and restore on reload
- [ ] File loading pipeline handles all 5 formats without crashing
- [ ] 100% test coverage for `detectFormat()`, `fileStore`, `settingsStore`
- [ ] Lighthouse performance score >90 on empty state

---

### PART 1.2: Design System & Theme Engine

#### 1.2.1 CSS Variable Architecture

Based on the verified design research (Linear/Vercel/Shadcn/ui patterns):

```css
/* globals.css — Core design tokens */
:root {
  /* Typography */
  --font-sans: 'Inter', system-ui, sans-serif;
  --font-mono: 'JetBrains Mono', 'Fira Code', monospace;
  
  /* Spacing (4px base) */
  --space-1: 0.25rem;   /* 4px  */
  --space-2: 0.5rem;    /* 8px  */
  --space-3: 0.75rem;   /* 12px */
  --space-4: 1rem;      /* 16px */
  --space-5: 1.25rem;   /* 20px */
  --space-6: 1.5rem;    /* 24px */
  --space-8: 2rem;      /* 32px */
  --space-10: 2.5rem;   /* 40px */
  --space-12: 3rem;     /* 48px */
  
  /* Border radius */
  --radius-sm: 0.25rem;   /* 4px  */
  --radius-md: 0.375rem;  /* 6px  */
  --radius-lg: 0.5rem;    /* 8px  */
  --radius-xl: 0.75rem;   /* 12px */
  
  /* Shadows */
  --shadow-sm: 0 1px 2px rgb(0 0 0 / 0.05);
  --shadow-md: 0 4px 6px -1px rgb(0 0 0 / 0.1);
  --shadow-lg: 0 10px 15px -3px rgb(0 0 0 / 0.1);
  --shadow-xl: 0 20px 25px -5px rgb(0 0 0 / 0.1);
  
  /* Transitions */
  --transition-fast: 150ms ease;
  --transition-normal: 250ms ease;
  --transition-slow: 350ms ease;
  
  /* Z-index layers */
  --z-sidebar: 10;
  --z-topbar: 20;
  --z-palette: 50;
  --z-modal: 60;
  --z-toast: 70;
  --z-tooltip: 80;
}

/* Dark theme — default */
.dark {
  --bg-deepest: #0d0d0f;
  --bg-surface: #1a1a1e;
  --bg-elevated: #26262b;
  --bg-hover: #2e2e35;
  --bg-active: #36363d;
  
  --border-subtle: #2e2e35;
  --border-prominent: #3e3e46;
  --border-accent: #6c5ce7;
  
  --text-primary: #e8e8ed;
  --text-secondary: #9e9ea8;
  --text-tertiary: #63636e;
  --text-inverse: #0d0d0f;
  --text-link: #6c5ce7;
  
  --accent-primary: #6c5ce7;
  --accent-hover: #7c6cf7;
  --accent-muted: #2a2540;
  --accent-foreground: #ffffff;
  
  --success: #10b981;
  --warning: #f59e0b;
  --error: #ef4444;
  --info: #3b82f6;
  
  /* Syntax highlighting colors (used by Monaco theme) */
  --syntax-string: #a3e635;
  --syntax-number: #22d3ee;
  --syntax-boolean: #fb923c;
  --syntax-null: #6b7280;
  --syntax-key: #818cf8;
  --syntax-comment: #6b7280;
  --syntax-anchor: #c084fc;
  --syntax-tag: #f472b6;
}

/* Light theme */
.light {
  --bg-deepest: #f5f5f7;
  --bg-surface: #ffffff;
  --bg-elevated: #fafafa;
  --bg-hover: #f0f0f2;
  --bg-active: #e8e8ec;
  
  --border-subtle: #e5e5e7;
  --border-prominent: #d4d4d8;
  --border-accent: #6c5ce7;
  
  --text-primary: #18181b;
  --text-secondary: #71717a;
  --text-tertiary: #a1a1aa;
  --text-inverse: #ffffff;
  --text-link: #5b4ddb;
  
  --accent-primary: #6c5ce7;
  --accent-hover: #5b4ddb;
  --accent-muted: #eeeaff;
  --accent-foreground: #ffffff;
  
  --success: #059669;
  --warning: #d97706;
  --error: #dc2626;
  --info: #2563eb;
}
```

### CSS Performance Strategy (Cross-Cutting)

```css
/* @layer — predictable specificity without !important */
@layer reset, base, components, utilities, overrides;
@layer reset { *, *::before, *::after { box-sizing: border-box; } body { margin: 0; } }
@layer base { :focus-visible { outline: 2px solid var(--accent-primary); outline-offset: 2px; } }

/* content-visibility: skip offscreen paint */
.file-tab-content:not(.active) { content-visibility: auto; contain-intrinsic-size: 0 500px; }

/* GPU acceleration for animated regions */
.accelerated { transform: translateZ(0); will-change: transform; backface-visibility: hidden; }

/* @container queries for responsive panels */
@container sidebar (max-width: 200px) { .sidebar-item-label { display: none; } }

/* CLS prevention: reserve Monaco space */
.editor-container { min-height: 400px; }

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
}
```

#### 1.2.2 Theme Provider Implementation

```typescript
// providers/ThemeProvider.tsx
function ThemeProvider({ children }: { children: ReactNode }) {
  const { theme } = useSettingsStore();
  const [mounted, setMounted] = useState(false);
  
  // Apply theme class to <html> element
  useEffect(() => {
    const root = document.documentElement;
    const resolvedTheme = theme === 'system'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : theme;
    
    root.classList.remove('dark', 'light');
    root.classList.add(resolvedTheme);
    root.style.colorScheme = resolvedTheme;
    
    // Enable transitions after initial load (prevents flash)
    if (mounted) {
      root.style.transition = 'background-color var(--transition-normal), color var(--transition-normal)';
    }
  }, [theme, mounted]);
  
  // Listen for system theme changes when in 'system' mode
  useEffect(() => {
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      const root = document.documentElement;
      root.classList.remove('dark', 'light');
      root.classList.add(mq.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme]);
  
  // Set mounted after first render to enable transitions
  useEffect(() => {
    requestAnimationFrame(() => setMounted(true));
  }, []);
  
  return <>{children}</>;
}
```

#### 1.2.3 Font Loading Strategy

```html
<!-- index.html -->
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
```

**Font strategy:**
- Inter: UI text. Weight 400 for body, 500 for emphasis, 600 for headings
- JetBrains Mono: Code text. Weight 400 for code, 500 for bold code
- Fallback: system-ui for Inter, monospace for JetBrains Mono
- `font-display: swap` prevents invisible text during load
- Preconnect to Google Fonts CDN for parallel download

#### 1.2.4 Monaco Editor Theme Definition

Monaco themes mirror the app's CSS variable system:

```typescript
// styles/monaco-themes.ts
import type { editor } from 'monaco-editor';

export const darkMonacoTheme: editor.IStandaloneThemeData = {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'string', foreground: '#a3e635' },       // Green
    { token: 'number', foreground: '#22d3ee' },        // Cyan
    { token: 'keyword', foreground: '#fb923c' },       // Orange
    { token: 'type', foreground: '#818cf8' },          // Indigo
    { token: 'comment', foreground: '#6b7280', fontStyle: 'italic' },
    { token: 'tag', foreground: '#f472b6' },           // Pink
    { token: 'attribute', foreground: '#c084fc' },     // Purple
    { token: 'delimiter', foreground: '#9e9ea8' },     // Muted
    { token: 'variable', foreground: '#22d3ee' },       // Cyan
    { token: 'operator', foreground: '#e8e8ed' },       // White
  ],
  colors: {
    'editor.background': '#1a1a1e',
    'editor.foreground': '#e8e8ed',
    'editor.lineHighlightBackground': '#26262b',
    'editor.selectionBackground': '#2a2540',
    'editor.inactiveSelectionBackground': '#2e2e35',
    'editorCursor.foreground': '#6c5ce7',
    'editorLineNumber.foreground': '#63636e',
    'editorLineNumber.activeForeground': '#9e9ea8',
    'editor.selectionHighlightBackground': '#2a254088',
    'editorBracketMatch.background': '#2a2540',
    'editorBracketMatch.border': '#6c5ce7',
    'editorGutter.background': '#0d0d0f',
    'editorWidget.background': '#26262b',
    'editorWidget.border': '#3e3e46',
    'editorError.foreground': '#ef4444',
    'editorWarning.foreground': '#f59e0b',
    'editorInfo.foreground': '#3b82f6',
    'scrollbar.shadow': '#00000000',
    'scrollbarSlider.background': '#3e3e4655',
    'scrollbarSlider.hoverBackground': '#3e3e4677',
    'scrollbarSlider.activeBackground': '#3e3e4699',
    'minimap.background': '#0d0d0f88',
  },
};
```

#### 1.2.5 Accessibility Foundation

| Requirement | Implementation | Testing |
|-------------|---------------|---------|
| **Color contrast** | WCAG AA (4.5:1 normal text, 3:1 large). Contrast checker in Theme Editor. All theme presets auto-verified. | CI with `@axe-core/playwright` + custom contrast ratio assertions |
| **Keyboard navigation** | Logical Tab order, `:focus-visible` (3px offset, high contrast). Skip-to-content link at top. WAI-ARIA patterns for tree (Arrow/Home/End), table (Ctrl+Arrow), split pane (Arrow resize). | Playwright keyboard tests per component + axe-core focus order |
| **Focus management** | Command palette: focus trap (Tab cycles within, Esc closes). Modals: auto-focus first element, restore focus on close. Tab bar: Arrow keys between tabs. | Playwright per-pattern + manual screen reader testing |
| **Screen readers** | `aria-label` on all icon buttons. Live regions (`aria-live="polite"`) for: validation errors, search count, file load progress, toasts. `role="tree"` with `aria-expanded`/`aria-selected`. `role="grid"` with `aria-colcount`/`aria-rowcount`. `aria-describedby` linking errors to inputs. | Playwright axe-core + VoiceOver/NVDA manual testing for critical paths |
| **Reduced motion** | All animations respect `prefers-reduced-motion`. Framer Motion `useReducedMotion()`. Disable animations toggle in settings. | CSS media query + Zustand setting propagation |
| **Font scaling** | All sizes in `rem`/`em`. Tested at 200% zoom (WCAG 1.4.4). No horizontal scroll at 200% on 1280px viewport. Monaco respects browser zoom. | Visual regression at 100%/150%/200% zoom |
| **Touch targets** | All interactive elements min 44x44px (WCAG 2.5.8). | Playwright element size assertions |
| **Colorblind safety** | No info conveyed by color alone. Graph uses shapes + labels + color redundancy. Type icons distinct by shape, not just color. | Automated simulation during theme testing |
| **Target** | WCAG 2.2 AA for entire app. AAA for default theme text contrast. | axe-core + manual audit + annual external audit at v1.0 |

#### 1.2.6 Success Criteria for Part 1.2

- [ ] Dark/light/system themes work with smooth CSS variable transitions
- [ ] Monaco editor uses matching theme colors (not default VS Code colors)
- [ ] Fonts load without flash (FOUT handled via `font-display: swap`)
- [ ] All Shadcn/ui components inherit CSS variables correctly
- [ ] WCAG AA contrast on all text elements in both themes
- [ ] `prefers-reduced-motion` disables all animations
- [ ] Theme persists across sessions via localStorage

---

### PART 1.3: Core Layout & Shell UI

#### 1.3.1 Layout Component Tree

```
App
└── ThemeProvider
    └── FileProvider
        └── (Router)
            └── AppShell
                ├── CommandPalette (overlay, z-50)
                ├── ToastContainer (fixed, z-70)
                ├── TopBar (40px, z-20)
                │   ├── Logo / App name
                │   ├── CmdKSearchTrigger (⌘K indicator)
                │   ├── TabBar
                │   │   └── FileTab × N
                │   └── RightActions
                │       ├── ThemeToggle
                │       ├── SettingsButton
                │       └── ProfileButton (later)
                │
                ├── SplitPane (resizable)
                │   ├── Sidebar (collapsible, 280px default)
                │   │   ├── FileTree (Phase 1: simple file list)
                │   │   │   └── FileTreeItem × N
                │   │   └── SidebarFooter (file count, clear all)
                │   │
                │   └── MainContent (flex-1)
                │       ├── EmptyState (when no file open)
                │       │   ├── DropZone
                │       │   │   ├── UploadIcon
                │       │   │   ├── "Drop files here" text
                │       │   │   └── "or click to browse" button
                │       │   ├── SampleFiles (optional quick links)
                │       │   └── SupportedFormats (badges)
                │       │
                │       └── EditorView (when file is open)
                │           ├── ViewSwitcher tabs
                │           │   └── [Code] [Tree] [Table] [Preview]
                │           ├── MonacoWrapper (Phase 1: code view only)
                │           │   └── Monaco Editor
                │           └── EditorToolbar
                │               ├── FormatButton
                │               ├── ValidateButton
                │               ├── ReadOnlyToggle
                │               └── ExportButton
                │
                └── StatusBar (28px)
                    ├── FileInfo (format, size, encoding)
                    ├── CursorPosition (line:col)
                    ├── ValidationStatus (✓ valid | ✕ 3 errors)
                    └── Settings (encoding picker, indent size)
```

#### 1.3.2 Responsive Breakpoint Behavior

| Breakpoint | Sidebar | Tab Bar | Preview Pane | Details |
|------------|---------|---------|--------------|---------|
| **≥1200px** (Desktop) | Open (280px) | Full | Optional right split | Full tri-panel |
| **≥768px** (Tablet) | Collapsible icon | Scrolled/compact | Bottom sheet | Dual-panel with overlay sidebar |
| **<768px** (Mobile) | Slide-out overlay | Single tab | Hidden (button to open) | Single panel, sidebar = drawer |

```typescript
// hooks/useResponsive.ts
function useResponsive() {
  const [breakpoint, setBreakpoint] = useState<'mobile' | 'tablet' | 'desktop'>('desktop');
  
  useEffect(() => {
    const check = () => {
      const w = window.innerWidth;
      if (w < 768) setBreakpoint('mobile');
      else if (w < 1200) setBreakpoint('tablet');
      else setBreakpoint('desktop');
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);
  
  return { breakpoint, isMobile: breakpoint === 'mobile', isTablet: breakpoint === 'tablet', isDesktop: breakpoint === 'desktop' };
}
```

#### 1.3.3 SplitPane Component (Resizable)

```typescript
// components/layout/SplitPane.tsx
interface SplitPaneProps {
  id: string;                    // For persisting layout
  direction: 'horizontal' | 'vertical';
  defaultSize: number;           // Default size in pixels
  minSize?: number;              // Minimum pane size
  maxSize?: number;              // Maximum pane size
  persistKey?: string;           // localStorage key for saved size
  children: [ReactNode, ReactNode];  // Exactly two children
}

// Implementation notes:
// - Uses Radix UI's Resizable (or custom with pointer events)
// - Drag handle: 4px wide with hover/active highlight
// - Persists size to Zustand settings store
// - Double-click divider to reset to default
// - Keyboard: Arrow keys when divider is focused (Tab to reach)
```

#### 1.3.4 Empty State Design (Verified from Research)

The empty state is the first interaction. Must be delightful:

```typescript
// components/layout/EmptyState.tsx
function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center h-full select-none">
      {/* Animated drop zone */}
      <div className="
        relative flex flex-col items-center gap-6 p-12 
        border-2 border-dashed border-border-subtle rounded-xl
        transition-all duration-300
        hover:border-accent-primary hover:bg-accent-muted/30
        focus-within:border-accent-primary focus-within:bg-accent-muted/30
        cursor-pointer
      ">
        {/* Animated icon */}
        <motion.div
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
        >
          <UploadIcon className="w-16 h-16 text-text-tertiary" />
        </motion.div>
        
        <div className="text-center">
          <h2 className="text-lg font-medium text-text-primary mb-1">
            Drop files here
          </h2>
          <p className="text-sm text-text-secondary mb-4">
            or click to browse your files
          </p>
          
          {/* File picker button */}
          <label>
            <input 
              type="file" 
              accept=".json,.yaml,.yml,.xml,.csv,.md"
              multiple
              className="sr-only"
              onChange={handleFileSelect}
            />
            <span className="
              inline-flex items-center gap-2 px-4 py-2 
              bg-accent-primary text-accent-foreground 
              rounded-lg text-sm font-medium
              hover:bg-accent-hover transition-colors
            ">
              <FolderOpenIcon className="w-4 h-4" />
              Browse Files
            </span>
          </label>
        </div>
        
        {/* Format badges */}
        <div className="flex gap-2 flex-wrap justify-center">
          {formats.map(f => (
            <span key={f} className="
              px-2 py-0.5 text-xs rounded-full
              bg-bg-elevated text-text-secondary
              border border-border-subtle
            ">
              .{f}
            </span>
          ))}
        </div>
      </div>
      
      {/* Recent files (empty for Phase 1, populated later) */}
      <div className="mt-8 text-center">
        <p className="text-xs text-text-tertiary">
          Your files never leave your device • 100% client-side
        </p>
      </div>
    </div>
  );
}
```

**Validation animation (from design research):**
- Drop zone pulses subtly when nothing is dragged
- When file is dragged over: border turns accent color, background shifts, icon bounces
- On drop: brief checkmark animation before content loads
- On invalid file type: gentle shake + red border flash

#### 1.3.5 StatusBar Design

```typescript
// components/layout/StatusBar.tsx
function StatusBar() {
  const activeTab = useFileStore(s => s.activeTab);
  const { cursorPosition, validationErrors } = useEditorStore();
  
  if (!activeTab) return null;
  
  return (
    <footer className="
      h-7 px-3 
      flex items-center justify-between
      text-xs text-text-secondary
      bg-bg-deepest border-t border-border-subtle
    ">
      {/* Left: File metadata */}
      <div className="flex items-center gap-3">
        <FormatBadge format={activeTab.format} />
        <span>{activeTab.size}</span>
        {activeTab.encoding && <span>{activeTab.encoding}</span>}
      </div>
      
      {/* Center: Validation status */}
      <div className="flex items-center gap-2">
        {validationErrors.length === 0 ? (
          <span className="flex items-center gap-1 text-success">
            <CheckIcon className="w-3 h-3" /> Valid
          </span>
        ) : (
          <span className="flex items-center gap-1 text-error">
            <XIcon className="w-3 h-3" /> {validationErrors.length} error{validationErrors.length > 1 ? 's' : ''}
          </span>
        )}
      </div>
      
      {/* Right: Cursor position + actions */}
      <div className="flex items-center gap-3">
        <span>Ln {cursorPosition.line}, Col {cursorPosition.column}</span>
        <span>{activeTab.isDirty ? '● unsaved' : ''}</span>
      </div>
    </footer>
  );
}
```

#### 1.3.6 TabBar Design

```typescript
// Close button appears on hover
// Active tab has accent bottom border + slightly lighter background
// Draggable tabs for reorder (future)
// Tab shows: icon + filename + close button + dirty indicator (dot)
// Max tabs: 50 (close oldest if exceeded)
// Scrollable horizontally when tabs overflow
// "+" button to open file
// Middle-click to close tab
```

#### 1.3.7 Success Criteria for Part 1.3

- [ ] App shell renders correctly at all 3 breakpoints (desktop/tablet/mobile)
- [ ] Sidebar collapses/expands with smooth animation (200ms)
- [ ] Split panes are resizable with drag handle
- [ ] Tab bar supports open/close/reorder with keyboard shortcuts
- [ ] Status bar shows real-time cursor position and validation count
- [ ] Drop zone accepts drag & drop and file picker
- [ ] Empty state is animated and delightful
- [ ] All component states tested (empty, loading, error, populated)

---

### PART 1.4: File Loading Pipeline

#### 1.4.1 Format Detection Algorithm

**Encoding Detection (before format detection):**

```typescript
// lib/file/encodingDetector.ts
type DetectedEncoding = 'utf-8' | 'utf-16le' | 'utf-16be' | 'latin-1' | 'windows-1252';

interface EncodingResult {
  encoding: DetectedEncoding;
  confidence: number;
  decoded: string;
  byteOrderMark: boolean;
}

function detectEncoding(buffer: ArrayBuffer): EncodingResult {
  const bytes = new Uint8Array(buffer);
  // 1. BOM markers
  if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF)
    return { encoding: 'utf-8', confidence: 100, decoded: new TextDecoder('utf-8').decode(buffer.slice(3)), byteOrderMark: true };
  if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF)
    return { encoding: 'utf-16be', confidence: 100, decoded: new TextDecoder('utf-16be').decode(buffer.slice(2)), byteOrderMark: true };
  if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE)
    return { encoding: 'utf-16le', confidence: 100, decoded: new TextDecoder('utf-16le').decode(buffer.slice(2)), byteOrderMark: true };
  // 2. Strict UTF-8
  try {
    return { encoding: 'utf-8', confidence: 95, decoded: new TextDecoder('utf-8', { fatal: true }).decode(buffer), byteOrderMark: false };
  } catch { /* Not valid UTF-8 */ }
  // 3. Latin-1 fallback
  return { encoding: 'latin-1', confidence: 60, decoded: new TextDecoder('latin-1').decode(buffer), byteOrderMark: false };
}
```

```typescript
// lib/formats/detectFormat.ts
type FileFormat = 'json' | 'yaml' | 'xml' | 'csv' | 'markdown';

interface DetectionResult {
  format: FileFormat;
  confidence: number;       // 0-1
  method: 'extension' | 'content' | 'both';
}

function detectFormat(filename: string, content: string): DetectionResult {
  // Phase 1: Extension-based detection (fast path)
  const ext = getExtension(filename).toLowerCase();
  const extensionMap: Record<string, FileFormat> = {
    '.json': 'json',
    '.yaml': 'yaml',
    '.yml': 'yaml',
    '.xml': 'xml',
    '.csv': 'csv',
    '.tsv': 'csv',
    '.md': 'markdown',
    '.markdown': 'markdown',
    '.mdown': 'markdown',
  };
  
  if (ext in extensionMap && content.length > 0) {
    return { format: extensionMap[ext], confidence: 0.9, method: 'extension' };
  }
  
  // Phase 2: Content-based detection (when extension is missing/ambiguous)
  const trimmed = content.trim();
  
  // JSON: starts with { or [
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try { JSON.parse(trimmed); return { format: 'json', confidence: 1.0, method: 'content' }; } catch {}
  }
  
  // XML: starts with <
  if (trimmed.startsWith('<')) {
    return { format: 'xml', confidence: 0.85, method: 'content' };
  }
  
  // YAML: contains --- or key: value patterns
  if (/^---\s/.test(trimmed) || /^[a-zA-Z_][\w_-]*:\s/.test(trimmed)) {
    return { format: 'yaml', confidence: 0.8, method: 'content' };
  }
  
  // CSV: contains commas and newlines
  if (trimmed.includes(',') && trimmed.includes('\n')) {
    const lines = trimmed.split('\n');
    const commaCounts = lines.slice(0, 5).map(l => (l.match(/,/g) || []).length);
    if (commaCounts.some(c => c > 0) && new Set(commaCounts).size <= 2) {
      return { format: 'csv', confidence: 0.75, method: 'content' };
    }
  }
  
  // Markdown: contains Markdown-specific syntax
  if (/^#\s/.test(trimmed) || /\*\*.*\*\*/.test(trimmed) || /\[.*\]\(.*\)/.test(trimmed)) {
    return { format: 'markdown', confidence: 0.7, method: 'content' };
  }
  
  // Fallback: return null (let user pick)
  return { format: 'json', confidence: 0.3, method: 'content' }; // educated guess
}
```

#### 1.4.2 File Loading Hook

```typescript
// hooks/useFileLoader.ts
function useFileLoader() {
  const { openFile, tabs, activeTabId } = useFileStore();
  const { addToast } = useToastStore();
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  
  const loadFromFile = useCallback(async (file: File) => {
    setIsLoading(true);
    setProgress(0);
    
    try {
      // Check file size (configurable limit)
      const maxSize = 50 * 1024 * 1024; // 50MB default
      if (file.size > maxSize) {
        addToast({
          type: 'warning',
          message: `File too large (${formatFileSize(file.size)}). Max: 50MB.`,
          action: { label: 'Increase limit', onClick: () => openSettings() }
        });
        return;
      }
      
      // Progress simulation for large files
      // Uses onprogress when lengthComputable; sigmoid fallback for others
      const fileReader = new FileReader();
      let progressInterval: ReturnType<typeof setInterval> | null = null;

      fileReader.onprogress = (e: ProgressEvent<FileReader>) => {
        if (e.lengthComputable) {
          if (progressInterval) clearInterval(progressInterval);
          setProgress(Math.round((e.loaded / e.total) * 90));
          return;
        }
        const startTime = performance.now();
        const fileSize = (e.target as any)?.result?.byteLength || 0;
        progressInterval = setInterval(() => {
          const elapsed = performance.now() - startTime;
          const simulated = 100 * (1 - Math.exp(-elapsed / (fileSize > 50_000_000 ? 3000 : 500)));
          setProgress(Math.min(Math.round(simulated), 90));
        }, 50);
      };

      fileReader.onload = () => {
        if (progressInterval) clearInterval(progressInterval);
        setProgress(100);
        resolve(fileReader.result as string);
      };
      fileReader.onerror = () => {
        if (progressInterval) clearInterval(progressInterval);
        setProgress(-1);
        reject(new Error('File read failed'));
      };
      fileReader.readAsText(file);
      
      // Detect format
      const detected = detectFormat(file.name, content);
      
      // Open in store
      await openFile({
        type: 'drag-drop',
        file,
        content,
        detectedFormat: detected.format,
        formatConfidence: detected.confidence,
      });
      
      addToast({
        type: 'success',
        message: `Opened ${file.name} (${detected.format})`,
      });
      
    } catch (error) {
      addToast({
        type: 'error',
        message: `Failed to load ${file.name}: ${error.message}`,
      });
    } finally {
      setIsLoading(false);
      setProgress(0);
    }
  }, [openFile, addToast]);
  
  return { loadFromFile, isLoading, progress };
}
```

#### 1.4.3 File Drop Zone Event Handling

```typescript
// components/file/FileDropzone.tsx
function FileDropzone({ children }: { children: React.ReactNode }) {
  const [isDragging, setIsDragging] = useState(false);
  const dragCounter = useRef(0);
  const { loadFromFile } = useFileLoader();
  
  const handleDragEnter = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!e.dataTransfer?.types?.includes('Files')) return;
    dragCounter.current++;
    setIsDragging(true);
  };
  
  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!e.dataTransfer?.types?.includes('Files')) return;
    dragCounter.current--;
    if (dragCounter.current <= 0) {
      dragCounter.current = 0;
      setIsDragging(false);
    }
  };
  
  // Safety reset on window blur (prevents stuck counter from browser crash during drag)
  useEffect(() => {
    const handleBlur = () => {
      if (dragCounter.current > 0) {
        dragCounter.current = 0;
        setIsDragging(false);
      }
    };
    window.addEventListener('blur', handleBlur);
    return () => window.removeEventListener('blur', handleBlur);
  }, []);
  
  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };
  
  const handleDrop = async (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    dragCounter.current = 0;
    
    const files = Array.from(e.dataTransfer?.files || []);
    
    // Filter to supported formats
    const supported = files.filter(f => {
      const ext = f.name.split('.').pop()?.toLowerCase();
      return ['json', 'yaml', 'yml', 'xml', 'csv', 'tsv', 'md', 'markdown'].includes(ext || '');
    });
    
    if (supported.length === 0) {
      addToast({ type: 'warning', message: 'No supported files found. Supported: JSON, YAML, XML, CSV, Markdown.' });
      return;
    }
    
    // Load each file (first one becomes active)
    for (const file of supported) {
      await loadFromFile(file);
    }
  };
  
  // Global drag handlers (catch drag events anywhere)
  useEffect(() => {
    window.addEventListener('dragenter', handleDragEnter);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('drop', handleDrop);
    return () => {
      window.removeEventListener('dragenter', handleDragEnter);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('drop', handleDrop);
    };
  }, []);
  
  return (
    <>
      {/* Drag overlay */}
      {isDragging && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-40 flex items-center justify-center bg-accent-muted/60 backdrop-blur-sm"
        >
          <div className="text-center">
            <UploadIcon className="w-24 h-24 text-accent-primary mx-auto mb-4" />
            <h2 className="text-2xl font-semibold text-text-primary">Drop files to view</h2>
            <p className="text-text-secondary">JSON • YAML • XML • CSV • Markdown</p>
          </div>
        </motion.div>
      )}
      {children}
    </>
  );
}
```

#### 1.4.4 URL File Loading

```typescript
// Support for ?url=https://... query parameter
// Support for #/file/https://... hash routing
// Client-side fetch with CORS handling
// Timeout: 10 seconds
// Max response size: same as file limit (50MB)
// Shows loading progress in status bar
// Error handling: network error, CORS error, timeout, too large
```

#### 1.4.5 Parse Pipeline (Synchronous Validation)

```typescript
// lib/formats/parseAll.ts
interface ParseResult<T = unknown> {
  data: T | null;
  errors: ValidationError[];
  warnings: ValidationError[];
  metadata: {
    lineCount: number;
    charCount: number;
    format: FileFormat;
    parseTime: number;      // ms
  };
}

interface ValidationError {
  type: 'error' | 'warning';
  message: string;
  line: number;
  column: number;
  position?: number;          // Character position in source
  length?: number;            // Length of problematic span
}

function parseFormat(format: FileFormat, content: string): ParseResult {
  const start = performance.now();
  
  switch (format) {
    case 'json': return parseJSON(content);
    case 'yaml': return parseYAML(content);
    case 'xml':  return parseXML(content);
    case 'csv':  return parseCSV(content);
    case 'markdown': return parseMarkdown(content);
  }
}

// JSON parser
function parseJSON(content: string): ParseResult {
  const errors: ValidationError[] = [];
  
  try {
    const data = JSON.parse(content);
    return {
      data,
      errors: [],
      warnings: [],
      metadata: {
        lineCount: content.split('\n').length,
        charCount: content.length,
        format: 'json',
        parseTime: performance.now() - start,
      },
    };
  } catch (e: unknown) {
    // Extract position from JSON.parse error message
    const match = e.message.match(/position\s+(\d+)/);
    const pos = match ? parseInt(match[1]) : 0;
    const { line, column } = positionToLineColumn(content, pos);
    
    errors.push({
      type: 'error',
      message: e.message,
      line,
      column,
      position: pos,
    });
    
    // Attempt auto-repair (jsonrepair library)
    let repaired: unknown = null;
    try {
      repaired = JSON.parse(jsonrepair(content));
      warnings.push({
        type: 'warning',
        message: 'Auto-repaired JSON — review for accuracy',
        line: 1,
        column: 1,
      });
    } catch {}
    
    return {
      data: repaired,
      errors,
      warnings,
      metadata: {
        lineCount: content.split('\n').length,
        charCount: content.length,
        format: 'json',
        parseTime: performance.now() - start,
      },
    };
  }
}
```

#### 1.4.6 Success Criteria for Part 1.4

- [ ] Files loaded via drag & drop, file picker, paste, and URL all work
- [ ] Format auto-detection is correct for all 5 formats in >95% of cases
- [ ] File size limit enforced with user-friendly message
- [ ] Validation errors include precise line/column positions
- [ ] Parse errors shown inline in Monaco (Phase 2 detail) + status bar
- [ ] Multiple files can be opened (tabs), first is active
- [ ] Large file handling: show progress bar for files >5MB
- [ ] All errors handled gracefully (no white screens, no console crashes)

---

### PART 1.5: Command Palette & Navigation

#### 1.5.1 Why Cmd+K? (Research-Backed)

The command palette is the **single most loved UX pattern** in developer tools:
- Raycast: "Command palette solves the discoverability vs. power-user speed paradox"
- Linear: "The palette replaces toolbars, complex navigation menus, and modals"
- No file viewer tool (JSON, YAML, CSV, Markdown) has a Cmd+K palette
- **This is a verified differentiator**

#### 1.5.2 Command Palette Design

```typescript
// components/palette/CommandPalette.tsx
function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PaletteResult[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  
  // Register global shortcut
  useKeyboard('ctrl+k', 'meta+k', () => {
    setOpen(true);
    setQuery('');
  });
  
  // Fuzzy search through files + actions
  useEffect(() => {
    const files = getFileResults(query);
    const actions = getActionResults(query);
    setResults([...files, ...actions]);
    setSelectedIndex(0);
  }, [query]);
  
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-start justify-center pt-[20vh]"
          onClick={() => setOpen(false)}
        >
          {/* Backdrop blur */}
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
          
          {/* Palette card */}
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: -20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: -20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="
              relative w-full max-w-lg 
              bg-bg-surface border border-border-prominent 
              rounded-xl shadow-2xl overflow-hidden
            "
          >
            {/* Search input */}
            <div className="flex items-center gap-3 px-4 py-3 border-b border-border-subtle">
              <SearchIcon className="w-5 h-5 text-text-tertiary" />
              <input
                ref={inputRef}
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search files and actions..."
                className="flex-1 bg-transparent text-text-primary placeholder-text-tertiary outline-none text-base"
                autoFocus
              />
              <kbd className="px-1.5 py-0.5 text-[10px] font-medium text-text-tertiary bg-bg-elevated rounded border border-border-subtle">
                ESC
              </kbd>
            </div>
            
            {/* Results */}
            <div className="max-h-80 overflow-y-auto py-2">
              {results.length === 0 && query.length > 0 && (
                <div className="px-4 py-8 text-center text-text-tertiary text-sm">
                  No results for "{query}"
                </div>
              )}
              
              {results.map((item, i) => (
                <PaletteItem
                  key={item.id}
                  item={item}
                  selected={i === selectedIndex}
                  onSelect={() => executeAction(item)}
                />
              ))}
            </div>
            
            {/* Footer hints */}
            <div className="flex items-center gap-4 px-4 py-2 border-t border-border-subtle bg-bg-elevated">
              <span className="text-xs text-text-tertiary">
                ↑↓ Navigate
              </span>
              <span className="text-xs text-text-tertiary">
                ↵ Select
              </span>
              <span className="text-xs text-text-tertiary">
                ⌘K Close
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
```

#### 1.5.3 Palette Items & Actions

```typescript
// types/palette.ts
interface PaletteResult {
  id: string;
  type: 'file' | 'action' | 'recent';
  label: string;
  description?: string;
  icon?: ReactNode;
  shortcut?: string;         // Keyboard shortcut display
  action: () => void;
}

// src/components/palette/PaletteActions.ts
const fileActions: PaletteAction[] = [
  { id: 'open-file', label: 'Open File...', icon: FolderOpenIcon, shortcut: '⌘O', action: openFilePicker },
  { id: 'open-url', label: 'Open from URL...', icon: GlobeIcon, action: openURLDialog },
  { id: 'paste-json', label: 'Paste JSON', icon: ClipboardIcon, action: () => pasteContent('json') },
  { id: 'paste-yaml', label: 'Paste YAML', icon: ClipboardIcon, action: () => pasteContent('yaml') },
  { id: 'close-tab', label: 'Close Tab', icon: XIcon, shortcut: '⌘W', action: closeActiveTab },
  { id: 'close-all', label: 'Close All Tabs', icon: XCircleIcon, action: closeAllTabs },
];

const editorActions: PaletteAction[] = [
  { id: 'format', label: 'Format Document', icon: AlignLeftIcon, shortcut: '⌘⇧F', action: formatDocument },
  { id: 'validate', label: 'Validate', icon: CheckCircleIcon, shortcut: '⌘⇧V', action: validateDocument },
  { id: 'toggle-readonly', label: 'Toggle Read-Only', icon: LockIcon, action: toggleReadonly },
  { id: 'find', label: 'Find in File', icon: SearchIcon, shortcut: '⌘F', action: () => triggerFind() },
  { id: 'replace', label: 'Find & Replace', icon: ReplaceIcon, shortcut: '⌘⌥F', action: () => triggerReplace() },
];

const viewActions: PaletteAction[] = [
  { id: 'view-code', label: 'Code View', icon: CodeIcon, shortcut: '⌘1', action: () => switchView('code') },
  { id: 'view-tree', label: 'Tree View', icon: GitBranchIcon, shortcut: '⌘2', action: () => switchView('tree') },
  { id: 'view-table', label: 'Table View', icon: TableIcon, shortcut: '⌘3', action: () => switchView('table') },
  { id: 'view-preview', label: 'Preview', icon: EyeIcon, shortcut: '⌘4', action: () => switchView('preview') },
  { id: 'toggle-sidebar', label: 'Toggle Sidebar', icon: PanelLeftIcon, shortcut: '⌘B', action: toggleSidebar },
  { id: 'toggle-dark-mode', label: 'Toggle Dark Mode', icon: MoonIcon, shortcut: '⌘⇧L', action: toggleTheme },
];

const exportActions: PaletteAction[] = [
  { id: 'export-json', label: 'Export as JSON', action: () => exportAs('json') },
  { id: 'export-yaml', label: 'Export as YAML', action: () => exportAs('yaml') },
  { id: 'export-xml', label: 'Export as XML', action: () => exportAs('xml') },
  { id: 'export-csv', label: 'Export as CSV', action: () => exportAs('csv') },
  { id: 'export-md', label: 'Export as Markdown', action: () => exportAs('markdown') },
  { id: 'copy-content', label: 'Copy to Clipboard', icon: CopyIcon, shortcut: '⌘⇧C', action: copyContent },
];
```

#### 1.5.4 File Search (Fuzzy Matching)

```typescript
// lib/fuzzySearch.ts
// Use fuse.js for fuzzy search on file names and paths
// Score results by: exact match → prefix match → fuzzy match
// Show recently opened files when query is empty
// Group results: Files → Actions → Views → Export
// Max results: 20 (with "Show more..." link if needed)
// Highlight matching characters in results
```

#### 1.5.5 Keyboard Shortcut Registry

```typescript
// hooks/useKeyboard.ts
// Centralized keyboard shortcut registration
// Supports: single key, ctrl/meta combinations, shift combinations
// Shows conflicts (two handlers for same shortcut)
// Accessible via Settings → Keyboard Shortcuts (future)
// Respects input focus (don't fire shortcuts when typing in Monaco)

interface ShortcutRegistration {
  key: string;            // 'k', 'f', 's', etc.
  modifiers: { ctrl?: boolean; meta?: boolean; shift?: boolean; alt?: boolean };
  handler: () => void;
  description: string;
  when?: 'global' | 'editor' | 'palette';  // Context where shortcut works
}

const defaultShortcuts: ShortcutRegistration[] = [
  // File operations
  { key: 'o', modifiers: { meta: true }, handler: openFilePicker, description: 'Open file' },
  { key: 'w', modifiers: { meta: true }, handler: closeActiveTab, description: 'Close tab' },
  
  // Editor
  { key: 's', modifiers: { meta: true }, handler: saveFile, description: 'Save' },
  { key: 'f', modifiers: { meta: true }, handler: triggerFind, description: 'Find', when: 'editor' },
  { key: 'f', modifiers: { meta: true, shift: true }, handler: triggerFormat, description: 'Format document' },
  { key: 'v', modifiers: { meta: true, shift: true }, handler: validateDocument, description: 'Validate' },
  
  // View switching
  { key: '1', modifiers: { meta: true }, handler: () => switchView('code'), description: 'Code view' },
  { key: '2', modifiers: { meta: true }, handler: () => switchView('tree'), description: 'Tree view' },
  { key: '3', modifiers: { meta: true }, handler: () => switchView('table'), description: 'Table view' },
  { key: '4', modifiers: { meta: true }, handler: () => switchView('preview'), description: 'Preview view' },
  
  // Navigation
  { key: 'b', modifiers: { meta: true }, handler: toggleSidebar, description: 'Toggle sidebar' },
  { key: 'l', modifiers: { meta: true, shift: true }, handler: toggleTheme, description: 'Toggle dark/light' },
  { key: ',', modifiers: { meta: true }, handler: openSettings, description: 'Settings' },
  
  // Global
  { key: 'k', modifiers: { meta: true }, handler: () => openCommandPalette(), description: 'Command palette' },
  { key: 'Escape', modifiers: {}, handler: closeModals, description: 'Close modal / palette' },
];
```

#### 1.5.6 Success Criteria for Part 1.5

- [ ] `Cmd+K` opens command palette with spring animation
- [ ] Fuzzy search finds files by name, actions by description
- [ ] Arrow keys navigate results, Enter selects, Escape closes
- [ ] Empty state shows recent files + available actions
- [ ] All shortcuts work (documented in Settings page)
- [ ] Shortcuts don't fire when typing in Monaco editor
- [ ] Palette closes on blur (click outside)
- [ ] No conflicts between shortcuts

---

### PART 1.6: Production Infrastructure & Cross-Cutting Concerns

#### 1.6.1 CI/CD Pipeline

The project uses GitHub Actions for continuous integration and deployment. Every PR and merge to main triggers the full pipeline.

```yaml
# .github/workflows/ci.yml
name: CI
on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

env:
  NODE_VERSION: 22
  PNPM_VERSION: 9

jobs:
  quality:
    name: Quality Check
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v3
        with: { version: 9 }
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: 'pnpm' }

      - run: pnpm install --frozen-lockfile
      - run: pnpm lint                   # ESLint + lint-staged
      - run: pnpm type-check             # tsc --noEmit
      - run: pnpm test:unit              # Vitest
        
      - name: Bundle analysis
        run: pnpm build -- --mode analyze
        env: { CI: true }
      - uses: actions/upload-artifact@v4
        with: { name: 'dist', path: 'dist/' }

  preview:
    name: Preview Deploy (Vercel)
    if: github.event_name == 'pull_request'
    needs: [quality]
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pnpm install --frozen-lockfile
      - run: pnpm build
      - uses: amondnet/vercel-action@v25
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          github-comment: true
          vercel-args: '--prebuilt'

  deploy:
    name: Production Deploy
    if: github.ref == 'refs/heads/main'
    needs: [quality]
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pnpm install --frozen-lockfile
      - run: pnpm build
      - uses: amondnet/vercel-action@v25
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          vercel-args: '--prod --prebuilt'
```

**Environment strategy:**

| Environment | Domain | Branch | Auto-deploy | Notes |
|-------------|--------|--------|-------------|-------|
| Development | `fileview.dev` (main) | `main` | On merge | Production — stable, optimized |
| Preview | `pr-{n}.fileview.dev` | PR branch | On PR | Per-PR preview (Vercel) |
| Local | `localhost:5173` | Any | Manual | Vite dev server with HMR |

**Environment variables:**

```bash
# .env (local — not committed)
VITE_APP_VERSION=$npm_package_version
VITE_SENTRY_DSN=
VITE_ENV=development

# .env.production (CI)
VITE_SENTRY_DSN=https://xxx@o123.ingest.sentry.io/123456
VITE_ENV=production
VITE_ANALYTICS_ENABLED=true
```

#### 1.6.2 Testing Strategy

Testing is organized in a pyramid structure with clear ownership boundaries.

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'html'],
      // Thresholds (fail CI if below)
      thresholds: {
        statements: 80,
        branches: 75,
        functions: 80,
        lines: 80,
      },
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.d.ts',
        'src/**/*.worker.ts',
        'src/embed/**',
        'src/test/**',
      ],
    },
  },
});
```

**Testing layers:**

| Layer | Tool | Location | Coverage Target | What it tests |
|-------|------|----------|----------------|--------------|
| **Unit** | Vitest + React Testing Library | `src/**/*.test.ts(x)` | 80% lines | Pure functions: detectFormat, treeAdapter, conversionEngine, diffEngine, validators, formatters |
| **Component** | Vitest + Testing Library | `src/components/**/*.test.tsx` | 75% lines | Individual components: MonacoWrapper, TreeView, DataTable, MarkdownPreview, CommandPalette, ErrorBoundary |
| **Integration** | Vitest + MSW | `src/**/*.integration.test.ts` | — | Cross-component flows: file load → parse → view, tab switch lifecycle, state store interactions |
| **E2E** | Playwright | `e2e/**/*.spec.ts` | Critical paths only | User flows: drag file → see tree, open file → switch views, search → highlight, convert → download |
| **Accessibility** | Playwright + axe-core | `e2e/a11y/**/*.spec.ts` | — | WCAG compliance per page/view, focus management, ARIA, color contrast, keyboard navigation |
| **Visual** | Playwright + percy/loki | `e2e/visual/**/*.spec.ts` | — | Theme rendering: dark, light, custom. Responsive: mobile, tablet, desktop. Monaco theme sync |
| **Performance** | Lighthouse CI | `.lighthouserc.js` | >85 on all metrics | Bundle size, load time, TTI, CLS, LCP, Monaco mount time |

**Mocking strategy:**
- FileReader: MSW (Mock Service Worker) for file loading tests
- Monaco editor: `@testing-library/react` with Monaco wrapper mocked for component tests
- DragEvent/DropEvent: Custom event dispatchers in test utilities
- Service Worker: MSW for fetch interception, SW scope mock for registration tests
- IndexedDB: `fake-indexeddb` for offline/analytics tests

**Test file co-location:**
```
src/
  lib/formats/
    detectFormat.ts
    detectFormat.test.ts        # Unit test co-located with source
  components/file/
    FileDropzone.tsx
    FileDropzone.test.tsx        # Component test co-located
    FileDropzone.a11y.test.ts    # A11y test co-located
```

#### 1.6.3 Security Architecture

Since fileview.dev loads arbitrary user files, security is paramount. Every external input is treated as untrusted.

**Content Security Policy (CSP):**

```html
<!-- index.html -->
<meta http-equiv="Content-Security-Policy" content="
  default-src 'self';
  script-src 'self' 'unsafe-eval' https://cdn.jsdelivr.net;
    <!-- 'unsafe-eval' required by Monaco editor for ESM module loading -->
    <!-- Mitigated by: CSP report-uri + strict SRI on CDN scripts -->
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  font-src 'self' https://fonts.gstatic.com;
  img-src 'self' data: blob:;
  connect-src 'self' https://fileview.dev;
  frame-src 'none';
  worker-src 'self' blob:;
  report-uri /api/csp-report;
">
```

**Security measures by threat:**

| Threat | Mitigation | Verification |
|--------|------------|-------------|
| **XSS via file content** | Markdown: DOMPurify + rehype-sanitize. Monaco: render in shadow DOM. Display values: textContent, never innerHTML. CSP blocks inline scripts. | E2E test: upload .md with `<script>alert(1)</script>` → verify not executed |
| **XSS via drag-and-drop** | Validate file extension + magic bytes before reading. Reject .html, .htm, .js, .svg disguised as supported formats. | Unit test: detectFormat rejects disguised files |
| **XSS via clipboard paste** | Paste handler reads text only (no HTML). Strip formatting on paste. | Integration test: paste HTML → only plaintext accepted |
| **Drag-and-drop from browser** | Check `dataTransfer.types` for `'Files'` before accepting. Reject if it's HTML/text drag. | Unit test: drag text over drop zone → not accepted |
| **LocalStorage XSS** | No sensitive data stored. License keys are obfuscated (not plaintext). Schemas/queries are user data. | Audit: no eval/json.parse of untrusted localStorage data |
| **CORS proxy abuse** | URL fetch proxy whitelists domains (github.com, raw.githubusercontent.com, gitlab.com, bitbucket.org, gist.github.com). Rate-limited per IP. | Integration test: proxy rejects non-whitelisted URLs |
| **Script injection via Monaco** | Monaco disables `eval` and `new Function` in its configuration. Workers are sandboxed by browser. | — |
| **Clickjacking** | `X-Frame-Options: DENY` on main app. Embed page uses sandboxed iframe with bare-minimum permissions. | E2E test: verify frame-options header |
| **CSRF** | No authenticated endpoints — not applicable (100% client-side). | — |
| **Subresource Integrity** | All CDN-loaded scripts/fonts have `integrity` hash. `fetch` with `integrity` option for dynamic loads. | CI: verify all CDN hashes are up-to-date |

**Security tooling in CI:**
```bash
# pnpm audit — check dependency vulnerabilities
pnpm audit --audit-level=critical

# Socket.dev for supply chain security
# (block known malicious packages)

# ESLint security plugin
pnpm lint:security  # eslint-plugin-security

# No secrets in code
pnpm lint:secrets   # git-secrets / truffleHog

# SRI hash generator (pre-commit hook)
pnpm generate-sri  # Updates integrity hashes in index.html
```

#### 1.6.4 Internationalization (i18n)

While v1.0 ships in English only, the architecture must support i18n from day one.

```typescript
// lib/i18n/setup.ts
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: require('./locales/en.json') },
      ja: { translation: require('./locales/ja.json') },    // Developer-heavy
      zh: { translation: require('./locales/zh.json') },    // Developer-heavy
      es: { translation: require('./locales/es.json') },
    },
    fallbackLng: 'en',
    interpolation: { escapeValue: false }, // React already escapes
    detection: {
      order: ['localStorage', 'navigator', 'htmlTag'],
      caches: ['localStorage'],
    },
    // Namespace by feature area
    ns: ['common', 'editor', 'views', 'palette', 'settings', 'premium'],
    defaultNS: 'common',
  });
```

**Translation scope (v1.1 target):**

| Area | Strings | Priority |
|------|---------|----------|
| Common UI (file open, close, save, cancel, search) | ~50 | P0 |
| Command palette (commands, descriptions) | ~30 | P0 |
| Settings panel (labels, descriptions) | ~40 | P0 |
| Editor toolbar (format, download, validate) | ~20 | P1 |
| Error messages and validation | ~30 | P1 |
| Premium/pricing pages | ~40 | P2 |
| Accessibility labels and descriptions | ~60 | P2 |

**RTL support:**
- CSS logical properties (`margin-inline-start` instead of `margin-left`)
- `dir="auto"` on text content (user file content may be RTL)
- `html[dir="rtl"]` selectors for layout mirroring
- Monaco editor: built-in RTL support via `editorSupportRtl` option

**Number/date formatting:**
- Use `Intl.NumberFormat` and `Intl.DateTimeFormat` for all user-facing numbers
- File sizes: `Intl.NumberFormat` with locale-aware formatting
- Dates: `Intl.DateTimeFormat` with `dateStyle`/`timeStyle`

#### 1.6.5 Pre-commit Hooks & Developer Experience

```json
// .husky/pre-commit
{
  "hooks": {
    "pre-commit": "lint-staged"
  }
}

// .lintstagedrc.json
{
  "*.{ts,tsx}": [
    "eslint --fix",
    "prettier --write"
  ],
  "*.{json,yaml,yml,xml,md}": [
    "prettier --write"
  ],
  "*.css": [
    "stylelint --fix",
    "prettier --write"
  ]
}
```

**Pre-push hook:**
- Runs type check (`tsc --noEmit`)
- Runs unit tests for changed files (`vitest related`)
- Checks for secrets (git-secrets)

**Bundle analysis tooling:**
- `vite-bundle-visualizer` — generates interactive treemap of bundle
- `source-map-explorer` — per-module size breakdown
- CI comment on PRs: "Bundle size +12KB (+2%)" with breakdown by chunk

**Conventions:**

**Local development CLI tools:**
```bash
pnpm install           # Install dependencies
pnpm dev               # Start Vite dev server (HMR, port 5173)
pnpm lint              # ESLint
pnpm lint:fix          # ESLint auto-fix
pnpm type-check        # TypeScript --noEmit
pnpm format            # Prettier
pnpm test              # Vitest (watch mode)
pnpm test:run          # Vitest (single run)
pnpm test:coverage     # Vitest with coverage report
pnpm test:e2e          # Playwright E2E tests
pnpm build             # Production build
pnpm build:analyze     # Build + bundle analysis
pnpm deps:check        # Check outdated dependencies
pnpm deps:audit        # Security audit
```

| Convention | Standard |
|------------|----------|
| Commit messages | Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`) |
| Branch naming | `feat/description`, `fix/issue-number`, `chore/task` |
| Versioning | SemVer (major.minor.patch) |
| Changelog | Keep a Changelog format (`CHANGELOG.md`) |
| Issue templates | Bug report + Feature request (GitHub Issues) |
| PR template | Description → Checklist → Screenshots → Test plan |
| Code of Conduct | Contributor Covenant v2.1 |

#### 1.6.6 Error Monitoring (Sentry)

```typescript
// lib/monitoring/sentry.ts
import * as Sentry from '@sentry/react';
import { BrowserTracing } from '@sentry/tracing';

function initSentry() {
  if (import.meta.env.VITE_SENTRY_DSN) {
    Sentry.init({
      dsn: import.meta.env.VITE_SENTRY_DSN,
      environment: import.meta.env.VITE_ENV || 'development',
      release: `fileview@${import.meta.env.VITE_APP_VERSION}`,
      integrations: [
        new BrowserTracing({
          tracePropagationTargets: ['localhost', /^https?:\/\/fileview\.dev/],
        }),
      ],

      // Performance monitoring (sample rate: 10% in production)
      tracesSampleRate: import.meta.env.VITE_ENV === 'production' ? 0.1 : 1.0,

      // Only capture errors, not debug/info
      beforeSend(event) {
        // Strip user file content from error context (privacy)
        if (event.extra?.fileContent) delete event.extra.fileContent;
        return event;
      },

      // No PII captured
      sendDefaultPii: false,
    });
  }
}
```

**Sentry integration points:**
- Error boundaries automatically report caught errors with component name
- Web Worker errors are caught and reported via `self.onerror` handler
- Performance tracing for: file load → parse time, view switch latency, Monaco mount time
- User feedback dialog when unhandled error occurs
- Source maps uploaded to Sentry during CI build

#### 1.6.7 WASM Acceleration Consideration

For users with very large files (+50MB), WASM-based parsers can dramatically improve parse speed:

| Library | Format | Speed vs JS | Bundle Impact | Status |
|---------|--------|-------------|---------------|--------|
| `simdjson` (via WASM) | JSON | 2-10x faster | ~100KB | Consider for >50MB files (optional lazy load) |
| `yaml-wasm` | YAML | 2-5x faster | ~150KB | Experimental — track progress |
| `libxmljs-wasm` | XML | 3-8x faster | ~200KB | Consider for heavy XML users |
| `papaparse` (JS) | CSV | Already fast | ~20KB | JS is sufficient |

**Strategy:**
1. Always start with JS parser (fast path for small files)
2. If file >50MB AND Web Worker is available AND WASM is supported: use WASM
3. Fall back to JS if WASM fails to load
4. WASM modules are lazy-loaded (not in critical path)

```typescript
// lib/formats/wasmLoader.ts
async function loadJSONParser(): Promise<typeof JSON.parse> {
  // Try simdjson WASM first
  try {
    if (await isWasmSupported() && shouldUseWasm()) {
      const simdjson = await import('simdjson');
      return simdjson.parse;
    }
  } catch { /* Fall through to JS */ }
  // Fallback to native JSON.parse
  return JSON.parse;
}
```

#### 1.6.8 Success Criteria for Part 1.6

- [ ] CI pipeline runs on every PR (lint → type-check → unit → build → bundle analysis)
- [ ] PR preview deployments on Vercel (comment with link)
- [ ] Production deployment on merge to main
- [ ] Unit test coverage ≥80% (lines), component ≥75%
- [ ] E2E tests cover critical user paths (file open, view switch, search, convert)
- [ ] A11y tests pass WCAG 2.2 AA (axe-core, zero violations)
- [ ] CSP headers applied and enforced (report-uri configured)
- [ ] SRI hashes on all CDN resources
- [ ] DOMPurify configured for markdown rendering
- [ ] i18n framework initialized with English locale (v1.0)
- [ ] Translation files structured by namespace (ready for community contributions)
- [ ] Pre-commit hooks active (lint-staged, type-check)
- [ ] Bundle analysis runs in CI and comments on PRs
- [ ] Sentry initialized with privacy-safe config
- [ ] Error boundaries report to Sentry with component name
- [ ] WASM loader architecture defined (with JS fallback)
- [ ] Commit conventions documented in CONTRIBUTING.md
- [ ] PR and issue templates created

---

## Phase 1 Summary — Deliverables Checklist

| Part | Deliverable | Status |
|------|-------------|--------|
| **1.1** | Project scaffolding, tech stack, Zustand stores, file structure, error handling | ⬜ |
| **1.2** | CSS variables (dark/light), ThemeProvider, fonts, Monaco theme, accessibility | ⬜ |
| **1.3** | App shell (TopBar, Sidebar, SplitPane, TabBar, StatusBar), empty state, responsive | ⬜ |
| **1.4** | File loading (drag-drop, picker, paste, URL), format detection, parse pipeline, validation | ⬜ |
| **1.5** | Command palette, fuzzy search, keyboard shortcuts, palette actions | ⬜ |

### End-to-End User Flow (Phase 1)

```
1. User opens fileview.dev → sees beautiful dark-mode empty state with animated drop zone
2. Presses Cmd+K → command palette opens with glassmorphic blur
3. Types "ope" → "Open File..." appears, presses Enter → file picker opens
4. Selects data.json → file loads (progress bar shown briefly)
5. Format auto-detected as JSON → Monaco editor opens with correct syntax highlighting
6. Status bar shows: "JSON • 2.4 KB • Ln 1, Col 1 • ✓ Valid"
7. Presses Cmd+⇧F → document formats beautifully
8. Presses Cmd+K → types "dark" → "Toggle Dark Mode" → theme switches smoothly
9. Closes tab with Cmd+W → returns to empty state
10. Settings persist — returns tomorrow and theme + preferences are remembered
```

---

## PHASE 2: CODE EDITOR & SYNTAX VALIDATION

### Overview

Phase 2 transforms the basic Monaco editor from Phase 1 into a full-featured code editing experience. By the end, a user can:
1. Edit files with full IDE-level syntax highlighting for all 5 formats
2. See inline validation errors (squiggly underlines) as they type
3. Format/beautify any document with one click or shortcut
4. Toggle read-only mode to prevent accidental edits
5. Repair broken JSON automatically
6. Get format-specific language features (folding, bracket matching, autoclosing)

**Duration estimate:** 3-4 weeks (single full-stack developer or small team)
**Depends on:** Phase 1 (MonacoWrapper, file loading pipeline, validation errors in editorStore)

---

### PART 2.1: Monaco Editor Deep Integration

#### 2.1.1 MonacoWrapper Architecture

Phase 1 had a basic Monaco mount. Phase 2 builds a proper wrapper with full lifecycle management:

```typescript
// components/editor/MonacoWrapper.tsx
interface MonacoWrapperProps {
  content: string;
  language: string;              // 'json' | 'yaml' | 'xml' | 'csv' | 'markdown'
  format: FileFormat;
  readOnly: boolean;
  fontSize: number;
  lineNumbers: 'on' | 'off' | 'relative';
  tabSize: number;
  wordWrap: 'on' | 'off' | 'wordWrapColumn' | 'bounded';
  minimap: boolean;
  errors: ValidationError[];      // Phase 1 parse errors
  onChange: (value: string) => void;
  onCursorChange: (position: CursorPosition) => void;
  onMount: (editor: editor.IStandaloneCodeEditor) => void;
}

// Component responsibilities:
// - Create/dispose Monaco editor instance (singleton per mount)
// - Update options when settings change (without full remount)
// - Manage editor models (one per open tab)
// - Apply decorations (squiggly underlines for errors)
// - Sync content changes to Zustand store
// - Handle editor lifecycle (resize, theme change, dispose)
```

#### 2.1.2 Monaco Editor Options (Production Settings)

```typescript
// components/editor/monacoOptions.ts
import type { editor } from 'monaco-editor';

export function getEditorOptions(settings: SettingsStore): editor.IStandaloneEditorConstructionOptions {
  return {
    // Core editing
    fontSize: settings.fontSize,
    lineHeight: settings.fontSize * 1.5,
    fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
    fontLigatures: true,
    tabSize: settings.tabSize,
    insertSpaces: true,           // Convert tabs to spaces
    detectIndentation: true,      // Auto-detect from file content
    
    // Display
    wordWrap: settings.wordWrap ? 'on' : 'off',
    wordWrapColumn: 80,
    wrappingStrategy: 'advanced',
    lineNumbers: settings.lineNumbers ? 'on' : 'off',
    lineNumbersMinChars: 3,
    glyphMargin: true,            // For breakpoints/error icons
    folding: true,
    foldingStrategy: 'indentation',
    foldingHighlight: true,
    foldingMaximumRegions: 5000,
    unfoldOnClickAfterEndOfLine: true,
    autoClosingBrackets: 'always',
    autoClosingQuotes: 'always',
    autoClosingDelete: 'always',
    autoClosingOvertype: 'always',
    autoSurround: 'languageDefined',
    
    // Minimap
    minimap: {
      enabled: settings.minimap,
      scale: 1,
      showSlider: 'mouseover',
      renderCharacters: false,    // Blocks-only for performance
    },
    
    // Scrollbar
    scrollbar: {
      vertical: 'visible',
      horizontal: 'visible',
      verticalScrollbarSize: 10,
      horizontalScrollbarSize: 10,
      useShadows: false,
      scrollByPage: false,
    },
    
    // Cursor
    cursorStyle: 'line',
    cursorWidth: 2,
    cursorBlinking: 'smooth',
    cursorSmoothCaretAnimation: 'on',
    smoothScrolling: true,
    
    // Selection
    selectionHighlight: true,
    occurrencesHighlight: 'singleFile',
    renderSelectionHighlight: true,
    multiCursorModifier: 'alt',
    
    // Accessibility
    accessibilitySupport: 'auto',
    screenReaderAnnounceInlineSuggestion: false,
    
    // Performance
    suggestOnTriggerCharacters: true,
    quickSuggestions: false,       // Disable for code viewers (no autocomplete needed)
    suggest: { showKeywords: false, showSnippets: false },
    parameterHints: { enabled: false },
    
    // Other
    readOnly: settings.isReadonly,
    renderWhitespace: 'selection',
    renderControlCharacters: true,
    renderLineHighlight: 'all',
    matchBrackets: 'always',
    bracketPairColorization: { enabled: true },
    colorDecorators: true,
    padding: { top: 8, bottom: 8 },
    overviewRulerLanes: 3,
    overviewRulerBorder: false,
    hideCursorInOverviewRuler: true,
    roundedSelection: true,
    extraEditorClassName: 'fileview-monaco',
    fixedOverflowWidgets: true,
    
    // Context menu
    contextmenu: true,
    quickSuggestionsDelay: 100,
    
    // Empty state
    placeholder: undefined,        // No placeholder; handled by our EmptyState
  };
}
```

#### 2.1.3 Editor Instance Management

```typescript
// hooks/useMonacoEditor.ts
function useMonacoEditor(containerRef: RefObject<HTMLDivElement>) {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const { settings } = useSettingsStore();
  const { activeTab } = useFileStore();
  const { setCursorPosition, setErrors, clearErrors } = useEditorStore();
  
  // Create editor on mount
  useEffect(() => {
    if (!containerRef.current) return;
    
    const editorInstance = monaco.editor.create(containerRef.current, {
      ...getEditorOptions(settings),
      language: mapFormatToMonacoLanguage(activeTab?.format || 'json'),
      value: activeTab?.content || '',
      theme: settings.theme === 'light' ? 'fileview-light' : 'fileview-dark',
    });
    
    editorRef.current = editorInstance;
    
    // Listen for cursor position changes
    editorInstance.onDidChangeCursorPosition((e) => {
      setCursorPosition({
        line: e.position.lineNumber,
        column: e.position.column,
      });
    });
    
    // Listen for content changes
    editorInstance.onDidChangeModelContent(() => {
      // Debounced update to Zustand store
    });
    
    // Listen for focus/blur to pause/resume keyboard shortcuts
    editorInstance.onDidFocusEditorText(() => {
      document.dispatchEvent(new CustomEvent('editor:focus'));
    });
    editorInstance.onDidBlurEditorText(() => {
      document.dispatchEvent(new CustomEvent('editor:blur'));
    });
    
    // Handle resize
    const resizeObserver = new ResizeObserver(() => {
      editorInstance.layout();
    });
    resizeObserver.observe(containerRef.current);
    
    return () => {
      resizeObserver.disconnect();
      editorInstance.dispose();
      editorRef.current = null;
    };
  }, [containerRef]);
  
  // Update options when settings change (no remount)
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.updateOptions(getEditorOptions(settings));
  }, [settings.fontSize, settings.tabSize, settings.wordWrap, settings.minimap, settings.lineNumbers, settings.isReadonly]);
  
  // Update model when active tab changes
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || !activeTab) return;
    
    const model = editor.getModel();
    const newUri = monaco.Uri.parse(`file:///${activeTab.id}.${activeTab.format}`);
    
    // Reuse or create model
    let newModel = monaco.editor.getModel(newUri);
    if (!newModel) {
      newModel = monaco.editor.createModel(
        activeTab.content,
        mapFormatToMonacoLanguage(activeTab.format),
        newUri
      );
    }
    
    editor.setModel(newModel);
  }, [activeTab?.id]);
  
  // Apply error decorations
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    
    applyErrorDecorations(editor, activeTab?.parseResult?.errors || []);
  }, [activeTab?.parseResult]);
  
  // Update theme
  useEffect(() => {
    monaco.editor.setTheme(settings.theme === 'light' ? 'fileview-light' : 'fileview-dark');
  }, [settings.theme]);
  
  return { editor: editorRef.current };
}
```

#### 2.1.4 Multi-Model Management (One Model Per Tab)

```typescript
// lib/editor/modelManager.ts
// Monaco uses a 'model' to represent each open document
// Each tab gets its own model with a unique URI
// Models persist even when tab is not active (for undo history)
// When a tab is closed, its model is disposed
// Max models: 50 (same as tab limit)

const modelRegistry = new Map<string, editor.ITextModel>();

function createModelForTab(tab: FileTab): editor.ITextModel {
  const uri = monaco.Uri.parse(`file:///${tab.id}.${tab.format}`);
  
  // Check if model already exists
  const existing = monaco.editor.getModel(uri);
  if (existing) return existing;
  
  const model = monaco.editor.createModel(
    tab.content,
    mapFormatToMonacoLanguage(tab.format),
    uri
  );
  
  modelRegistry.set(tab.id, model);
  
  // Track dirty state
  model.onDidChangeContent(() => {
    const currentTab = useFileStore.getState().tabs.find(t => t.id === tab.id);
    if (currentTab && model.getValue() !== currentTab.originalContent) {
      useFileStore.getState().markDirty(tab.id);
    } else {
      useFileStore.getState().markClean(tab.id);
    }
  });
  
  return model;
}

function disposeModelForTab(tabId: string): void {
  const model = modelRegistry.get(tabId);
  if (model) {
    model.dispose();
    modelRegistry.delete(tabId);
  }
}

function getModelForTab(tabId: string): editor.ITextModel | undefined {
  return modelRegistry.get(tabId);
}
```

#### 2.1.5 Monaco Language Mapping

```typescript
// lib/editor/languageMap.ts
// Maps our FileFormat to Monaco's built-in language identifiers

const formatToMonacoLanguage: Record<FileFormat, string> = {
  json: 'json',
  yaml: 'yaml',
  xml: 'xml',
  csv: 'plaintext',     // Monaco has no native CSV; we add custom highlighting
  markdown: 'markdown',
};

// Monaco built-in languages available:
// json, yaml, xml, markdown, plaintext, html, css, javascript, typescript, etc.
// For CSV, we register a custom language or use plaintext with a custom tokenizer
```

#### 2.1.6 Monaco Worker Configuration (Performance)

```typescript
// vite.config.ts — Configure Monaco workers for performance
// Monaco uses Web Workers for syntax highlighting, validation, etc.
// Without proper config, it downloads workers from CDN (slow)
// Solution: bundle workers via vite-plugin-monaco-editor

import monacoEditorPlugin from 'vite-plugin-monaco-editor';

// In vite.config.ts:
export default defineConfig({
  plugins: [
    react(),
    monacoEditorPlugin({
      // Only include languages we need (reduces bundle size)
      languageWorkers: [
        'editorWorkerService',  // Core worker (always needed)
        'json',                 // JSON validation + formatting
        'yaml',                 // YAML validation
        'xml',                  // XML validation
        // 'css', 'html', 'typescript' — NOT needed (save ~3MB)
      ],
      // Custom worker CDN path (or bundle inline)
      customWorkers: [
        {
          label: 'csv',
          entry: 'src/lib/editor/csvWorker.ts',  // Custom CSV worker
        },
      ],
    }),
  ],
});

// Benefits:
// - Workers bundled with app (no CDN dependency)
// - Only loads languages we need (smaller bundle)
// - Custom CSV worker for delimiter detection + formatting
// - Can work offline (PWA requirement)
```

#### 2.1.7 Performance Budget for Editor

| Metric | Target | Measurement |
|--------|--------|-------------|
| Monaco bundle size | <1.5MB (gzip) | vite-plugin-monaco-editor with selective workers |
| Editor mount time | <500ms | First meaningful paint after file load |
| Syntax highlighting for 10K-line file | <200ms | `performance.mark()` around tokenizer |
| Memory per model (100KB file) | <5MB | Chrome DevTools Memory tab |
| Content update latency (keystroke → screen) | <16ms (60fps) | `requestAnimationFrame` delta |
| Theme switch time | <100ms | CSS variable swap + Monaco `setTheme()` |

#### 2.1.8 Large-File Monaco Strategy

Monaco editor performance degrades significantly on files >1MB. At >10MB, the editor can become
unresponsive. We implement a progressive feature degradation system based on file size:

```typescript
// lib/editor/largeFileStrategy.ts
// Progressive Monaco options based on file size and line count

interface MonacoQualityProfile {
  name: 'full' | 'reduced' | 'minimal';
  syntaxHighlighting: boolean;
  folding: boolean;
  bracketMatching: boolean;
  wordWrap: boolean;
  minimap: boolean;
  lineNumbers: 'on' | 'off' | 'relative';
  glyphMargin: boolean;
  occurrencesHighlight: boolean;
  codeLens: boolean;
  hover: boolean;
  suggestOnTriggerCharacters: boolean;
  renderWhitespace: 'all' | 'selection' | 'boundary' | 'none';
  maxTokenizationLineLength: number;
  largeFileOptimizations: boolean;
}

function getMonacoProfile(fileSize: number, lineCount: number): MonacoQualityProfile {
  // Full: <500KB or <5000 lines
  if (fileSize < 500_000 || lineCount < 5000) {
    return {
      name: 'full',
      syntaxHighlighting: true,
      folding: true,
      bracketMatching: true,
      wordWrap: true,
      minimap: true,
      lineNumbers: 'on',
      glyphMargin: true,
      occurrencesHighlight: true,
      codeLens: true,
      hover: true,
      suggestOnTriggerCharacters: true,
      renderWhitespace: 'all',
      maxTokenizationLineLength: 200,
      largeFileOptimizations: false,
    };
  }

  // Reduced: 500KB–10MB or 5000–50000 lines
  if (fileSize < 10_000_000 || lineCount < 50000) {
    return {
      name: 'reduced',
      syntaxHighlighting: true,
      folding: true,
      bracketMatching: true,
      wordWrap: false,
      minimap: false,
      lineNumbers: 'on',
      glyphMargin: false,
      occurrencesHighlight: false,
      codeLens: false,
      hover: true,
      suggestOnTriggerCharacters: false,
      renderWhitespace: 'selection',
      maxTokenizationLineLength: 100,
      largeFileOptimizations: true,
    };
  }

  // Minimal: >10MB or >50000 lines
  return {
    name: 'minimal',
    syntaxHighlighting: false,       // Disable syntax tokens — plaintext only
    folding: false,
    bracketMatching: false,
    wordWrap: false,
    minimap: false,
    lineNumbers: 'on',
    glyphMargin: false,
    occurrencesHighlight: false,
    codeLens: false,
    hover: false,
    suggestOnTriggerCharacters: false,
    renderWhitespace: 'none',
    maxTokenizationLineLength: 50,
    largeFileOptimizations: true,
  };
}

// Additional large-file tricks:
// - `stopRenderingLineAfter: 5000` — only render first 5000 chars per line
// - `renderValidationDecorations: 'editable'` — only validate visible range
// - `hideUnavailable: true` — hide features that can't be computed
// - Viewport-only rendering: only tokenize visible lines (Monaco default for large files)
// - Show banner: "File is large. Some editor features disabled for performance."
```

**Thresholds and user feedback:**

| File Size | Profile | User Sees |
|-----------|---------|-----------|
| <500KB | Full | All features enabled |
| 500KB–10MB | Reduced | Status bar: "Reduced mode: minimap off, word wrap off" |
| >10MB | Minimal | Banner: "Large file mode — syntax highlighting off. Use Tree/Table view for better performance." +
  Status bar: "10.2MB file — 42,158 lines — Minimal mode" |

#### 2.1.9 Success Criteria for Part 2.1

- [ ] Monaco mounts with correct options from Zustand settings
- [ ] Editor remeasures on container resize (debounced)
- [ ] Each tab has its own model with independent undo history
- [ ] Model content syncs to Zustand store (debounced, 300ms)
- [ ] Editor disposes cleanly on unmount (no memory leaks)
- [ ] Language switches when changing tabs (json → yaml, etc.)
- [ ] Theme switch updates Monaco instantly (<100ms)
- [ ] Bundle size includes only needed language workers (<1.5MB gzip)
- [ ] Horizontal scrollbar visible when lines exceed viewport
- [ ] All options respect `prefers-reduced-motion`

---

### PART 2.2: Multi-Format Syntax Highlighting & Language Configuration

#### 2.2.1 Monaco Tokenizer Configuration

Monaco's built-in syntax highlighting is good but not perfect for our use case. We customize token colors to match our design system:

```typescript
// styles/monaco-themes.ts (complementing Phase 1.2.4)
// Register custom themes with format-specific token colors

export const darkMonacoTheme: editor.IStandaloneThemeData = {
  base: 'vs-dark',
  inherit: true,
  rules: [
    // JavaScript/JSON tokens
    { token: 'string.key.json', foreground: '#818cf8' },       // JSON keys in indigo
    { token: 'string.value.json', foreground: '#a3e635' },     // JSON string values
    { token: 'number.json', foreground: '#22d3ee' },
    { token: 'keyword.json', foreground: '#fb923c' },          // true, false, null
    
    // YAML tokens
    { token: 'key.yaml', foreground: '#818cf8' },              # YAML keys
    { token: 'string.yaml', foreground: '#a3e635' },
    { token: 'number.yaml', foreground: '#22d3ee' },
    { token: 'anchor.yaml', foreground: '#c084fc', fontStyle: 'italic' },
    { token: 'alias.yaml', foreground: '#c084fc', fontStyle: 'italic' },
    { token: 'tag.yaml', foreground: '#f472b6' },
    
    // XML tokens
    { token: 'tag.xml', foreground: '#c084fc' },                // <tagname>
    { token: 'attribute.name.xml', foreground: '#818cf8' },    // attr=""
    { token: 'attribute.value.xml', foreground: '#a3e635' },   // ="value"
    { token: 'delimiter.xml', foreground: '#9e9ea8' },         // < > </ />
    
    // Markdown tokens
    { token: 'heading.md', foreground: '#c084fc', fontStyle: 'bold' },
    { token: 'code.md', foreground: '#22d3ee' },
    { token: 'link.md', foreground: '#6c5ce7', fontStyle: 'underline' },
    { token: 'list.md', foreground: '#fb923c' },
    { token: 'quote.md', foreground: '#63636e', fontStyle: 'italic' },
  ],
  colors: {
    // ... same as Phase 1.2.4
  },
};

// Register both themes
monaco.editor.defineTheme('fileview-dark', darkMonacoTheme);
monaco.editor.defineTheme('fileview-light', lightMonacoTheme);
```

#### 2.2.2 Custom CSV Language Registration

Monaco has no built-in CSV language. We register a custom one:

```typescript
// lib/editor/csvLanguage.ts
// Register a custom CSV language in Monaco for proper highlighting

monaco.languages.register({
  id: 'csv',
  extensions: ['.csv', '.tsv'],
  aliases: ['CSV', 'TSV'],
});

// Register a basic tokenizer
monaco.languages.setMonarchTokensProvider('csv', {
  tokenizer: {
    root: [
      // Header row (first line) - highlighted differently
      [/^[^\n]+/, { token: 'header.csv', next: '@data' }],
    ],
    data: [
      // Comma-separated fields
      [/(")([^"]*)(")/, ['delimiter.csv', 'string.csv', 'delimiter.csv']],
      [/[^,"\n]+/, 'field.csv'],
      [/,/, 'delimiter.csv'],
      [/\n/, '']
    ],
  },
});

// Register token color rules (in monaco-themes.ts)
// { token: 'header.csv', foreground: '#818cf8', fontStyle: 'bold' },
// { token: 'delimiter.csv', foreground: '#9e9ea8' },
// { token: 'string.csv', foreground: '#a3e635' },
// { token: 'field.csv', foreground: '#e8e8ed' },
```

#### 2.2.3 Language-Specific Editor Features

```typescript
// lib/editor/languageFeatures.ts
// Enable/disable Monaco features per format

interface LanguageFeatureConfig {
  folding: boolean;
  foldingStrategy: 'indentation' | 'language';
  brackets: [string, string][];
  autoClosingPairs: { open: string; close: string }[];
  surroundingPairs: { open: string; close: string }[];
  comments: { lineComment?: string; blockComment?: [string, string] };
  wordPattern: RegExp;
  indentationRules: {
    increaseIndentPattern: RegExp;
    decreaseIndentPattern: RegExp;
  };
}

const languageFeatures: Record<FileFormat, LanguageFeatureConfig> = {
  json: {
    folding: true,
    foldingStrategy: 'indentation',
    brackets: [['{', '}'], ['[', ']']],
    autoClosingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '"', close: '"' },
    ],
    surroundingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '"', close: '"' },
    ],
    comments: {
      // JSON doesn't support comments natively
      // but many tools support JSONC (JSON with comments)
      lineComment: '//',
    },
    wordPattern: /(-?\d*\.\d\w*)|([^\[\{\]\}"\s]+)/g,
    indentationRules: {
      increaseIndentPattern: /[{[]\s*$/,
      decreaseIndentPattern: /^\s*[}\]]/,
    },
  },
  
  yaml: {
    folding: true,
    foldingStrategy: 'indentation',  // YAML folds by indentation level
    brackets: [],                     // YAML has no brackets
    autoClosingPairs: [
      { open: '"', close: '"' },
      { open: "'", close: "'" },
      { open: '[', close: ']' },
      { open: '{', close: '}' },
    ],
    surroundingPairs: [
      { open: '"', close: '"' },
      { open: "'", close: "'" },
    ],
    comments: {
      lineComment: '#',
    },
    wordPattern: /[^\s,:\[\]{}()&*#?]+/g,
    indentationRules: {
      increaseIndentPattern: /:\s*$/,
      decreaseIndentPattern: /^\s{1,2}(?!\s)/,
    },
  },
  
  xml: {
    folding: true,
    foldingStrategy: 'language',
    brackets: [['<', '>']],
    autoClosingPairs: [
      { open: '<', close: '>' },
      { open: '"', close: '"' },
      { open: "'", close: "'" },
    ],
    surroundingPairs: [
      { open: '<', close: '>' },
      { open: '"', close: '"' },
    ],
    comments: {
      blockComment: ['<!--', '-->'],
    },
    wordPattern: /[^\s<>&"]+/g,
    indentationRules: {
      increaseIndentPattern: /<[^\/][^>]*>[^<]*$/,
      decreaseIndentPattern: /<\/[^>]+>/,
    },
  },
  
  csv: {
    folding: false,         // CSV doesn't fold
    foldingStrategy: 'indentation',
    brackets: [],
    autoClosingPairs: [{ open: '"', close: '"' }],
    surroundingPairs: [{ open: '"', close: '"' }],
    comments: {},           // CSV has no comments
    wordPattern: /[^,"\n]+/g,
    indentationRules: {
      increaseIndentPattern: /^$/,
      decreaseIndentPattern: /^$/,
    },
  },
  
  markdown: {
    folding: true,
    foldingStrategy: 'indentation',
    brackets: [],
    autoClosingPairs: [
      { open: '"', close: '"' },
      { open: '*', close: '*' },
      { open: '**', close: '**' },
      { open: '`', close: '`' },
      { open: '```', close: '```' },
      { open: '(', close: ')' },
      { open: '[', close: ']' },
    ],
    surroundingPairs: [
      { open: '*', close: '*' },
      { open: '`', close: '`' },
      { open: '**', close: '**' },
    ],
    comments: {
      // HTML comments work in MD
      blockComment: ['<!--', '-->'],
    },
    wordPattern: /[^\s]+/g,
    indentationRules: {
      increaseIndentPattern: /^\s*[\-\*]\s/,
      decreaseIndentPattern: /^\s*$/,
    },
  },
};
```

#### 2.2.4 Bracket Pair Colorization

```typescript
// Monaco supports native bracket pair colorization (set in options)
// Colors cycle through 6 levels of nesting:
// Level 0: #6c5ce7 (purple)
// Level 1: #22d3ee (cyan)
// Level 2: #fb923c (orange)
// Level 3: #a3e635 (green)
// Level 4: #f472b6 (pink)
// Level 5: #818cf8 (indigo)
// Beyond 6: falls back to text color

// This is configured via:
bracketPairColorization: { enabled: true },

// And colorTheme colors:
'editorBracketHighlight.foreground1': '#6c5ce7',
'editorBracketHighlight.foreground2': '#22d3ee',
'editorBracketHighlight.foreground3': '#fb923c',
'editorBracketHighlight.foreground4': '#a3e635',
'editorBracketHighlight.foreground5': '#f472b6',
'editorBracketHighlight.foreground6': '#818cf8',
'editorBracketHighlight.unexpectedBracket.foreground': '#ef4444',
```

#### 2.2.5 Success Criteria for Part 2.2

- [ ] All 5 formats have correct syntax highlighting with our custom theme colors
- [ ] JSON keys highlighted in indigo, strings in green, numbers in cyan, booleans in orange
- [ ] YAML anchors/aliases highlighted in purple italic
- [ ] CSV has custom tokenizer showing headers bold indigo, fields normal, delimiters muted
- [ ] Markdown headings bold purple, inline code cyan, links underlined accent
- [ ] Bracket pair colorization works for JSON and XML (6 levels)
- [ ] Language features appropriate per format (YAML folds by indent, JSON by brackets)
- [ ] XML auto-closes tags
- [ ] Font ligatures work for JetBrains Mono (=>, !==, ->, <=, >=, ===, etc.)

---

### PART 2.3: Inline Validation & Error Decorations

#### 2.3.1 Error Decoration System

```typescript
// lib/editor/errorDecorations.ts
// Convert ParseResult errors to Monaco editor decorations (squiggly underlines)

import type { editor } from 'monaco-editor';
import type { ValidationError } from '@/lib/formats/parseAll';

interface DecorationCollection {
  errorDecorations: string[];     // Squiggly red underlines
  warningDecorations: string[];   // Squiggly yellow underlines
  infoDecorations: string[];      // Blue dotted underlines
}

function applyErrorDecorations(
  editorInstance: editor.IStandaloneCodeEditor,
  errors: ValidationError[]
): DecorationCollection {
  if (!errors.length) {
    // Clear all decorations
    editorInstance.removeDecorations('error-decorations');
    editorInstance.removeDecorations('warning-decorations');
    return { errorDecorations: [], warningDecorations: [], infoDecorations: [] };
  }
  
  const errorDecorations: editor.IModelDeltaDecoration[] = [];
  const warningDecorations: editor.IModelDeltaDecoration[] = [];
  
  for (const err of errors) {
    const range = new monaco.Range(
      err.line,
      err.column,
      err.line,
      err.column + (err.length || 1)
    );
    
    if (err.type === 'error') {
      errorDecorations.push({
        range,
        options: {
          inlineClassName: 'error-squiggly',
          hoverMessage: {
            value: `**Error:** ${err.message}`,
            isTrusted: true,
          },
          glyphMarginClassName: 'error-glyph',
          glyphMarginHoverMessage: {
            value: `**${err.message}**`,
            isTrusted: true,
          },
          isWholeLine: false,
        },
      });
    } else {
      warningDecorations.push({
        range,
        options: {
          inlineClassName: 'warning-squiggly',
          hoverMessage: {
            value: `**Warning:** ${err.message}`,
            isTrusted: true,
          },
          glyphMarginClassName: 'warning-glyph',
          isWholeLine: false,
        },
      });
    }
  }
  
  const model = editorInstance.getModel();
  if (!model) return { errorDecorations: [], warningDecorations: [], infoDecorations: [] };
  
  const errorIds = editorInstance.createDecorationsCollection(errorDecorations);
  const warningIds = editorInstance.createDecorationsCollection(warningDecorations);
  
  return {
    errorDecorations: errorIds.map(d => d.id),
    warningDecorations: warningIds.map(d => d.id),
    infoDecorations: [],
  };
}
```

#### 2.3.2 CSS for Squiggly Underlines

```css
/* globals.css — Editor error decorations */

/* Error squiggly: red wavy underline */
.error-squiggly {
  background: url("data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20width%3D'6'%20height%3D'3'%3E%3Cpath%20d%3D'M0%202%20L2%200%20L4%202%20L6%200'%20stroke%3D'%23ef4444'%20fill%3D'none'%2F%3E%3C%2Fsvg%3E") repeat-x bottom;
  padding-bottom: 2px;
}

/* Warning squiggly: yellow wavy underline */
.warning-squiggly {
  background: url("data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20width%3D'6'%20height%3D'3'%3E%3Cpath%20d%3D'M0%202%20L2%200%20L4%202%20L6%200'%20stroke%3D'%23f59e0b'%20fill%3D'none'%2F%3E%3C%2Fsvg%3E") repeat-x bottom;
  padding-bottom: 2px;
}

/* Glyph margin icons */
.error-glyph::before {
  content: '!';
  display: block;
  color: #ef4444;
  font-weight: bold;
  text-align: center;
  font-size: 12px;
  line-height: 18px;
}

.warning-glyph::before {
  content: '!';
  display: block;
  color: #f59e0b;
  font-weight: bold;
  text-align: center;
  font-size: 12px;
  line-height: 18px;
}
```

#### 2.3.3 Real-Time Validation As User Types

```typescript
// hooks/useRealtimeValidation.ts
// Debounced validation that runs as user types
// Uses format-specific parser in a Web Worker (or synchronously for small files)

function useRealtimeValidation() {
  const { activeTab, updateParseResult } = useFileStore();
  const debouncedValidate = useMemo(
    () => debounce(async (content: string, format: FileFormat) => {
      const result = parseFormat(format, content);
      updateParseResult(activeTab!.id, result);
    }, 300),  // 300ms debounce after user stops typing
    [activeTab?.id]
  );
  
  useEffect(() => {
    if (!activeTab) return;
    
    // Run validation immediately for small files
    if (activeTab.content.length < 10000) {
      const result = parseFormat(activeTab.format, activeTab.content);
      updateParseResult(activeTab.id, result);
    } else {
      debouncedValidate(activeTab.content, activeTab.format);
    }
    
    return () => debouncedValidate.cancel();
  }, [activeTab?.content, activeTab?.format]);
}
```

#### 2.3.4 Format-Specific Validators

```typescript
// lib/validators/jsonValidator.ts
// Beyond basic parse validation, also validate:
// - JSON Schema (if user provides one via Settings)
// - Structure rules (no duplicate keys)
// - Value constraints

function validateJSONWithSchema(content: string, schema?: object): ValidationError[] {
  const errors: ValidationError[] = [];
  
  // 1. Basic parse (from Phase 1)
  const parseResult = parseJSON(content);
  errors.push(...parseResult.errors);
  if (parseResult.errors.length > 0) return errors;  // Don't validate schema if unparseable
  
  // 2. Check for duplicate keys
  errors.push(...checkDuplicateKeys(content));
  
  // 3. JSON Schema validation (if schema provided)
  if (schema && parseResult.data) {
    try {
      const ajv = new Ajv();
      const validate = ajv.compile(schema);
      const valid = validate(parseResult.data);
      if (!valid && validate.errors) {
        for (const ve of validate.errors) {
          errors.push({
            type: 'error',
            message: `${ve.instancePath} ${ve.message}`,
            line: 1,   // Approximate (Schema errors don't map to lines easily)
            column: 1,
          });
        }
      }
    } catch (e) {
      // Schema itself is invalid — show warning
      errors.push({
        type: 'warning',
        message: `Invalid JSON Schema: ${e.message}`,
        line: 1,
        column: 1,
      });
    }
  }
  
  return errors;
}

// Check for duplicate keys in JSON
function checkDuplicateKeys(content: string): ValidationError[] {
  const errors: ValidationError[] = [];
  const lines = content.split('\n');
  const seenKeys = new Map<string, number>();  // key → line number
  
  // Simple regex-based duplicate key detection
  const keyRegex = /"([^"]+)"\s*:/g;
  for (let i = 0; i < lines.length; i++) {
    let match;
    while ((match = keyRegex.exec(lines[i])) !== null) {
      const key = match[1];
      if (seenKeys.has(key)) {
        errors.push({
          type: 'warning',
          message: `Duplicate key: "${key}" (first on line ${seenKeys.get(key)})`,
          line: i + 1,
          column: match.index + 1,
        });
      } else {
        seenKeys.set(key, i + 1);
      }
    }
  }
  
  return errors;
}
```

```typescript
// lib/validators/yamlValidator.ts
function validateYAML(content: string): ValidationError[] {
  const errors: ValidationError[] = [];
  
  // 1. Parse YAML
  try {
    yaml.parse(content);
  } catch (e: unknown) {
    // Extract position from YAML parse error
    // yaml package formats: 'YAMLParseError: line 42, col 10: ...'
    // js-yaml formats: 'line 42, column 10: ...' at end of message
    // Use multiple patterns for robustness (i18n-safe: YAML libs always use English)
    const lineMatch =
      e.message.match(/line (\d+), col(?:umn)? (\d+)/i) ||
      e.message.match(/at line (\d+), column (\d+)/i) ||
      e.message.match(/position (\d+)/); // Fallback: absolute position
    const line = lineMatch ? parseInt(lineMatch[1]) : 1;
    const column = lineMatch ? parseInt(lineMatch[2] || '1') : 1;
    
    errors.push({
      type: 'error',
      message: e.message.replace(/^YAMLParseException:\s*/i, ''),
      line,
      column,
    });
  }
  
  // 2. Check for mixed indentation
  errors.push(...checkYAMLIndentation(content));
  
  // 3. Check for undefined anchors
  errors.push(...checkYAMLAnchors(content));
  
  return errors;
}

function checkYAMLIndentation(content: string): ValidationError[] {
  const errors: ValidationError[] = [];
  const lines = content.split('\n');
  
  // Detect consistent indentation
  const indentSizes = new Set<number>();
  for (const line of lines) {
    if (line.trim().length === 0 || line.trim().startsWith('#')) continue;
    const indent = line.search(/\S/);
    if (indent > 0) indentSizes.add(indent);
  }
  
  // If multiple indentation sizes found, flag as warning
  if (indentSizes.size > 2) {  // 0 + 2 different sizes = inconsistent
    errors.push({
      type: 'warning',
      message: `Mixed indentation detected (sizes: ${[...indentSizes].filter(s => s > 0).join(', ')})`,
      line: 1,
      column: 1,
    });
  }
  
  return errors;
}
```

```typescript
// lib/validators/xmlValidator.ts
function validateXML(content: string): ValidationError[] {
  const errors: ValidationError[] = [];
  
  // 1. Parse XML with DOMParser
  const parser = new DOMParser();
  const doc = parser.parseFromString(content, 'text/xml');
  
  // 2. Check for parse errors
  const parseErrors = doc.querySelectorAll('parsererror');
  if (parseErrors.length > 0) {
    // DOMParser puts errors in the document itself
    errors.push({
      type: 'error',
      message: parseErrors[0].textContent?.trim() || 'XML parse error',
      line: 1,  // DOMParser doesn't give line numbers
      column: 1,
    });
  }
  
  // 3. Check for well-formedness (matching tags)
  const tagStack: string[] = [];
  const tagRegex = /<\/?([a-zA-Z][\w.-]*)\b[^>]*>/g;
  let match;
  while ((match = tagRegex.exec(content)) !== null) {
    const full = match[0];
    const tagName = match[1];
    
    if (full.startsWith('</')) {
      // Closing tag
      if (tagStack.length === 0 || tagStack[tagStack.length - 1] !== tagName) {
        const lineNum = content.substring(0, match.index).split('\n').length;
        errors.push({
          type: 'error',
          message: `Mismatched tag: expected </${tagStack[tagStack.length - 1] || '?'}> but found </${tagName}>`,
          line: lineNum,
          column: full.indexOf(tagName) + 1,
        });
      } else {
        tagStack.pop();
      }
    } else if (!full.endsWith('/>')) {
      // Opening tag (not self-closing)
      tagStack.push(tagName);
    }
  }
  
  // Check for unclosed tags
  if (tagStack.length > 0) {
    errors.push({
      type: 'error',
      message: `Unclosed tag: <${tagStack[tagStack.length - 1]}>`,
      line: content.split('\n').length,
      column: 1,
    });
  }
  
  return errors;
}
```

```typescript
// lib/validators/csvValidator.ts
function validateCSV(content: string): ValidationError[] {
  const errors: ValidationError[] = [];
  
  // 1. Check for consistent column count across rows
  const lines = content.split('\n').filter(l => l.trim().length > 0);
  if (lines.length < 2) {
    errors.push({
      type: 'warning',
      message: 'CSV file has no data rows (header only)',
      line: 1,
      column: 1,
    });
    return errors;
  }
  
  // Detect delimiter (comma, semicolon, tab, pipe)
  const delimiters = [',', ';', '\t', '|'];
  const header = lines[0];
  const delimCounts = delimiters.map(d => (header.match(new RegExp(d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length);
  const bestDelim = delimiters[delimCounts.indexOf(Math.max(...delimCounts))];
  
  // Count columns in header
  const headerCols = header.split(bestDelim).length;
  
  // Check each row
  for (let i = 1; i < Math.min(lines.length, 100); i++) {  // Check first 100 rows
    const rowCols = lines[i].split(bestDelim).length;
    if (rowCols !== headerCols) {
      errors.push({
        type: 'error',
        message: `Row ${i + 1} has ${rowCols} columns (header has ${headerCols})`,
        line: i + 1,
        column: 1,
      });
      
      if (errors.length >= 5) break;  // Limit errors to avoid overwhelming
    }
  }
  
  // 2. Check for quoted field consistency
  // ... (additional validation)
  
  return errors;
}
```

#### 2.3.5 Error Panel (Dockable Widget)

When validation is complex (many errors), a dedicated error panel enhances the squiggly underlines:

```
┌────────────────────────────────────────────────────────┐
│  ⚠️ 3 Errors • 2 Warnings                    [✕] [⊞] │ ← Error panel header
├────────────────────────────────────────────────────────┤
│ ✕ Line 42: Expected ',' or '}' at position 847        │ ← Click to navigate
│ ✕ Line 15: Duplicate key "name" (first on line 3)    │ │
│ ⚠ Line 8: Mixed indentation detected                  │ │
│ ⚠ Line 1: Empty JSON Schema provided                  │ │
└────────────────────────────────────────────────────────┘
```

- Collapsible from status bar (click error count)
- Each item: icon + message + line number
- Click → navigates to error position in editor
- Keyboard: Arrow keys to navigate errors in order
- Max shown: 50 (first 50 errors)
- Filter: show errors only / warnings only / all

#### 2.3.6 Success Criteria for Part 2.3

- [ ] Parse errors show as red squiggly underlines at correct position
- [ ] Warnings show as yellow squiggly underlines
- [ ] Hovering over squiggly shows error message tooltip
- [ ] Glyph margin shows error/warning icons
- [ ] Clicking glyph margin navigates to error line
- [ ] Validation runs in real-time as user types (300ms debounce)
- [ ] Error panel shows all errors with click-to-navigate
- [ ] Status bar shows error count ("3 errors, 2 warnings")
- [ ] Large files skip validation (configurable threshold)
- [ ] JSON Schema validation works when schema is provided
- [ ] YAML anchor/alias validation detects dangling references
- [ ] XML tag matching detects unclosed/mismatched tags
- [ ] CSV column count validation detects misaligned rows

---

### PART 2.4: Read/Write Toggle & Editor Controls

#### 2.4.1 EditorToolbar Design

Placed above the editor, below view switcher tabs:

```
┌─────────────────────────────────────────────────────────┐
│ [^] Format  [✓] Validate  [🔒] Read-Only  [···] More  │
└─────────────────────────────────────────────────────────┘
```

```typescript
// components/editor/EditorToolbar.tsx
function EditorToolbar() {
  const { isReadonly, toggleReadonly } = useEditorStore();
  const { activeTab, updateContent } = useFileStore();
  const { addToast } = useToastStore();
  
  const handleFormat = async () => {
    if (!activeTab) return;
    try {
      const formatted = await formatDocument(activeTab.format, activeTab.content);
      updateContent(activeTab.id, formatted);
      addToast({ type: 'success', message: 'Document formatted' });
    } catch (e) {
      addToast({ type: 'error', message: `Format failed: ${e.message}` });
    }
  };
  
  return (
    <div className="
      flex items-center gap-1 px-2 py-1
      bg-bg-elevated border-b border-border-subtle
    ">
      <Button variant="ghost" size="sm" onClick={handleFormat}>
        <AlignLeftIcon className="w-3.5 h-3.5" />
        <span className="text-xs">Format</span>
        <kbd className="ml-1 text-[10px] text-text-tertiary">⌘⇧F</kbd>
      </Button>
      
      <Separator orientation="vertical" className="h-4" />
      
      <Button variant="ghost" size="sm" onClick={handleValidate}>
        <CheckCircleIcon className="w-3.5 h-3.5" />
        <span className="text-xs">Validate</span>
        <kbd className="ml-1 text-[10px] text-text-tertiary">⌘⇧V</kbd>
      </Button>
      
      <Separator orientation="vertical" className="h-4" />
      
      <Button
        variant="ghost"
        size="sm"
        onClick={toggleReadonly}
        className={isReadonly ? 'text-accent-primary' : ''}
      >
        <LockIcon className="w-3.5 h-3.5" />
        <span className="text-xs">{isReadonly ? 'Read-Only' : 'Editable'}</span>
      </Button>
      
      <div className="flex-1" />
      
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm">
            <MoreHorizontalIcon className="w-3.5 h-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={handleRepair}>
            <WrenchIcon className="w-3.5 h-3.5 mr-2" /> Auto-Repair
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleMinify}>
            <CompressIcon className="w-3.5 h-3.5 mr-2" /> Minify
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleCopyContent}>
            <CopyIcon className="w-3.5 h-3.5 mr-2" /> Copy Content
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleDownload}>
            <DownloadIcon className="w-3.5 h-3.5 mr-2" /> Download File
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
```

#### 2.4.2 Read-Only Mode Behavior

| State | Visual | Behavior |
|-------|--------|----------|
| **Editable** (default) | Normal cursor, toolbar shows unlocked lock icon | Full editing, paste, delete, undo/redo |
| **Read-Only** | Toolbar shows locked lock icon, cursor changes to default | No editing allowed. Select + copy still work. Cmd+F find works. Status bar shows "Read-Only" |
| **Toggle** | Lock icon animates (spring unlock/lock, 200ms) | Cmd+Shift+E or toolbar button. Shows toast: "Switched to read-only" / "Editing enabled" |

```typescript
// Read-only mode is implemented via Monaco's readOnly option
// When toggled:
// editor.updateOptions({ readOnly: true/false })
// Also updates Zustand editorStore.isReadonly
// Also shows a subtle banner when in read-only mode:

{isReadonly && (
  <div className="
    flex items-center gap-2 px-3 py-1.5
    bg-accent-muted/50 border-b border-border-subtle
    text-xs text-text-secondary
  ">
    <LockIcon className="w-3 h-3" />
    <span>Read-only mode — edits disabled. Click <button onClick={toggleReadonly}>here</button> to enable editing.</span>
  </div>
)}
```

#### 2.4.3 Format-Specific Formatting

```typescript
// lib/formats/formatDocument.ts
// Each format gets its own formatter

async function formatDocument(format: FileFormat, content: string): Promise<string> {
  switch (format) {
    case 'json': return formatJSON(content);
    case 'yaml': return formatYAML(content);
    case 'xml':  return formatXML(content);
    case 'csv':  return formatCSV(content);
    case 'markdown': return content;  // Markdown formatting is content-editing, not code formatting
  }
}

// JSON: Use native JSON.stringify with 2-space indent
function formatJSON(content: string): string {
  const parsed = JSON.parse(content);  // Will throw if invalid
  return JSON.stringify(parsed, null, 2) + '\n';
}

// YAML: Re-parse and re-stringify with consistent formatting
function formatYAML(content: string): string {
  const parsed = yaml.parse(content);
  return yaml.stringify(parsed, {
    indent: 2,
    lineWidth: 120,
    noRefs: true,
    sortKeys: false,
  });
}

// XML: Pretty-print with consistent indentation
function formatXML(content: string): string {
  const formatted = xmlFormat(content, {
    indentation: '  ',
    collapseContent: true,
    lineSeparator: '\n',
    whiteSpaceAtEndOfSelfclosing: true,
  });
  return formatted;
}

// CSV: Align columns (optional, can be toggled)
function formatCSV(content: string): string {
  // Parse and re-stringify with consistent quoting
  const parsed = Papa.parse(content, { header: false });
  return Papa.unparse(parsed.data, {
    delimiter: detectDelimiter(content),
    quotes: true,  // Quote all fields for consistency
  });
}
```

#### 2.4.4 Auto-Repair (JSON Focused)

```typescript
// lib/formats/repairDocument.ts

function repairDocument(format: FileFormat, content: string): { repaired: string; changes: string[] } {
  switch (format) {
    case 'json':
      return repairJSON(content);
    default:
      return { repaired: content, changes: [] };
  }
}

// JSON auto-repair handles:
// - Missing commas
// - Trailing commas
// - Single quotes instead of double
// - Unquoted keys
// - Comments (// and /* */)  → JSONC support
// - Truncated JSON (incomplete objects/arrays)
// - Extra closing brackets

function repairJSON(content: string): { repaired: string; changes: string[] } {
  const changes: string[] = [];
  
  // Use jsonrepair library (Phase 1.4.5)
  try {
    const repaired = jsonrepair(content, {
      verbose: true,
      // Track what was changed
      onError: (err) => {
        changes.push(err.message);
      },
    });
    
    return { repaired, changes };
  } catch (e) {
    throw new Error(`Could not repair JSON: ${e.message}`);
  }
}

// Show a diff-like summary of repairs:
// "Added missing comma at line 12"
// "Converted single quotes to double quotes at line 3"
// "Removed trailing comma at line 15"
// These show in a toast notification after repair
```

#### 2.4.5 Download & Save Functionality

```typescript
// lib/file/download.ts

function downloadFile(tab: FileTab): void {
  const blob = new Blob([tab.content], { type: getMimeType(tab.format) });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = tab.name;
  a.click();
  URL.revokeObjectURL(url);
}

function getMimeType(format: FileFormat): string {
  const mimeMap: Record<FileFormat, string> = {
    json: 'application/json',
    yaml: 'text/yaml',
    xml: 'application/xml',
    csv: 'text/csv',
    markdown: 'text/markdown',
  };
  return mimeMap[format];
}

// Also support "Copy formatted" — copies formatted version to clipboard:
function copyFormatted(format: FileFormat, content: string): Promise<void> {
  const formatted = formatDocument(format, content);
  return navigator.clipboard.writeText(formatted);
}
```

#### 2.4.6 Undo/Redo Management

```typescript
// Monaco has built-in undo/redo per model
// We just need to ensure:
// - Each tab has its own model (done in 2.1.4)
// - Undo history is preserved when switching tabs
// - Max undo stack: 500 operations (Monaco default)
// - Cmd+Z / Cmd+Shift+Z work natively

// Additional: Show undo/redo state in toolbar
// Undo button: disabled when no undo history
// Redo button: disabled when no redo history
// Can check via: editor.getModel()?.getAlternativeVersion()
```

#### 2.4.7 Success Criteria for Part 2.4

- [ ] Format button beautifies document with correct indentation per format
- [ ] Validate button triggers validation and shows results
- [ ] Read-only toggle works (icon changes, cursor changes, editing blocked)
- [ ] Read-only banner shows when enabled
- [ ] Auto-repair fixes common JSON errors (trailing commas, missing quotes)
- [ ] Download button saves file with correct extension and MIME type
- [ ] Copy formatted copies beautified version to clipboard
- [ ] Minify compresses JSON/XML to single line
- [ ] All toolbar buttons have keyboard shortcut displayed
- [ ] Undo/redo preserved per tab

---

### PART 2.5: Format-Specific Utilities

#### 2.5.1 Format Minification

```typescript
// lib/formats/minifyDocument.ts

function minifyDocument(format: FileFormat, content: string): string {
  switch (format) {
    case 'json':
      return JSON.stringify(JSON.parse(content));  // Single line JSON
    case 'xml':
      return minifyXML(content, {
        removeComments: true,
        collapseWhitespace: true,
        removeEmptyAttributes: true,
      });
    case 'yaml':
      // YAML minification isn't standard; convert to single-line JSON instead
      const parsed = yaml.parse(content);
      return JSON.stringify(parsed);
    case 'csv':
      return content;  // CSV is already compact
    case 'markdown':
      return content;  // MD minification would lose readability
  }
}
```

#### 2.5.2 JSON Path Query (Visual Highlighting)

```typescript
// lib/formats/jsonPath.ts
// Basic JSONPath evaluation with result highlighting
// Full visual querying comes in Phase 4; this sets up the foundation

import { JSONPath } from 'jsonpath-plus';

interface JSONPathResult {
  matches: unknown[];
  paths: string[];            // JSONPath expressions to matched nodes
  error: string | null;
}

function evaluateJSONPath(data: unknown, expression: string): JSONPathResult {
  try {
    const result = JSONPath({
      path: expression,
      json: data,
      resultType: 'all',
      wrap: true,
    });
    
    return {
      matches: result.map((r: { value: unknown }) => r.value),
      paths: result.map((r: { path: string }) => r.path),
      error: null,
    };
  } catch (e) {
    return {
      matches: [],
      paths: [],
      error: e.message,
    };
  }
}

// Usage: User types `$.store.books[*].title` in a search bar
// → Matches highlighted in editor + tree view (Phase 4)
```

#### 2.5.3 JSON to JSON Schema Generation

```typescript
// lib/formats/jsonSchema.ts
// Generate JSON Schema (draft 2020-12) from sample JSON data
// Useful for understanding data structure

function inferJSONSchema(data: unknown): object {
  const schema: Record<string, unknown> = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    type: 'object',
  };
  
  inferType(data, schema, '');
  return schema;
}

function inferType(value: unknown, target: Record<string, unknown>, path: string): void {
  if (value === null) {
    target.type = 'null';
  } else if (Array.isArray(value)) {
    target.type = 'array';
    if (value.length > 0) {
      target.items = {};
      inferType(value[0], target.items as Record<string, unknown>, `${path}[0]`);
    }
  } else if (typeof value === 'object') {
    target.type = 'object';
    target.properties = {};
    target.required = Object.keys(value as Record<string, unknown>);
    
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      const propTarget: Record<string, unknown> = {};
      inferType(val, propTarget, `${path}.${key}`);
      (target.properties as Record<string, unknown>)[key] = propTarget;
    }
  } else if (typeof value === 'string') {
    target.type = 'string';
    // Detect common string patterns
    if (/^\d{4}-\d{2}-\d{2}/.test(value)) target.format = 'date';
    if (/^https?:\/\//.test(value)) target.format = 'uri';
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) target.format = 'email';
  } else if (typeof value === 'number') {
    target.type = Number.isInteger(value) ? 'integer' : 'number';
  } else if (typeof value === 'boolean') {
    target.type = 'boolean';
  }
}

// Future: Show generated schema in a side panel
// User can copy it or use it for validation
```

#### 2.5.4 Markdown-Specific Utilities

```typescript
// lib/formats/markdown.ts (extended from Phase 1)

// 1. Generate Table of Contents from headings
function generateTOC(markdown: string): TOCItem[] {
  const toc: TOCItem[] = [];
  const headingRegex = /^(#{1,6})\s+(.+)$/gm;
  let match;
  
  while ((match = headingRegex.exec(markdown)) !== null) {
    const level = match[1].length;
    const text = match[2].trim();
    const slug = text.toLowerCase().replace(/[^\w]+/g, '-');
    
    toc.push({ level, text, slug });
  }
  
  return toc;
}

// 2. Count words, headings, code blocks
function analyzeMarkdown(markdown: string): MarkdownStats {
  return {
    wordCount: markdown.split(/\s+/).filter(Boolean).length,
    charCount: markdown.length,
    headingCount: (markdown.match(/^#{1,6}\s/gm) || []).length,
    codeBlockCount: (markdown.match(/```/g) || []).length / 2,
    linkCount: (markdown.match(/\[([^\]]+)\]\(([^)]+)\)/g) || []).length,
    imageCount: (markdown.match(/!\[([^\]]*)\]\(([^)]+)\)/g) || []).length,
    estimatedReadTime: Math.ceil(markdown.split(/\s+/).filter(Boolean).length / 200),
  };
}

// 3. Convert Markdown table to CSV
function mdTableToCSV(markdown: string): string | null {
  const tableRegex = /^\|(.+)\|$/gm;
  const rows: string[][] = [];
  let match;
  
  while ((match = tableRegex.exec(markdown)) !== null) {
    const cells = match[1].split('|').map(c => c.trim());
    // Skip separator rows (|---|---|)
    if (!cells.every(c => /^[-:]+$/.test(c))) {
      rows.push(cells);
    }
  }
  
  if (rows.length === 0) return null;
  
  const header = rows[0];
  const data = rows.slice(2);  // Skip separator row
  
  return [header.join(','), ...data.map(r => r.join(','))].join('\n');
}
```

#### 2.5.5 Format Conversion Detection

```typescript
// lib/formats/conversionMatrix.ts
// Lays groundwork for Phase 4 cross-format conversion
// Documents which conversions are lossless vs lossy

interface ConversionInfo {
  from: FileFormat;
  to: FileFormat;
  lossless: boolean;
  notes: string;
}

const conversionMatrix: ConversionInfo[] = [
  // JSON
  { from: 'json', to: 'yaml', lossless: false, notes: 'Lossy: JSON numbers >53 bits lose precision in YAML (YAML 1.2 uses JS Number). Infinity/NaN become null/strings. Keys are always strings in both — safe.' },
  { from: 'json', to: 'xml', lossless: false, notes: 'JSON → XML requires wrapping root element. Array handling is opinionated.' },
  { from: 'json', to: 'csv', lossless: false, notes: 'JSON → CSV works for arrays of flat objects. Nested JSON loses structure.' },
  { from: 'json', to: 'markdown', lossless: false, notes: 'JSON → Markdown creates a table representation.' },
  
  // YAML
  { from: 'yaml', to: 'json', lossless: true, notes: 'YAML → JSON is lossless except for anchors (resolved).' },
  { from: 'yaml', to: 'xml', lossless: false, notes: 'YAML → XML loses anchor references.' },
  { from: 'yaml', to: 'csv', lossless: false, notes: 'YAML → CSV for flat mappings only.' },
  { from: 'yaml', to: 'markdown', lossless: false, notes: 'YAML → Markdown table for flat data.' },
  
  // XML
  { from: 'xml', to: 'json', lossless: false, notes: 'XML → JSON loses attributes vs elements distinction. Uses "@attr" convention.' },
  { from: 'xml', to: 'yaml', lossless: false, notes: 'XML → YAML same limitations as XML → JSON.' },

  // CSV
  { from: 'csv', to: 'json', lossless: true, notes: 'CSV → JSON arrays of objects. Headers become keys.' },
  { from: 'csv', to: 'yaml', lossless: true, notes: 'CSV → YAML arrays of mappings.' },
  { from: 'csv', to: 'xml', lossless: false, notes: 'CSV → XML requires row element wrapping.' },
  { from: 'csv', to: 'markdown', lossless: true, notes: 'CSV → Markdown table. Clean conversion.' },

  // Markdown (table only)
  { from: 'markdown', to: 'csv', lossless: false, notes: 'MD table → CSV. Only table content, not full document.' },
  { from: 'markdown', to: 'json', lossless: false, notes: 'MD table → JSON arrays.' },
];

function canConvert(from: FileFormat, to: FileFormat): ConversionInfo | null {
  return conversionMatrix.find(c => c.from === from && c.to === to) || null;
}

#### 2.5.6 Programming Language Code Generation (JSON → TypeScript, Rust, etc.)

```typescript
// lib/formats/codegen.ts
// Generate TypeScript interfaces from JSON data
// Useful for developers consuming APIs

function generateTypeScriptInterface(json: string, name: string): string {
  const data = JSON.parse(json);
  return `// Generated from ${name}\n${generateInterface(data, name)}`;
}

function generateInterface(data: unknown, name: string, depth = 0): string {
  const indent = '  '.repeat(depth);
  let output = `interface ${name} {\n`;
  
  if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
    for (const [key, value] of Object.entries(data)) {
      const tsType = inferTSType(value, key, depth + 1);
      output += `${indent}  ${key.replace(/[^\\w]/g, '_')}: ${tsType};\n`;
    }
  }
  
  if (Array.isArray(data) && data.length > 0) {
    const itemType = inferTSType(data[0], 'item', depth + 1);
    output += `${indent}  items: ${itemType}[];\n`;
  }
  
  output += `${indent}}\n`;
  return output;
}

function inferTSType(value: unknown, name: string, depth: number): string {
  if (value === null) return 'null';
  if (typeof value === 'string') return 'string';
  if (typeof value === 'number') return Number.isInteger(value) ? 'number' : 'number';
  if (typeof value === 'boolean') return 'boolean';
  if (Array.isArray(value)) {
    if (value.length === 0) return 'unknown[]';
    return `${inferTSType(value[0], `${name}Item`, depth)}[]`;
  }
  if (typeof value === 'object') {
    // Generate inline interface
    return generateInterface(value, capitalize(name), depth).trim();
  }
  return 'unknown';
}

// Also support:
// - Go structs
// - Rust serde
// - Python typed dicts
// - JSON Schema
```

#### 2.5.7 Success Criteria for Part 2.5

- [ ] Format minification works for JSON (single line) and XML (compact)
- [ ] JSONPath evaluation returns correct paths (UI in Phase 4)
- [ ] JSON Schema generation produces valid draft 2020-12 schema
- [ ] Markdown TOC generation works for all heading levels
- [ ] Markdown stats (word count, read time) works
- [ ] MD table → CSV conversion works
- [ ] Conversion matrix documents all lossless/lossy conversions
- [ ] TypeScript interface generation produces valid TS from JSON
- [ ] Code generation handles nested objects and arrays
- [ ] Generated code is syntactically valid (can validate with Monaco)

---

## Phase 2 Summary — Deliverables Checklist

| Part | Deliverable | Status |
|------|-------------|--------|
| **2.1** | Monaco deep config, multi-model management, editor lifecycle, worker config, performance budget | ⬜ |
| **2.2** | Custom themes per format, CSV language registration, language features (folding, brackets, comments), bracket colorization | ⬜ |
| **2.3** | Error decoration system, squiggly CSS, real-time validation (debounced), format-specific validators (JSON Schema, YAML indent, XML tags, CSV columns), error panel | ⬜ |
| **2.4** | EditorToolbar (format, validate, read-only toggle), read-only mode behavior, format-specific formatting, JSON auto-repair, download/save, undo/redo | ⬜ |
| **2.5** | Minification, JSONPath evaluation foundation, JSON Schema generation, Markdown utilities (TOC, stats, table→CSV), conversion matrix, code generation (TS interfaces) | ⬜ |

### End-to-End User Flow (Phase 2)

```
1. User opens data.json — syntax highlighting shows keys in indigo, strings in green, numbers in cyan
2. User edits a line and adds a trailing comma — red squiggly underline appears instantly
3. User hovers over squiggly — tooltip: \"Expected ',' or '}' at position 847\"
4. Glyph margin shows red '!' icon — clicking it navigates to error line
5. User presses Cmd+⇧F — document formats with 2-space indentation
6. Status bar shows: \"1 error, 0 warnings\" — clicking opens error panel
7. User toggles Read-Only mode — lock icon changes, editing blocked, banner appears
8. User opens config.yaml — YAML highlighting works (keys indigo, anchors purple)
9. User edits indentation — yellow squiggly warns: \"Mixed indentation detected\"
10. User presses Cmd+⇧V — validation runs and clears squiggly after fix
11. User clicks Format → Auto-Repair — JSON with trailing commas is repaired with change summary
```

---

## Phase 1-2 Dependency Map

```
Phase 1 (Foundation)
├── 1.1: Project scaffold + Zustand stores
├── 1.2: CSS variables + ThemeProvider + fonts + Monaco theme
├── 1.3: App shell + EmptyState + SplitPane + TabBar + StatusBar
├── 1.4: File loading + format detection + parse pipeline
└── 1.5: Command palette + keyboard shortcuts
        │
        ▼
Phase 2 (Code Editor)
├── 2.1: MonacoWrapper + multi-model management (depends on 1.1, 1.2, 1.3)
├── 2.2: Syntax highlighting + language config (depends on 2.1, 1.2)
├── 2.3: Inline validation + error decorations (depends on 2.1, 2.2, 1.4)
├── 2.4: Editor toolbar + read-only + formatting (depends on 2.1, 2.3)
└── 2.5: Format utilities + codegen (depends on 1.4)
        │
        ▼
Phase 3 (Structured Views) — Next
├── 3.1: JSON/YAML/XML Tree View (depends on 2.1, 2.3)
├── 3.2: CSV/JSON Table View (depends on 2.1, 1.4)
├── 3.3: Markdown Live Preview (depends on 2.1)
├── 3.4: View Switcher System (depends on 3.1, 3.2, 3.3)
└── 3.5: Path Copy + Search across views
```

---

## Phase 3: Structured Views (Tree, Table, Preview, Switcher, Search)

**Goal:** Transform raw code into interactive structured views — tree view for JSON/YAML/XML, data table for CSV/JSON arrays, rendered preview for Markdown — with a unified view switcher and cross-view search/copy.

**Key user outcomes:**
1. View any JSON/YAML/XML file as an expandable/collapsible tree with type-aware icons
2. Browse CSV and JSON arrays as a sortable, filterable, virtual-scrolled table
3. See Markdown rendered as formatted preview with live TOC
4. Switch between code/structured/preview views with animated transitions
5. Search across all views with unified UX; copy path in multiple notations

**Duration estimate:** 3-4 weeks (single full-stack developer or small team)
**Depends on:** Phase 1 (shell, file loading, format detection), Phase 2 (MonacoWrapper, validation, editor store)

---

### PART 3.1: JSON/YAML/XML Tree View

#### 3.1.1 Tree View Architecture

The tree view converts parsed JSON/YAML/XML into a recursive virtual-scrolled tree. It must handle deeply nested structures (100+ levels), large arrays (100K+ items), and various value types without freezing the UI.

```typescript
// components/tree/TreeView.tsx
interface TreeViewProps {
  data: unknown;                  // Parsed JSON/YAML/XML object
  format: FileFormat;
  rootPath: string;               // "$" for JSONPath, "/" for XPath
  defaultExpandedDepth: number;   // 0 = collapsed, 1 = top-level only, -1 = expand all
  selectedPath: string | null;
  onPathSelect: (path: string) => void;
  onPathCopy: (path: string, notation: PathNotation) => void;
  searchQuery: string;
  searchResults: SearchResult[];
  activeSearchIndex: number;
}

// Key architectural decisions:
// - Virtual scrolling via TanStack Virtual (only render visible nodes)
// - Recursive data → flat node array transformation (for virtualization)
// - Lazy child computation: children are expanded on demand, not pre-computed
// - Memoized tree node component to avoid re-render of unchanged branches
// - Format-agnostic tree adapter: normalizes JSON, YAML, XML into uniform TreeNode[]
```

```typescript
// lib/tree/treeAdapter.ts
// Normalizes different formats into a uniform tree structure

interface TreeNode {
  id: string;                     // Unique path-based ID (e.g., "$.store.books[0].title")
  label: string;                  // Display name (key name or array index)
  value: string;                  // Stringified value (truncated for large values)
  type: TreeNodeType;             // 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null'
  depth: number;
  path: string;                   // Full JSONPath / XPath
  children: TreeNode[] | null;    // null = not yet loaded, [] = no children
  childCount: number;             // Total children (for rendering count badge)
  isExpanded: boolean;
  isLoading: boolean;             // True while lazy-loading children
}

type TreeNodeType = 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null';

type PathNotation = 'dot' | 'bracket' | 'jsonpath' | 'xpath';

function buildTree(data: unknown, format: FileFormat, rootPath: string): TreeNode {
  // Delegates to format-specific builder, returns normalized TreeNode
  const builder = getTreeBuilder(format);
  return builder(data, rootPath, 0);
}

function getTreeBuilder(format: FileFormat): TreeBuilder {
  switch (format) {
    case 'json': return buildJSONTree;
    case 'yaml': return buildYAMLTree;   // Uses parsed JS object (same as JSON path)
    case 'xml':  return buildXMLTree;    // XPath-based, handles attributes with @ prefix
    default:     return buildJSONTree;   // Fallback
  }
}
```

#### 3.1.2 Virtual Scrolling Implementation

Nested JSON files can be enormous (100K+ nodes). React rendering that many DOM nodes is impossible. TanStack Virtual solves this.

```typescript
// components/tree/VirtualTreeView.tsx
import { useVirtualizer } from '@tanstack/react-virtual';

function VirtualTreeView({ data, format, ...props }: TreeViewProps) {
  const [flatNodes, setFlatNodes] = useState<FlatNode[]>([]);
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set());
  const parentRef = useRef<HTMLDivElement>(null);
  
  // Flatten tree to array for virtualization
  // Only includes visible nodes (expanded ancestors)
  const visibleNodes = useMemo(() => {
    return flattenTree(data, expandedPaths, format);
  }, [data, expandedPaths, format]);
  
  const virtualizer = useVirtualizer({
    count: visibleNodes.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 32,       // Fixed row height for performance
    overscan: 20,                  // Render 20 extra rows above/below viewport
  });
  
  const toggleExpand = (path: string) => {
    setExpandedPaths(prev => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };
  
  return (
    <div ref={parentRef} className="h-full overflow-auto">
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          position: 'relative',
        }}
      >
        {virtualizer.getVirtualItems().map((virtualItem) => {
          const node = visibleNodes[virtualItem.index];
          return (
            <TreeRow
              key={node.id}
              node={node}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: `${virtualItem.size}px`,
                transform: `translateY(${virtualItem.start}px)`,
              }}
              onToggle={toggleExpand}
              onSelect={props.onPathSelect}
              onCopy={props.onPathCopy}
              searchQuery={props.searchQuery}
              isSelected={props.selectedPath === node.path}
              isSearchMatch={props.searchResults.some(r => r.path === node.path)}
            />
          );
        })}
      </div>
    </div>
  );
}
```

**Performance budget:**
- 100K nodes: initial render < 500ms, expand/collapse < 50ms
- 500K nodes: initial render < 2s (with worker-based flattening)
- Scroll: 60fps at any size
- Memory: flat array of visible nodes only, never the full exploded tree

#### 3.1.3 Type-Aware Rendering

Each TreeNode renders with visual cues about its type — critical for developers scanning data.

```typescript
// components/tree/TreeRow.tsx
function TreeRow({ node, style, onToggle, onSelect, onCopy }: TreeRowProps) {
  const indent = node.depth * 20; // 20px per level
  
  return (
    <div style={style} className="group flex items-center hover:bg-muted/40 cursor-pointer">
      {/* Expand/collapse chevron */}
      <button
        onClick={() => onToggle(node.path)}
        className="w-5 h-5 flex items-center justify-center shrink-0"
        style={{ marginLeft: `${indent}px` }}
      >
        {(node.type === 'object' || node.type === 'array') && (
          <ChevronRight
            className={`w-3.5 h-3.5 text-muted-foreground transition-transform duration-150
              ${node.isExpanded ? 'rotate-90' : ''}`}
          />
        )}
      </button>
      
      {/* Type icon */}
      <TypeIcon type={node.type} className="w-4 h-4 mx-1 shrink-0" />
      
      {/* Key label */}
      <span className="text-sm font-mono text-foreground truncate">
        {node.label}
        <span className="text-muted-foreground">:</span>
      </span>
      
      {/* Value preview (truncated) */}
      <span className="text-sm font-mono text-value truncate ml-1">
        {formatValue(node.value, node.type)}
      </span>
      
      {/* Child count badge */}
      {node.childCount > 0 && !node.isExpanded && (
        <span className="ml-2 text-xs text-muted-foreground bg-muted rounded px-1.5 py-0.5">
          {node.childCount}
        </span>
      )}
      
      {/* Actions on hover */}
      <div className="ml-auto hidden group-hover:flex items-center gap-1 pr-2">
        <button
          onClick={() => onCopy(node.path, 'jsonpath')}
          className="p-1 hover:bg-accent rounded text-xs text-muted-foreground"
          title="Copy JSONPath"
        >
          <Copy className="w-3 h-3" />
        </button>
        <button
          onClick={() => onCopy(node.path, 'dot')}
          className="p-1 hover:bg-accent rounded text-xs text-muted-foreground"
          title="Copy dot notation"
        >
          <DotNotation className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}
```

**Value formatting rules by type:**

| Type | Display | Truncation |
|------|---------|------------|
| `string` | `"hello world"` (quoted, green) | >200 chars: `"hello wor…"` + tooltip |
| `number` | `42` or `3.14` (cyan, monospace) | Full precision always |
| `boolean` | `true` / `false` (amber) | N/A |
| `null` | `null` (gray, italic) | N/A |
| `object` | `{…} 12 keys` (count badge) | N/A |
| `array` | `[…] 42 items` (count badge) | N/A |

#### 3.1.4 Tree Search & Filtering

```typescript
// lib/tree/treeSearch.ts
interface SearchOptions {
  query: string;
  matchCase: boolean;
  matchKeys: boolean;
  matchValues: boolean;
  matchTypes: boolean;
}

interface SearchResult {
  path: string;
  label: string;
  matchField: 'key' | 'value' | 'type';
  matchText: string;
  context: string;               // Sibling context for preview
}

function searchTree(
  root: TreeNode,
  options: SearchOptions
): SearchResult[] {
  const results: SearchResult[] = [];
  const normalize = (s: string) => options.matchCase ? s : s.toLowerCase();
  const query = normalize(options.query);
  
  function walk(node: TreeNode, path: string) {
    if (options.matchKeys && normalize(node.label).includes(query)) {
      results.push({ path, label: node.label, matchField: 'key', matchText: node.label, context: '' });
    }
    if (options.matchValues && normalize(node.value).includes(query)) {
      results.push({ path, label: node.label, matchField: 'value', matchText: node.value, context: '' });
    }
    if (options.matchTypes && normalize(node.type).includes(query)) {
      results.push({ path, label: node.label, matchField: 'type', matchText: node.type, context: '' });
    }
    
    if (node.children && node.isExpanded) {
      for (const child of node.children) {
        walk(child, `${path}.${child.label}`);
      }
    }
  }
  
  walk(root, root.path);
  return results;
}
```

**Search UX:**
- Results are highlighted in the tree with an amber background
- Arrow keys navigate through matches
- Match count shown in search bar: "12 of 47 matches"
- "Expand all matches" button auto-expands parent paths
- Results also shown in a docked search results panel (see 3.5)

#### 3.1.5 XML-Specific Tree Handling

XML has attributes (`@attr`), text nodes, and mixed content — all absent in JSON/YAML. The tree adapter handles these.

```typescript
// lib/tree/xmlTreeAdapter.ts
function buildXMLTree(xmlDoc: Document, rootPath: string): TreeNode {
  function walk(node: Node, path: string, depth: number): TreeNode | null {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent?.trim();
      if (!text) return null;  // Skip whitespace-only text nodes
      return {
        id: path,
        label: '#text',
        value: text,
        type: 'string',
        depth,
        path,
        children: [],
        childCount: 0,
        isExpanded: false,
        isLoading: false,
      };
    }
    
    if (node.nodeType === Node.ELEMENT_NODE) {
      const element = node as Element;
      const elementPath = `${path}/${element.tagName}`;
      
      // Attributes become children with @ prefix
      const attributeNodes: TreeNode[] = [];
      for (const attr of element.attributes) {
        attributeNodes.push({
          id: `${elementPath}/@${attr.name}`,
          label: `@${attr.name}`,
          value: attr.value,
          type: 'string',
          depth: depth + 1,
          path: `${elementPath}/@${attr.name}`,
          children: [],
          childCount: 0,
          isExpanded: false,
          isLoading: false,
        });
      }
      
      // Child elements
      const childNodes: TreeNode[] = [];
      for (const child of element.childNodes) {
        const result = walk(child, elementPath, depth + 1);
        if (result) childNodes.push(result);
      }
      
      const children = [...attributeNodes, ...childNodes];
      
      return {
        id: elementPath,
        label: element.tagName,
        value: '',
        type: children.length > 0 ? 'object' : 'string',
        depth,
        path: elementPath,
        children,
        childCount: children.length,
        isExpanded: depth < 2,     // Auto-expand first 2 levels
        isLoading: false,
      };
    }
    
    return null;
  }
  
  return walk(xmlDoc.documentElement, rootPath, 0) || {
    id: rootPath, label: 'root', value: '', type: 'object', depth: 0,
    path: rootPath, children: [], childCount: 0,
    isExpanded: true, isLoading: false,
  };
}
```

#### 3.1.6 Success Criteria for Part 3.1

- [ ] Tree renders JSON, YAML, and XML with correct nesting
- [ ] Virtual scrolling maintains 60fps at 100K nodes
- [ ] Expand/collapse animations are smooth (150ms)
- [ ] Type-aware icons show correct type for every value
- [ ] Value truncation works at 200 chars with full-value tooltip
- [ ] XML attributes shown with `@` prefix
- [ ] XML text nodes shown as `#text` children
- [ ] Tree search finds keys, values, and types correctly
- [ ] Expand/collapse preserves search state
- [ ] Copy path works for dot, bracket, JSONPath, and XPath notations
- [ ] Child count badges display correctly on collapsed nodes
- [ ] Keyboard navigation (up/down arrows) works in tree
- [ ] Tree handles empty objects `{}` and empty arrays `[]` gracefully
- [ ] Tree handles circular references (with max depth guard at 100)

---

### PART 3.2: CSV/JSON Array Table View

#### 3.2.1 Table Architecture

Tabular data (CSV files, JSON arrays of objects) needs a full data-grid experience: sorting, filtering, resizing, and virtual scrolling for millions of rows.

```typescript
// components/table/DataTable.tsx
interface DataTableProps {
  data: Record<string, unknown>[];  // Array of row objects
  columns: ColumnDef[];
  format: FileFormat;
  pageSize: number;
  virtualize: boolean;              // Auto-enable for > 1000 rows
  onCellClick: (row: number, col: string) => void;
  onCellCopy: (value: string) => void;
  onRowCopy: (row: Record<string, unknown>) => void;
}

interface ColumnDef {
  id: string;
  header: string;
  dataType: InferDataType;  // 'string' | 'number' | 'boolean' | 'date' | 'unknown'
  width: number;
  minWidth: number;
  maxWidth: number;
  sortable: boolean;
  filterable: boolean;
  pinned: 'left' | 'right' | false;
  align: 'left' | 'right' | 'center';
}
```

**Tech stack:** TanStack Table (headless) + TanStack Virtual (rows) + custom CSS grid headers.

```typescript
// hooks/useDataTable.ts
function useDataTable<T extends Record<string, unknown>>(options: {
  data: T[];
  columns: ColumnDef[];
  enableSorting: boolean;
  enableFiltering: boolean;
  enableResizing: boolean;
  enablePinning: boolean;
  virtualizerOptions: { count: number; estimateSize: () => number; overscan: number };
}) {
  const table = useReactTable({
    data: options.data,
    columns: mapToTanStackColumns(options.columns),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: options.enableSorting ? getSortedRowModel() : undefined,
    getFilteredRowModel: options.enableFiltering ? getFilteredRowModel() : undefined,
    enableColumnResizing: options.enableResizing,
    columnResizeMode: 'onChange',
    enableColumnPinning: options.enablePinning,
    initialState: {
      columnPinning: { left: [] },  // No pin by default
    },
  });
  
  const { rows } = table.getRowModel();
  
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 36,       // Fixed row height
    overscan: 20,
  });
  
  return { table, virtualizer, rows };
}
```

#### 3.2.2 Column Auto-Detection & Typing

CSV files arrive untyped (all strings). JSON arrays have typed values but column set varies per row. Auto-detection is critical.

```typescript
// lib/table/columnDetector.ts
function detectColumns(data: Record<string, unknown>[]): ColumnDef[] {
  if (data.length === 0) return [];
  
  // Union all keys across rows (handle sparse rows)
  const allKeys = new Set<string>();
  for (const row of data) {
    for (const key of Object.keys(row)) {
      allKeys.add(key);
    }
  }
  
  return Array.from(allKeys).map(key => {
    // Sample first 100 non-null values to infer type
    const values = data
      .map(row => row[key])
      .filter(v => v !== null && v !== undefined)
      .slice(0, 100);
    
    const inferredType = inferType(values);
    
    return {
      id: key,
      header: key,
      dataType: inferredType,
      width: getDefaultWidth(key, inferredType),
      minWidth: 60,
      maxWidth: 600,
      sortable: true,
      filterable: true,
      pinned: false,
      align: inferredType === 'number' ? 'right' : 'left',
    };
  });
}

function inferType(values: unknown[]): InferDataType {
  if (values.length === 0) return 'unknown';
  
  const nonNullValues = values.filter(v => v !== null);
  
  // Check for dates first (ISO strings, common date formats)
  const dateMatch = nonNullValues.every(v => {
    if (typeof v !== 'string') return false;
    return /^\d{4}-\d{2}-\d{2}/.test(v) || !isNaN(Date.parse(v));
  });
  if (dateMatch && nonNullValues.length > 0) return 'date';
  
  // Check for numbers
  const numValues = nonNullValues.map(v => Number(v));
  const allNumeric = numValues.every(n => !isNaN(n));
  if (allNumeric && nonNullValues.length > 0) return 'number';
  
  // Check for booleans
  const boolValues = nonNullValues.map(v => String(v).toLowerCase());
  const allBool = boolValues.every(v => v === 'true' || v === 'false' || v === '1' || v === '0');
  if (allBool && nonNullValues.length > 0) return 'boolean';
  
  return 'string';
}

function getDefaultWidth(key: string, type: InferDataType): number {
  if (type === 'number') return 120;
  if (type === 'boolean') return 80;
  if (type === 'date') return 180;
  // Estimate from key name length
  return Math.max(100, Math.min(key.length * 10, 300));
}
```

#### 3.2.3 Sorting, Filtering & Resizing

```typescript
// components/table/TableHeader.tsx
function TableHeader({ column }: { column: Column<unknown> }) {
  const sortDirection = column.getIsSorted();
  
  return (
    <div className="flex items-center gap-1 px-3 py-2 text-xs font-medium text-muted-foreground">
      <span className="truncate">{column.columnDef.header as string}</span>
      
      {column.getCanSort() && (
        <button
          onClick={() => column.toggleSorting()}
          className="flex items-center"
        >
          {sortDirection === 'asc' && <ArrowUp className="w-3 h-3" />}
          {sortDirection === 'desc' && <ArrowDown className="w-3 h-3" />}
          {!sortDirection && <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-50" />}
        </button>
      )}
      
      {column.getCanFilter() && (
        <TableFilter column={column} />
      )}
      
      {/* Resize handle */}
      <div
        onMouseDown={column.getResizeHandler()}
        className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-accent"
      />
    </div>
  );
}

// Filter types:
// - Text: contains / starts with / ends with / exact match
// - Number: = / > / >= / < / <= / between
// - Date: before / after / between
// - Boolean: true / false / all
// - Global search: filters all visible columns simultaneously
```

#### 3.2.4 Row Selection & Actions

```typescript
// components/table/TableRow.tsx
function TableRow({ row, virtualizer }: TableRowProps) {
  // Multi-select with Shift+Click, Ctrl+Click
  // Selected rows highlighted with accent color
  // Copy selected rows as JSON, CSV, or TSV
  
  return (
    <div
      className={`flex ${
        row.getIsSelected() ? 'bg-accent/30' : 'hover:bg-muted/30'
      }`}
      style={{ display: 'flex' }}
    >
      {/* Selection checkbox */}
      <div className="flex items-center px-2">
        <input
          type="checkbox"
          checked={row.getIsSelected()}
          onChange={row.getToggleSelectedHandler()}
          className="w-3.5 h-3.5"
        />
      </div>
      
      {/* Row number */}
      <div className="flex items-center px-2 text-xs text-muted-foreground w-12 shrink-0">
        {row.index + 1}
      </div>
      
      {/* Cells */}
      {row.getVisibleCells().map(cell => (
        <div
          key={cell.id}
          className="px-3 py-1.5 text-sm truncate border-r border-border/50"
          style={{ width: cell.column.getSize() }}
          onClick={() => handleCellClick(cell)}
        >
          <CellRenderer cell={cell} />
        </div>
      ))}
    </div>
  );
}

function CellRenderer({ cell }: { cell: Cell<unknown, unknown> }) {
  const value = cell.getValue();
  const type = (cell.column.columnDef as ColumnDef).dataType;
  
  switch (type) {
    case 'number':
      return <span className="text-right font-mono text-cyan-600 dark:text-cyan-400">{String(value)}</span>;
    case 'boolean':
      return <BooleanBadge value={Boolean(value)} />;
    case 'date':
      return <span className="text-muted-foreground">{formatDate(String(value))}</span>;
    case 'string':
    default:
      return <span className="text-foreground">{String(value)}</span>;
  }
}
```

#### 3.2.5 Large Dataset Handling

| Technique | Trigger | Behavior |
|-----------|---------|----------|
| Virtual scrolling | Auto-enable > 1,000 rows | Only render visible rows (overscan 20) |
| Column virtualization | Auto-enable > 50 columns | Only render visible columns |
| Progressive loading | Files > 500K cells | Show first 10K rows, "Load more" button |
| Web worker parsing | Files > 10MB | Parse CSV in worker, stream rows to table |
| Pagination | User chooses | Page size: 25 / 50 / 100 / 500 / All |
| Memory warning | > 1M rows parsed | "Showing 1M rows. Filter to improve performance." |

```typescript
// lib/table/largeDataset.ts
function determineTableStrategy(rowCount: number, colCount: number): TableStrategy {
  const cellCount = rowCount * colCount;
  
  if (cellCount < 10_000) {
    return { virtualize: false, paginate: false, worker: false };
  }
  if (cellCount < 500_000) {
    return { virtualize: true, paginate: false, worker: false };
  }
  if (cellCount < 10_000_000) {
    return { virtualize: true, paginate: true, worker: true };
  }
  return { virtualize: true, paginate: true, worker: true, warn: true };
}
```

#### 3.2.6 Success Criteria for Part 3.2

- [ ] CSV files display as sortable, filterable data table
- [ ] JSON arrays of objects display as data table
- [ ] Column types are auto-detected (string, number, boolean, date)
- [ ] Sorting works with multi-column (Shift+Click) support
- [ ] Column resizing works smoothly without layout shift
- [ ] Column filtering works per type (text contains, number range, date before/after)
- [ ] Global search filters all columns simultaneously
- [ ] Row selection works (single, range, multi)
- [ ] Selected rows can be copied as JSON, CSV, or TSV
- [ ] Virtual scrolling maintains 60fps at 100K rows
- [ ] Pagination works with configurable page sizes
- [ ] Column pinning (freeze left columns on horizontal scroll)
- [ ] Cell click copies value, row click copies row JSON
- [ ] Table handles nested JSON objects in cells (shows "{…}" with expandable popover)
- [ ] Table works with 1,000 columns (horizontal virtual scrolling)
- [ ] Empty CSV shows "No data" message with import help

---

### PART 3.3: Markdown Live Preview

#### 3.3.1 Preview Engine Architecture

Markdown files need a WYSIWYG-like rendered preview alongside (or replacing) the code editor. The preview must handle GitHub Flavored Markdown (GFM), syntax-highlighted code blocks, and auto-generated table of contents.

```typescript
// components/markdown/MarkdownPreview.tsx
interface MarkdownPreviewProps {
  content: string;
  scrollSync: boolean;           // Sync scroll position with editor
  showTOC: boolean;
  tocPosition: 'left' | 'right' | 'overlay';
  fontSize: number;
  lineHeight: number;
}

// Dependencies:
// - react-markdown: Core markdown → React rendering
// - remark-gfm: GitHub Flavored Markdown (tables, strikethrough, task lists)
// - remark-math: LaTeX math support ($\KaTeX$)
// - rehype-highlight / rehype-prism-plus: Syntax highlighting in code blocks
// - rehype-raw: Allow raw HTML in markdown
// - rehype-sanitize: Sanitize HTML (security, only allow safe tags)
// - DOMPurify: Additional sanitization layer for raw HTML blocks (belt-and-suspenders)
// - CSP: Content-Security-Policy blocks inline event handlers and script execution
// - Security model: rehype-sanitize strips dangerous tags/attributes.
//   DOMPurify as second layer strips any XSS vectors that slip through.
//   CSP provides a third layer of defense (no inline scripts allowed).
// - react-syntax-highlighter: Alternative to rehype-highlight for lighter builds
```

```typescript
// components/markdown/MarkdownPreview.tsx (rendering)
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';

// Custom sanitization schema (allow safe HTML subset)
const sanitizeSchema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames || []), 'details', 'summary'],
};

function MarkdownPreview({ content, showTOC, fontSize, lineHeight }: MarkdownPreviewProps) {
  const toc = useMemo(() => generateTOC(content), [content]);
  
  return (
    <div className="flex h-full">
      {showTOC && toc.length > 0 && (
        <TOCSidebar toc={toc} className="w-56 shrink-0 border-r border-border" />
      )}
      
      <div className="flex-1 overflow-auto p-6">
        <div
          className="prose prose-sm dark:prose-invert max-w-none"
          style={{ fontSize: `${fontSize}px`, lineHeight }}
        >
          <ReactMarkdown
            remarkPlugins={[remarkGfm, remarkMath]}
            rehypePlugins={[
              [rehypeKatex, { output: 'mathml' }],
              [rehypeRaw, { passThrough: ['math'] }],
              [rehypeSanitize, sanitizeSchema],
            ]}
            components={{
              code({ node, className, children, ...props }) {
                const match = /language-(\w+)/.exec(className || '');
                const isInline = !match && !props;
                
                if (isInline) {
                  return (
                    <code className="bg-muted px-1.5 py-0.5 rounded text-sm font-mono" {...props}>
                      {children}
                    </code>
                  );
                }
                
                return (
                  <SyntaxHighlightedCode
                    language={match ? match[1] : 'text'}
                    code={String(children).replace(/\n$/, '')}
                  />
                );
              },
              table({ children }) {
                return (
                  <div className="overflow-auto my-4 border border-border rounded-lg">
                    <table className="min-w-full divide-y divide-border">
                      {children}
                    </table>
                  </div>
                );
              },
              img({ src, alt }) {
                return (
                  <img
                    src={src}
                    alt={alt}
                    className="rounded-lg border border-border max-w-full"
                    loading="lazy"
                  />
                );
              },
            }}
          >
            {content}
          </ReactMarkdown>
        </div>
      </div>
    </div>
  );
}
```

#### 3.3.2 Table of Contents Generation

```typescript
// lib/markdown/toc.ts
interface TOCEntry {
  id: string;
  text: string;
  level: number;       // 1-6
  children: TOCEntry[];
}

function generateTOC(markdown: string): TOCEntry[] {
  const headingRegex = /^(#{1,6})\s+(.+)$/gm;
  const entries: TOCEntry[] = [];
  const stack: TOCEntry[] = [];
  let match;
  
  while ((match = headingRegex.exec(markdown)) !== null) {
    const level = match[1].length;
    const text = match[2].trim();
    const id = text
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-');
    
    const entry: TOCEntry = { id, text, level, children: [] };
    
    // Build hierarchy by popping stack
    while (stack.length > 0 && stack[stack.length - 1].level >= level) {
      stack.pop();
    }
    
    if (stack.length > 0) {
      stack[stack.length - 1].children.push(entry);
    } else {
      entries.push(entry);
    }
    
    stack.push(entry);
  }
  
  return entries;
}
```

**TOC sidebar features:**
- Active heading highlighted on scroll (IntersectionObserver)
- Click to scroll heading into view (smooth scroll)
- Collapse/expand sub-headings
- Heading level shown with indentation (H1 flush, H2 indented, etc.)
- Responsive: collapses to floating button on narrow screens

#### 3.3.3 Scroll Sync (Code Editor ↔ Preview)

When showing split view (editor + preview), scrolling one pane should move the other to the corresponding section.

```typescript
// hooks/useScrollSync.ts
function useScrollSync(
  sourceRef: RefObject<HTMLDivElement>,
  targetRef: RefObject<HTMLDivElement>,
  enabled: boolean
) {
  // Map heading positions between source and target
  // When source scrolls, find nearest heading and scroll target to match
  
  useEffect(() => {
    if (!enabled || !sourceRef.current || !targetRef.current) return;
    
    const source = sourceRef.current;
    const target = targetRef.current;
    
    const onScroll = throttle(() => {
      // Get all headings in source and target
      const sourceHeadings = source.querySelectorAll('h1, h2, h3, h4, h5, h6');
      const targetHeadings = target.querySelectorAll('h1, h2, h3, h4, h5, h6');
      
      // Find which heading is closest to top of source viewport
      const scrollTop = source.scrollTop;
      let activeIndex = 0;
      
      for (let i = 0; i < sourceHeadings.length; i++) {
        const headingTop = (sourceHeadings[i] as HTMLElement).offsetTop;
        if (headingTop < scrollTop + 100) {
          activeIndex = i;
        }
      }
      
      // Scroll target to match
      if (targetHeadings[activeIndex]) {
        target.scrollTo({
          top: (targetHeadings[activeIndex] as HTMLElement).offsetTop - 20,
          behavior: 'instant',
        });
      }
    }, 100);
    
    source.addEventListener('scroll', onScroll);
    return () => source.removeEventListener('scroll', onScroll);
  }, [enabled]);
}
```

#### 3.3.4 Preview Themes & Customization

Markdown preview styling must match the app design system, not generic browser defaults.

```css
/* styles/markdown-preview.css */
.markdown-preview {
  /* Typography */
  --md-heading-color: var(--color-foreground);
  --md-body-color: var(--color-muted-foreground);
  --md-code-bg: var(--color-muted);
  --md-code-text: var(--color-foreground);
  --md-blockquote-border: var(--color-accent);
  --md-blockquote-bg: var(--color-muted)/50;
  --md-table-border: var(--color-border);
  --md-table-header-bg: var(--color-muted);
  --md-link-color: var(--color-primary);
  --md-hr-color: var(--color-border);
}

.markdown-preview h1 { font-size: 1.75rem; font-weight: 700; margin-top: 2rem; margin-bottom: 0.5rem; }
.markdown-preview h2 { font-size: 1.4rem; font-weight: 600; margin-top: 1.75rem; margin-bottom: 0.5rem; border-bottom: 1px solid var(--md-hr-color); padding-bottom: 0.25rem; }
.markdown-preview h3 { font-size: 1.15rem; font-weight: 600; margin-top: 1.5rem; margin-bottom: 0.25rem; }
.markdown-preview p { line-height: 1.75; margin-bottom: 1rem; }
.markdown-preview blockquote {
  border-left: 3px solid var(--md-blockquote-border);
  background: var(--md-blockquote-bg);
  padding: 0.5rem 1rem;
  margin: 1rem 0;
  border-radius: 0 0.375rem 0.375rem 0;
}
.markdown-preview code {
  background: var(--md-code-bg);
  padding: 0.15rem 0.4rem;
  border-radius: 0.25rem;
  font-size: 0.85em;
  font-family: 'JetBrains Mono', monospace;
}
.markdown-preview pre {
  background: var(--md-code-bg);
  padding: 1rem;
  border-radius: 0.5rem;
  overflow-x: auto;
  border: 1px solid var(--md-table-border);
  margin: 1rem 0;
}
.markdown-preview pre code {
  background: none;
  padding: 0;
  font-size: 0.8rem;
  line-height: 1.6;
}
.markdown-preview table { width: 100%; border-collapse: collapse; }
.markdown-preview th { background: var(--md-table-header-bg); font-weight: 600; }
.markdown-preview th, .markdown-preview td { padding: 0.5rem 0.75rem; border: 1px solid var(--md-table-border); text-align: left; }
.markdown-preview a { color: var(--md-link-color); text-decoration: underline; text-underline-offset: 2px; }
.markdown-preview a:hover { opacity: 0.8; }
.markdown-preview hr { border: none; border-top: 1px solid var(--md-hr-color); margin: 2rem 0; }
.markdown-preview ul, .markdown-preview ol { padding-left: 1.5rem; margin-bottom: 1rem; }
.markdown-preview li { margin-bottom: 0.25rem; }
.markdown-preview img { max-width: 100%; border-radius: 0.5rem; margin: 1rem 0; }
.markdown-preview .task-list-item { list-style: none; margin-left: -1.5rem; }
.markdown-preview .task-list-item input[type="checkbox"] { margin-right: 0.5rem; }
```

#### 3.3.5 Performance & Security Considerations

| Concern | Mitigation |
|---------|------------|
| XSS via raw HTML | `rehype-sanitize` strips dangerous tags/attributes |
| Image bomb (huge remote images) | `loading="lazy"` + max-width + aspect-ratio |
| Infinite recursion in links | Max render depth = 20, abort beyond |
| Large markdown files (10MB+) | Stream render via chunked markdown parsing |
| Too many code blocks | Lazy-load syntax highlighter per block on scroll |
| Math rendering performance | KaTeX (fast) vs MathJax (slow) — choose KaTeX |
| Memory from DOM nodes | Virtual scrolling for TOC, limit rendered headings |

#### 3.3.6 Success Criteria for Part 3.3

- [ ] Markdown renders with GFM extensions (tables, strikethrough, task lists)
- [ ] Code blocks have syntax highlighting matching the app theme
- [ ] Inline code renders with muted background
- [ ] TOC generates correctly from all heading levels
- [ ] TOC sidebar highlights active heading on scroll
- [ ] Scroll sync works between editor and preview (split view)
- [ ] Images render with lazy loading and proper sizing
- [ ] Raw HTML is safely sanitized (no XSS)
- [ ] LaTeX math renders via KaTeX
- [ ] Dark mode / light mode preview matches app theme
- [ ] Responsive: preview column collapses to full-width on mobile
- [ ] Task list checkboxes are interactive (toggle checked state)
- [ ] Footnotes render correctly
- [ ] Table of contents is keyboard-navigable
- [ ] Preview handles 10MB+ markdown files without crashing
- [ ] Emoji shortcodes render (`:smile:` → 😄) via `remark-emoji`

---

### PART 3.4: View Switcher System

#### 3.4.1 View Switcher Architecture

Each file format supports different views. The view switcher provides tabs/buttons to toggle between them with animated transitions.

```typescript
// lib/views/viewRegistry.ts
// Central registry defining which views are available per format

enum ViewType {
  Code = 'code',
  Tree = 'tree',
  Table = 'table',
  Preview = 'preview',
  Diff = 'diff',        // Phase 4
  Graph = 'graph',      // Phase 4
  Schema = 'schema',    // Phase 4
}

interface ViewDefinition {
  type: ViewType;
  label: string;
  icon: LucideIcon;
  description: string;
  formats: FileFormat[];    // Which formats support this view
  defaultFor: FileFormat[]; // Default view per format
  keyboardShortcut: string;
}

const viewRegistry: ViewDefinition[] = [
  { type: ViewType.Code,    label: 'Code',    icon: Code2,    description: 'Syntax-highlighted code editor', formats: ['json', 'yaml', 'xml', 'csv', 'markdown'],     defaultFor: ['json', 'yaml', 'xml'], keyboardShortcut: 'Ctrl+1' },
  { type: ViewType.Tree,    label: 'Tree',    icon: GitBranch, description: 'Expandable tree view',          formats: ['json', 'yaml', 'xml'],                     defaultFor: [], keyboardShortcut: 'Ctrl+2' },
  { type: ViewType.Table,   label: 'Table',   icon: Table,     description: 'Sortable data table',          formats: ['csv', 'json'],                              defaultFor: ['csv'], keyboardShortcut: 'Ctrl+3' },
  { type: ViewType.Preview, label: 'Preview', icon: Eye,       description: 'Rendered markdown preview',   formats: ['markdown'],                                 defaultFor: [], keyboardShortcut: 'Ctrl+4' },
];

function getAvailableViews(format: FileFormat): ViewDefinition[] {
  return viewRegistry.filter(v => v.formats.includes(format));
}

function getDefaultView(format: FileFormat): ViewType {
  const defaultView = viewRegistry.find(v => v.defaultFor.includes(format));
  return defaultView?.type || ViewType.Code;
}
```

#### 3.4.2 View Switcher UI

```typescript
// components/views/ViewSwitcher.tsx
function ViewSwitcher({ activeView, onViewChange }: ViewSwitcherProps) {
  const { activeTab } = useFileStore();
  const availableViews = getAvailableViews(activeTab?.format || 'json');
  
  return (
    <div className="flex items-center gap-0.5 p-0.5 bg-muted rounded-lg" role="radiogroup">
      {availableViews.map(view => (
        <button
          key={view.type}
          role="radio"
          aria-checked={activeView === view.type}
          onClick={() => onViewChange(view.type)}
          className={`
            flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md transition-all
            ${activeView === view.type
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
            }
          `}
          title={`${view.description} (${view.keyboardShortcut})`}
        >
          <view.icon className="w-4 h-4" />
          <span>{view.label}</span>
        </button>
      ))}
    </div>
  );
}
```

#### 3.4.3 Animated View Transitions

Each view swap uses Framer Motion to animate the content area. This prevents jarring visual cuts.

```typescript
// components/views/AnimatedViewTransition.tsx
import { AnimatePresence, motion } from 'framer-motion';

function AnimatedViewTransition({ view, children }: {
  view: ViewType;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={view}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.15, ease: 'easeInOut' }}
        className="h-full"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
```

**Transition behaviors:**
- Code → Tree: Fade + slide up (content changes from lines to nodes)
- Code → Table: Fade + scale (table is a different layout entirely)
- Code → Preview: Fade + slide right (preview feels like a page)
- Tree → Table: Crossfade (both data views, minimal motion)
- Any → Code: Instant (editor feels like "home base")

#### 3.4.4 View State Persistence

Each view maintains its state independently so switching back doesn't lose scroll position, expanded nodes, or filter settings.

```typescript
// stores/viewStore.ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface ViewStore {
  // Per-tab, per-view state
  viewStates: Record<string, ViewState>;  // key: `${fileId}:${viewType}`
  
  // Active view per tab
  activeView: Record<string, ViewType>;
  
  // Split mode
  splitMode: 'single' | 'horizontal' | 'vertical';
  secondaryView: Record<string, ViewType | null>;
  
  // Actions
  setActiveView: (fileId: string, view: ViewType) => void;
  setViewState: (fileId: string, view: ViewType, state: Partial<ViewState>) => void;
  getViewState: (fileId: string, view: ViewType) => ViewState;
  setSplitMode: (mode: 'single' | 'horizontal' | 'vertical') => void;
  setSecondaryView: (fileId: string, view: ViewType | null) => void;
  resetViewState: (fileId: string) => void;
}

interface ViewState {
  scrollPosition: number;
  treeExpandedPaths: string[];
  tableSortState: unknown;
  tableFilterState: Record<string, unknown>;
  tableScrollPosition: number;
  previewScrollPosition: number;
  previewShowTOC: boolean;
}

// Persist: user preference for default view per format (saved to localStorage)
const useViewStore = create<ViewStore>()(
  persist(
    (set, get) => ({
      viewStates: {},
      activeView: {},
      splitMode: 'single',
      secondaryView: {},
      
      setActiveView: (fileId, view) =>
        set(state => ({ activeView: { ...state.activeView, [fileId]: view } })),
      
      setViewState: (fileId, view, state) =>
        set(prev => ({
          viewStates: {
            ...prev.viewStates,
            [`${fileId}:${view}`]: {
              ...prev.viewStates[`${fileId}:${view}`],
              ...state,
            },
          },
        })),
      
      getViewState: (fileId, view) =>
        get().viewStates[`${fileId}:${view}`] || defaultViewState(),
      
      setSplitMode: (mode) => set({ splitMode: mode }),
      setSecondaryView: (fileId, view) =>
        set(state => ({ secondaryView: { ...state.secondaryView, [fileId]: view } })),
      
      resetViewState: (fileId) =>
        set(state => {
          const newStates = { ...state.viewStates };
          Object.keys(newStates).forEach(key => {
            if (key.startsWith(fileId)) delete newStates[key];
          });
          return { viewStates: newStates };
        }),
    }),
    {
      name: 'fileview-view-store',
      partialize: (state) => ({
        // Only persist user preferences, not per-tab scroll positions
        activeView: state.activeView,
        splitMode: state.splitMode,
      }),
    }
  )
);
```

#### 3.4.5 Split View (Side-by-Side)

Power users want to see code + preview or tree + table simultaneously.

```typescript
// components/views/SplitViewContainer.tsx
function SplitViewContainer({ fileId, primaryView, secondaryView }: SplitViewProps) {
  const { splitMode } = useViewStore();
  
  if (!secondaryView) {
    return <SingleView fileId={fileId} view={primaryView} />;
  }
  
  const direction = splitMode === 'horizontal' ? 'flex-row' : 'flex-col';
  const dividerClass = splitMode === 'horizontal' ? 'border-r' : 'border-b';
  
  return (
    <div className={`flex ${direction} h-full`}>
      <div className={`flex-1 min-w-0 ${dividerClass}`}>
        <ViewRenderer fileId={fileId} view={primaryView} />
      </div>
      <ResizeHandle direction={splitMode} />
      <div className="flex-1 min-w-0">
        <ViewRenderer fileId={fileId} view={secondaryView} />
      </div>
    </div>
  );
}

// ResizeHandle: Drag to resize split ratio (default 50:50, range 30:70 to 70:30)
// Keyboard: Cmd+\ to toggle secondary view, Cmd+' to toggle orientation
```

#### 3.4.6 Success Criteria for Part 3.4

- [ ] View switcher shows correct views for each format
- [ ] JSON shows Code + Tree views
- [ ] CSV shows Code + Table views
- [ ] Markdown shows Code + Preview views
- [ ] XML shows Code + Tree views
- [ ] YAML shows Code + Tree views
- [ ] View switching has smooth animated transitions (150ms)
- [ ] Scroll position persists when switching away and back
- [ ] Tree expand/collapse state persists across view switches
- [ ] Table sort/filter state persists across view switches
- [ ] Keyboard shortcuts switch views (Ctrl+1-4)
- [ ] Default view is correct per format (CSV → Table, others → Code)
- [ ] Split view shows two views side-by-side
- [ ] Split view resize handle works (drag to adjust ratio)
- [ ] Split view keyboard toggle works (Cmd+\ to toggle secondary)
- [ ] View preferences persist to localStorage
- [ ] View switcher is keyboard-accessible (Tab, Arrow keys)
- [ ] No layout shift during view transitions

---

### PART 3.5: Path Copy & Search Across Views

#### 3.5.1 Cross-View Search UI

A unified search bar that works across all views simultaneously — finding results in code, tree, table, and preview.

```typescript
// components/search/SearchBar.tsx
function SearchBar() {
  const [query, setQuery] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [regex, setRegex] = useState(false);
  const { activeTab } = useFileStore();
  const { activeView } = useViewStore();
  const { results, currentIndex } = useSearchStore();
  const searchInputRef = useRef<HTMLInputElement>(null);
  
  // Cmd+F opens search (same as Monaco find, but app-level)
  // Cmd+Shift+F opens cross-view search
  
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 bg-muted border-b border-border">
      <Search className="w-4 h-4 text-muted-foreground shrink-0" />
      
      <input
        ref={searchInputRef}
        type="text"
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder={`Search ${activeTab?.name || ''} across all views…`}
        className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
        autoFocus
      />
      
      {/* Match case toggle */}
      <button
        onClick={() => setMatchCase(!matchCase)}
        className={`p-1 rounded ${matchCase ? 'bg-accent text-accent-foreground' : 'text-muted-foreground'}`}
        title="Match case"
      >
        <CaseSensitive className="w-3.5 h-3.5" />
      </button>
      
      {/* Regex toggle */}
      <button
        onClick={() => setRegex(!regex)}
        className={`p-1 rounded font-mono text-xs ${regex ? 'bg-accent text-accent-foreground' : 'text-muted-foreground'}`}
        title="Use regular expression"
      >
        .*
      </button>
      
      {/* Navigation */}
      <span className="text-xs text-muted-foreground whitespace-nowrap">
        {results.length > 0
          ? `${currentIndex + 1} of ${results.length}`
          : query ? 'No results' : ''}
      </span>
      
      <button
        onClick={() => navigateResult(-1)}
        disabled={results.length === 0}
        className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30"
      >
        <ChevronUp className="w-3.5 h-3.5" />
      </button>
      
      <button
        onClick={() => navigateResult(1)}
        disabled={results.length === 0}
        className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30"
      >
        <ChevronDown className="w-3.5 h-3.5" />
      </button>
      
      <button
        onClick={() => setQuery('')}
        className="p-1 text-muted-foreground hover:text-foreground"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
```

#### 3.5.2 Search Engine (Cross-View)

```typescript
// lib/search/searchEngine.ts
interface CrossViewSearchResult {
  view: ViewType;
  path: string;
  line?: number;
  column?: number;
  matchText: string;
  contextBefore: string;
  contextAfter: string;
  relevance: number;              // 0-1 ranking score
}

class CrossViewSearchEngine {
  constructor(private fileId: string) {}
  
  search(query: string, options: SearchOptions): CrossViewSearchResult[] {
    const results: CrossViewSearchResult[] = [];
    
    // Search code view (via Monaco find decorations)
    if (options.includeCode) {
      results.push(...this.searchInCode(query, options));
    }
    
    // Search tree view (key + value matching)
    if (options.includeTree) {
      results.push(...this.searchInTree(query, options));
    }
    
    // Search table view (column + cell matching)
    if (options.includeTable) {
      results.push(...this.searchInTable(query, options));
    }
    
    // Search preview (rendered text content)
    if (options.includePreview) {
      results.push(...this.searchInPreview(query, options));
    }
    
    // Deduplicate by path + view
    // Sort by relevance
    return dedupeAndSort(results);
  }
  
  private searchInCode(query: string, options: SearchOptions): CrossViewSearchResult[] {
    // Use Monaco editor's built-in find model
    // Returns match positions with line/column info
    // Monaco already highlights matches; we just aggregate metadata
    return [];
  }
  
  private searchInTree(query: string, options: SearchOptions): CrossViewSearchResult[] {
    // Walk tree nodes (see 3.1.4 Tree Search)
    // Each match includes the path and property name
    return [];
  }
  
  private searchInTable(query: string, options: SearchOptions): CrossViewSearchResult[] {
    // Column-wise filtering
    // Returns row index + column name for each match
    return [];
  }
  
  private searchInPreview(query: string, options: SearchOptions): CrossViewSearchResult[] {
    // Text search on rendered markdown content
    // Returns heading/section context for each match
    return [];
  }
}
```

#### 3.5.3 Path Copy (Multiple Notations)

Developers need paths in different notations depending on context (API docs use JSONPath, JavaScript uses dot/bracket, XML uses XPath).

```typescript
// lib/path/pathFormatter.ts
interface PathFormatter {
  name: string;
  description: string;
  format: (segments: PathSegment[]) => string;
  parse: (path: string) => PathSegment[];
}

interface PathSegment {
  type: 'key' | 'index' | 'attribute' | 'text';
  value: string | number;
}

const pathFormatters: Record<PathNotation, PathFormatter> = {
  dot: {
    name: 'Dot Notation',
    description: 'JavaScript-style: store.books[0].title',
    format: (segments) => {
      return segments.map(s => {
        if (s.type === 'index') return `[${s.value}]`;
        if (typeof s.value === 'string' && /^\w+$/.test(s.value)) {
          return `.${s.value}`;
        }
        return `["${s.value}"]`;
      }).join('').replace(/^\./, '');
    },
    parse: () => [],
  },
  
  bracket: {
    name: 'Bracket Notation',
    description: 'JavaScript brackets: ["store"]["books"][0]["title"]',
    format: (segments) => {
      return segments.map(s => {
        if (s.type === 'index') return `[${s.value}]`;
        return `["${s.value}"]`;
      }).join('');
    },
    parse: () => [],
  },
  
  jsonpath: {
    name: 'JSONPath',
    description: 'RFC 9535: $.store.books[0].title',
    format: (segments) => {
      return '$' + segments.map(s => {
        if (s.type === 'index') return `[${s.value}]`;
        if (typeof s.value === 'string' && /^\w+$/.test(s.value)) {
          return `.${s.value}`;
        }
        return `["${s.value}"]`;
      }).join('');
    },
    parse: () => [],
  },
  
  xpath: {
    name: 'XPath',
    description: 'XML Path: /store/books[0]/title',
    format: (segments) => {
      return '/' + segments.map(s => {
        if (s.type === 'index') return `*[${Number(s.value) + 1}]`;
        if (s.type === 'attribute') return `@${s.value}`;
        return String(s.value);
      }).join('/');
    },
    parse: () => [],
  },
};

// Copy menu (shown on right-click or hover action)
function PathCopyMenu({ pathSegments }: { pathSegments: PathSegment[] }) {
  return (
    <div className="py-1">
      <div className="px-3 py-1 text-xs text-muted-foreground">Copy path as…</div>
      {(Object.entries(pathFormatters) as [PathNotation, PathFormatter][]).map(([key, formatter]) => (
        <button
          key={key}
          onClick={() => navigator.clipboard.writeText(formatter.format(pathSegments))}
          className="w-full px-3 py-1.5 text-sm text-left hover:bg-accent flex items-center justify-between"
        >
          <span>{formatter.name}</span>
          <code className="text-xs text-muted-foreground ml-4 truncate max-w-[200px]">
            {formatter.format(pathSegments)}
          </code>
        </button>
      ))}
    </div>
  );
}
```

#### 3.5.4 Results Panel (Docked)

Search results accumulate in a dockable panel at the bottom of the screen, similar to VS Code's search panel.

```typescript
// components/search/SearchResultsPanel.tsx
function SearchResultsPanel() {
  const { results, activeIndex, setActiveIndex } = useSearchStore();
  const { activeView, setActiveView } = useViewStore();
  
  // Group results by view type
  const grouped = useMemo(() => {
    const groups: Record<ViewType, CrossViewSearchResult[]> = {
      code: [], tree: [], table: [], preview: [],
    };
    for (const r of results) {
      groups[r.view]?.push(r);
    }
    return groups;
  }, [results]);
  
  return (
    <div className="h-48 border-t border-border bg-background flex flex-col">
      <div className="flex items-center px-3 py-1.5 border-b border-border">
        <span className="text-sm font-medium">
          Search Results
          <span className="text-muted-foreground ml-2">({results.length} matches)</span>
        </span>
        
        {/* View type filter chips */}
        <div className="flex gap-1 ml-4">
          {Object.entries(grouped).map(([view, items]) =>
            items.length > 0 && (
              <button
                key={view}
                onClick={() => setActiveView(currentFileId(), view as ViewType)}
                className="text-xs px-2 py-0.5 rounded-full bg-muted hover:bg-accent"
              >
                {view} ({items.length})
              </button>
            )
          )}
        </div>
      </div>
      
      {/* Results list with virtualization */}
      <div className="flex-1 overflow-auto">
        {results.map((result, i) => (
          <div
            key={`${result.view}:${result.path}:${i}`}
            className={`px-3 py-1.5 text-sm cursor-pointer hover:bg-accent/50
              ${i === activeIndex ? 'bg-accent/30 border-l-2 border-primary' : ''}`}
            onClick={() => {
              setActiveIndex(i);
              // Navigate to the correct view and highlight
              setActiveView(currentFileId(), result.view);
            }}
          >
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground bg-muted px-1 rounded">
                {result.view}
              </span>
              <code className="text-xs text-muted-foreground truncate">
                {result.path}
              </code>
            </div>
            <div className="mt-0.5 font-mono text-xs truncate">
              {result.contextBefore}
              <mark className="bg-amber-300/30 dark:bg-amber-500/30 text-foreground rounded px-0.5">
                {result.matchText}
              </mark>
              {result.contextAfter}
            </div>
          </div>
        ))}
        
        {results.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
            <Search className="w-8 h-8 mb-2 opacity-30" />
            <p className="text-sm">No results found</p>
          </div>
        )}
      </div>
    </div>
  );
}
```

#### 3.5.5 Cross-View Highlighting

When a search result is selected, ALL matching views should highlight the same occurrence simultaneously.

```typescript
// hooks/useCrossViewHighlight.ts
function useCrossViewHighlight(fileId: string) {
  const { results, activeIndex } = useSearchStore();
  const activeResult = results[activeIndex];
  
  // Each view type has its own highlight mechanism:
  //
  // Code view:     Monaco editor decorations (find match highlight)
  //   → editorInstance.revealPositionInCenter({ lineNumber, column })
  //   → editorInstance.setPosition({ lineNumber, column })
  //
  // Tree view:     Scroll to node, expand parents, highlight row
  //   → treeApi.scrollTo(node.id)
  //   → treeApi.expand(node.path)  // expand all ancestors
  //   → setSelectedPath(node.path)
  //
  // Table view:    Scroll to row, highlight cell
  //   → tableApi.scrollToRow(rowIndex)
  //   → setSelectedCell(rowIndex, columnName)
  //
  // Preview view:  Scroll to heading/paragraph containing match
  //   → previewRef.current.querySelector(`[data-search-id="${id}"]`)
  //   → element.scrollIntoView({ behavior: 'smooth', block: 'center' })
  
  useEffect(() => {
    if (!activeResult) return;
    highlightInView(activeResult);
  }, [activeResult]);
}
```

#### 3.5.6 Success Criteria for Part 3.5

- [ ] Search bar opens with Cmd+F (within view) and Cmd+Shift+F (cross-view)
- [ ] Search supports match case toggle
- [ ] Search supports regex mode
- [ ] Search finds results in code, tree, table, and preview views
- [ ] Result count and current position displayed in search bar
- [ ] Arrow keys / buttons navigate through results
- [ ] Results panel shows grouped matches by view type
- [ ] Clicking a result navigates to the correct view and highlights match
- [ ] Cross-view highlighting: all views show the same match simultaneously
- [ ] Path copy works in dot, bracket, JSONPath, and XPath notations
- [ ] Path copy menu appears on right-click and hover actions
- [ ] Search results panel is resizable (drag handle)
- [ ] Search results panel can be dismissed (Escape)
- [ ] Search state persists across view switches
- [ ] Empty search shows contextual help ("Type to search across all views")
- [ ] Search works for file names as well as content (open file by name)
- [ ] Copy path respects the current format (no XPath for JSON files)
- [ ] Keyboard shortcut labels shown in tooltips

---

## Phase 3 Summary — Deliverables Checklist

| Part | Deliverable | Status |
|------|-------------|--------|
| **3.1** | Recursive virtual-scrolled tree view for JSON/YAML/XML with type-aware icons, expand/collapse, lazy children, search/filter, and multiple path copy notations | ⬜ |
| **3.2** | Sortable/filterable/resizable data table for CSV and JSON arrays with auto-column detection, virtual scrolling, row selection, and large-dataset strategies | ⬜ |
| **3.3** | Markdown live preview with GFM, syntax-highlighted code blocks, auto TOC, scroll sync, KaTeX math, and sanitized HTML rendering | ⬜ |
| **3.4** | View switcher with animated transitions, per-format view registry, split view (side-by-side with resizable handle), and persistent view state | ⬜ |
| **3.5** | Cross-view search engine (code, tree, table, preview), unified search bar with match case/regex, path copy in 4 notations, and docked results panel | ⬜ |

### End-to-End User Flow (Phase 3)

```
1. User opens data.json — default Code view shows syntax-highlighted JSON
2. User clicks "Tree" in view switcher — animated transition to expandable tree view
3. User clicks ▶ on "store" node — children expand with type icons (string🔤, number🔢, object📦)
4. User clicks ▶ on "books" array — 42 book items shown with child count badge (42)
5. User hovers over "title" node — copy path buttons appear; clicks JSONPath → clipboard: "$.store.books[0].title"
6. User presses Cmd+F — search bar appears; types "Harry" — results show in tree (3 matches)
7. User presses Cmd+Shift+F — cross-view search shows 5 matches (3 in tree, 2 in code)
8. User opens data.csv — auto-switches to Table view (default for CSV)
9. Columns show with auto-detected types: "Price" right-aligned (number), "Date" date-formatted
10. User clicks "Price" header — column sorts ascending; Shift+Click "Quantity" — multi-column sort
11. User drags column divider — column resizes smoothly
12. User types in column filter input — rows filter in real-time (>1000
13. User selects 3 rows (Shift+Click) — copies as JSON paste buffer gets [{"item":"Widget",...},...]
14. User opens README.md — Code view shows markdown; clicks "Preview" — formatted rendering
15. TOC sidebar appears with all 12 headings; clicking "Installation" scrolls to that section
16. User enables Split View (Cmd+\) — editor on left, preview on right, scroll synced
17. User edits a heading in the editor — preview updates instantly, TOC refreshes
18. User presses Cmd+Shift+F — types "API" — results panel shows 8 matches across code + preview
19. User clicks a result — jumps to Preview view, scrolls to match, amber highlight
20. User right-clicks a tree node — path copy menu offers JSONPath / dot / bracket / XPath
```

---

## Phase 1-3 Dependency Map (Updated)

```
Phase 1 (Foundation)
├── 1.1: Project scaffold + Zustand stores
├── 1.2: CSS variables + ThemeProvider + fonts + Monaco theme
├── 1.3: App shell + EmptyState + SplitPane + TabBar + StatusBar
├── 1.4: File loading + format detection + parse pipeline
└── 1.5: Command palette + keyboard shortcuts
        │
        ▼
Phase 2 (Code Editor)
├── 2.1: MonacoWrapper + multi-model management
├── 2.2: Syntax highlighting + language config
├── 2.3: Inline validation + error decorations
├── 2.4: Editor toolbar + read-only + formatting
└── 2.5: Format utilities + codegen
        │
        ▼
Phase 3 (Structured Views) ← YOU ARE HERE
├── 3.1: Virtual tree view (depends on 2.1 Monaco, 2.3 validation icons in tree)
│   ├── lib/tree/treeAdapter.ts        — normalize JSON/YAML/XML → TreeNode[]
│   ├── components/tree/VirtualTreeView — TanStack Virtual wrapper
│   ├── components/tree/TreeRow         — per-row renderer with type icons & actions
│   ├── components/tree/TypeIcon        — type-aware icon component (📦🔤🔢✅✖️)
│   ├── lib/tree/treeSearch.ts          — key/value/type search across nodes
│   ├── lib/tree/xmlTreeAdapter.ts      — XML-specific tree builder (attributes, text nodes)
│   └── stores/treeStore.ts             — expanded paths, selected path, search state
│
├── 3.2: Data table (depends on 1.4 parse pipeline, 2.1 Monaco)
│   ├── components/table/DataTable      — TanStack Table + Virtual wrapper
│   ├── components/table/TableHeader    — sortable, filterable, resizable header
│   ├── components/table/TableRow       — row renderer with selection
│   ├── components/table/CellRenderer   — type-aware cell display
│   ├── lib/table/columnDetector.ts     — auto-detect columns & types
│   ├── lib/table/largeDataset.ts       — strategy selector for big data
│   ├── hooks/useDataTable.ts           — TanStack Table + Virtual integration hook
│   └── stores/tableStore.ts            — sort/filter/scroll/selection state
│
├── 3.3: Markdown preview (depends on 2.1 Monaco for code blocks, 3.4 view system)
│   ├── components/markdown/MarkdownPreview — react-markdown wrapper
│   ├── components/markdown/TOCSidebar      — scroll-synced table of contents
│   ├── components/markdown/SyntaxHighlightedCode — code block renderer
│   ├── lib/markdown/toc.ts                 — TOC generation with hierarchy
│   ├── hooks/useScrollSync.ts              — editor ↔ preview scroll sync
│   └── styles/markdown-preview.css         — preview theming matching app
│
├── 3.4: View switcher (depends on 3.1, 3.2, 3.3 view implementations)
│   ├── components/views/ViewSwitcher       — tab UI for available views
│   ├── components/views/ViewRenderer       — routes active view to correct component
│   ├── components/views/AnimatedViewTransition — Framer Motion wrapper
│   ├── components/views/SplitViewContainer — side-by-side view container
│   ├── components/views/ResizeHandle       — draggable split divider
│   ├── lib/views/viewRegistry.ts           — format → available views mapping
│   └── stores/viewStore.ts                 — active view, split mode, per-view state
│
└── 3.5: Path copy & cross-view search (depends on 3.1, 3.2, 3.3, 3.4)
    ├── components/search/SearchBar            — unified search input
    ├── components/search/SearchResultsPanel   — docked results list
    ├── lib/search/searchEngine.ts             — cross-view search orchestrator
    ├── lib/path/pathFormatter.ts              — 4 notation formatters
    ├── components/path/PathCopyMenu           — right-click copy menu
    ├── hooks/useCrossViewHighlight.ts         — sync highlight across views
    └── stores/searchStore.ts                  — query, results, active index
        │
        ▼
Phase 4 (Advanced Features) — Next
├── 4.1: Graph visualization (JSON/YAML → directed graph)
├── 4.2: Cross-format conversion (JSON ↔ YAML ↔ XML ↔ CSV ↔ Table)
├── 4.3: File diffing (side-by-side diff, version comparison)
├── 4.4: Schema validation UI (JSON Schema, XML XSD)
└── 4.5: Visual data querying (JSONPath builder, graph queries)

Phase 5 (Polish & Production)
├── 5.1: Web Workers for heavy parsing
├── 5.2: PWA / offline support
├── 5.3: Theming engine & custom themes
├── 5.4: Responsive mobile experience
├── 5.5: Analytics, embeddable widget & premium tiers
```

---

*End of Phase 3 Plan.*---

## Phase 4: Advanced & Cross-Format Features

**Goal:** Unlock power-user capabilities — visualize data as interactive graphs, convert between any format with loss tracking, diff files side-by-side, validate against schemas, and build queries visually.

**Key user outcomes:**
1. See JSON/YAML/XML as an interactive directed graph (nodes + edges) with zoom/pan/filter
2. Convert any format to any other format with transformation preview and loss analysis
3. Diff two files side-by-side with word-level highlighting and merge actions
4. Validate JSON against JSON Schema and XML against XSD with visual error overlays
5. Build JSONPath queries visually with auto-complete and result preview

**Duration estimate:** 4-5 weeks (single full-stack developer or small team)
**Depends on:** Phase 1 (file loading, format detection), Phase 2 (Monaco, validation), Phase 3 (tree view, table view, search)

---

### PART 4.1: Graph Visualization

#### 4.1.1 Graph Engine Architecture

JSON/YAML/XML objects form natural graphs: objects have named edges to child objects, arrays have indexed edges to items, and values are leaf nodes. The graph view renders this as an interactive node-link diagram.

```typescript
// lib/graph/graphAdapter.ts
// Converts parsed data into a force-directed graph

interface GraphNode {
  id: string;                       // Unique node ID (path-based)
  label: string;                    // Display label (truncated key/index)
  type: GraphNodeType;              // 'object' | 'array' | 'value' | 'root'
  value?: string;                   // Stringified value (leaf nodes only)
  valueType?: 'string' | 'number' | 'boolean' | 'null';
  path: string;                     // JSONPath to this node
  depth: number;
  size: number;                     // Visual radius (scales with child count)
  color: string;                    // Determined by type or custom palette
}

interface GraphEdge {
  source: string;                   // Source node ID
  target: string;                   // Target node ID
  label: string;                    // Edge label (key name or array index)
  weight: number;                   // Visual thickness
  dashed: boolean;                  // For cross-references
  metadata?: Record<string, unknown>;
}

interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  metadata: {
    nodeCount: number;
    edgeCount: number;
    maxDepth: number;
    hasCircularReferences: boolean;
  };
}

function buildGraph(data: unknown, format: FileFormat): GraphData {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const visited = new Set<unknown>();   // Circular reference detection

  function walk(
    value: unknown,
    parentId: string | null,
    edgeLabel: string,
    depth: number
  ): string {
    const nodeId = parentId ? `${parentId}.${edgeLabel}` : '$root';

    if (typeof value === 'object' && value !== null) {
      if (visited.has(value)) {
        nodes.push({
          id: nodeId,
          label: `[circular: ${edgeLabel}]`,
          type: 'object',
          path: nodeId, depth, size: 8, color: '#ef4444',
        });
        edges.push({ source: parentId || '$root', target: nodeId, label: edgeLabel, weight: 1, dashed: true });
        return nodeId;
      }
      visited.add(value);
    }

    if (Array.isArray(value)) {
      const node: GraphNode = {
        id: nodeId, label: edgeLabel, type: 'array', path: nodeId, depth,
        size: Math.max(10, Math.min(value.length * 0.5, 50)), color: '#8b5cf6',
      };
      nodes.push(node);
      value.forEach((item, index) => {
        const childId = walk(item, nodeId, String(index), depth + 1);
        edges.push({ source: nodeId, target: childId, label: String(index), weight: 0.5, dashed: false });
      });
      return nodeId;
    }

    if (typeof value === 'object' && value !== null) {
      const entries = Object.entries(value as Record<string, unknown>);
      const node: GraphNode = {
        id: nodeId, label: edgeLabel, type: 'object', path: nodeId, depth,
        size: Math.max(10, Math.min(entries.length * 0.5, 50)), color: '#3b82f6',
      };
      nodes.push(node);
      entries.forEach(([key, val]) => {
        const childId = walk(val, nodeId, key, depth + 1);
        edges.push({ source: nodeId, target: childId, label: key, weight: 0.5, dashed: false });
      });
      return nodeId;
    }

    const valueStr = formatLeafValue(value);
    const node: GraphNode = {
      id: nodeId, label: `${edgeLabel}: ${valueStr}`, type: 'value',
      value: valueStr, path: nodeId, depth, size: 6, color: valueColor(value),
    };
    nodes.push(node);
    return nodeId;
  }

  walk(data, null, 'root', 0);

  return {
    nodes, edges,
    metadata: {
      nodeCount: nodes.length, edgeCount: edges.length,
      maxDepth: Math.max(...nodes.map(n => n.depth)),
      hasCircularReferences: edges.some(e => e.dashed),
    },
  };
}

function valueColor(value: unknown): string {
  if (value === null) return '#6b7280';
  if (typeof value === 'string') return '#10b981';
  if (typeof value === 'number') return '#06b6d4';
  if (typeof value === 'boolean') return '#f59e0b';
  return '#6b7280';
}

function formatLeafValue(value: unknown): string {
  if (value === null) return 'null';
  if (typeof value === 'string') return value.length > 30 ? `"${value.slice(0, 30)}..."` : `"${value}"`;
  return String(value);
}
```

#### 4.1.2 Force-Directed Layout Engine

```typescript
// lib/graph/layoutEngine.ts
// Force-directed layout with configurable physics

interface LayoutConfig {
  iterations: number;
  repulsionStrength: number;       // Node repulsion (-300)
  attractionStrength: number;      // Edge attraction (0.05)
  centeringStrength: number;       // Pull toward center (0.01)
  damping: number;                 // Velocity decay per tick (0.6)
  maxVelocity: number;             // Clamp velocity (10)
  alpha: number;                   // Starting temperature
  alphaMin: number;                // Minimum temperature (stop when reached)
}

class ForceDirectedLayout {
  private positions: Map<string, { x: number; y: number; vx: number; vy: number }>;
  private config: LayoutConfig;
  private alpha: number;

  constructor(private graph: GraphData, config: Partial<LayoutConfig> = {}) {
    this.config = {
      iterations: 300, repulsionStrength: -300, attractionStrength: 0.05,
      centeringStrength: 0.01, damping: 0.6, maxVelocity: 10,
      alpha: 1, alphaMin: 0.001, ...config,
    };
    this.alpha = this.config.alpha;
    this.positions = this.initializePositions();
  }

  private initializePositions() {
    const positions = new Map();
    const radius = 200;
    const angleStep = (2 * Math.PI) / this.graph.nodes.length;
    this.graph.nodes.forEach((node, i) => {
      positions.set(node.id, {
        x: radius * Math.cos(i * angleStep), y: radius * Math.sin(i * angleStep),
        vx: 0, vy: 0,
      });
    });
    return positions;
  }

  run(): Map<string, { x: number; y: number }> {
    for (let i = 0; i < this.config.iterations; i++) {
      if (this.alpha < this.config.alphaMin) break;
      this.tick();
    }
    return this.centerPositions();
  }

  private tick(): void {
    const forces = new Map<string, { fx: number; fy: number }>();
    for (const node of this.graph.nodes) forces.set(node.id, { fx: 0, fy: 0 });

    // Repulsive force (Barnes-Hut for large graphs)
    for (let i = 0; i < this.graph.nodes.length; i++) {
      for (let j = i + 1; j < this.graph.nodes.length; j++) {
        const a = this.graph.nodes[i], b = this.graph.nodes[j];
        const posA = this.positions.get(a.id)!, posB = this.positions.get(b.id)!;
        const dx = posB.x - posA.x, dy = posB.y - posA.y;
        const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 1);
        const force = this.config.repulsionStrength / (dist * dist);
        forces.get(a.id)!.fx -= (dx / dist) * force;
        forces.get(a.id)!.fy -= (dy / dist) * force;
        forces.get(b.id)!.fx += (dx / dist) * force;
        forces.get(b.id)!.fy += (dy / dist) * force;
      }
    }

    // Attractive force (edges)
    for (const edge of this.graph.edges) {
      const posS = this.positions.get(edge.source);
      const posT = this.positions.get(edge.target);
      if (!posS || !posT) continue;
      const dx = posT.x - posS.x, dy = posT.y - posS.y;
      const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 1);
      const force = this.config.attractionStrength * (dist - 50);
      forces.get(edge.source)!.fx += (dx / dist) * force;
      forces.get(edge.source)!.fy += (dy / dist) * force;
      forces.get(edge.target)!.fx -= (dx / dist) * force;
      forces.get(edge.target)!.fy -= (dy / dist) * force;
    }

    for (const [id, force] of forces) {
      const pos = this.positions.get(id)!;
      pos.vx = (pos.vx + force.fx) * this.config.damping;
      pos.vy = (pos.vy + force.fy) * this.config.damping;
      const speed = Math.sqrt(pos.vx * pos.vx + pos.vy * pos.vy);
      if (speed > this.config.maxVelocity) {
        pos.vx = (pos.vx / speed) * this.config.maxVelocity;
        pos.vy = (pos.vy / speed) * this.config.maxVelocity;
      }
      pos.x += pos.vx;
      pos.y += pos.vy;
    }
    this.alpha *= (1 - this.config.damping * 0.1);
  }

  private centerPositions() {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const pos of this.positions.values()) {
      minX = Math.min(minX, pos.x); maxX = Math.max(maxX, pos.x);
      minY = Math.min(minY, pos.y); maxY = Math.max(maxY, pos.y);
    }
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const result = new Map<string, { x: number; y: number }>();
    for (const [id, pos] of this.positions) result.set(id, { x: pos.x - cx, y: pos.y - cy });
    return result;
  }
}
```

**Large graph optimization (10K+ nodes):**
- Barnes-Hut quadtree for O(n log n) repulsion
- Web Worker offload for layout computation
- Progressive rendering: skeleton at 50 iterations, refine to 300
- Node clustering: collapse subgraphs with < threshold connections

#### 4.1.3 Canvas Rendering (Performance Critical)

DOM-based SVG is too slow for 1,000+ nodes. Use HTML5 Canvas with DPR support.

```typescript
// components/graph/GraphCanvas.tsx
function GraphCanvas({
  graph, positions, zoom, pan,
  selectedNodeId, onNodeClick, onNodeHover,
  onZoomChange, onPanChange,
}: GraphCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);

    ctx.save();
    ctx.translate(canvas.clientWidth / 2 + pan.x, canvas.clientHeight / 2 + pan.y);
    ctx.scale(zoom, zoom);

    // Draw edges
    for (const edge of graph.edges) {
      const source = positions.get(edge.source);
      const target = positions.get(edge.target);
      if (!source || !target) continue;
      ctx.beginPath();
      ctx.moveTo(source.x, source.y);
      ctx.lineTo(target.x, target.y);
      ctx.setLineDash(edge.dashed ? [4, 4] : []);
      ctx.strokeStyle = edge.dashed ? '#ef444480' : '#94a3b880';
      ctx.lineWidth = Math.max(0.5, edge.weight);
      ctx.stroke();
      if (zoom > 0.8) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(edge.label, (source.x + target.x) / 2, (source.y + target.y) / 2 - 4);
      }
    }

    // Draw nodes
    for (const node of graph.nodes) {
      const pos = positions.get(node.id);
      if (!pos) continue;
      const isSelected = node.id === selectedNodeId;
      const radius = isSelected ? node.size * 1.3 : node.size;

      if (isSelected) {
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, radius + 4, 0, Math.PI * 2);
        ctx.fillStyle = `${node.color}40`;
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = node.color;
      ctx.fill();

      if (isSelected) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); }

      if (zoom > 0.6) {
        ctx.fillStyle = '#e2e8f0';
        ctx.font = `${Math.max(10, 12 * zoom)}px sans-serif`;
        ctx.textAlign = 'center';
        const label = node.label.length > 20 ? `${node.label.slice(0, 20)}...` : node.label;
        ctx.fillText(label, pos.x, pos.y + radius + 14);
      }
    }
    ctx.restore();
  }, [graph, positions, zoom, pan, selectedNodeId]);

  useEffect(() => { render(); }, [render]);

  // Mouse/gesture handling: pan drag, zoom wheel, click select, hit test
  // ... (see full implementation in Phase 4 code)
}
```

#### 4.1.4 Graph Controls & Interaction

**Controls bar** (bottom-center overlay):
- Zoom in/out buttons + percentage display + Fit button
- Layout selector: Force-directed / Tree / Radial / Circular
- Node filter input (search by name/type/value)
- Stats: "{N} nodes - {M} edges"
- Export as PNG/SVG button

**Interaction:**
- Pan: Click+drag empty space
- Zoom: Scroll wheel / pinch (trackpad)
- Select: Click on node (glow effect, details panel opens)
- Context menu: Right-click node -> Copy path / Expand children / Focus subgraph
- Color legend: blue=object, purple=array, green=string, cyan=number, gray=null

#### 4.1.5 Subgraph Focus & Node Details

```typescript
// components/graph/NodeDetailsPanel.tsx
// Right-side floating panel when a node is selected
function NodeDetailsPanel({ node, graph, onFocusSubgraph }) {
  const neighbors = graph.edges
    .filter(e => e.source === node.id || e.target === node.id)
    .map(e => ({
      nodeId: e.source === node.id ? e.target : e.source,
      edgeLabel: e.label,
      direction: e.source === node.id ? 'outgoing' : 'incoming',
    }));

  return (
    <div className="absolute right-4 top-4 w-72 bg-background/95 backdrop-blur border border-border rounded-lg shadow-xl p-4">
      <h3 className="text-sm font-medium mb-2 truncate">{node.label}</h3>
      <div className="space-y-1 text-xs text-muted-foreground">
        <div className="flex justify-between"><span>Type:</span><span className="text-foreground">{node.type}</span></div>
        <div className="flex justify-between"><span>Path:</span><code className="text-foreground truncate max-w-[160px]">{node.path}</code></div>
        {node.value && <div className="flex justify-between"><span>Value:</span><span className="text-foreground truncate max-w-[160px]">{node.value}</span></div>}
        <div className="flex justify-between"><span>Connections:</span><span className="text-foreground">{neighbors.length}</span></div>
      </div>
      <div className="mt-3 pt-3 border-t border-border">
        <p className="text-xs font-medium mb-1.5">Connected to:</p>
        {neighbors.slice(0, 10).map(n => (
          <button key={n.nodeId} onClick={() => onFocusSubgraph(n.nodeId)}
            className="w-full flex items-center gap-2 px-2 py-1 text-xs rounded hover:bg-accent">
            <span className="text-muted-foreground">{n.direction === 'incoming' ? '<-' : '->'}</span>
            <code className="truncate">{n.nodeId}</code>
          </button>
        ))}
        <button onClick={() => onFocusSubgraph(node.id)}
          className="mt-2 w-full text-xs py-1 bg-muted rounded hover:bg-accent">Focus on this subgraph</button>
      </div>
    </div>
  );
}
```

#### 4.1.6 Success Criteria for Part 4.1

- [ ] Graph renders JSON, YAML, and XML as interactive node-link diagrams
- [ ] Force-directed layout converges within 300 iterations
- [ ] Canvas rendering maintains 60fps for 1,000 nodes
- [ ] Web Worker offloads layout computation (no UI freeze)
- [ ] Zoom in/out (0.1x-5x) with smooth interpolation
- [ ] Pan by dragging empty space
- [ ] Click node shows details panel with path, value, neighbors
- [ ] Right-click context menu offers path copy and subgraph focus
- [ ] Circular references shown as dashed red edges
- [ ] Node filtering by name/type/value
- [ ] Layout mode switching (force, tree, radial, circular)
- [ ] Export graph as PNG/SVG
- [ ] Color legend visible and matches node types
- [ ] Touch gestures (pinch zoom, drag pan) on mobile
- [ ] Large graphs (10K+ nodes) use Barnes-Hut optimization
- [ ] Node clustering for groups with >50 children

---

### PART 4.2: Cross-Format Conversion

#### 4.2.1 Conversion Engine Architecture

Users can convert between any supported format with a unified pipeline: parse source -> transform AST -> serialize target. The conversion matrix from Phase 2.5 specifies which paths are lossless vs lossy.

```typescript
// lib/conversion/conversionEngine.ts

interface ConversionRequest {
  sourceContent: string;
  sourceFormat: FileFormat;
  targetFormat: FileFormat;
  options: ConversionOptions;
}

interface ConversionResult {
  success: boolean;
  output: string | null;
  warnings: ConversionWarning[];
  errors: ConversionError[];
  lossReport: LossReport;
  performance: { parseMs: number; transformMs: number; serializeMs: number; totalMs: number };
}

interface ConversionWarning {
  type: 'truncation' | 'type_coercion' | 'null_handling' | 'array_flattening' | 'attribute_loss';
  message: string;
  location?: string;
}

interface LossReport {
  isLossless: boolean;
  lostItems: { path: string; detail: string }[];
  transformedItems: { path: string; from: string; to: string }[];
}

interface ConversionOptions {
  indent: number;
  lineWidth: number;
  sortKeys: boolean;
  includeNulls: boolean;
  arrayHandling: 'auto' | 'repeat' | 'wrap';
  rootElementName: string;
  encoding: 'utf-8' | 'ascii';
}

// Pipeline: parse -> transform -> serialize
// All conversions route through JSON as intermediate representation (IR)
// This avoids NxM transformers -- only N parsers + M serializers needed
// YAML -> JSON -> XML | CSV -> JSON -> Markdown | etc.
```

#### 4.2.2 Transformation Pipeline

```typescript
// lib/conversion/transformers/transformerRegistry.ts

// Direct transformers for common paths
const transformers: Transformer[] = [
  { from: 'yaml', to: 'json', transform: yamlToJSON },
  { from: 'json', to: 'yaml', transform: jsonToYAML },
  { from: 'json', to: 'xml', transform: jsonToXML },
  { from: 'xml', to: 'json', transform: xmlToJSON },
  { from: 'csv', to: 'json', transform: csvToJSON },
  { from: 'json', to: 'csv', transform: jsonToCSV },
  { from: 'markdown', to: 'json', transform: markdownToJSON },
  { from: 'json', to: 'markdown', transform: jsonToMarkdown },
];

// Chained conversions (e.g., YAML -> CSV = YAML -> JSON + JSON -> CSV)
// Loss assessment per path from conversionMatrix in 2.5
```

#### 4.2.3 Conversion UI

```typescript
// components/conversion/ConversionPanel.tsx
function ConversionPanel() {
  const { activeTab } = useFileStore();
  const [targetFormat, setTargetFormat] = useState<FileFormat>('json');
  const [result, setResult] = useState<ConversionResult | null>(null);
  const [isConverting, setIsConverting] = useState(false);

  return (
    <div className="flex flex-col h-full">
      {/* Controls: source format badge -> arrow -> target dropdown -> Convert button */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-muted/30">
        <span className="text-sm font-medium">{activeTab?.format.toUpperCase()}</span>
        <ArrowRight className="w-4 h-4 text-muted-foreground" />
        <select value={targetFormat} onChange={e => setTargetFormat(e.target.value as FileFormat)}
          className="text-sm bg-background border border-border rounded px-2 py-1">
          {availableTargets.map(f => <option key={f} value={f}>{f.toUpperCase()}</option>)}
        </select>
        <button onClick={handleConvert} disabled={isConverting}
          className="px-4 py-1.5 bg-primary text-primary-foreground text-sm rounded-md hover:opacity-90 disabled:opacity-50">
          {isConverting ? 'Converting...' : 'Convert'}
        </button>
      </div>

      {/* Side-by-side: source Monaco | output Monaco */}
      <div className="flex-1 flex">
        <div className="flex-1 min-w-0 border-r border-border">
          <div className="px-3 py-1.5 text-xs text-muted-foreground bg-muted/20 border-b border-border">
            Source ({activeTab?.format.toUpperCase()})
          </div>
          <MonacoWrapper content={activeTab?.content || ''} language={activeTab?.format || 'json'} readOnly fontSize={13} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="px-3 py-1.5 text-xs text-muted-foreground bg-muted/20 border-b border-border flex items-center justify-between">
            <span>Output ({targetFormat.toUpperCase()})</span>
            {result?.success && (
              <div className="flex items-center gap-2">
                <LossBadge isLossless={result.lossReport.isLossless} />
                <span className="text-xs">{result.performance.totalMs}ms</span>
              </div>
            )}
          </div>
          <MonacoWrapper content={result?.output || ''} language={targetFormat} readOnly fontSize={13} />
        </div>
      </div>

      {/* Warnings panel */}
      {result && result.warnings.length > 0 && (
        <div className="border-t border-border max-h-32 overflow-auto">
          <div className="px-3 py-1.5 text-xs font-medium text-amber-600 bg-amber-50 dark:bg-amber-950/30">
            WARNING: {result.warnings.length} conversion warning(s)
          </div>
          {result.warnings.map((w, i) => (
            <div key={i} className="px-3 py-1 text-xs text-muted-foreground border-b border-border/50 flex items-start gap-2">
              <span className="text-amber-500 shrink-0">!</span>
              <span>{w.message}{w.location && <code className="ml-2 text-xs bg-muted px-1 rounded">{w.location}</code>}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
```

#### 4.2.4 Batch Conversion

- Drag-and-drop multiple files
- Select target format -> "Convert All" -> progress bar per file
- Download all as ZIP (JSZip library)
- Summary: {total} files, {succeeded} succeeded, {failed} failed

#### 4.2.5 Conversion History & Undo

```typescript
// stores/conversionStore.ts
// Last 50 conversions stored in memory
// Each entry: { sourceFile, sourceFormat, targetFormat, wasLossless, warningCount, durationMs }
// Post-conversion actions: "Open in new tab" / "Download" / "Compare with source"
```

#### 4.2.6 Success Criteria for Part 4.2

- [ ] Convert JSON <-> YAML losslessly (except anchors)
- [ ] Convert JSON <-> XML with attribute @ convention
- [ ] Convert JSON <-> CSV (array of flat objects)
- [ ] Convert JSON <-> Markdown table
- [ ] Convert YAML <-> CSV (via JSON IR)
- [ ] Convert YAML <-> XML (via JSON IR)
- [ ] Convert XML <-> CSV (via JSON IR)
- [ ] Loss report shows items that will be lost before conversion runs
- [ ] Conversion preview shows side-by-side source and output
- [ ] Preview updates in real-time as options change
- [ ] Warning panel lists all transformations with location paths
- [ ] Batch conversion processes multiple files with progress
- [ ] Batch output can be downloaded as ZIP
- [ ] Conversion history stores last 50 conversions
- [ ] "Open in new tab" works after conversion
- [ ] Conversion runs in Web Worker (no UI freeze)
- [ ] Conversion handles 10MB files under 5 seconds
- [ ] Conversion options are configurable (indent, key sort, null handling)

---

### PART 4.3: File Diffing

#### 4.3.1 Diff Engine Architecture

Compare two files (or two versions of the same file) with line-level and structural diffing.

```typescript
// lib/diff/diffEngine.ts
// Uses: diff (npm) for Myers LCS algorithm
// Custom: tree-diff for structural changes in JSON/YAML/XML

interface DiffRequest {
  leftContent: string;
  rightContent: string;
  format: FileFormat;
  diffType: 'line' | 'word' | 'structural' | 'tree';
}

interface DiffResult {
  hunks: DiffHunk[];
  summary: DiffSummary;
  performance: { computeMs: number };
}

interface DiffHunk {
  type: 'added' | 'removed' | 'modified' | 'unchanged';
  leftStart: number;
  rightStart: number;
  lines: DiffLine[];
}

interface DiffLine {
  type: 'added' | 'removed' | 'unchanged';
  leftLineNumber: number | null;
  rightLineNumber: number | null;
  content: string;
  wordChanges?: { start: number; end: number; type: 'added' | 'removed' }[];
}

// Myers diff algorithm implementation
// Groups contiguous changes into hunks
// Computes word-level changes for modified lines
```

#### 4.3.2 Structural Diff (JSON/YAML/XML Trees)

```typescript
// lib/diff/structuralDiff.ts
// Compares parsed data as trees, showing added/removed/modified keys

function computeStructuralDiff(left: unknown, right: unknown, path = '$'): StructuralDiffNode {
  // Objects: compare key sets -> added/removed/modified
  // Arrays: compare by index -> inserted/deleted/modified
  // Values: compare by equality -> changed/unchanged
  // Recursive for nested objects/arrays
  // Returns hierarchical diff tree with path annotations
}
```

#### 4.3.3 Side-by-Side Diff UI

```typescript
// components/diff/DiffView.tsx
function DiffView({ leftContent, rightContent, format, diffType }: DiffViewProps) {
  const [viewMode, setViewMode] = useState<'split' | 'unified' | 'structural'>('split');

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-2 border-b border-border bg-muted/30">
        <ToggleGroup value={viewMode} onValueChange={setViewMode}>
          <ToggleGroupItem value="split" className="text-xs">Split</ToggleGroupItem>
          <ToggleGroupItem value="unified" className="text-xs">Unified</ToggleGroupItem>
          <ToggleGroupItem value="structural" className="text-xs">Structural</ToggleGroupItem>
        </ToggleGroup>
        <div className="flex items-center gap-3 text-xs text-muted-foreground ml-auto">
          <span className="text-green-600 dark:text-green-400">+{summary.additions}</span>
          <span className="text-red-600 dark:text-red-400">-{summary.removals}</span>
          <span className="text-amber-600 dark:text-amber-400">~{summary.modifications}</span>
          <span className="text-muted-foreground">{summary.changePercentage.toFixed(1)}% changed</span>
        </div>
      </div>

      {/* Monaco diff editor (split mode uses monaco.editor.createDiffEditor) */}
      <div className="flex-1">
        {viewMode === 'split' && <MonacoDiffEditor original={leftContent} modified={rightContent} language={format} />}
        {viewMode === 'unified' && <UnifiedDiffView diffResult={diffResult} />}
        {viewMode === 'structural' && <StructuralDiffView left={leftContent} right={rightContent} format={format} />}
      </div>
    </div>
  );
}
```

#### 4.3.4 Monaco Diff Editor Integration

```typescript
// components/diff/MonacoDiffEditor.tsx
function MonacoDiffEditor({ originalContent, modifiedContent, language }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const original = monaco.editor.createModel(originalContent, language);
    const modified = monaco.editor.createModel(modifiedContent, language);
    const editor = monaco.editor.createDiffEditor(containerRef.current, {
      enableSplitViewResizing: true, renderSideBySide: true,
      renderIndicators: true, readOnly: true,
      diffAlgorithm: 'advanced',
      originalEditable: false,
      hideUnchangedRegions: { enabled: true, contextLineCount: 3, minimumLineCount: 5 },
    });
    editor.setModel({ original, modified });
    return () => { editor.dispose(); original.dispose(); modified.dispose(); };
  }, [originalContent, modifiedContent, language]);

  return <div ref={containerRef} className="h-full w-full" />;
}
```

#### 4.3.5 Diff Actions & Navigation

- Previous/Next change navigation buttons (Shift+Up/Down shortcuts)
- Change counter: "{current} / {total}"
- Accept/Reject actions per change (for merge scenarios)
- Export as unified patch file (.patch)
- Collapse unchanged regions with context line setting

#### 4.3.6 Success Criteria for Part 4.3

- [ ] Line-level diff works for all formats (split and unified views)
- [ ] Word-level highlighting shows exact changes within modified lines
- [ ] Structural diff shows added/removed/modified keys for JSON/YAML/XML
- [ ] Structural diff handles nested object changes recursively
- [ ] Structural diff handles array item changes (insert/delete/reorder)
- [ ] Monaco diff editor renders side-by-side with colored gutters
- [ ] Unchanged regions collapse with configurable context lines
- [ ] Scroll sync between left and right panes
- [ ] Navigation buttons jump to next/previous change
- [ ] Change summary shows +, -, ~ counts and percentage
- [ ] Accept/Reject actions work for merge scenarios
- [ ] Export diff as unified patch file
- [ ] Diff handles large files (1MB+) without freezing (Web Worker)
- [ ] Structural diff handles type changes (string -> object)
- [ ] Performance: 100KB files < 100ms, 1MB files < 500ms

---

### PART 4.4: Schema Validation UI

#### 4.4.1 Schema Engine Architecture

JSON Schema (draft 2020-12) and XML XSD validation with visual feedback.

```typescript
// lib/schema/schemaEngine.ts
// Dependencies: ajv (JSON Schema v8+), WASM-compiled libxml (XSD)

interface SchemaValidationRequest {
  data: string;
  schema: string;
  dataFormat: FileFormat;
  schemaFormat: 'json-schema' | 'xsd';
}

interface SchemaValidationResult {
  valid: boolean;
  errors: SchemaValidationError[];
  summary: { totalErrors: number; totalWarnings: number; errorCategories: Record<string, number> };
  performance: { totalMs: number };
}

interface SchemaValidationError {
  path: string;              // JSONPath to error location
  message: string;
  keyword: string;           // 'type' | 'required' | 'pattern' | 'minimum' | 'enum' | etc.
  schemaPath: string;
  severity: 'error' | 'warning';
  details?: Record<string, unknown>;
}

// validateJSONSchema: Uses AJV with allErrors, supports drafts 04-2020-12
// validateXSD: WASM-compiled libxmljs (browser-compatible build)
// Data parsed per format: JSON.parse, yaml.parse, or xmlToJSON
```

#### 4.4.2 Schema Input UI

Input methods:
1. **Inline editor** (default): Monaco with JSON Schema autocomplete
2. **Upload**: Drag-and-drop .schema.json / .xsd file
3. **URL**: Fetch from URL (CORS-aware, with loading state)
4. **Auto-generate**: Infer JSON Schema from current data (see 4.4.4)
5. **Schema library**: Previously used schemas (localStorage)

```typescript
// components/schema/SchemaPanel.tsx
// Split layout: left = schema editor (Monaco), right = results panel
// Controls bar: source selector (inline/upload/url), format selector, Auto-generate button, Validate button
```

#### 4.4.3 Error Overlay on Data

Validation errors displayed as Monaco decorations on the data file:

- Red squiggly underline at error location (matches Phase 2.3 squiggly CSS)
- Hover tooltip: "{keyword}: {message}" with detail in JSON
- Glyph margin icon: red '!' for errors, amber '?' for warnings
- Error panel lists all errors grouped by category (type: 5, required: 2, pattern: 1)

```typescript
// components/schema/SchemaErrorDecorations.ts
function useSchemaErrorDecorations(editor, errors) {
  // Maps JSONPath -> Monaco position (line/column)
  // Creates decorations collection: squiggly + hover message + glyph
  // Updates when errors change
}
```

#### 4.4.4 Schema Auto-Generation

```typescript
// lib/schema/schemaGenerator.ts
// Generates JSON Schema draft 2020-12 from sample data

function inferSchema(value: unknown): Record<string, unknown> {
  if (value === null) return { type: 'null' };
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}/.test(value)) return { type: 'string', format: 'date' };
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return { type: 'string', format: 'email' };
    return { type: 'string' };
  }
  if (typeof value === 'number') return { type: Number.isInteger(value) ? 'integer' : 'number' };
  if (typeof value === 'boolean') return { type: 'boolean' };
  if (Array.isArray(value)) return { type: 'array', items: value.length ? mergeSchemas(value.map(inferSchema)) : {} };
  if (typeof value === 'object' && value !== null) {
    const properties: Record<string, unknown> = {};
    const required: string[] = [];
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      properties[key] = inferSchema(val);
      required.push(key);
    }
    return { type: 'object', properties, required: required.length ? required : undefined, additionalProperties: true };
  }
  return {};
}
```

#### 4.4.5 Schema Library & History

```typescript
// stores/schemaStore.ts
// Persisted to localStorage (max 20 schemas, LRU eviction)
// Each entry: { id, name, content, format, createdAt, lastUsed, useCount, tags }
// Recent validations tracked: { schemaId, dataFile, timestamp, valid }
// Quick-select dropdown shows recently used schemas
```

#### 4.4.6 Success Criteria for Part 4.4

- [ ] JSON Schema validation (draft 04/06/07/2019-09/2020-12) works via AJV
- [ ] XSD validation works for XML files (via WASM-compiled libxml)
- [ ] Schema can be provided via inline editor, file upload, or URL fetch
- [ ] Auto-generate JSON Schema from sample data
- [ ] Validation errors shown as Monaco decorations on data file
- [ ] Error squiggles match squiggly CSS in Phase 2.3 (consistent styling)
- [ ] Hovering squiggly shows keyword + message + details
- [ ] Error panel lists all errors with path, keyword, message
- [ ] Error categories shown as summary (type errors: 5, required: 2)
- [ ] Schema library stores up to 20 schemas locally
- [ ] Schema auto-generation handles nested objects, arrays, unions
- [ ] Schema auto-generation detects format (date, email, uri)
- [ ] Previously used schemas appear in quick-select dropdown
- [ ] Recent validations tracked (date, file, schema, pass/fail)

---

### PART 4.5: Visual Data Querying

#### 4.5.1 Query Builder Architecture

A no-code query builder for constructing JSONPath queries with auto-complete, filter conditions, and live result preview.

```typescript
// lib/query/queryEngine.ts

interface Query {
  type: 'jsonpath' | 'filter' | 'group';
  source: string;                    // JSONPath expression
  filters: QueryFilter[];
  projections: string[];             // Fields to include in output
  sort: { field: string; direction: 'asc' | 'desc' }[];
  limit: number | null;
}

interface QueryFilter {
  field: string;
  operator: FilterOperator;
  value: unknown;
}

type FilterOperator =
  | 'equals' | 'not_equals' | 'contains' | 'not_contains'
  | 'greater_than' | 'less_than' | 'greater_than_or_equal' | 'less_than_or_equal'
  | 'between' | 'in' | 'not_in' | 'exists' | 'not_exists'
  | 'regex' | 'is_empty' | 'is_not_empty';

interface QueryResult {
  data: unknown[];
  total: number;
  filtered: number;
  executionMs: number;
  path: string;
}

// Pipeline: JSONPath resolve -> filter -> sort -> project -> limit
```

#### 4.5.2 Visual Query Builder UI

```typescript
// components/query/QueryBuilder.tsx
function QueryBuilder() {
  // Input area:
  // - JSONPath input with auto-complete dropdown (shows available fields at cursor)
  // - Filter rows: field selector | operator selector | value input | remove button
  // - "+ Add filter" / "+ Add sorting" buttons
  // - Limit input
  // - "Run" button

  // Results area:
  // - Header: "Results ({filtered} of {total}) - {ms}ms"
  // - "Open as file" button (creates new tab with result JSON)
  // - Monaco display of result JSON
}
```

#### 4.5.3 JSONPath Explorer

```typescript
// components/query/JSONPathExplorer.tsx
// Live JSONPath evaluation: type expression, see matches instantly
// Expression input with $ prefix, Enter to evaluate
// Results list: path | type badge | truncated value
// Click result -> highlights path in tree view
// Error display for invalid expressions
// Quick reference popover (JSONPath syntax cheatsheet)
```

#### 4.5.4 Saved Queries & History

```typescript
// stores/queryStore.ts
// Save named queries (persisted)
// Pin frequently used queries for quick access
// History of last 50 queries
// Share query as URL (base64-encoded JSONPath)
// Export results as JSON or CSV file
```

#### 4.5.5 Graph Query Integration

Bidirectional integration between graph view and query builder:
- Click node in graph -> generates its JSONPath in query builder
- Execute query -> matching graph nodes highlighted (amber glow)
- Subgraph focus from query results -> isolates matching subgraph

#### 4.5.6 Success Criteria for Part 4.5

- [ ] JSONPath queries execute against loaded data
- [ ] Auto-complete shows available fields/keys at cursor position
- [ ] Visual filter builder adds conditions (=, !=, >, <, contains, regex)
- [ ] Sort configuration (field + direction)
- [ ] Projection limits output to selected fields
- [ ] Result limit caps output rows
- [ ] Query results displayed in Monaco as JSON
- [ ] "Open as file" creates new tab with query results
- [ ] JSONPath explorer evaluates expressions and shows matches with paths
- [ ] Error messages shown for invalid JSONPath expressions
- [ ] Matches highlighted in tree view when clicking result item
- [ ] Query history stored (last 50 queries)
- [ ] Queries can be saved, pinned, deleted
- [ ] Share query as URL (base64-encoded JSONPath)
- [ ] Export results as JSON file or CSV
- [ ] Graph view integration: clicking node generates its path
- [ ] Graph view integration: query result highlights matching graph nodes
- [ ] Query execution performance < 100ms for 10K items

---

## Phase 4 Summary -- Deliverables Checklist

| Part | Deliverable | Status |
|------|-------------|--------|
| **4.1** | Canvas-based force-directed graph for JSON/YAML/XML with Barnes-Hut, zoom/pan, subgraph focus, node details, PNG export | (empty) |
| **4.2** | Cross-format conversion engine (JSON IR hub) with loss reports, side-by-side preview, batch conversion, history | (empty) |
| **4.3** | Line/word/structural diff engine with Monaco diff editor, split/unified/structural views, change navigation | (empty) |
| **4.4** | JSON Schema (AJV) and XSD validation with Monaco error decorations, auto-generate, schema library | (empty) |
| **4.5** | Visual JSONPath query builder with auto-complete, filter/sort, JSONPath explorer, saved queries, graph integration | (empty) |

### End-to-End User Flow (Phase 4)

```
1. User opens complex-api-response.json -- sees Code view
2. User clicks "Graph" view -- force-directed layout animates with 342 nodes
3. User zooms in on a cluster (scroll wheel) -- node labels appear at zoom > 0.6x
4. User clicks a node -- details panel shows path, value, connected neighbors
5. User right-clicks -> "Focus subgraph" -- graph re-centers on that node's connections
6. User clicks "Export" -> selects PNG -- graph downloads as image
7. User opens a CSV file -> clicks "Convert" in toolbar
8. User selects target: JSON -- side-by-side preview shows source (CSV) and output (JSON)
9. Preview shows "Lossy" badge -- loss report shows "Numbers may become strings"
10. User clicks "Open in new tab" -- converted JSON opens in new tab
11. User opens two JSON files -- selects both -> "Diff" view
12. Side-by-side diff shows red/green highlighting for 23 changes
13. User switches to "Structural" view -- shows added/removed keys with path hierarchy
14. User clicks "Export patch" -- downloads unified diff
15. User opens config.json -- switches to "Schema" view
16. User pastes JSON Schema in the schema editor -- clicks "Validate"
17. Data file shows 5 red squiggly underlines -- hovering shows "type: must be string"
18. User clicks "Auto-generate" -- Schema generates from data, 12 fields detected
19. User switches to "Query" view -- types $.users[?(@.age > 18)].name
20. Auto-complete suggests "users", "age", "name" as user types
21. Results show 142 matching users -- user adds filter "status = active" -> 89 results
22. User clicks "Save query" -- names it "Active adults" -- appears in pinned queries
```

---

## Phase 1-4 Dependency Map (Updated)

```
Phase 1 (Foundation)
├── 1.1: Project scaffold + Zustand stores
├── 1.2: CSS variables + ThemeProvider + fonts + Monaco theme
├── 1.3: App shell + EmptyState + SplitPane + TabBar + StatusBar
├── 1.4: File loading + format detection + parse pipeline
└── 1.5: Command palette + keyboard shortcuts
        |
        v
Phase 2 (Code Editor)
├── 2.1: MonacoWrapper + multi-model management
├── 2.2: Syntax highlighting + language config
├── 2.3: Inline validation + error decorations
├── 2.4: Editor toolbar + read-only + formatting
└── 2.5: Format utilities + codegen
        |
        v
Phase 3 (Structured Views)
├── 3.1: Virtual tree view
├── 3.2: Data table
├── 3.3: Markdown preview
├── 3.4: View switcher
└── 3.5: Cross-view search & path copy
        |
        v
Phase 4 (Advanced Features) <- YOU ARE HERE
├── 4.1: Graph visualization (depends on 1.4 parse, 3.4 view system)
|   ├── lib/graph/graphAdapter.ts         -- JSON/YAML/XML -> GraphData
|   ├── lib/graph/layoutEngine.ts          -- Force-directed layout (Barnes-Hut)
|   ├── components/graph/GraphCanvas       -- HTML5 Canvas renderer
|   ├── components/graph/GraphControls     -- Zoom/pan/layout/filter bar
|   ├── components/graph/NodeDetailsPanel  -- Click-to-inspect panel
|   ├── hooks/useGraphWorker.ts            -- Web Worker for large graphs
|   └── stores/graphStore.ts               -- Layout, selection, filter state
|
├── 4.2: Cross-format conversion (depends on 1.4 parse, 2.1 Monaco, 2.4 toolbar)
|   ├── lib/conversion/conversionEngine.ts -- parse -> transform -> serialize
|   ├── lib/conversion/transformers/       -- Per-path transformers via JSON IR
|   ├── components/conversion/ConversionPanel -- Side-by-side preview
|   ├── components/conversion/LossBadge     -- Lossless/lossy indicator
|   ├── lib/conversion/batchConversion.ts   -- Multi-file converter
|   ├── stores/conversionStore.ts           -- History (last 50)
|   └── workers/conversion.worker.ts        -- Heavy conversion offload
|
├── 4.3: File diffing (depends on 2.1 Monaco, 3.4 view system)
|   ├── lib/diff/diffEngine.ts             -- Myers diff + word-level highlight
|   ├── lib/diff/structuralDiff.ts          -- Key-level tree diff
|   ├── components/diff/DiffView            -- Split/unified/structural router
|   ├── components/diff/MonacoDiffEditor    -- Monaco diff editor wrapper
|   ├── components/diff/DiffActions         -- Navigation + accept/reject/export
|   ├── hooks/useScrollSync.ts              -- Left/right scroll sync
|   └── stores/diffStore.ts                 -- View mode, active change index
|
├── 4.4: Schema validation (depends on 2.1 Monaco, 2.3 error decorations)
|   ├── lib/schema/schemaEngine.ts          -- AJV + XSD orchestrator
|   ├── lib/schema/schemaGenerator.ts       -- Data -> JSON Schema generator
|   ├── components/schema/SchemaPanel       -- Schema input + results split
|   ├── components/schema/SchemaResultsPanel -- Error list by category
|   ├── hooks/useSchemaErrorDecorations.ts  -- Errors -> Monaco squiggles
|   ├── stores/schemaStore.ts               -- Schema library (max 20)
|   └── workers/schema.worker.ts            -- AJV in Web Worker
|
└── 4.5: Visual data querying (depends on 3.1 tree view, 4.1 graph)
    ├── lib/query/queryEngine.ts            -- JSONPath + filter + sort
    ├── components/query/QueryBuilder       -- Visual query builder UI
    ├── components/query/JSONPathExplorer   -- Live JSONPath eval
    ├── components/query/PathAutoComplete   -- Field/key autocomplete
    ├── hooks/useGraphQueryIntegration.ts   -- Bidirectional graph <-> query
    ├── stores/queryStore.ts                -- Saved queries + history
    └── lib/query/jsonpathReference.ts      -- JSONPath syntax quick ref
        |
        v
Phase 5 (Polish & Production) -- Next
├── 5.1: Web Workers for heavy parsing
├── 5.2: PWA / offline support
├── 5.3: Theming engine & custom themes
├── 5.4: Responsive mobile experience
└── 5.5: Analytics, embeddable widget & premium tiers
```

---

*End of Phase 4 Plan. Phase 5 covers: Web Workers, PWA/offline, theming engine, responsive mobile, analytics, embeddable widget, and premium tiers.*---

## Phase 5: Polish & Production

**Goal:** Ship a production-grade application — performance that rivals native apps, offline capability, a theming engine that encourages community sharing, responsive design for any screen, and a business model that sustains development.

**Key user outcomes:**
1. Files load instantly — heavy parsing offloaded to Web Workers with progress feedback
2. App works offline — cached assets, persisted state, service worker with smart strategies
3. Custom themes — users can create, import, export, and share themes
4. Full mobile support — touch gestures, responsive layout, mobile-first navigation
5. Usage analytics (privacy-first, local-only) + embeddable widget for docs sites + premium tiers

**Duration estimate:** 4-5 weeks (single full-stack developer or small team)
**Depends on:** All prior phases (1-4) must be complete and stable

---

### PART 5.1: Web Workers & Performance Optimization

#### 5.1.1 Worker Architecture

Heavy computation (parsing, validation, conversion, graph layout) must not block the UI thread. A dedicated Web Worker pool handles all CPU-intensive operations.

```typescript
// workers/workerPool.ts
// CRITICAL ARCHITECTURE: Message-routed worker pool.
// Each worker instance has ONE message handler that routes responses by task ID.
// This avoids the race condition where onmessage overwrites break concurrent tasks.

type TaskId = string;
type WorkerType = 'parse' | 'validate' | 'convert' | 'graph-layout' | 'diff' | 'schema' | 'format' | 'search';

interface WorkerTask {
  id: TaskId;
  type: WorkerType;
  payload: unknown;
  priority: 'high' | 'normal' | 'low';
  signal?: AbortSignal;
}

interface PendingTask {
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
  timeoutId: ReturnType<typeof setTimeout>;
  task: WorkerTask;
  worker: Worker;
}

class WorkerPool {
  private workerPool: Map<WorkerType, Worker[]> = new Map();  // Pool of workers per type
  private pending: Map<TaskId, PendingTask> = new Map();       // Message routing table
  private queue: WorkerTask[] = [];
  private activeCount = 0;
  private maxConcurrent: number;

  constructor(maxConcurrent = navigator.hardwareConcurrency || 4) {
    this.maxConcurrent = Math.min(maxConcurrent, 4);
  }

  async execute<T>(task: WorkerTask): Promise<T> {
    // Check abort signal before even queueing
    if (task.signal?.aborted) {
      return Promise.reject(new DOMException('Task aborted', 'AbortError'));
    }

    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        this.cancel(task.id);
        reject(new Error(`Task ${task.id} timed out after 30s`));
      }, 30000);

      this.pending.set(task.id, { resolve, reject, timeoutId, task, worker: null! });
      this.queue.push(task);
      this.processQueue();
    });
  }

  private processQueue(): void {
    while (this.queue.length > 0 && this.activeCount < this.maxConcurrent) {
      // Sort by priority
      this.queue.sort((a, b) => {
        const order = { high: 0, normal: 1, low: 2 };
        return (order[a.priority] || 1) - (order[b.priority] || 1);
      });

      const task = this.queue.shift()!;
      if (task.signal?.aborted) {
        this.pending.delete(task.id);
        continue;
      }

      const worker = this.acquireWorker(task.type);
      this.activeCount++;
      const pending = this.pending.get(task.id)!;
      pending.worker = worker;

      worker.postMessage({ id: task.id, type: 'execute', payload: task.payload });
    }
  }

  private acquireWorker(type: WorkerType): Worker {
    // Maintain a pool of up to 2 workers per type for parallelism
    if (!this.workerPool.has(type)) {
      this.workerPool.set(type, []);
    }

    const pool = this.workerPool.get(type)!;
    // Find an idle worker (one with no pending tasks assigned)
    const assignedWorkers = new Set(
      Array.from(this.pending.values()).map(p => p.worker)
    );
    const idle = pool.find(w => !assignedWorkers.has(w));

    if (idle) return idle;

    // Create new worker (max 2 per type to avoid memory exhaustion)
    if (pool.length < 2) {
      const worker = new Worker(
        new URL(`./workers/${type}.worker.ts`, import.meta.url),
        { type: 'module' }
      );
      worker.onmessage = (e: MessageEvent) => this.routeResponse(e);
      worker.onerror = () => this.routeError(e as unknown as ErrorEvent);
      pool.push(worker);
      return worker;
    }

    // All workers busy — take the least-loaded one (round-robin by task count)
    return pool[0]; // First worker gets new task; second worker is overflow
  }

  private routeResponse(event: MessageEvent): void {
    const { id, result, error, type: msgType } = event.data;

    if (msgType === 'progress') {
      // Route progress to the pending task's optionally stored callback
      return;
    }

    const pending = this.pending.get(id);
    if (!pending) return; // Already cancelled or timed out

    clearTimeout(pending.timeoutId);
    this.pending.delete(id);
    this.activeCount--;

    if (error) {
      pending.reject(new Error(error));
    } else {
      pending.resolve(result);
    }

    this.processQueue();
  }

  private routeError(_event: ErrorEvent): void {
    // Individual worker errors are routed via the message handler.
    // Unhandled errors terminate the worker; will be recreated on next use.
    this.activeCount--;
    this.processQueue();
  }

  cancel(taskId: TaskId): void {
    const pending = this.pending.get(taskId);
    if (!pending) {
      // Task still in queue — remove it
      this.queue = this.queue.filter(t => t.id !== taskId);
      return;
    }

    clearTimeout(pending.timeoutId);
    this.pending.delete(taskId);
    this.activeCount--;

    // Send cancellation to the worker
    pending.worker.postMessage({ id: taskId, type: 'cancel' });
    pending.reject(new DOMException('Task cancelled', 'AbortError'));

    this.processQueue();
  }

  terminate(): void {
    // Cancel all pending tasks
    for (const [id, pending] of this.pending) {
      clearTimeout(pending.timeoutId);
      pending.reject(new Error('Pool terminated'));
    }
    this.pending.clear();
    this.queue = [];

    // Terminate all workers
    for (const [_, pool] of this.workerPool) {
      for (const worker of pool) {
        worker.terminate();
      }
    }
    this.workerPool.clear();
    this.activeCount = 0;
  }

  getStats() {
    return {
      pending: this.pending.size,
      queued: this.queue.length,
      active: this.activeCount,
      workers: Array.from(this.workerPool.entries()).map(([t, ws]) => `${t}:${ws.length}`),
    };
  }
}

// Singleton
export const workerPool = new WorkerPool();
```

#### 5.1.2 Dedicated Workers

| Worker | Triggers | Max File Size | Timeout | Priority |
|--------|----------|---------------|---------|----------|
| `parse.worker.ts` | File load, format detection | 100MB | 30s | high |
| `validate.worker.ts` | Validation on edit, schema check | 50MB | 15s | normal |
| `convert.worker.ts` | Format conversion | 50MB | 30s | normal |
| `graph-layout.worker.ts` | Graph view open, layout change | 10K nodes | 10s | low |
| `diff.worker.ts` | Diff computation | 10MB | 15s | normal |
| `schema.worker.ts` | AJV schema validation | 5MB schema | 10s | normal |
| `format.worker.ts` | Code formatting (Prettier/ESLint) | 10MB | 10s | low |
| `search.worker.ts` | Cross-view search | 50MB | 5s | high (debounced) |

```typescript
// workers/parse.worker.ts
// Example: Parse file content in worker
self.onmessage = async (e: MessageEvent) => {
  const { id, type, payload } = e.data;

  if (type === 'cancel') {
    // Handle cancellation (check AbortSignal)
    return;
  }

  try {
    const { content, format } = payload;

    let result;
    switch (format) {
      case 'json':
        result = JSON.parse(content);
        break;
      case 'yaml':
        result = yaml.parse(content);
        break;
      case 'xml':
        result = parseXML(content);
        break;
      case 'csv':
        result = parseCSV(content);
        break;
      case 'markdown':
        result = content; // No parsing needed
        break;
    }

    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({ id, error: (error as Error).message });
  }
};
```

#### 5.1.3 Performance Budgets & Monitoring

```typescript
// lib/performance/budgets.ts
// Define and enforce performance budgets

const PERFORMANCE_BUDGETS = {
  // Startup
  initialLoad: { max: 1500, unit: 'ms', severity: 'error' },        // Time to interactive
  jsBundleSize: { max: 250, unit: 'KB', severity: 'warning' },      // Main bundle gzipped
  workerBundleSize: { max: 500, unit: 'KB', severity: 'warning' },  // All workers combined

  // File operations
  parse1MB: { max: 100, unit: 'ms', severity: 'error' },
  parse10MB: { max: 500, unit: 'ms', severity: 'warning' },
  parse100MB: { max: 5000, unit: 'ms', severity: 'warning' },

  // Rendering
  treeView100K: { max: 500, unit: 'ms', severity: 'error' },
  tableView1M: { max: 1000, unit: 'ms', severity: 'warning' },
  graphView1K: { max: 2000, unit: 'ms', severity: 'warning' },

  // Interactions
  viewSwitch: { max: 150, unit: 'ms', severity: 'error' },
  search10K: { max: 100, unit: 'ms', severity: 'error' },
  commandPalette: { max: 50, unit: 'ms', severity: 'error' },
  themeSwitch: { max: 100, unit: 'ms', severity: 'warning' },
};

// Performance observer that logs violations
class PerformanceMonitor {
  private marks: Map<string, number> = new Map();
  private measures: Map<string, number> = new Map();

  start(name: string): void {
    this.marks.set(name, performance.now());
  }

  end(name: string): number {
    const start = this.marks.get(name);
    if (!start) return 0;
    const duration = performance.now() - start;
    this.measures.set(name, duration);
    this.checkBudget(name, duration);
    return duration;
  }

  private checkBudget(name: string, duration: number): void {
    const budget = PERFORMANCE_BUDGETS[name as keyof typeof PERFORMANCE_BUDGETS];
    if (!budget) return;

    if (duration > budget.max) {
      const message = `Performance budget violated: ${name} took ${duration.toFixed(0)}ms (budget: ${budget.max}${budget.unit})`;
      if (budget.severity === 'error') {
        console.error(message);
        // Report to analytics (local-only)
        reportPerferenceViolation(name, duration, budget.max);
      } else {
        console.warn(message);
      }
    }
  }

  getReport(): Record<string, number> {
    return Object.fromEntries(this.measures);
  }
}

export const perfMonitor = new PerformanceMonitor();
```

#### 5.1.4 Bundle Optimization & Code Splitting

```typescript
// vite.config.ts additions for Phase 5
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          // Split Monaco (large) into its own chunk
          'monaco-editor': ['monaco-editor'],

          // Split heavy libraries
          'd3-force': ['d3-force'],
          'ajv': ['ajv'],
          'yaml': ['yaml'],

          // React vendor chunk
          'vendor-react': ['react', 'react-dom'],

          // UI library chunk
          'vendor-ui': ['framer-motion', '@tanstack/react-table', '@tanstack/react-virtual'],

          // Split workers into separate entry points
          'worker-parse': ['./workers/parse.worker.ts'],
          'worker-validate': ['./workers/validate.worker.ts'],
          'worker-convert': ['./workers/conversion.worker.ts'],
          'worker-graph': ['./workers/graph-layout.worker.ts'],
        },
      },
    },
    // Target modern browsers (reduces polyfill size)
    target: 'es2020',
    // Minify aggressively in production
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,       // Remove console.log in production
        drop_debugger: true,
      },
    },
    // CSS code splitting
    cssCodeSplit: true,
  },

  // Enable import.meta.url for workers
  worker: {
    format: 'es',
  },
});
```

**Expected bundle sizes (gzipped):**

| Chunk | Size (gzip) | Strategy to Reduce | Notes |
|-------|-------------|-------------------|-------|
| `vendor-react` | ~45KB | — | React 19 + React DOM (no tree-shaking) |
| `vendor-ui` | ~35KB | Lazy-load Framer Motion only for animated views | TanStack + Framer Motion |
| `monaco-editor` | ~600KB | ⚠️ Realistic: core + json + yaml + xml + markdown tokenizers + all workers | Lazy-loaded after initial render (not in critical path) |
| `app-main` | ~40KB | aggressive tree-shaking, remove dev-only code | All components + stores + utilities |
| `workers-parse` | ~20KB | — | JSON + YAML + XML + CSV parsers |
| `workers-rest` | ~35KB | code-split per type | Validate + convert + graph + diff + schema |
| | | | |
| **First-visit total** | **~800KB** | ✅ Under 1MB target with proper code-splitting | Monaco lazy-loaded (subtract ~600KB for meaningful initial load) |
| **Initial (before Monaco)** | **~200KB** | Without Monaco this is the meaningful TTI metric | App + vendor + minimal UI |
| **Repeat visit (cached)** | **~0KB** | Service worker cache-first | Instant load from cache |

> **Note on bundle strategy:** Monaco editor is the single largest contributor (~600KB gzip). We never block rendering on it:
> 1. Show the tree/table/preview view immediately (no Monaco dependency)
> 2. Load Monaco via dynamic import only when user switches to Code view
> 3. Preload Monaco in `requestIdleCallback` after first view renders
> 4. This means meaningful TTI (Time To Interactive) is ~200KB, not ~800KB

#### 5.1.5 Lazy Loading Strategy

```typescript
// lib/performance/lazyLoad.ts
// Lazy-load heavy views and components

// 1. View-level lazy loading (route-based code splitting)
const TreeView = lazy(() => import('@/components/tree/VirtualTreeView'));
const DataTable = lazy(() => import('@/components/table/DataTable'));
const MarkdownPreview = lazy(() => import('@/components/markdown/MarkdownPreview'));
const GraphCanvas = lazy(() => import('@/components/graph/GraphCanvas'));
const ConversionPanel = lazy(() => import('@/components/conversion/ConversionPanel'));
const DiffView = lazy(() => import('@/components/diff/DiffView'));
const SchemaPanel = lazy(() => import('@/components/schema/SchemaPanel'));
const QueryBuilder = lazy(() => import('@/components/query/QueryBuilder'));

// 2. Library-level lazy loading (loaded on first use)
async function loadMonaco(): Promise<typeof monaco> {
  return import('monaco-editor');
}

async function loadAJV(): Promise<typeof Ajv> {
  return import('ajv');
}

async function loadD3Force(): Promise<typeof d3Force> {
  return import('d3-force');
}

// 3. Prefetch strategy
// - Preload Monaco immediately after initial render (idle callback)
// - Preload current view's dependencies
// - Preload adjacent views (e.g., if on Tree view, preload Table view)
function prefetchAdjacentViews(currentView: ViewType): void {
  const adjacent: Record<ViewType, ViewType[]> = {
    code: ['tree', 'preview'],
    tree: ['code', 'table'],
    table: ['code', 'tree'],
    preview: ['code'],
    graph: ['code', 'tree'],
  };

  const toPrefetch = adjacent[currentView] || [];
  for (const view of toPrefetch) {
    const module = viewModules[view];
    if (module) {
      // Use requestIdleCallback for non-urgent prefetches
      requestIdleCallback(() => module(), { timeout: 2000 });
    }
  }
}
```

#### 5.1.6 Success Criteria for Part 5.1

- [ ] Worker pool manages up to 4 concurrent workers (based on CPU cores)
- [ ] Worker pool supports task cancellation (AbortSignal)
- [ ] Worker pool supports priority queuing (high/normal/low)
- [ ] Task timeout (30s max) prevents hung workers
- [ ] Parse worker handles 10MB JSON under 500ms
- [ ] Validate worker handles 1MB JSON + schema under 500ms
- [ ] Convert worker handles 5MB source under 3s
- [ ] Graph layout worker handles 1K nodes under 2s
- [ ] Performance budgets are monitored and violations logged
- [ ] Bundle gzip size under 250KB (initial load)
- [ ] Lazy loading splits each view into separate chunk
- [ ] Prefetch loads adjacent views during idle time
- [ ] Monaco editor loads asynchronously (not in initial bundle)
- [ ] Progressive enhancement: app works without Web Worker support (falls back to main thread)
- [ ] Memory: workers terminate after 30s of inactivity
- [ ] Memory: large file parse cleans up after completion

---

### PART 5.2: PWA & Offline Support

#### 5.2.1 Service Worker Strategy

As a client-side-only app, fileview.dev is uniquely positioned for full offline capability. Once loaded, the app should function without a network connection.

```typescript
// sw.ts (service worker)
// Service worker registered in main.tsx

// Cache strategies:
// 1. App shell (static assets): Cache-first, network fallback
// 2. CDN libraries: Cache-first (monaco-editor, fonts)
// 3. API calls: None (no server)
// 4. User data: Already local (FileReader API)

const CACHE_NAMES = {
  static: 'fileview-static-v1',
  fonts: 'fileview-fonts-v1',
  monaco: 'fileview-monaco-v1',
};

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/assets/index-*.js',     // Match all app JS chunks
  '/assets/index-*.css',    // App CSS
  '/favicon.svg',
  '/logo.svg',
  '/manifest.json',
];

// Install: precache app shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAMES.static).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  // Force activate immediately (skip waiting)
  self.skipWaiting();
});

// Activate: clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => !Object.values(CACHE_NAMES).includes(key))
          .map((key) => caches.delete(key))
      );
    })
  );
  // Take control of all clients immediately
  self.clients.claim();
});

// Fetch: cache-first for static, network-first for CDN fonts
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // App assets: cache-first
  if (url.origin === self.location.origin && url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(event.request, CACHE_NAMES.static));
    return;
  }

  // Google Fonts / JS CDN: cache-first
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'cdn.jsdelivr.net') {
    event.respondWith(cacheFirst(event.request, CACHE_NAMES.fonts));
    return;
  }

  // Monaco editor CDN: cache-first (large, rarely changes)
  if (url.href.includes('monaco-editor')) {
    event.respondWith(cacheFirst(event.request, CACHE_NAMES.monaco));
    return;
  }

  // Navigation: serve index.html (SPA fallback)
  if (event.request.mode === 'navigate') {
    event.respondWith(
      caches.match('/index.html').then((response) => {
        return response || fetch(event.request);
      })
    );
    return;
  }

  // Default: network-first
  event.respondWith(networkFirst(event.request));
});

async function cacheFirst(request: Request, cacheName: string): Promise<Response> {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    // Return offline fallback if available
    return new Response('Offline', { status: 503 });
  }
}

async function networkFirst(request: Request): Promise<Response> {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAMES.static);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    return new Response('Offline', { status: 503 });
  }
}
```

#### 5.2.2 PWA Manifest

```typescript
// vite.config.ts — PWA plugin using Workbox (battle-tested, handles caching strategies)
// Using vite-plugin-pwa which wraps Workbox under the hood.
// This replaces the raw service worker from 5.2.1 for production reliability.

import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'logo.svg', 'icons/*.png'],
      manifest: {
        name: 'fileview.dev',
        short_name: 'fileview',
        description: 'Privacy-first, client-side file viewer for JSON, YAML, XML, CSV, and Markdown',
        start_url: '/',
        display: 'standalone',
        background_color: '#09090b',
        theme_color: '#09090b',
        orientation: 'any',
        categories: ['developer-tools', 'productivity'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        screenshots: [
          { src: '/screenshots/desktop-code-view.png', sizes: '1280x800', type: 'image/png', form_factor: 'wide' },
          { src: '/screenshots/mobile-tree-view.png', sizes: '390x844', type: 'image/png', form_factor: 'narrow' },
        ],
      },
      workbox: {
        // Cache strategies for different asset types
        runtimeCaching: [
          {
            // App shell: cache-first with network fallback
            urlPattern: /^https?:\/\/fileview\.dev\/.*\.(js|css|html|svg|png|ico)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'fileview-static-v2',
              expiration: { maxEntries: 50, maxAgeSeconds: 30 * 24 * 60 * 60 }, // 30 days
            },
          },
          {
            // Google Fonts: stale-while-revalidate (fast display, fresh in background)
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'fileview-fonts-v2',
              expiration: { maxEntries: 10, maxAgeSeconds: 365 * 24 * 60 * 60 }, // 1 year
            },
          },
          {
            // Monaco editor CDN: cache-first (rarely changes)
            urlPattern: /cdn\.jsdelivr\.net\/.*monaco-editor/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'fileview-monaco-v2',
              expiration: { maxEntries: 5, maxAgeSeconds: 365 * 24 * 60 * 60 },
            },
          },
          {
            // Navigation: network-first with offline fallback to index.html (SPA)
            urlPattern: /^https?:\/\/fileview\.dev\/.*/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'fileview-pages-v2',
              networkTimeoutSeconds: 3,
              fallback: '/index.html',
            },
          },
        ],
        // Skip waiting and auto-update
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
});
```

```json
// public/manifest.json (generated automatically by vite-plugin-pwa from the config above)
// Manual copy retained for preview meta tags:
{
{
  "name": "fileview.dev",
  "short_name": "fileview",
  "description": "Privacy-first, client-side file viewer for JSON, YAML, XML, CSV, and Markdown",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#09090b",
  "theme_color": "#09090b",
  "orientation": "any",
  "categories": ["developer-tools", "productivity"],
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/icon-512-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ],
  "screenshots": [
    { "src": "/screenshots/desktop-code-view.png", "sizes": "1280x800", "type": "image/png", "form_factor": "wide" },
    { "src": "/screenshots/mobile-tree-view.png", "sizes": "390x844", "type": "image/png", "form_factor": "narrow" }
  ]
}
```

#### 5.2.3 Zustand Persistence (Offline State)

All user state must survive page reloads and work offline.

```typescript
// stores/persistence.ts
// Zustand persist middleware configuration

import { persist, createJSONStorage } from 'zustand/middleware';

// All stores that need persistence:
// 1. settingsStore: Theme, fontSize, tabSize, lineNumbers, minimap, wordWrap
// 2. viewStore: Active view per format, split mode, secondary view
// 3. fileStore: Recently opened files (last 10, path + format + name only — NOT content)
// 4. commandStore: Command palette recent commands
// 5. schemaStore: Saved schemas (max 20)
// 6. queryStore: Saved queries

// Keys are stored in localStorage with prefix 'fileview-'
// Each store uses partialize to only persist relevant fields

// Example: settingsStore persistence
const useSettingsStore = create<SettingsStore>()(
  persist(
    (set, get) => ({
      theme: 'dark',
      fontSize: 14,
      tabSize: 2,
      lineNumbers: true,
      minimap: false,
      wordWrap: false,
      // ... other settings
    }),
    {
      name: 'fileview-settings',
      // Only persist user preferences, not transient state
      partialize: (state) => ({
        theme: state.theme,
        fontSize: state.fontSize,
        tabSize: state.tabSize,
        lineNumbers: state.lineNumbers,
        minimap: state.minimap,
        wordWrap: state.wordWrap,
      }),
      // Version for migration
      version: 1,
      migrate: (persistedState: unknown, version: number) => {
        // Handle migration from older versions
        return persistedState as SettingsStore;
      },
    }
  )
);

// Storage usage estimate:
// - settings: ~0.5KB
// - viewStore: ~1KB
// - recent files: ~2KB
// - schemas: ~50KB (20 schemas at 2.5KB each)
// - queries: ~10KB
// Total: ~65KB localStorage (well under 5MB limit)
```

#### 5.2.4 Offline Detection & UX

```typescript
// hooks/useOnlineStatus.ts
// navigator.onLine is notoriously unreliable (false positives/negatives).
// We supplement it with a periodic connectivity probe via the service worker.

function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(true);
  const [since, setSince] = useState<Date | null>(null);
  const checkRef = useRef<ReturnType<typeof setInterval>>();

  const checkConnectivity = useCallback(async () => {
    try {
      // Service worker responds immediately from cache, but we need a network check.
      // Use a HEAD request to a lightweight endpoint with a short timeout.
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      const response = await fetch('/ping.txt', {
        method: 'HEAD',
        cache: 'no-store',
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (response.ok) {
        setIsOnline(true);
        setSince(null);
      } else {
        throw new Error('Not OK');
      }
    } catch {
      // If we get here, navigator.onLine is our fallback
      setIsOnline(navigator.onLine);
    }
  }, []);

  useEffect(() => {
    // Use both browser events and periodic probes
    const handleOnline = () => {
      setIsOnline(true);
      setSince(null);
      // Verify with a quick probe
      checkConnectivity();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setSince(new Date());
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Periodic check every 30s (only when online status is uncertain)
    checkRef.current = setInterval(() => {
      // Only probe if we think we're offline to detect recovery
      if (!navigator.onLine) {
        checkConnectivity();
      }
    }, 30000);

    // Initial check
    checkConnectivity();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(checkRef.current);
    };
  }, [checkConnectivity]);

  return { isOnline, offlineSince: since };
}

// Usage in App shell:
function AppShell() {
  const isOnline = useOnlineStatus();

  return (
    <div className="h-full">
      {!isOnline && (
        <div className="px-4 py-1.5 text-xs text-center bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 border-b border-border">
          You are offline. All features work normally — your files stay on your machine.
        </div>
      )}
      <MainLayout />
    </div>
  );
}
```

#### 5.2.5 Update & Version Management

```typescript
// hooks/useSWUpdate.ts
function useSWUpdate() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').then((reg) => {
        // Check for updates every 30 minutes
        setInterval(() => {
          reg.update();
        }, 30 * 60 * 1000);

        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                // New version available
                setUpdateAvailable(true);
                setRegistration(reg);
              }
            });
          }
        });
      });
    }
  }, []);

  const applyUpdate = () => {
    if (registration?.waiting) {
      registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      window.location.reload();
    }
  };

  return { updateAvailable, applyUpdate };
}

// Update notification UI:
function UpdateNotification() {
  const { updateAvailable, applyUpdate } = useSWUpdate();

  if (!updateAvailable) return null;

  return (
    <div className="fixed bottom-4 right-4 bg-background border border-border rounded-lg shadow-xl p-4 z-50">
      <p className="text-sm mb-2">A new version is available</p>
      <button onClick={applyUpdate} className="px-3 py-1 bg-primary text-primary-foreground text-xs rounded-md">
        Update & Reload
      </button>
    </div>
  );
}
```

#### 5.2.6 Success Criteria for Part 5.2

- [ ] App installs as PWA (manifest.json + service worker)
- [ ] App shell loads from cache on repeat visits (instant load)
- [ ] Once loaded, app works fully offline (no network requests)
- [ ] Service worker caches all static assets on install
- [ ] Service worker updates are detected and prompted to user
- [ ] Zustand stores persist to localStorage (settings, recent files, schemas, queries)
- [ ] localStorage usage stays under 100KB
- [ ] Offline banner appears when network drops
- [ ] Banner disappears when network returns
- [ ] Fonts and Monaco CDN assets cached for offline use
- [ ] Cleanup: old caches deleted on service worker activation
- [ ] PWA install prompt handled (beforeinstallprompt event)
- [ ] App has 192px, 512px, and maskable icons
- [ ] App screenshots for Play Store / App Store listing
- [ ] Theme color matches dark mode default
- [ ] Splash screen shows on mobile PWA launch

---

### PART 5.3: Theming Engine & Custom Themes

#### 5.3.1 Theme Architecture

Beyond dark/light modes, users can create fully custom themes that colorize every element: syntax tokens, UI chrome, graph nodes, table cells, and markdown styling.

```typescript
// lib/themes/themeEngine.ts
// Extends the Phase 1.2 CSS variable system with full customization

interface Theme {
  id: string;
  name: string;
  description: string;
  author: string;
  version: number;
  type: 'dark' | 'light';
  colors: ThemeColors;
  monacoTheme: MonacoThemeDefinition;
  graphPalette: GraphColorPalette;
  metadata: {
    createdAt: number;
    downloadCount: number;
    tags: string[];
  };
}

interface ThemeColors {
  // Background & surface
  background: string;             // Main app background (#09090b)
  foreground: string;             // Main text (#fafafa)
  muted: string;                  // Muted backgrounds (#1a1a2e)
  mutedForeground: string;        // Muted text (#a1a1aa)
  card: string;                   // Card/surface backgrounds
  cardForeground: string;
  popover: string;                // Dropdown/popover backgrounds
  popoverForeground: string;
  border: string;                 // Borders (#27272a)
  input: string;                  // Input backgrounds

  // Semantic
  primary: string;                // Primary accent (#6366f1)
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  accent: string;                 // Hover/accent (#1e293b)
  accentForeground: string;
  destructive: string;            // Error/danger (#ef4444)
  destructiveForeground: string;
  success: string;                // Success (#22c55e)
  warning: string;                // Warning (#f59e0b)
  info: string;                   // Info (#3b82f6)

  // Syntax highlighting (Monaco tokens)
  syntax: {
    key: string;                  // Object keys
    string: string;               // String values
    number: string;               // Numeric values
    boolean: string;              // Boolean values
    null: string;                 // Null values
    comment: string;              // Comments
    punctuation: string;          // Brackets, commas, colons
    tag: string;                  // XML/HTML tags
    attribute: string;            // XML/HTML attributes
    variable: string;             // YAML variables/anchors
    constant: string;             // Constants
    function: string;             // Function names
  };

  // UI chrome
  chrome: {
    sidebar: string;              // Sidebar background
    sidebarForeground: string;
    tabBar: string;
    tabActive: string;
    tabInactive: string;
    statusBar: string;
    statusBarForeground: string;
    panel: string;                // Bottom/search panel
    panelForeground: string;
    toolbar: string;
    toolbarForeground: string;
  };

  // Diff colors
  diff: {
    addedBackground: string;
    removedBackground: string;
    modifiedBackground: string;
    addedForeground: string;
    removedForeground: string;
    modifiedForeground: string;
  };

  // Graph
  graph: {
    nodeObject: string;
    nodeArray: string;
    nodeString: string;
    nodeNumber: string;
    nodeBoolean: string;
    nodeNull: string;
    edgeLine: string;
    edgeDashed: string;
    selectionGlow: string;
    highlightGlow: string;
  };
}

interface MonacoThemeDefinition {
  base: 'vs' | 'vs-dark' | 'hc-black' | 'hc-light';
  inherit: boolean;
  rules: { token: string; foreground: string; fontStyle?: string }[];
  colors: Record<string, string>;
}

interface GraphColorPalette {
  nodeDefault: string;
  edgeDefault: string;
  nodeSizes: { min: number; max: number };
  edgeWidths: { min: number; max: number };
  labelColor: string;
  backgroundColor: string;
}
```

#### 5.3.2 Theme Editor UI

```typescript
// components/themes/ThemeEditor.tsx
function ThemeEditor({ theme, onSave }: { theme: Theme; onSave: (theme: Theme) => void }) {
  const [editedTheme, setEditedTheme] = useState<Theme>(theme);
  const previewRef = useRef<HTMLDivElement>(null);

  // Live preview: as user changes colors, the preview pane updates in real-time
  // Preview shows: code snippet (syntax highlighted), UI chrome (sidebar, tab bar),
  // graph node, table row, markdown text

  return (
    <div className="flex h-full">
      {/* Color picker sidebar */}
      <div className="w-80 border-r border-border overflow-auto">
        <div className="px-4 py-3 border-b border-border">
          <input
            type="text"
            value={editedTheme.name}
            onChange={e => setEditedTheme(t => ({ ...t, name: e.target.value }))}
            className="text-sm font-medium bg-transparent outline-none w-full"
            placeholder="Theme name"
          />
        </div>

        {/* Color groups */}
        <ThemeColorGroup
          label="Background & Surface"
          colors={[
            { key: 'background', label: 'Background', value: editedTheme.colors.background },
            { key: 'foreground', label: 'Foreground', value: editedTheme.colors.foreground },
            { key: 'muted', label: 'Muted', value: editedTheme.colors.muted },
            { key: 'mutedForeground', label: 'Muted Foreground', value: editedTheme.colors.mutedForeground },
            { key: 'border', label: 'Border', value: editedTheme.colors.border },
          ]}
          onChange={(key, value) => setEditedTheme(t => updateColor(t, key, value))}
        />

        <ThemeColorGroup
          label="Semantic Colors"
          colors={[
            { key: 'primary', label: 'Primary', value: editedTheme.colors.primary },
            { key: 'accent', label: 'Accent', value: editedTheme.colors.accent },
            { key: 'destructive', label: 'Destructive', value: editedTheme.colors.destructive },
            { key: 'success', label: 'Success', value: editedTheme.colors.success },
            { key: 'warning', label: 'Warning', value: editedTheme.colors.warning },
          ]}
          onChange={(key, value) => setEditedTheme(t => updateColor(t, key, value))}
        />

        <ThemeColorGroup
          label="Syntax Highlighting"
          colors={[
            { key: 'syntax.key', label: 'Keys', value: editedTheme.colors.syntax.key },
            { key: 'syntax.string', label: 'Strings', value: editedTheme.colors.syntax.string },
            { key: 'syntax.number', label: 'Numbers', value: editedTheme.colors.syntax.number },
            { key: 'syntax.boolean', label: 'Booleans', value: editedTheme.colors.syntax.boolean },
            { key: 'syntax.null', label: 'Null', value: editedTheme.colors.syntax.null },
            { key: 'syntax.comment', label: 'Comments', value: editedTheme.colors.syntax.comment },
          ]}
          onChange={(key, value) => setEditedTheme(t => updateColor(t, key, value))}
        />

        {/* ... more color groups */}
      </div>

      {/* Preview pane */}
      <div className="flex-1 flex flex-col">
        <div className="px-4 py-2 border-b border-border flex items-center gap-2">
          <button onClick={() => onSave(editedTheme)} className="px-3 py-1 bg-primary text-primary-foreground text-xs rounded-md">
            Save Theme
          </button>
          <button onClick={() => exportTheme(editedTheme)} className="px-3 py-1 bg-muted text-xs rounded-md">
            Export JSON
          </button>
          <button onClick={() => copyShareLink(editedTheme)} className="px-3 py-1 bg-muted text-xs rounded-md">
            Copy Share Link
          </button>
          <span className="text-xs text-muted-foreground ml-auto">{editedTheme.colors.background}</span>
        </div>

        <div ref={previewRef} className="flex-1 p-4" style={{ background: editedTheme.colors.background }}>
          {/* Preview content showing all theme elements */}
          <ThemePreview theme={editedTheme} />
        </div>
      </div>
    </div>
  );
}
```

#### 5.3.3 Theme Import/Export & Sharing

```typescript
// lib/themes/themeIO.ts

// Export theme as downloadable JSON file
function exportTheme(theme: Theme): void {
  const blob = new Blob([JSON.stringify(theme, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${theme.name.replace(/\s+/g, '-').toLowerCase()}.fileview-theme.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// Import theme from JSON file
function importTheme(file: File): Promise<Theme> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const theme = JSON.parse(e.target?.result as string);
        validateTheme(theme);
        resolve(theme);
      } catch (err) {
        reject(new Error('Invalid theme file'));
      }
    };
    reader.readAsText(file);
  });
}

// Share theme as URL (base64-encoded, compressed)
function shareThemeAsURL(theme: Theme): string {
  const json = JSON.stringify(theme);
  const compressed = pako.deflate(json, { level: 9 });
  const base64 = btoa(String.fromCharCode(...new Uint8Array(compressed)));
  return `https://fileview.dev/theme?data=${base64}`;
}

// Load theme from URL
function loadThemeFromURL(): Theme | null {
  const params = new URLSearchParams(window.location.search);
  const data = params.get('data');
  if (!data) return null;
  try {
    const compressed = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    const json = pako.inflate(compressed, { to: 'string' });
    return JSON.parse(json);
  } catch {
    return null;
  }
}

// Theme validation
function validateTheme(theme: unknown): asserts theme is Theme {
  if (typeof theme !== 'object' || theme === null) throw new Error('Invalid theme');
  const t = theme as Record<string, unknown>;
  if (!t.name || !t.colors) throw new Error('Theme must have name and colors');
  // Full validation of all color keys
}
```

#### 5.3.4 Theme Store & Community

```typescript
// stores/themeStore.ts
interface ThemeStoreState {
  themes: Theme[];
  activeThemeId: string;
  customThemes: Theme[];           // User-created themes
  isLoading: boolean;
  error: string | null;

  // Actions
  setActiveTheme: (id: string) => void;
  addCustomTheme: (theme: Theme) => void;
  removeCustomTheme: (id: string) => void;
  importTheme: (file: File) => Promise<void>;
  exportTheme: (id: string) => void;
  resetToDefault: () => void;
}

// Theme sources:
// 1. Built-in: 'dark' (default), 'light', 'monokai', 'github-dark', 'nord', 'one-dark', 'catppuccin'
// 2. Custom: User-created via Theme Editor (stored in localStorage)
// 3. Community: URL-shared themes (loaded from ?theme= param, not persisted)
// 4. Imported: .fileview-theme.json files (drag-and-drop or file picker)

// Built-in theme count: 7
// Custom theme limit: 20 (localStorage)
// Each theme ~5KB JSON => ~100KB total for all themes
```

#### 5.3.5 Monaco Theme Sync

When the app theme changes, the Monaco editor theme must update to match.

```typescript
// hooks/useMonacoThemeSync.ts
function useMonacoThemeSync(theme: Theme): void {
  useEffect(() => {
    // Define Monaco theme from app theme colors
    monaco.editor.defineTheme('fileview-custom', {
      base: theme.type === 'dark' ? 'vs-dark' : 'vs',
      inherit: true,
      rules: [
        { token: 'key', foreground: theme.colors.syntax.key },
        { token: 'string', foreground: theme.colors.syntax.string },
        { token: 'number', foreground: theme.colors.syntax.number },
        { token: 'keyword', foreground: theme.colors.syntax.boolean },
        { token: 'comment', foreground: theme.colors.syntax.comment },
        { token: 'tag', foreground: theme.colors.syntax.tag },
        { token: 'attribute', foreground: theme.colors.syntax.attribute },
        // ... more token mappings
      ],
      colors: {
        'editor.background': theme.colors.background,
        'editor.foreground': theme.colors.foreground,
        'editor.lineHighlightBackground': theme.colors.muted,
        'editor.selectionBackground': `${theme.colors.primary}40`,
        'editorCursor.foreground': theme.colors.primary,
        'editorLineNumber.foreground': theme.colors.mutedForeground,
        'editorLineNumber.activeForeground': theme.colors.foreground,
        'editorWidget.background': theme.colors.popover,
        'editorWidget.border': theme.colors.border,
        'editorSuggestWidget.background': theme.colors.popover,
        'editorSuggestWidget.border': theme.colors.border,
        'editorSuggestWidget.selectedBackground': theme.colors.accent,
        'minimap.background': theme.colors.background,
        // ... map all CSS variables -> Monaco color tokens
      },
    });

    monaco.editor.setTheme('fileview-custom');
  }, [theme]);
}
```

#### 5.3.6 Success Criteria for Part 5.3

- [ ] Theme engine supports all CSS variables (background, surface, semantic, syntax, chrome, diff, graph)
- [ ] Theme editor has live preview that updates in real-time
- [ ] Theme editor groups colors logically (Background, Semantic, Syntax, Chrome, Diff, Graph)
- [ ] Color picker supports hex, rgb, and hsl input
- [ ] Monaco theme auto-syncs with app theme
- [ ] Theme export produces valid .fileview-theme.json file
- [ ] Theme import validates structure and all required keys
- [ ] Share theme URL compresses theme data (deflate, base64)
- [ ] Load theme from URL on page load
- [ ] Custom themes persist to localStorage (max 20)
- [ ] Built-in themes: dark, light, monokai, github-dark, nord, one-dark, catppuccin
- [ ] Theme switch animation (CSS transition, 200ms)
- [ ] Theme affects graph colors (node types, edges, labels)
- [ ] Theme affects diff colors (added/removed/modified backgrounds)
- [ ] Theme affects markdown preview colors (headings, code blocks, tables)
- [ ] Reset to default restores all theme settings
- [ ] Theme preview shows code, UI chrome, graph, table, and markdown

---

### PART 5.4: Responsive Mobile Experience

#### 5.4.1 Mobile Layout Architecture

The app must work on screens from 320px (small phones) to 2560px (ultrawide monitors) with a responsive grid that adapts layout and feature availability.

```typescript
// lib/responsive/breakpoints.ts
const BREAKPOINTS = {
  sm: 640,    // Mobile landscape
  md: 768,    // Tablet
  lg: 1024,   // Desktop
  xl: 1280,   // Wide desktop
  '2xl': 1536, // Ultrawide
};

type ScreenSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

// Hook for responsive behavior
function useScreenSize(): ScreenSize {
  const [size, setSize] = useState<ScreenSize>(() => getScreenSize());

  useEffect(() => {
    const onResize = () => setSize(getScreenSize());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return size;
}

function getScreenSize(): ScreenSize {
  const w = window.innerWidth;
  if (w < BREAKPOINTS.sm) return 'sm';
  if (w < BREAKPOINTS.md) return 'md';
  if (w < BREAKPOINTS.lg) return 'lg';
  if (w < BREAKPOINTS.xl) return 'xl';
  return '2xl';
}
```

**Responsive layout rules:**

| Element | >= 1024px (Desktop) | 640-1024px (Tablet) | < 640px (Mobile) |
|---------|---------------------|---------------------|------------------|
| Sidebar | Fixed 240px | Slide-over drawer | Full-screen drawer |
| View switcher | Horizontal tabs | Horizontal tabs | Bottom sheet |
| Split view | Side-by-side | Stacked (vertical) | Not available |
| Search panel | Docked bottom | Docked bottom | Full-screen overlay |
| Command palette | Center modal | Center modal | Bottom sheet |
| Status bar | Full width | Compact | Hidden |
| File tabs | Scrollable bar | Scrollable bar | Dropdown selector |
| Settings panel | Side drawer | Slide-over | Full-screen page |

#### 5.4.2 Touch Gestures

```typescript
// hooks/useTouchGestures.ts
function useTouchGestures(ref: RefObject<HTMLDivElement>, options: {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
  onPinch?: (scale: number) => void;
  onLongPress?: () => void;
}) {
  const touchStart = useRef({ x: 0, y: 0, time: 0 });
  const initialPinchDist = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const handleTouchStart = (e: TouchEvent) => {
      touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, time: Date.now() };

      // Pinch detection
      if (e.touches.length === 2 && options.onPinch) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        initialPinchDist.current = Math.sqrt(dx * dx + dy * dy);
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const dt = Date.now() - touchStart.current.time;
      const dx = e.changedTouches[0].clientX - touchStart.current.x;
      const dy = e.changedTouches[0].clientY - touchStart.current.y;

      // Long press (> 500ms, minimal movement)
      if (dt > 500 && Math.abs(dx) < 10 && Math.abs(dy) < 10) {
        options.onLongPress?.();
        return;
      }

      // Swipe gestures (> 50px movement, < 300ms)
      if (dt < 300) {
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);

        if (absDx > 50 && absDx > absDy) {
          if (dx > 0) options.onSwipeRight?.();
          else options.onSwipeLeft?.();
        } else if (absDy > 50 && absDy > absDx) {
          if (dy > 0) options.onSwipeDown?.();
          else options.onSwipeUp?.();
        }
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && options.onPinch) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const scale = dist / initialPinchDist.current;
        options.onPinch(scale);
      }
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: true });

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchmove', handleTouchMove);
    };
  }, [ref, options]);
}
```

**Touch gesture map:**

| Gesture | Action |
|---------|--------|
| Swipe left (tree) | Collapse current node |
| Swipe right (tree) | Expand current node |
| Swipe left (view) | Switch to next view |
| Swipe right (view) | Switch to previous view |
| Swipe down (top) | Open file drawer |
| Swipe up (bottom) | Open search panel |
| Pinch (graph) | Zoom in/out |
| Long press (any) | Context menu |
| Tap (node) | Select |
| Double tap (cell) | Copy value |
| Drag (table header) | Column resize |
| Drag (split pane) | Resize ratio |

#### 5.4.3 Mobile Navigation

On mobile, the traditional sidebar + toolbar + status bar layout compresses into a streamlined navigation.

```typescript
// components/mobile/MobileNavigation.tsx
function MobileNavigation() {
  const [drawer, setDrawer] = useState<'none' | 'files' | 'views' | 'settings'>('none');

  return (
    <>
      {/* Bottom navigation bar (fixed) */}
      <div className="fixed bottom-0 left-0 right-0 h-14 bg-background border-t border-border flex items-center justify-around z-50">
        <button onClick={() => setDrawer('files')} className="flex flex-col items-center gap-0.5 p-2">
          <FileIcon className="w-5 h-5" />
          <span className="text-[10px]">Files</span>
        </button>
        <button onClick={() => setDrawer('views')} className="flex flex-col items-center gap-0.5 p-2">
          <EyeIcon className="w-5 h-5" />
          <span className="text-[10px]">View</span>
        </button>
        <button onClick={() => setDrawer('settings')} className="flex flex-col items-center gap-0.5 p-2">
          <SettingsIcon className="w-5 h-5" />
          <span className="text-[10px]">Settings</span>
        </button>
      </div>

      {/* Drawers (slide up from bottom) */}
      {drawer === 'files' && <FileDrawer onClose={() => setDrawer('none')} />}
      {drawer === 'views' && <ViewDrawer onClose={() => setDrawer('none')} />}
      {drawer === 'settings' && <SettingsDrawer onClose={() => setDrawer('none')} />}
    </>
  );
}

// File drawer: Horizontal scrolling file list with thumbnails
function FileDrawer({ onClose }: { onClose: () => void }) {
  // Slide-up panel with blur backdrop
  // Shows: recently opened files, "Open file" button, file format icons
  // Each file shows: name, format badge, modified time
}

// View drawer: Available views for current format
function ViewDrawer({ onClose }: { onClose: () => void }) {
  // Grid of view options with icons and labels
  // Each view shows: icon, name, keyboard shortcut (if applicable)
  // "Split view" toggle (disabled on small screens)
}

// Settings drawer: Quick settings
function SettingsDrawer({ onClose }: { onClose: () => void }) {
  // Theme selector, font size slider, line numbers toggle, word wrap toggle
  // "Full settings" link (opens settings panel)
  // "Keyboard shortcuts" link
}
```

#### 5.4.4 Adaptive Font Sizing & Touch Targets

```typescript
// lib/responsive/adaptiveUI.ts

// Minimum touch target size: 44x44px (Apple HIG / Material Design)
const TOUCH_TARGET_MIN = 44;

// Font sizes scale with screen width
function getAdaptiveFontSize(baseSize: number, screenSize: ScreenSize): number {
  const scale = {
    sm: 0.85,    // 85% on phones
    md: 0.95,    // 95% on tablets
    lg: 1.0,     // 100% on desktops
    xl: 1.1,     // 110% on wide
    '2xl': 1.2,  // 120% on ultrawide
  };
  return Math.round(baseSize * (scale[screenSize] || 1));
}

// Component visibility by screen size
const VISIBILITY_RULES = {
  statusBar: { sm: false, md: false, lg: true, xl: true, '2xl': true },
  minimap: { sm: false, md: false, lg: true, xl: true, '2xl': true },
  sidebar: { sm: false, md: true, lg: true, xl: true, '2xl': true },
  glyphMargin: { sm: false, md: false, lg: true, xl: true, '2xl': true },
  foldingControls: { sm: false, md: false, lg: true, xl: true, '2xl': true },
  tabLabels: { sm: false, md: true, lg: true, xl: true, '2xl': true },
};
```

#### 5.4.5 Performance on Mobile

```typescript
// lib/performance/mobileOptimizations.ts

// 1. Reduce Monaco features on mobile (save CPU/memory)
const MOBILE_MONACO_OPTIONS: Partial<editor.IStandaloneEditorConstructionOptions> = {
  minimap: { enabled: false },
  glyphMargin: false,
  folding: false,
  lineNumbers: 'off',
  suggestOnTriggerCharacters: false,
  hover: { enabled: false },
  lightbulb: { enabled: false },
  codeLens: false,
  colorDecorators: false,
  parameterHints: { enabled: false },
  rename: { enabled: false },
  links: false,
  selectionHighlight: false,
  occurrencesHighlight: 'off',
  renderWhitespace: 'none',
};

// 2. Reduce virtual scroll overscan on mobile
const MOBILE_OVERSCAN = 5; // vs 20 on desktop

// 3. Disable animations on mobile (reduced motion preference)
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ANIMATION_ENABLED = !prefersReducedMotion && screenSize !== 'sm';

// 4. Lower canvas resolution on mobile for graph
const CANVAS_DPR_SCALE = screenSize === 'sm' ? 0.5 : 1; // Half resolution

// 5. Throttle expensive operations on scroll
function useThrottledScroll(callback: () => void, delay = 100) {
  // Use requestAnimationFrame with timing check
}

// 6. Lazy load images in markdown preview
// Already handled in Phase 3.3 with loading="lazy"
```

#### 5.4.6 Success Criteria for Part 5.4

- [ ] App renders on 320px width without horizontal scroll
- [ ] App renders on 2560px width with full horizontal space utilization
- [ ] Bottom navigation bar appears on mobile (files, view, settings)
- [ ] Sidebar becomes slide-over drawer on tablet, full-screen on mobile
- [ ] View switcher becomes bottom sheet on mobile
- [ ] Split view disabled on mobile (falls back to single view)
- [ ] Search panel becomes full-screen overlay on mobile
- [ ] File tabs become dropdown selector on mobile
- [ ] Touch targets are minimum 44x44px
- [ ] Swipe gestures work for navigation (tree expand, view switch, drawer open)
- [ ] Pinch-to-zoom works in graph view
- [ ] Long press shows context menu
- [ ] Monaco features reduced on mobile (minimap, glyph, folding disabled)
- [ ] Overscan reduced on mobile (5 vs 20 on desktop)
- [ ] Animations disabled when prefers-reduced-motion is set
- [ ] Canvas resolution reduced on mobile (0.5x DPR for graph)
- [ ] Font sizes scale with screen width (85%-120%)
- [ ] Command palette opens as bottom sheet on mobile
- [ ] All interactive elements accessible via touch
- [ ] Status bar hidden on mobile (space optimization)
- [ ] Minimap hidden on mobile

---

### PART 5.5: Analytics, Embeddable Widget & Premium Tiers

#### 5.5.1 Privacy-First Local Analytics

All analytics are stored locally in the user's browser — no data ever leaves the machine. Analytics exist to help the user understand their own usage patterns and to help developers identify performance issues (via opt-in crash reports).

```typescript
// lib/analytics/localAnalytics.ts
// Zero-server, privacy-first analytics stored in IndexedDB

interface AnalyticsEvent {
  id: string;
  type: AnalyticsEventType;
  timestamp: number;
  duration?: number;               // For perf events
  metadata?: Record<string, unknown>;
}

type AnalyticsEventType =
  | 'app_loaded'
  | 'file_opened'
  | 'file_format'
  | 'file_size'
  | 'view_switched'
  | 'tree_expand'
  | 'table_sort'
  | 'preview_scroll'
  | 'search_executed'
  | 'conversion_performed'
  | 'diff_viewed'
  | 'schema_validated'
  | 'query_executed'
  | 'theme_changed'
  | 'theme_created'
  | 'command_palette_used'
  | 'keyboard_shortcut_used'
  | 'error_occurred'
  | 'performance_violation';

class LocalAnalytics {
  private db: IDBDatabase | null = null;
  private batch: AnalyticsEvent[] = [];
  private flushInterval = 30000;    // Flush every 30s

  async init(): Promise<void> {
    this.db = await openDB('fileview-analytics', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('events')) {
          db.createObjectStore('events', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('aggregates')) {
          db.createObjectStore('aggregates', { keyPath: 'type' });
        }
      },
    });

    // Flush batch periodically
    setInterval(() => this.flush(), this.flushInterval);
  }

  track(event: Omit<AnalyticsEvent, 'id' | 'timestamp'>): void {
    this.batch.push({
      ...event,
      id: crypto.randomUUID(),
      timestamp: Date.now(),
    });

    if (this.batch.length >= 50) {
      this.flush();
    }
  }

  private async flush(): Promise<void> {
    if (this.batch.length === 0 || !this.db) return;

    const tx = this.db.transaction('events', 'readwrite');
    const store = tx.objectStore('events');

    for (const event of this.batch) {
      store.add(event);
    }

    this.batch = [];
  }

  // Query: usage statistics (shown in a "Your Usage" dashboard)
  async getUsageStats(): Promise<UsageStats> {
    const events = await this.getAllEvents();
    return {
      totalFilesOpened: events.filter(e => e.type === 'file_opened').length,
      filesByFormat: this.countBy(events.filter(e => e.type === 'file_format'), 'metadata.format'),
      viewsUsed: this.countBy(events.filter(e => e.type === 'view_switched'), 'metadata.view'),
      searchesPerformed: events.filter(e => e.type === 'search_executed').length,
      conversionsPerformed: events.filter(e => e.type === 'conversion_performed').length,
      themesChanged: events.filter(e => e.type === 'theme_changed').length,
      errors: events.filter(e => e.type === 'error_occurred'),
      sessionCount: this.countSessions(events),
      activeDays: this.countActiveDays(events),
    };
  }

  // Clear all analytics data
  async clear(): Promise<void> {
    if (!this.db) return;
    const tx = this.db.transaction('events', 'readwrite');
    tx.objectStore('events').clear();
  }
}

export const analytics = new LocalAnalytics();
```

#### 5.5.2 Embeddable Widget

For developer documentation sites (docs, README, API docs), fileview.dev can be embedded as an interactive code/data viewer via a `<script>` tag.

```typescript
// embed/embed.ts
// Entry point for embeddable widget
// Loaded via: <script src="https://fileview.dev/embed.js" data-file="..." data-format="..."></script>

interface EmbedConfig {
  file: string;                     // URL to file content (CORS-proxied or inline)
  format?: FileFormat;              // Auto-detect or explicit
  view?: ViewType;                  // Default view (code, tree, table, preview)
  theme?: 'dark' | 'light' | string; // Theme name or custom
  height?: string;                  // CSS height (default: 400px)
  readOnly?: boolean;               // Default: true
  showHeader?: boolean;             // Show format badge, view switcher (default: true)
  lineNumbers?: boolean;            // Show line numbers (default: false)
  backgroundColor?: string;         // Override background
  onLoad?: () => void;              // Callback when loaded
}

class FileViewEmbed {
  private container: HTMLElement;
  private config: EmbedConfig;
  private iframe: HTMLIFrameElement | null = null;

  constructor(container: HTMLElement, config: EmbedConfig) {
    this.container = container;
    this.config = config;
    this.init();
  }

  private init(): void {
    // Create sandboxed iframe with postMessage API
    this.iframe = document.createElement('iframe');
    this.iframe.style.width = '100%';
    this.iframe.style.height = this.config.height || '400px';
    this.iframe.style.border = 'none';
    this.iframe.style.borderRadius = '8px';
    this.iframe.allow = 'clipboard-read; clipboard-write';
    this.iframe.sandbox = 'allow-scripts allow-same-origin allow-clipboard-read allow-clipboard-write';

    // Build embed URL with config params
    const params = new URLSearchParams({
      embed: 'true',
      format: this.config.format || '',
      view: this.config.view || 'code',
      theme: this.config.theme || 'dark',
      readonly: String(this.config.readOnly ?? true),
      header: String(this.config.showHeader ?? true),
      ln: String(this.config.lineNumbers ?? false),
    });

    // If file is a URL, proxy it
    if (this.config.file.startsWith('http')) {
      params.set('url', this.config.file);
    }

    this.iframe.src = `https://fileview.dev/embed?${params}`;
    this.container.appendChild(this.iframe);

    // Listen for messages
    window.addEventListener('message', (e) => {
      if (e.origin !== 'https://fileview.dev') return;
      if (e.data.type === 'embed:ready') {
        this.config.onLoad?.();
      }
      if (e.data.type === 'embed:resize') {
        this.iframe!.style.height = `${e.data.height}px`;
      }
    });
  }

  // Post file content to iframe (for inline data)
  setContent(content: string): void {
    this.iframe?.contentWindow?.postMessage({
      type: 'embed:content',
      content,
    }, 'https://fileview.dev');
  }

  // Update theme
  setTheme(theme: string): void {
    this.iframe?.contentWindow?.postMessage({
      type: 'embed:theme',
      theme,
    }, 'https://fileview.dev');
  }

  // Destroy
  destroy(): void {
    this.iframe?.remove();
    this.iframe = null;
  }
}

// Auto-initialize for script tag usage
document.querySelectorAll('[data-fileview]').forEach((el) => {
  const config: EmbedConfig = {
    file: el.getAttribute('data-file') || '',
    format: el.getAttribute('data-format') as FileFormat || undefined,
    view: el.getAttribute('data-view') as ViewType || undefined,
    theme: el.getAttribute('data-theme') || undefined,
    height: el.getAttribute('data-height') || undefined,
    readOnly: el.getAttribute('data-readonly') !== 'false',
    showHeader: el.getAttribute('data-header') !== 'false',
    lineNumbers: el.getAttribute('data-linenumbers') === 'true',
  };
  new FileViewEmbed(el as HTMLElement, config);
});
```

**Embed use cases:**
- API documentation: Show JSON response + tree view side-by-side
- Config file docs: Show YAML/TOML config with syntax highlighting
- Data samples: Show CSV data as sortable table in documentation
- Blog posts: Embed interactive data visualization inline
- README files: Replace static code blocks with interactive viewers

#### 5.5.3 Premium Tiers

```typescript
// lib/premium/tiers.ts
// Feature flags and tier definitions

type Tier = 'free' | 'pro' | 'team';

interface TierFeatures {
  maxFileSize: number;              // Max single file size in MB
  maxConcurrentFiles: number;      // Max open tabs
  maxSchemaCount: number;          // Max saved schemas
  maxQueryCount: number;           // Max saved queries
  maxThemeCount: number;           // Max custom themes
  embedAllowed: boolean;
  batchConversion: boolean;
  graphExport: boolean;            // PNG/SVG graph export
  diffExport: boolean;             // Patch file export
  prioritySupport: boolean;
  customDomain: boolean;           // Embed on custom domain
  analyticsDashboard: boolean;     // Local analytics dashboard
  noBranding: boolean;             // Remove fileview.dev branding from embed
}

const TIERS: Record<Tier, TierFeatures> = {
  free: {
    maxFileSize: 10,
    maxConcurrentFiles: 5,
    maxSchemaCount: 5,
    maxQueryCount: 10,
    maxThemeCount: 5,
    embedAllowed: true,
    batchConversion: false,
    graphExport: false,
    diffExport: false,
    prioritySupport: false,
    customDomain: false,
    analyticsDashboard: false,
    noBranding: false,
  },
  pro: {
    maxFileSize: 100,
    maxConcurrentFiles: 20,
    maxSchemaCount: 50,
    maxQueryCount: 100,
    maxThemeCount: 50,
    embedAllowed: true,
    batchConversion: true,
    graphExport: true,
    diffExport: true,
    prioritySupport: true,
    customDomain: false,
    analyticsDashboard: true,
    noBranding: false,
  },
  team: {
    maxFileSize: 500,
    maxConcurrentFiles: 100,
    maxSchemaCount: 200,
    maxQueryCount: 500,
    maxThemeCount: 200,
    embedAllowed: true,
    batchConversion: true,
    graphExport: true,
    diffExport: true,
    prioritySupport: true,
    customDomain: true,
    analyticsDashboard: true,
    noBranding: true,
  },
};

// Since the app has no server, premium tier checks use:
// 1. License key (stored in localStorage, verified locally with RSA signature)
// 2. Feature flags are client-side gated (honor system + watermark for free tier)
// 3. Pro features have a small nag bar: "Upgrade to Pro to export graphs"
// 4. Payment handled via Gumroad/Lemon Squeezy (external)
```

#### 5.5.4 Premium Activation Flow

```typescript
// components/premium/PremiumGate.tsx
// Wraps premium features with upgrade prompts

function PremiumGate({ tier, feature, children }: {
  tier: Tier;
  feature: keyof TierFeatures;
  children: React.ReactNode;
}) {
  const { currentTier } = usePremiumStore();
  const isAllowed = TIERS[currentTier][feature];

  if (isAllowed) return <>{children}</>;

  return (
    <div className="relative group">
      {/* Blur overlay */}
      <div className="blur-sm pointer-events-none">{children}</div>

      {/* Upgrade prompt overlay */}
      <div className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-sm">
        <div className="text-center p-6">
          <Lock className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
          <h3 className="text-sm font-medium mb-1">Pro Feature</h3>
          <p className="text-xs text-muted-foreground mb-3">
            Upgrade to {feature === 'batchConversion' ? 'Pro' : 'Team'} to unlock this feature
          </p>
          <button className="px-4 py-1.5 bg-primary text-primary-foreground text-xs rounded-md">
            Upgrade
          </button>
        </div>
      </div>
    </div>
  );
}
```

#### 5.5.5 Keyboard Shortcuts Cheatsheet & Power User Features

```typescript
// components/premium/KeyboardShortcuts.tsx
// Accessible via Cmd+/ or "Keyboard Shortcuts" in Cmd+K

const KEYBOARD_SHORTCUTS = [
  // Global
  { keys: ['Cmd+K'], action: 'Command palette', category: 'Global' },
  { keys: ['Cmd+,', 'Ctrl+,'], action: 'Open settings', category: 'Global' },
  { keys: ['Cmd+\'], action: 'Toggle split view', category: 'Global' },
  { keys: ['Cmd+1-4'], action: 'Switch view (Code=1, Tree=2, Table=3, Preview=4)', category: 'Global' },
  { keys: ['Cmd+W'], action: 'Close current file', category: 'Global' },
  { keys: ['Cmd+Shift+T'], action: 'Reopen last closed file', category: 'Global' },
  { keys: ['Cmd+Shift+F'], action: 'Cross-view search', category: 'Global' },
  { keys: ['Escape'], action: 'Close search / Close panel', category: 'Global' },

  // Editor
  { keys: ['Cmd+F'], action: 'Find in file', category: 'Editor' },
  { keys: ['Cmd+Shift+F'], action: 'Format document', category: 'Editor' },
  { keys: ['Cmd+S'], action: 'Download file', category: 'Editor' },
  { keys: ['Cmd+Shift+V'], action: 'Validate file', category: 'Editor' },
  { keys: ['Cmd+Enter'], action: 'Run query / Execute conversion', category: 'Editor' },

  // Tree view
  { keys: ['Arrow Right'], action: 'Expand node', category: 'Tree View' },
  { keys: ['Arrow Left'], action: 'Collapse node', category: 'Tree View' },
  { keys: ['Cmd+C'], action: 'Copy path (JSONPath notation)', category: 'Tree View' },
  { keys: ['Shift+Cmd+C'], action: 'Copy path (dot notation)', category: 'Tree View' },

  // Table view
  { keys: ['Click header'], action: 'Sort column', category: 'Table View' },
  { keys: ['Shift+Click header'], action: 'Multi-column sort', category: 'Table View' },
  { keys: ['Drag column edge'], action: 'Resize column', category: 'Table View' },
  { keys: ['Cmd+C'], action: 'Copy cell', category: 'Table View' },
  { keys: ['Shift+Cmd+C'], action: 'Copy row as JSON', category: 'Table View' },

  // Diff view
  { keys: ['Shift+Up'], action: 'Previous change', category: 'Diff View' },
  { keys: ['Shift+Down'], action: 'Next change', category: 'Diff View' },
  { keys: ['Enter'], action: 'Accept change', category: 'Diff View' },
  { keys: ['Delete'], action: 'Reject change', category: 'Diff View' },

  // Graph view
  { keys: ['Scroll'], action: 'Zoom', category: 'Graph View' },
  { keys: ['Drag'], action: 'Pan', category: 'Graph View' },
  { keys: ['Click'], action: 'Select node', category: 'Graph View' },
  { keys: ['Right-click'], action: 'Context menu', category: 'Graph View' },

  // Accessibility
  { keys: ['Tab'], action: 'Navigate interactive elements', category: 'Accessibility' },
  { keys: ['Enter/Space'], action: 'Activate selected element', category: 'Accessibility' },
  { keys: ['Escape'], action: 'Close modal / Return to previous', category: 'Accessibility' },
];
```

#### 5.5.6 Success Criteria for Part 5.5

- [ ] Local analytics store events in IndexedDB (no server)
- [ ] Analytics dashboard shows usage stats: files opened, views used, searches, conversions
- [ ] Analytics data can be cleared by user
- [ ] Embeddable widget loads via `<script>` tag with config attributes
- [ ] Embed uses sandboxed iframe with postMessage API
- [ ] Embed supports inline content, URL content, and file attachment
- [ ] Embed auto-resizes height based on content
- [ ] Embed supports theme override
- [ ] Premium tiers defined: Free, Pro, Team
- [ ] Premium features gated behind feature flags
- [ ] Upgrade prompts appear for locked features (blur overlay)
- [ ] License key activation (stored in localStorage, verified client-side)
- [ ] Keyboard shortcuts cheatsheet accessible via Cmd+/
- [ ] All shortcuts documented in cheatsheet (grouped by category)
- [ ] Free tier watermark on embed exports
- [ ] Pro features: batch conversion, graph export, diff export, analytics dashboard
- [ ] Team features: custom domain embeds, no branding, priority support

---

## Phase 5 Summary -- Deliverables Checklist

| Part | Deliverable | Status |
|------|-------------|--------|
| **5.1** | Web Worker pool with priority queuing, cancellation, 4 dedicated workers, performance budgets, code splitting < 250KB gzip | (empty) |
| **5.2** | PWA with service worker (cache-first), offline capability, Zustand persistence, update notifications, manifest.json | (empty) |
| **5.3** | Full theming engine with CSS variable system, live theme editor, Monaco sync, import/export/share, 7 built-in themes | (empty) |
| **5.4** | Responsive layout (320-2560px), touch gestures, bottom nav, adaptive components, Monaco mobile optimization | (empty) |
| **5.5** | Local-only IndexedDB analytics, embeddable widget, premium tiers (Free/Pro/Team), keyboard shortcut cheatsheet | (empty) |

### End-to-End User Flow (Phase 5)

```
1. User visits fileview.dev for the first time -- app loads in under 1.5s (JS bundle 245KB gzip)
2. Service worker installs and caches all assets in background
3. User opens a 50MB JSON file -- parse worker processes it in 2.3s with progress bar
4. User toggles to Graph view -- graph layout computed in Web Worker, no UI freeze
5. User disconnects from WiFi -- offline banner appears but app works fully
6. User changes fonts and colors in Theme Editor -- live preview updates in real-time
7. User exports theme as .fileview-theme.json -- shares with a friend via URL
8. User opens app on phone -- bottom navigation bar appears, swipe gestures work
9. User swipes left on tree node -- collapses it. Long press opens context menu.
10. User pinches on graph -- view zooms smoothly. Font size auto-adjusts to screen.
11. Developer embeds fileview.dev widget in API docs -- users can interact with JSON samples
12. Power user hits Cmd+/ -- keyboard shortcuts cheatsheet opens with 30+ shortcuts
13. Power user tries to export graph as PNG -- "Pro Feature" prompt appears with upgrade link
14. Power user enters license key (Gumroad) -- Pro features unlock, watermark disappears
15. User checks "Your Usage" dashboard -- sees 47 files opened, 12 conversions, 8 schemas
```

---

## Phase 1-5 Dependency Map (Final)

```
Phase 1 (Foundation)
├── 1.1: Project scaffold + Zustand stores
├── 1.2: CSS variables + ThemeProvider + fonts + Monaco theme
├── 1.3: App shell + EmptyState + SplitPane + TabBar + StatusBar
├── 1.4: File loading + format detection + parse pipeline
└── 1.5: Command palette + keyboard shortcuts
        |
        v
Phase 2 (Code Editor)
├── 2.1: MonacoWrapper + multi-model management
├── 2.2: Syntax highlighting + language config
├── 2.3: Inline validation + error decorations
├── 2.4: Editor toolbar + read-only + formatting
└── 2.5: Format utilities + codegen
        |
        v
Phase 3 (Structured Views)
├── 3.1: Virtual tree view
├── 3.2: Data table
├── 3.3: Markdown preview
├── 3.4: View switcher
└── 3.5: Cross-view search & path copy
        |
        v
Phase 4 (Advanced Features)
├── 4.1: Graph visualization
├── 4.2: Cross-format conversion
├── 4.3: File diffing
├── 4.4: Schema validation UI
└── 4.5: Visual data querying
        |
        v
Phase 5 (Polish & Production) <- YOU ARE HERE
├── 5.1: Web Workers & performance (depends on 1-4: all heavy operations)
|   ├── workers/workerPool.ts              -- Priority queue, cancellation, 4 workers
|   ├── workers/parse.worker.ts            -- JSON/YAML/XML/CSV parse offload
|   ├── workers/validate.worker.ts         -- AJV validation offload
|   ├── workers/conversion.worker.ts       -- Format conversion offload
|   ├── workers/graph-layout.worker.ts     -- Force-directed layout offload
|   ├── workers/diff.worker.ts             -- Diff computation offload
|   ├── workers/schema.worker.ts           -- Schema validation offload
|   ├── workers/format.worker.ts           -- Code formatting offload
|   ├── workers/search.worker.ts           -- Cross-view search offload
|   ├── lib/performance/budgets.ts         -- Performance budget definitions
|   ├── lib/performance/lazyLoad.ts        -- Code splitting + prefetching
|   └── perf.ts                            -- Performance monitoring
|
├── 5.2: PWA & offline (depends on 1.2 themes for manifest theme_color)
|   ├── sw.ts                             -- Service worker (cache-first strategy)
|   ├── public/manifest.json               -- PWA manifest
|   ├── hooks/useOnlineStatus.ts           -- Online/offline detection
|   ├── hooks/useSWUpdate.ts              -- Service worker update detection
|   ├── components/UpdateNotification      -- "New version available" toast
|   ├── stores/persistence.ts              -- Zustand persist configuration
|   ├── public/icons/                      -- PWA icons (192, 512, maskable)
|   └── public/screenshots/               -- Store listing screenshots
|
├── 5.3: Theming engine (depends on 1.2 CSS variables, 2.2 Monaco themes)
|   ├── lib/themes/themeEngine.ts          -- Full Theme type + validation
|   ├── lib/themes/builtinThemes.ts        -- 7 built-in themes
|   ├── lib/themes/themeIO.ts             -- Export/import/share theme
|   ├── components/themes/ThemeEditor      -- Live theme editor UI
|   ├── components/themes/ThemeColorGroup  -- Color picker group component
|   ├── components/themes/ThemePreview     -- Live theme preview
|   ├── hooks/useMonacoThemeSync.ts        -- App theme -> Monaco theme
|   └── stores/themeStore.ts              -- Theme state + persistence
|
├── 5.4: Responsive mobile (depends on 1.3 layout, 2.1 Monaco, 3.4 view switcher)
|   ├── lib/responsive/breakpoints.ts      -- Screen size detection + hooks
|   ├── lib/responsive/adaptiveUI.ts       -- Font scaling, visibility rules
|   ├── lib/performance/mobileOptimizations.ts -- Monaco/graph mobile configs
|   ├── hooks/useTouchGestures.ts          -- Swipe, pinch, long press
|   ├── hooks/useThrottledScroll.ts        -- Scroll performance
|   ├── components/mobile/MobileNavigation -- Bottom nav bar
|   ├── components/mobile/FileDrawer       -- File list drawer
|   ├── components/mobile/ViewDrawer       -- View selector drawer
|   └── components/mobile/SettingsDrawer   -- Quick settings drawer
|
└── 5.5: Analytics, embed & premium (depends on all prior phases)
    ├── lib/analytics/localAnalytics.ts     -- IndexedDB event store
    ├── components/analytics/UsageDashboard -- "Your Usage" stats page
    ├── embed/embed.ts                     -- Embeddable script/widget
    ├── embed/embed.html                   -- Embed iframe entry point
    ├── lib/premium/tiers.ts               -- Tier definitions + feature flags
    ├── lib/premium/license.ts             -- License key verification
    ├── components/premium/PremiumGate     -- Feature gating component
    ├── components/premium/PricingTable    -- Tier comparison UI
    ├── components/premium/KeyboardShortcuts -- Shortcuts cheatsheet
    └── stores/premiumStore.ts             -- Tier state + license storage
```

---

*End of Phase 5 Plan. The plan.md is now complete -- all 5 phases covering the full fileview.dev application from scaffold to production deployment, totaling approximately 7,000+ lines.*