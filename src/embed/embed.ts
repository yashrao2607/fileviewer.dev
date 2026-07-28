/**
 * Embeddable widget loader.
 *
 * Built as its own entry (`embed.js`) and dropped into a docs site with a
 * script tag. It renders nothing itself: it creates a sandboxed iframe pointing
 * at `/embed` on this origin, so the host page never runs fileview's code and
 * fileview never touches the host page's DOM beyond the container it was given.
 *
 *   <div data-fileview data-file="https://…/api.json" data-view="tree"></div>
 *   <script src="https://fileview.dev/embed.js" defer></script>
 */

export interface EmbedConfig {
  /** A URL to fetch, or inline content supplied through `setContent`. */
  file?: string;
  format?: string;
  view?: string;
  theme?: string;
  /** CSS height. Ignored when `autoResize` is on. */
  height?: string;
  showHeader?: boolean;
  lineNumbers?: boolean;
  autoResize?: boolean;
  onLoad?: () => void;
}

/** Height bounds for auto-resize, so a huge file cannot take over the page. */
const MIN_HEIGHT = 160;
const MAX_HEIGHT = 1200;

const DEFAULT_HEIGHT = '400px';

/** The origin serving this script, which is also the iframe's origin. */
function scriptOrigin(): string {
  const current = document.currentScript as HTMLScriptElement | null;
  if (current?.src) {
    try {
      return new URL(current.src).origin;
    } catch {
      // Fall through to the page's origin.
    }
  }
  return window.location.origin;
}

const ORIGIN = scriptOrigin();

export class FileViewEmbed {
  private iframe: HTMLIFrameElement | null = null;
  private readonly onMessage: (event: MessageEvent) => void;

  constructor(
    private readonly container: HTMLElement,
    private readonly config: EmbedConfig,
  ) {
    this.onMessage = (event) => this.handleMessage(event);
    this.mount();
  }

  private buildUrl(): string {
    const params = new URLSearchParams({ embed: '1' });

    if (this.config.file) params.set('url', this.config.file);
    if (this.config.format) params.set('format', this.config.format);
    if (this.config.view) params.set('view', this.config.view);
    if (this.config.theme) params.set('theme', this.config.theme);
    if (this.config.showHeader === false) params.set('header', '0');
    if (this.config.lineNumbers) params.set('ln', '1');

    // `.html` so the widget works on any static host, not only one
    // configured with a rewrite.
    return `${ORIGIN}/embed.html?${params.toString()}`;
  }

  private mount(): void {
    const iframe = document.createElement('iframe');

    iframe.src = this.buildUrl();
    iframe.title = 'fileview.dev viewer';
    iframe.loading = 'lazy';
    iframe.style.width = '100%';
    iframe.style.height = this.config.height ?? DEFAULT_HEIGHT;
    iframe.style.border = 'none';
    iframe.style.borderRadius = '8px';
    iframe.style.colorScheme = 'normal';
    iframe.allow = 'clipboard-write';

    // No `allow-same-origin`: the frame is a different origin from the host
    // page, so it cannot reach into it, and the host cannot reach in either.
    // Scripts are all it needs.
    iframe.setAttribute('sandbox', 'allow-scripts allow-popups');

    this.container.appendChild(iframe);
    this.iframe = iframe;

    window.addEventListener('message', this.onMessage);
  }

  private handleMessage(event: MessageEvent): void {
    // Only this widget's own frame may drive it.
    if (event.origin !== ORIGIN || event.source !== this.iframe?.contentWindow) return;

    const data = event.data as { type?: string; height?: number };

    if (data?.type === 'fileview:ready') {
      this.config.onLoad?.();
      return;
    }

    if (data?.type === 'fileview:resize' && this.config.autoResize && this.iframe) {
      const height = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, Number(data.height) || MIN_HEIGHT));
      this.iframe.style.height = `${height}px`;
    }
  }

  /** Show content the host page already has, without a network fetch. */
  setContent(content: string, format?: string): void {
    this.iframe?.contentWindow?.postMessage({ type: 'fileview:content', content, format }, ORIGIN);
  }

  setTheme(theme: string): void {
    this.iframe?.contentWindow?.postMessage({ type: 'fileview:theme', theme }, ORIGIN);
  }

  destroy(): void {
    window.removeEventListener('message', this.onMessage);
    this.iframe?.remove();
    this.iframe = null;
  }
}

/** Read a widget's configuration from its `data-` attributes. */
export function configFromElement(element: HTMLElement): EmbedConfig {
  const attribute = (name: string): string | undefined =>
    element.getAttribute(`data-${name}`) ?? undefined;

  return {
    ...(attribute('file') !== undefined ? { file: attribute('file') as string } : {}),
    ...(attribute('format') !== undefined ? { format: attribute('format') as string } : {}),
    ...(attribute('view') !== undefined ? { view: attribute('view') as string } : {}),
    ...(attribute('theme') !== undefined ? { theme: attribute('theme') as string } : {}),
    ...(attribute('height') !== undefined ? { height: attribute('height') as string } : {}),
    showHeader: attribute('header') !== 'false',
    lineNumbers: attribute('linenumbers') === 'true',
    autoResize: attribute('autoresize') === 'true',
  };
}

/** Mount every `[data-fileview]` element on the page. */
export function mountAll(root: ParentNode = document): FileViewEmbed[] {
  return [...root.querySelectorAll<HTMLElement>('[data-fileview]')]
    .filter((element) => element.dataset.fileviewMounted !== 'true')
    .map((element) => {
      element.dataset.fileviewMounted = 'true';
      return new FileViewEmbed(element, configFromElement(element));
    });
}

declare global {
  interface Window {
    FileViewEmbed?: typeof FileViewEmbed;
  }
}

// Expose the class so a host page can create widgets by hand, then mount the
// declarative ones. `defer` guarantees the DOM is parsed, but a `type="module"`
// script can still land before a late-injected container.
if (typeof window !== 'undefined') {
  window.FileViewEmbed = FileViewEmbed;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => mountAll(), { once: true });
  } else {
    mountAll();
  }
}
