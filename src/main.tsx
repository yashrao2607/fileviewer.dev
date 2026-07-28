import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { initI18n } from './lib/i18n/setup';
import { initMonitoring, installGlobalErrorHandlers } from './lib/monitoring/monitoring';
import './styles/globals.css';

// Monitoring first, so failures during start-up are still captured. Both calls
// are non-blocking and degrade to no-ops when unconfigured.
void initMonitoring();
installGlobalErrorHandlers();
initI18n();

const container = document.getElementById('root');

if (!container) {
  throw new Error('Root container #root is missing from index.html');
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
