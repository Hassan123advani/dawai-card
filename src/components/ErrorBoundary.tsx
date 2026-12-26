import { Component, type ReactNode } from 'react';
import { pick } from '../data/words';
import { getState } from '../lib/state';

const TRIED = 'nuskha:reloaded';

/** Keeps a broken page from turning into an empty one. Says what to do next. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    // After a new release an open tab may ask for a file that is gone. Loading once more fixes that, but never in a loop.
    const missingFile = /dynamically imported module|module script|preload/i.test(error.message);
    const last = Number(sessionStorage.getItem(TRIED) ?? 0);
    if (missingFile && navigator.onLine && Date.now() - last > 30_000) {
      sessionStorage.setItem(TRIED, String(Date.now()));
      window.location.reload();
    }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const t = pick(getState().settings.lang);
    return (
      <main id="main" className="page narrow">
        <h1>{t('This page did not open', 'Yeh panna nahi khula')}</h1>
        <p>
          {navigator.onLine
            ? t('Your saved data is safe. Open the page again.', 'Aap ka save kiya hua data mehfooz hai. Panna dobara kholein.')
            : t(
                'There is no internet, and this page is not on your phone yet. Connect once and open it again.',
                'Internet nahi hai, aur yeh panna abhi phone mein nahi. Ek dafa internet se jur kar dobara kholein.',
              )}
        </p>
        <div>
          <button type="button" className="btn main" onClick={() => window.location.reload()}>
            {t('Open again', 'Dobara kholein')}
          </button>
        </div>
      </main>
    );
  }
}
