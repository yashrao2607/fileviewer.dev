import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/globals.css';
import { EmbedApp } from './EmbedApp';

const container = document.getElementById('root');

if (!container) {
  throw new Error('Root container #root is missing from embed.html');
}

createRoot(container).render(
  <StrictMode>
    <EmbedApp />
  </StrictMode>,
);
