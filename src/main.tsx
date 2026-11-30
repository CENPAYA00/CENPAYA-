import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { ThemeProvider } from './contexts/theme';
import { I18nProvider } from './contexts/i18n';
import { SoundProvider } from './contexts/sound';
import { LightGuard } from './components/LightGuard';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// 1. Import the notification system
import { installNotify, NotifyHost } from './lib/notify';

// 2. Activate the global override (kills the browser alert)
installNotify();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      refetchOnWindowFocus: false,
    },
  },
});

class AppErrorBoundary extends React.Component<React.PropsWithChildren, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24, background: '#eef2f0', color: '#12261c', fontFamily: 'system-ui, sans-serif' }}>
          <section style={{ width: '100%', maxWidth: 420, padding: 24, borderRadius: 20, background: '#fff', textAlign: 'center', boxShadow: '0 8px 30px rgba(0,0,0,.08)' }}>
            <h1 style={{ fontSize: 24, fontWeight: 800, marginBottom: 8 }}>CenPaya</h1>
            <p style={{ marginBottom: 20 }}>The page could not load. Please try again.</p>
            <button onClick={() => window.location.reload()} style={{ width: '100%', padding: 13, borderRadius: 12, background: '#0F5132', color: '#fff', fontWeight: 700 }}>Reload page</button>
            <p style={{ marginTop: 16, fontSize: 14 }}>
              <a href="/login" style={{ color: '#0F5132', fontWeight: 700 }}>Log in</a>
              {' · '}
              <a href="/signup" style={{ color: '#0F5132', fontWeight: 700 }}>Create account</a>
            </p>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  console.error('[CenPaya] Mount failed: #root element not found in index.html');
  const errEl = document.createElement('div');
  errEl.style.cssText = 'padding:24px;color:#c2362b;font-family:system-ui,sans-serif;text-align:center';
  errEl.textContent = 'CenPaya failed to mount: missing #root element.';
  document.body?.appendChild(errEl);
} else {
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <QueryClientProvider client={queryClient}>
        <LightGuard>
          <ThemeProvider>
            <I18nProvider>
              <SoundProvider>
                {/* 3. Render the popup host */}
                <NotifyHost />
                <AppErrorBoundary><App /></AppErrorBoundary>
              </SoundProvider>
            </I18nProvider>
          </ThemeProvider>
        </LightGuard>
      </QueryClientProvider>
    </React.StrictMode>,
  );
}
