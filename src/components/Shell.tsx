import { ALargeSmall, ClipboardList, Languages, Menu, Pill, ScanSearch, Smartphone, Store } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { dp } from '../data/principles';
import { useT } from '../lib/i18n';
import { setInspect, useInspect } from '../lib/inspect';
import { setSettings, useOnline, useSlice } from '../lib/state';
import { Inspector } from './Inspector';
import { Modal } from './ui';

function Brand() {
  return (
    <Link to="/" className="brand" aria-label="Nuskha, home">
      <span className="mark" aria-hidden>
        <i />
        <i />
        <i />
      </span>
      <span className="name">Nuskha</span>
      <span className="ur" lang="ur" aria-hidden>
        نسخہ
      </span>
    </Link>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { t, lang } = useT();
  const { bigText } = useSlice('settings');
  const [menu, setMenu] = useState(false);
  const inspect = useInspect().on;
  const live = useSlice('live');
  const online = useOnline();
  const { pathname } = useLocation();

  useEffect(() => {
    document.documentElement.classList.toggle('big', bigText);
  }, [bigText]);
  useEffect(() => {
    // Roman Urdu is Urdu written in Latin letters; screen readers and browsers use this tag for it.
    document.documentElement.lang = lang === 'ru' ? 'ur-Latn' : 'en';
  }, [lang]);
  const firstPage = useRef(true);
  useEffect(() => {
    setMenu(false);
    window.scrollTo(0, 0);
    const moved = !firstPage.current;
    firstPage.current = false;
    // Pages load on demand, so wait for the heading, then name the tab after it.
    const timer = window.setInterval(() => {
      const main = document.getElementById('main');
      const heading = main?.querySelector('h1');
      if (!main || !heading) return;
      window.clearInterval(timer);
      document.title = pathname === '/' ? 'Nuskha' : `${heading.textContent}, Nuskha`;
      // Screen readers and keyboards continue from the new page, unless the page already put the cursor in a field.
      if (moved && !(document.activeElement instanceof HTMLInputElement)) {
        main.tabIndex = -1;
        main.focus({ preventScroll: true });
      }
    }, 40);
    return () => window.clearInterval(timer);
  }, [pathname, lang]);

  const roles = [
    { to: '/patient', icon: Pill, label: t('Patient', 'Mareez') },
    { to: '/store', icon: Store, label: t('Medical store', 'Medical store') },
    { to: '/project', icon: ClipboardList, label: t('Project file', 'Project file') },
  ];

  const tools = (withText: boolean) => (
    <>
      <button type="button" className="btn quiet" onClick={() => setSettings({ lang: lang === 'en' ? 'ru' : 'en' })}>
        <Languages size={22} aria-hidden />
        {lang === 'en' ? 'Roman Urdu' : 'English'}
      </button>
      <button
        type="button"
        className="btn quiet"
        aria-pressed={bigText}
        onClick={() => setSettings({ bigText: !bigText })}
        aria-label={t('Bigger text', 'Bara text')}
      >
        <ALargeSmall size={26} aria-hidden />
        {withText && (bigText ? t('Normal text size', 'Aam text') : t('Bigger text', 'Bara text'))}
      </button>
      <button
        type="button"
        className="btn quiet"
        aria-pressed={inspect}
        onClick={() => (setInspect({ on: !inspect, only: null }), setMenu(false))}
      >
        <ScanSearch size={22} aria-hidden />
        {inspect ? t('Hide design labels', 'Design labels chupayein') : t('Design labels', 'Design labels')}
      </button>
    </>
  );

  return (
    <div className={`shell ${pathname === '/' ? '' : 'has-bar'}`}>
      <a href="#main" className="skip">
        {t('Skip to content', 'Seedha content par')}
      </a>
      <header className="topbar">
        <div className="topbar-in">
          <Brand />
          <nav className="roles" aria-label={t('Sections', 'Hissay')}>
            {roles.map(({ to, icon: Icon, label }) => (
              <NavLink key={to} to={to}>
                <Icon size={20} aria-hidden />
                {label}
              </NavLink>
            ))}
          </nav>
          <div
            className="top-tools"
            {...(pathname === '/' ? dp('accessibility', 'Local language and bigger text are one press away on every page.') : {})}
          >
            {tools(false)}
          </div>
          {live && (
            <Link
              to="/live"
              className={`live-chip ${online ? 'ok' : 'warn'}`}
              aria-label={
                online
                  ? t(`Connected, ${live.phones} phones joined`, `Jura hua, ${live.phones} phone`)
                  : t(`No connection, ${live.outbox.length} waiting`, `Rabta nahi, ${live.outbox.length} intezar mein`)
              }
            >
              <Smartphone size={18} aria-hidden />
              <span className="num" aria-hidden>
                {online ? live.phones : live.outbox.length}
              </span>
              <span className="more" aria-hidden>
                {online ? t('phones', 'phone') : t('waiting', 'ruki hui')}
              </span>
            </Link>
          )}
          <button type="button" className="btn quiet menu-btn" onClick={() => setMenu(true)} aria-haspopup="dialog">
            <Menu size={24} aria-hidden />
            {t('Menu', 'Menu')}
          </button>
        </div>
      </header>

      {children}

      <footer className="foot">
        <div>
          <p>
            {t(
              'Nuskha helps you read and remember a prescription. It does not give medical advice. Always check with your doctor or pharmacist before you take, change or stop a medicine. Stores, stock and prices here are samples made for a student project.',
              'Nuskha parchi parhne aur yaad rakhne mein madad karta hai. Yeh medical mashwara nahi deta. Dawai lene, badalne ya band karne se pehle hamesha doctor ya pharmacist se poochein. Yahan ke stores, stock aur qeematein student project ke liye banaye gaye namoone hain.',
            )}
          </p>
        </div>
      </footer>

      {menu && (
        <Modal title={t('Menu', 'Menu')} onClose={() => setMenu(false)}>
          <nav className="menu-list" aria-label={t('Sections', 'Hissay')}>
            {roles.map(({ to, icon: Icon, label }) => (
              <Link key={to} to={to} className="btn" onClick={() => setMenu(false)}>
                <Icon size={22} aria-hidden />
                {label}
              </Link>
            ))}
          </nav>
          <div className="menu-list">
            <Link to="/live" className="btn quiet" onClick={() => setMenu(false)}>
              <Smartphone size={22} aria-hidden />
              {t('Connect two phones', 'Do phone jorein')}
            </Link>
            {tools(true)}
          </div>
        </Modal>
      )}
      {inspect && <Inspector />}
    </div>
  );
}

export function SubNav({
  label,
  items,
}: {
  label: string;
  items: { to: string; end?: boolean; icon: typeof Pill; text: string; short?: string; count?: number }[];
}) {
  return (
    <nav className="subnav" aria-label={label}>
      <ul>
        {items.map(({ to, end, icon: Icon, text, short, count }) => (
          <li key={to}>
            <NavLink to={to} end={end}>
              <Icon size={22} aria-hidden />
              <span className={short ? 'long' : undefined}>{text}</span>
              {short && <span className="short">{short}</span>}
              {Boolean(count) && <span className="dot num">{count}</span>}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
