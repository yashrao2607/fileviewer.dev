/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ENV?: 'development' | 'preview' | 'production';
  readonly VITE_APP_VERSION?: string;
  readonly VITE_SENTRY_DSN?: string;
  readonly VITE_ANALYTICS_ENABLED?: string;
  readonly VITE_MAX_FILE_SIZE_MB?: string;
  /** Both required for preference sync; absent means the app contacts nothing. */
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.svg?react' {
  import type * as React from 'react';

  const ReactComponent: React.FC<React.SVGProps<SVGSVGElement>>;
  export default ReactComponent;
}
