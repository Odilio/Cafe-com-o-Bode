import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx';
import { registerVitePreloadErrorRecovery } from './utils/lazyWithRetry.ts';
import './index.css';

registerVitePreloadErrorRecovery();

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
