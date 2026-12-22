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
// Hide the «الناظر» intro (index.html) after at least 1.8s; a tap skips it.
const nazer = document.getElementById('nazer');
if (nazer) {
  const hide = () => { nazer.classList.add('out'); setTimeout(() => nazer.remove(), 500); };
  nazer.addEventListener('click', hide);
  const t0 = (window as unknown as { __nazerT?: number }).__nazerT ?? Date.now();
  setTimeout(hide, Math.max(0, 1800 - (Date.now() - t0)));
}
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
