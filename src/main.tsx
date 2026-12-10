import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import { App } from './App';
import { PrefsProvider } from './lib/prefs';
import { ToastProvider } from './components/ui';
import { firebaseConfigured } from './lib/firebase';
import { SetupRequired } from './pages/SetupRequired';
import { rememberJoinCode } from './pages/Gate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { installErrorLog } from './lib/errorLog';

rememberJoinCode();
if (firebaseConfigured) installErrorLog();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PrefsProvider>
      <ToastProvider>
        <BrowserRouter><ErrorBoundary>{firebaseConfigured ? <App /> : <SetupRequired />}</ErrorBoundary></BrowserRouter>
      </ToastProvider>
    </PrefsProvider>
  </StrictMode>,
);
