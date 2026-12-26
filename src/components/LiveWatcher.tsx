import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useT } from '../lib/i18n';
import { listen, onLiveEvent } from '../lib/live';
import { receiveOrders } from '../lib/patient';
import { orderSound } from '../lib/sound';
import { useSlice } from '../lib/state';
import { toast } from './toast';

/** Runs on every page: keeps the shared practice up to date and tells people what happened on the other phone. */
export function LiveWatcher() {
  const { t, lang } = useT();
  const live = useSlice('live');
  const { sales, holds } = useSlice('pharmacy');
  const { orders } = useSlice('patient');
  const { activeStore } = useSlice('settings');
  const { pathname } = useLocation();
  const room = live?.room;

  useEffect(() => (room ? listen() : undefined), [room]);

  useEffect(
    () =>
      onLiveEvent((e) => {
        if (e.type === 'sent')
          toast(
            t(
              `Back online. ${e.count} ${e.count === 1 ? 'change' : 'changes'} sent, the other phones see the new stock`,
              `Internet wapas. ${e.count} tabdeeliyan bhej di gayin, doosre phones ko naya stock dikh raha hai`,
            ),
          );
        else if (e.type === 'refused') toast(`${t('Not accepted', 'Qabool nahi hua')}: ${e.reason[lang]}`, { tone: 'bad' });
        else
          toast(
            t(
              'The shared practice has ended. This phone is back to its own practice stores',
              'Shared practice khatam ho gayi. Yeh phone ab apne practice stores par hai',
            ),
          );
      }),
    [t, lang],
  );

  // Tablets of a billed order belong to the patient who placed it, whichever phone made the bill.
  useEffect(() => {
    if (receiveOrders() && live && pathname.startsWith('/patient'))
      toast(
        t('The store billed your order. The tablets are in your list', 'Store ne aap ka bill bana diya. Goliyan aap ki list mein aa gayin'),
      );
  }, [sales, orders]);

  // A new order from another phone: the person at the counter should not have to look for it.
  const known = useRef<Set<string> | null>(null);
  useEffect(() => {
    const before = known.current;
    known.current = new Set(holds.map((h) => h.id));
    if (!before || !live || !pathname.startsWith('/store')) return;
    const fresh = holds.filter(
      (h) => !before.has(h.id) && h.status === 'held' && h.storeId === activeStore && !orders.some((o) => o.id === h.id),
    );
    if (!fresh.length) return;
    orderSound();
    toast(
      t(
        `New order ${fresh[0].code} from ${fresh[0].name || 'a patient'}`,
        `Naya order ${fresh[0].code}, ${fresh[0].name || 'mareez'} ki taraf se`,
      ),
    );
  }, [holds]);

  return null;
}
