import { Bell, CalendarDays, MapPin, Pill, ScanLine } from 'lucide-react';
import { Outlet } from 'react-router-dom';
import { ReminderWatcher } from '../../components/Reminders';
import { SubNav } from '../../components/Shell';
import { useT } from '../../lib/i18n';
import { withHolds } from '../../lib/inventory';
import { refills } from '../../lib/schedule';
import { useSlice } from '../../lib/state';

export function PatientLayout() {
  const { t } = useT();
  const patient = useSlice('patient');
  const { holds } = useSlice('pharmacy');
  const toBuy = refills(withHolds(patient, holds, Date.now()), patient.doses).length;
  return (
    <>
      <SubNav
        label={t('Patient pages', 'Mareez ke panay')}
        items={[
          { to: '/patient', end: true, icon: CalendarDays, text: t('Today', 'Aaj') },
          { to: '/patient/add', icon: ScanLine, text: t('Add', 'Parchi add'), short: t('Add', 'Add') },
          { to: '/patient/medicines', icon: Pill, text: t('Medicines', 'Dawaiyan') },
          { to: '/patient/find', icon: MapPin, text: t('Find medicine', 'Dawai dhoondein'), short: t('Find', 'Dhoondein'), count: toBuy },
          { to: '/patient/reminders', icon: Bell, text: t('Reminders', 'Reminders') },
        ]}
      />
      <Outlet />
      <ReminderWatcher />
    </>
  );
}
