/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ENV?: 'development' | 'preview' | 'production';
  readonly VITE_APP_VERSION?: string;
  readonly VITE_SENTRY_DSN?: string;
  readonly VITE_ANALYTICS_ENABLED?: string;
  readonly VITE_MAX_FILE_SIZE_MB?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.svg?react' {
  import type * as React from 'react';

  const ReactComponent: React.FC<React.SVGProps<SVGSVGElement>>;
  export default ReactComponent;
}
