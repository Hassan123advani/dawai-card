import '@fontsource-variable/atkinson-hyperlegible-next/wght.css';
import '@fontsource/kalam/latin-400.css';
import '@fontsource/noto-nastaliq-urdu/arabic-400.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/base.css';
import './styles/shell.css';
import './styles/patient.css';
import './styles/store.css';
import './styles/project.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// After a new release, a tab left open may ask for a file that no longer exists. Loading the page again fixes it.
window.addEventListener('vite:preloadError', () => window.location.reload());

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('/sw.js'));
}
