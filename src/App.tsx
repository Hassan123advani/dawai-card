import { lazy, Suspense } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LiveWatcher } from './components/LiveWatcher';
import { PrintHost } from './components/print';
import { Shell } from './components/Shell';
import { Toaster } from './components/toast';
import { useT } from './lib/i18n';
import { Home } from './pages/Home';
import { Add } from './pages/patient/Add';
import { Find } from './pages/patient/Find';
import { Medicines } from './pages/patient/Medicines';
import { PatientLayout } from './pages/patient/PatientLayout';
import { RemindersPage } from './pages/patient/RemindersPage';
import { Today } from './pages/patient/Today';

// The store and project pages load only when opened, so a patient on a slow connection starts faster.
const StoreLayout = lazy(() => import('./pages/store/StoreLayout').then((m) => ({ default: m.StoreLayout })));
const Dashboard = lazy(() => import('./pages/store/Dashboard').then((m) => ({ default: m.Dashboard })));
const Billing = lazy(() => import('./pages/store/Billing').then((m) => ({ default: m.Billing })));
const Stock = lazy(() => import('./pages/store/Stock').then((m) => ({ default: m.Stock })));
const Count = lazy(() => import('./pages/store/Count').then((m) => ({ default: m.Count })));
const Customers = lazy(() => import('./pages/store/Customers').then((m) => ({ default: m.Customers })));
const Bills = lazy(() => import('./pages/store/Bills').then((m) => ({ default: m.Bills })));
const Activity = lazy(() => import('./pages/store/Activity').then((m) => ({ default: m.Activity })));
const Connect = lazy(() => import('./pages/live/Connect').then((m) => ({ default: m.Connect })));
const Join = lazy(() => import('./pages/live/Join').then((m) => ({ default: m.Join })));
const ProjectLayout = lazy(() => import('./pages/project/ProjectLayout').then((m) => ({ default: m.ProjectLayout })));
const Research = lazy(() => import('./pages/project/Research').then((m) => ({ default: m.Research })));
const Principles = lazy(() => import('./pages/project/Principles').then((m) => ({ default: m.Principles })));
const Feedback = lazy(() => import('./pages/project/Feedback').then((m) => ({ default: m.Feedback })));
const Contribution = lazy(() => import('./pages/project/Contribution').then((m) => ({ default: m.Contribution })));
const Worksheets = lazy(() => import('./pages/project/Worksheets').then((m) => ({ default: m.Worksheets })));
const Checklist = lazy(() => import('./pages/project/Checklist').then((m) => ({ default: m.Checklist })));

export function App() {
  return (
    <BrowserRouter>
      <Shell>
        <ErrorBoundary>
          <Suspense fallback={<main className="page" aria-busy="true" />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/patient" element={<PatientLayout />}>
                <Route index element={<Today />} />
                <Route path="add" element={<Add />} />
                <Route path="medicines" element={<Medicines />} />
                <Route path="find" element={<Find />} />
                <Route path="reminders" element={<RemindersPage />} />
              </Route>
              <Route path="/store" element={<StoreLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="billing" element={<Billing />} />
                <Route path="stock" element={<Stock />} />
                <Route path="stock/count" element={<Count />} />
                <Route path="customers" element={<Customers />} />
                <Route path="bills" element={<Bills />} />
                <Route path="activity" element={<Activity />} />
              </Route>
              <Route path="/project" element={<ProjectLayout />}>
                <Route index element={<Research />} />
                <Route path="principles" element={<Principles />} />
                <Route path="feedback" element={<Feedback />} />
                <Route path="contribution" element={<Contribution />} />
                <Route path="worksheets" element={<Worksheets />} />
                <Route path="checklist" element={<Checklist />} />
              </Route>
              <Route path="/live" element={<Connect />} />
              <Route path="/join" element={<Join />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </Shell>
      <LiveWatcher />
      <Toaster />
      <PrintHost />
    </BrowserRouter>
  );
}

function NotFound() {
  const { t } = useT();
  return (
    <main id="main" className="page narrow">
      <h1>{t('This page does not exist', 'Yeh panna mojood nahi')}</h1>
      <p>{t('The link may be old or mistyped.', 'Link purana ya ghalat ho sakta hai.')}</p>
      <div>
        <Link to="/" className="btn main">
          {t('Go to the start', 'Shuru ke panay par jayein')}
        </Link>
      </div>
    </main>
  );
}
