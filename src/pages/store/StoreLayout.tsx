import { ChartColumn, History, Package, ReceiptText, ScanBarcode, Smartphone, Users } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { SubNav } from '../../components/Shell';
import { toast } from '../../components/toast';
import { useAct } from '../../components/useAct';
import { Note, Status, Switch } from '../../components/ui';
import { dp } from '../../data/principles';
import { STORES } from '../../data/stores';
import { ago } from '../../lib/format';
import { useT } from '../../lib/i18n';
import { health, holdActive } from '../../lib/inventory';
import { act } from '../../lib/live';
import { sendWaiting, setSettings, useNow, useOnline, useSlice } from '../../lib/state';

export function StoreLayout() {
  const { t, lang } = useT();
  const { activeStore, practiceOffline, demoNoteClosed } = useSlice('settings');
  const { queue, published, holds, stock } = useSlice('pharmacy');
  const live = useSlice('live');
  const online = useOnline();
  const { run } = useAct();
  const now = useNow();
  const mine = queue.filter((q) => q.storeId === activeStore).length;
  const waiting = holds.filter((h) => h.storeId === activeStore && holdActive(h, now)).length;
  const alerts = (stock[activeStore] ?? []).map((i) => health(i, now)).filter((h) => h.out || h.low || h.expired.length).length;

  const was = useRef(online);
  useEffect(() => {
    if (online) {
      const sent = sendWaiting();
      if (sent && !was.current)
        toast(
          t(
            `Back online. ${sent} ${sent === 1 ? 'change' : 'changes'} sent, patients see the new stock`,
            `Internet wapas. ${sent} tabdeeliyan bhej di gayin, mareezon ko naya stock dikh raha hai`,
          ),
        );
    }
    was.current = online;
  }, [online, t]);

  return (
    <>
      <section className="store-bar" aria-label={t('Store and connection', 'Store aur internet')}>
        <div>
          <div className="which">
            <label htmlFor="which-store">{t('Store', 'Store')}</label>
            <select id="which-store" value={activeStore} onChange={(e) => setSettings({ activeStore: e.target.value })}>
              {STORES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <span role="status" {...dp('visibility', 'The store always sees if it is online, and how many changes patients cannot see yet.')}>
            {online ? (
              <Status tone="ok">
                {live
                  ? t('Live. Stock changed', 'Live. Stock badla')
                  : t('Online. Patients saw your stock', 'Online. Mareezon ko aap ka stock dikha')}{' '}
                {ago(published[activeStore]?.at ?? 0, now, lang)}
              </Status>
            ) : (
              <Status tone="warn">
                {mine
                  ? t(`Offline. ${mine} ${mine === 1 ? 'change' : 'changes'} waiting`, `Offline. ${mine} tabdeeliyan ruki hui hain`)
                  : t('Offline. You can keep working', 'Offline. Aap kaam jaari rakh sakte hain')}
              </Status>
            )}
          </span>
          {/* Once connected, the chip at the top of the page says how many phones there are. */}
          {!live && (
            <Link to="/live" className="connect">
              <Smartphone size={18} aria-hidden /> {t('Connect a phone', 'Phone jorein')}
            </Link>
          )}
          <Switch on={practiceOffline} onChange={(on) => setSettings({ practiceOffline: on })}>
            {t('Practice offline', 'Offline practice')}
          </Switch>
        </div>
      </section>
      <SubNav
        label={t('Store pages', 'Store ke panay')}
        items={[
          { to: '/store', end: true, icon: ChartColumn, text: t('Dashboard', 'Dashboard'), short: 'Home' },
          { to: '/store/billing', icon: ScanBarcode, text: t('Billing', 'Billing'), count: waiting },
          { to: '/store/stock', icon: Package, text: t('Stock', 'Stock'), count: alerts },
          { to: '/store/customers', icon: Users, text: t('Customers', 'Customers'), short: t('People', 'Log') },
          { to: '/store/bills', icon: ReceiptText, text: t('Bills', 'Bills') },
          { to: '/store/activity', icon: History, text: t('Activity', 'Record') },
        ]}
      />
      {!demoNoteClosed && (
        <aside
          className="page"
          style={{ paddingBlock: '1.25rem 0', flex: 'none' }}
          aria-label={t('About this store', 'Is store ke baray mein')}
        >
          <Note tone="info">
            <span>
              <strong>{t('This is a practice store.', 'Yeh practice store hai.')}</strong>{' '}
              {t(
                'Its stock, prices, customers and past bills are made up. Try anything, you can always start again.',
                'Is ka stock, qeematein, customers aur purane bill banaye hue hain. Kuch bhi try karein, dobara shuru kar sakte hain.',
              )}
            </span>
            <span className="row">
              <button type="button" className="btn small" onClick={() => setSettings({ demoNoteClosed: true })}>
                {t('Got it', 'Theek hai')}
              </button>
              {!live && (
                <button
                  type="button"
                  className="btn quiet small"
                  onClick={() => {
                    void run(async () => {
                      await act({ type: 'reset' });
                      toast(t('Practice data is fresh again', 'Practice data dobara naya ho gaya'));
                    });
                  }}
                >
                  {t('Reset practice data', 'Practice data dobara shuru karein')}
                </button>
              )}
            </span>
          </Note>
        </aside>
      )}
      <Outlet key={activeStore} />
    </>
  );
}
