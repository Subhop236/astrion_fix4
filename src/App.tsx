/** Application root: routing, preference application, data bootstrap, error boundary. */
import { Component, Suspense, lazy, useEffect, type ErrorInfo, type ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { applyPreferencesToDocument, useDataStore, usePreferences } from './app/store';
import { AppShell } from './components/layout';
import { GlossaryProvider } from './components/glossary';
import { LoadingBlock } from './components/ui';
import { useUi } from './app/hooks';

/* Route-level code splitting keeps the first paint light; data is fetched separately. */
const LandingPage = lazy(() => import('./pages/Landing'));
const DashboardPage = lazy(() => import('./pages/Dashboard'));
const ClimatePage = lazy(() => import('./pages/Climate'));
const SpacePage = lazy(() => import('./pages/Space'));
const EvidencePage = lazy(() => import('./pages/Evidence'));
const DatasetsPage = lazy(() => import('./pages/Datasets'));
const SourcesPage = lazy(() => import('./pages/Sources'));
const MissionsPage = lazy(() => import('./pages/Missions'));
const ComparePage = lazy(() => import('./pages/Compare'));
const InvestigationsPage = lazy(() => import('./pages/Investigations'));
const LearnPage = lazy(() => import('./pages/Learn'));
const SettingsPage = lazy(() => import('./pages/Settings'));
const AboutPage = lazy(() => import('./pages/About'));
const NotFoundPage = lazy(() => import('./pages/NotFound'));

/* ----------------------------- Error boundary ---------------------------- */

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'An unexpected error occurred while rendering.',
    };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    // Keep diagnostics in the console only — no telemetry, no external reporting.
    console.error('ASTRION render error:', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="card w-full max-w-lg p-6">
          <h1 className="text-xl font-bold tracking-tight">Something went wrong</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            ASTRION hit an unexpected problem while showing this page. Your saved investigations and notes are still
            in this browser. Reloading usually fixes the issue.
          </p>
          <p className="mono inset-field mt-3 overflow-x-auto px-3 py-2 text-xs text-ink-soft">{this.state.message}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => window.location.assign(window.location.pathname + window.location.search)}>
              Reload ASTRION
            </button>
            <a className="btn btn-secondary" href="#/">
              Go to Home
            </a>
          </div>
        </div>
      </div>
    );
  }
}

/* --------------------------- Runtime app effects ------------------------- */

function AppEffects() {
  // Apply accessibility/language preferences to <html> on mount and on every change.
  useEffect(() => {
    const apply = (state: ReturnType<typeof usePreferences.getState>) => {
      applyPreferencesToDocument({
        language: state.language,
        explanationLevel: state.explanationLevel,
        textSize: state.textSize,
        contrast: state.contrast,
        motion: state.motion,
        theme: state.theme,
      });
    };
    apply(usePreferences.getState());
    const unsubscribe = usePreferences.subscribe(apply);
    return unsubscribe;
  }, []);

  // Load both bundled snapshots once so the status chip and later pages are ready.
  useEffect(() => {
    void useDataStore.getState().ensureClimate();
    void useDataStore.getState().ensureExoplanets();
  }, []);

  return null;
}

function RouteFallback() {
  const { t } = useUi();
  return (
    <div className="py-10">
      <LoadingBlock label={t('Loading page…', 'पृष्ठ लोड हो रहा है…')} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HashRouter>
        <AppEffects />
        <GlossaryProvider>
          <AppShell>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/climate" element={<ClimatePage />} />
                <Route path="/space" element={<SpacePage />} />
                <Route path="/evidence" element={<EvidencePage />} />
                <Route path="/datasets" element={<DatasetsPage />} />
                <Route path="/sources" element={<SourcesPage />} />
                <Route path="/missions" element={<MissionsPage />} />
                <Route path="/compare" element={<ComparePage />} />
                <Route path="/investigations" element={<InvestigationsPage />} />
                <Route path="/learn" element={<LearnPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/about" element={<AboutPage />} />
                {/* Legacy/alias paths keep old bookmarks working. */}
                <Route path="/evidence-engine" element={<Navigate to="/evidence" replace />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </AppShell>
        </GlossaryProvider>
      </HashRouter>
    </ErrorBoundary>
  );
}
