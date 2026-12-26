import { FileStack, ListChecks, MessageSquareQuote, Microscope, ScanSearch, Users } from 'lucide-react';
import { Outlet } from 'react-router-dom';
import { SubNav } from '../../components/Shell';
import { useT } from '../../lib/i18n';

export function ProjectLayout() {
  const { t } = useT();
  return (
    <>
      <SubNav
        label={t('Project pages', 'Project ke panay')}
        items={[
          { to: '/project', end: true, icon: Microscope, text: 'Research' },
          { to: '/project/principles', icon: ScanSearch, text: 'Principles', short: 'Design' },
          { to: '/project/feedback', icon: MessageSquareQuote, text: 'Form A' },
          { to: '/project/contribution', icon: Users, text: 'Form B' },
          { to: '/project/worksheets', icon: FileStack, text: 'Worksheets', short: 'Sheets' },
          { to: '/project/checklist', icon: ListChecks, text: 'Checklist', short: 'To do' },
        ]}
      />
      <Outlet />
    </>
  );
}
