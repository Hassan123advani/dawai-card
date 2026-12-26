import { Smartphone } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAct } from '../../components/useAct';
import { Note } from '../../components/ui';
import { useT } from '../../lib/i18n';
import { joinPractice, roomFrom } from '../../lib/live';
import { useSlice } from '../../lib/state';

/** Opened by scanning the code on the other phone. Asks first, because this phone's own practice stock is replaced. */
export function Join() {
  const { t } = useT();
  const { hash } = useLocation();
  const go = useNavigate();
  const live = useSlice('live');
  const { busy, run } = useAct();
  const [problem, setProblem] = useState<'gone' | 'busy' | 'slow' | null>(null);
  const room = roomFrom(hash);

  if (room && live?.room === room) return <Navigate to="/live" replace />;

  if (!room || problem === 'gone')
    return (
      <main id="main" className="page narrow">
        <h1>{t('This code does not work any more', 'Yeh code ab kaam nahi karta')}</h1>
        <p>
          {t(
            'The practice was ended, or the link was cut short. Ask for a new code, or start your own.',
            'Practice khatam ho chuki hai, ya link adhoora hai. Naya code mangein, ya apna shuru karein.',
          )}
        </p>
        <div>
          <Link to="/live" className="btn main">
            {t('Start my own', 'Apna shuru karein')}
          </Link>
        </div>
      </main>
    );

  return (
    <main id="main" className="page narrow">
      <div>
        <h1>{t('Join the shared practice', 'Shared practice mein aayein')}</h1>
        <p className="soft">
          {t(
            'This phone will show the same medical stores as the phone you scanned. Changes on one appear on the other.',
            'Is phone par wohi medical stores dikhenge jo us phone par hain jis ka code aap ne scan kiya. Ek ki tabdeeli doosre par dikhegi.',
          )}
        </p>
      </div>
      <div className="row">
        <button
          type="button"
          className="btn main big"
          aria-disabled={busy}
          onClick={() =>
            void run(async () => {
              const answer = await joinPractice(room);
              if (answer === 'ok') go('/live', { replace: true });
              else setProblem(answer);
            })
          }
        >
          <Smartphone size={22} aria-hidden /> {busy ? t('Joining', 'Jur rahe hain') : t('Join', 'Shamil hon')}
        </button>
        <Link to="/" className="btn quiet">
          {t('Not now', 'Abhi nahi')}
        </Link>
      </div>
      {problem && (
        <Note tone="bad" role="alert">
          <span>
            {problem === 'slow'
              ? t(
                  'Many phones connected from here in the last hour. Try again a little later.',
                  'Pichle ghante mein yahan se bohat phone juray hain. Thori der baad try karein.',
                )
              : t(
                  'Could not connect. Check the internet and press Join again.',
                  'Rabta nahi hua. Internet check karke dobara Shamil hon dabayein.',
                )}
          </span>
        </Note>
      )}
      <Note>
        <span>
          {t(
            "Your prescriptions and doses stay on this phone and are not shared. This phone's own practice stock is replaced by the shared one.",
            'Aap ki parchi aur dose isi phone par rehti hain, share nahi hotin. Is phone ka apna practice stock shared stock se badal jayega.',
          )}
        </span>
      </Note>
    </main>
  );
}
