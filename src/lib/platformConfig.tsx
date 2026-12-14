/**
 * The owner's live settings (servioMeta/public): theme, feature switches, announcement, plan prices, support contact, texts.
 * Loaded once for the whole app (signed in or out) and kept in sync; a copy is cached so the next visit paints right away.
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from './auth';
import { applyPlanOverrides, applyTrialDays } from '@shared/plans';
import { applySupportOverride } from '@shared/support';
import { FONTS, cleanTheme, featuresOff, themeCss, type FeatureKey, type PlatformTheme, type PublicConfig } from '@shared/platformConfig';

const CACHE = 'servio.pcfg';
const CSS_CACHE = 'servio.pt.css';

function readCache(): PublicConfig {
  try { const v = JSON.parse(localStorage.getItem(CACHE) ?? 'null'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
function applyShared(c: PublicConfig) {
  applyPlanOverrides(c.plans ?? null);
  applyTrialDays(c.trialDays);
  applySupportOverride(c.support ?? null);
}

const Ctx = createContext<{ cfg: PublicConfig; loaded: boolean }>({ cfg: {}, loaded: false });

export function PlatformConfigProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(() => { const c = readCache(); applyShared(c); return { cfg: c, loaded: false }; });
  useEffect(() => {
    try {
      return onSnapshot(doc(db, 'servioMeta', 'public'), (s) => {
        const c = ((s.exists?.() ? s.data() : {}) ?? {}) as PublicConfig;
        applyShared(c);
        try { localStorage.setItem(CACHE, JSON.stringify(c)); } catch { /* storage blocked */ }
        setState({ cfg: c, loaded: true });
      }, () => setState((x) => ({ ...x, loaded: true })));
    } catch { setState((x) => ({ ...x, loaded: true })); return undefined; }
  }, []);
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export const usePlatformConfig = () => useContext(Ctx);

/** Features switched off for the signed-in person's restaurant. */
export function useFeaturesOff(): FeatureKey[] {
  const { cfg } = usePlatformConfig();
  const { restaurant } = useAuth();
  return useMemo(() => featuresOff(cfg.features, restaurant?.platformFeatures), [cfg.features, restaurant?.platformFeatures]);
}

const loadedFonts = new Set<string>();
function loadFont(key: keyof typeof FONTS) {
  const fam = key === 'tajawal' ? 'Tajawal:wght@400;500;700;800' : key === 'almarai' ? 'Almarai:wght@400;700;800' : null;
  if (!fam || loadedFonts.has(fam)) return;
  loadedFonts.add(fam);
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = `https://fonts.googleapis.com/css2?family=${fam}&display=swap`;
  document.head.appendChild(l);
}

/** Paints the page in a theme (null = the built-in look). */
export function paintTheme(t: PlatformTheme | null) {
  const el = document.documentElement;
  let st = document.getElementById('pt-style') as HTMLStyleElement | null;
  if (!t) {
    el.classList.remove('pt');
    st?.remove();
    try { localStorage.removeItem(CSS_CACHE); } catch { /* storage blocked */ }
    return;
  }
  loadFont(t.headFont); loadFont(t.bodyFont);
  const css = themeCss(t);
  if (!st) { st = document.createElement('style'); st.id = 'pt-style'; document.head.appendChild(st); }
  if (st.textContent !== css) st.textContent = css;
  el.classList.add('pt');
  try { localStorage.setItem(CSS_CACHE, css); } catch { /* storage blocked */ }
}

/**
 * Which look the page wears:
 *  1. the theme the owner set for this restaurant;
 *  2. Saheb El Saada (and its live demo): its own brand look;
 *  3. every other restaurant and the public pages: the owner's platform theme, if any.
 */
export function ThemeApplier() {
  const { cfg, loaded } = usePlatformConfig();
  const { status, rid, restaurant } = useAuth();
  const isSaada = rid === 'saada' || rid === 'demo';
  const own = restaurant?.platformTheme ?? null;
  const global = cleanTheme(cfg.theme);
  useEffect(() => {
    if (status === 'loading') return;
    // wait for the restaurant doc before deciding, so Saada doesn't flash the platform theme
    if (rid && status === 'active' && !restaurant) return;
    const el = document.documentElement;
    let brandSaada = el.classList.contains('brand-saada');
    if (rid) {
      brandSaada = isSaada && !own;
      el.classList.toggle('brand-saada', brandSaada);
      try { if (brandSaada) localStorage.setItem('saada.brand', 'saada'); else localStorage.removeItem('saada.brand'); } catch { /* storage blocked */ }
    }
    if (!loaded && !own) return;
    paintTheme(own ?? (brandSaada ? null : global));
  }, [status, rid, restaurant, isSaada, own, global && JSON.stringify(global), loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
