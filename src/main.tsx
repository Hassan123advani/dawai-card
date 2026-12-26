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

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // Some browsers refuse this (private windows, for example). The site works the same, only without the offline copy.
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => undefined));
}
