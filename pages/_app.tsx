import '@/styles/globals.css'
import type { AppProps } from 'next/app'
import { Inter, Noto_Sans_KR } from 'next/font/google'
import { Provider, useSelector, useDispatch } from 'react-redux'
import { useEffect, useRef, useState } from 'react'
import { store, RootState } from '@/store'
import { setStringsRegion, setStringsLayers, setChunkData, setCommunityData, setMtlData, setKrMtlData } from '@/lib/strings'
import { fetchStringChunk, fetchCommunity, fetchMtl, fetchKrMtl } from '@/lib/fetchData'
import { markChunkLoaded, setTransitioning, selectTransitioning } from '@/store/stringsSlice'
import { guessRegion, loadRegion, parseRegion, regionFromCountry, setRegion, Region } from '@/store/regionSlice'
import { loadTranslationLayers, setMtl, setKrMtl, setCommunity,
         setMtlLoaded, setKrMtlLoaded, setCommunityLoaded,
         selectMtl, selectKrMtl, selectCommunity } from '@/store/translationSlice'
import { TranslationVersionContext } from '@/lib/translationVersion'
import { fetchEnemyAsync } from '@/store/enemySlice'
import { fetchWorldAsync } from '@/store/worldSlice'
// fetchEnemySkillsAsync is dispatched lazily in skillTabList when an enemy is selected
import { fetchSanctumAsync } from '@/store/sanctumSlice'
import { fetchIWAsync } from '@/store/IWSlice'
import { fetchImageAsync } from '@/store/imageSlice'
import { fetchItemsAsync } from '@/store/itemSlice'
import { fetchUnitsAsync } from '@/store/unitSlice'
import { fetchEquipAsync } from '@/store/equipSlice'
import { fetchCombatAsync } from '@/store/combatSlice'
// fetchEnemyAIAsync is dispatched lazily in skillTabList when an enemy is selected
import Layout from '@/components/layout'
import ChangelogNotice from '@/components/changelogNotice'
import { Seo, StaticSeoContext } from '@/components/seo'
import { useRouter } from 'next/router'
import { LEGACY_IDENTITY, legacyEntityPath, withQuery } from '@/lib/href'
import type { EntityPageProps } from '@/lib/entityPages'

import { Toaster } from '@altterisk/game-hub/ui'
import '@altterisk/game-hub/ui-reset.css'
import '@altterisk/game-hub/ui.css'
import '@altterisk/game-hub/hub.css'
import '@altterisk/game-hub/fonts.css'
import '@altterisk/game-hub/components.css'
import '@/styles/site.css'

const inter = Inter({ subsets: ['latin'], display: 'swap' })
const notoKr = Noto_Sans_KR({ subsets: ['latin'], display: 'swap', preload: false })
const FONT_CSS = `:root { --hub-font: ${inter.style.fontFamily}, "Noto Sans JP", ${notoKr.style.fontFamily}, Pretendard, "Hiragino Sans", Meiryo, system-ui, sans-serif; }`

function forcedRegionFromUrl(): Region | null {
  if (typeof window === 'undefined') return null;
  return parseRegion(new URLSearchParams(window.location.search).get('server'));
}

function RegionSync({ pageRegion }: { pageRegion?: Region }) {
  const region = useSelector((s: RootState) => s.region.region);
  const dispatch = useDispatch<typeof store.dispatch>();
  const first = useRef(true);
  const started = useRef(false);

  // ?server=, then a KR-only page's region, win over the persisted choice. The store
  // starts at 'global' on both server and client, so there is no hydration drift.
  useEffect(() => {
    if (started.current) {
      if (pageRegion) dispatch(setRegion(pageRegion));
      return;
    }
    started.current = true;
    const target = forcedRegionFromUrl() ?? pageRegion ?? loadRegion();
    if (target && target !== 'global') dispatch(setRegion(target));
    // nothing chosen yet: start on the server the visitor's country most likely plays on (Korea → KR), unsaved
    if (!target) void regionFromCountry().then((guess) => { if (guess) dispatch(guessRegion(guess)); });
  }, [pageRegion, dispatch]);

  // A region change does not re-run the active page's mount-time fetch effect, so
  // kick the fetches here; each thunk self-skips when that bucket is already loaded.
  useEffect(() => {
    if (first.current) { first.current = false; return; }  // pages handle initial load
    dispatch(fetchEnemyAsync());
    dispatch(fetchWorldAsync());
    dispatch(fetchSanctumAsync());
    dispatch(fetchIWAsync());
    dispatch(fetchImageAsync());
    dispatch(fetchItemsAsync());
    dispatch(fetchUnitsAsync());
    dispatch(fetchEquipAsync());
  }, [region, dispatch]);
  useEffect(() => { dispatch(fetchCombatAsync()); }, [region, dispatch]);
  return null;
}


// Returns a counter that increments whenever t()/tAny() output could change.
function useStringsAndTranslation(): number {
  const region    = useSelector((s: RootState) => s.region.region);
  const mtl       = useSelector(selectMtl);
  const krMtl     = useSelector(selectKrMtl);
  const community = useSelector(selectCommunity);
  const dispatch  = useDispatch<typeof store.dispatch>();
  const [ver, setVer] = useState(0);

  // Restore persisted translation choices once on mount.
  useEffect(() => {
    const saved = loadTranslationLayers();
    if (saved) {
      if (saved.mtl       != null) dispatch(setMtl(saved.mtl));
      if (saved.krMtl     != null) dispatch(setKrMtl(saved.krMtl));
      if (saved.community != null) dispatch(setCommunity(saved.community));
    }
  }, [dispatch]);

  // Synchronous at render time, so t() in the same render tree sees the new values.
  setStringsRegion(region);
  setStringsLayers({ mtl, krMtl, community });

  // Shared overlay data — fetch once, region-independent.
  useEffect(() => {
    fetchMtl()
      .then((d) => { if (d) { setMtlData(d); dispatch(setMtlLoaded()); setVer((v) => v + 1); } })
      .catch(() => {});
    fetchKrMtl()
      .then((d) => { if (d) { setKrMtlData(d); dispatch(setKrMtlLoaded()); setVer((v) => v + 1); } })
      .catch(() => {});
    fetchCommunity()
      .then((d) => { if (d) { setCommunityData(d); dispatch(setCommunityLoaded()); setVer((v) => v + 1); } })
      .catch(() => {});
  }, [dispatch]);

  // Per-region chunk loading.
  const prevRegion = useRef<string>('');
  useEffect(() => {
    const isSwitch = prevRegion.current !== '' && prevRegion.current !== region;
    prevRegion.current = region;
    if (isSwitch) dispatch(setTransitioning(true));

    const chunks = (['common', 'skill', 'buff', 'stage', 'item', 'shop'] as const);
    const regionsToLoad: Array<typeof region> = region === 'global' ? ['global'] : ['global', region];

    for (const r of regionsToLoad) {
      for (const chunk of chunks) {
        fetchStringChunk(r, chunk).then((d) => {
          if (d) {
            setChunkData(r, chunk, d);
            dispatch(markChunkLoaded({ region: r, chunk }));
            setVer((v) => v + 1);
            if (r === region && chunk === 'common') dispatch(setTransitioning(false));
          }
        }).catch(() => {
          if (r === region && chunk === 'common') dispatch(setTransitioning(false));
        });
      }
    }

    // Always load KR shop chunk — KR-only skins appear in global view too
    if (region === 'global') {
      fetchStringChunk('kr', 'shop').then((d) => {
        if (d) { setChunkData('kr', 'shop', d); setVer((v) => v + 1); }
      }).catch(() => {});
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region]);

  // Tracked in an effect rather than derived, to avoid setState-during-render.
  useEffect(() => {
    setVer((v) => v + 1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mtl, krMtl, community]);

  return ver;
}

export default function App({ Component, pageProps }: AppProps) {
  return (
    <Provider store={store}>
      <style dangerouslySetInnerHTML={{ __html: FONT_CSS }} />
      <RegionSync pageRegion={(pageProps as Partial<EntityPageProps>).region} />
      <AppBody Component={Component} pageProps={pageProps} />
      <Toaster />
    </Provider>
  );
}

// A legacy ?id= URL moves to its path page once that page is known to be built.
function useLegacyRedirect() {
  const router = useRouter();
  useEffect(() => {
    if (!router.isReady) return;
    const route = router.pathname.replace(/\/$/, '');
    const identity = LEGACY_IDENTITY[route];
    const target = identity && legacyEntityPath(route, router.query);
    if (!target) return;
    let live = true;
    fetch(target, { method: 'HEAD' }).then((res) => {
      if (!live || !res.ok) return;
      const rest = Object.fromEntries(Object.entries(router.query)
        .filter(([k, v]) => !identity.includes(k) && typeof v === 'string')) as Record<string, string>;
      router.replace(withQuery(target, rest));
    }).catch(() => {});
    return () => { live = false; };
  }, [router]);
}

function AppBody({ Component, pageProps }: Pick<AppProps, 'Component' | 'pageProps'>) {
  const translationVer = useStringsAndTranslation();
  const transitioning  = useSelector(selectTransitioning);
  const staticSeo = (pageProps as Partial<EntityPageProps>).seo ?? null;
  useLegacyRedirect();
  return (
    <TranslationVersionContext.Provider value={translationVer}>
    <StaticSeoContext.Provider value={staticSeo}>
      {staticSeo ? <Seo {...staticSeo} /> : <Seo />}
      <Layout>
        {transitioning && (
          <div style={{
            position: 'fixed', inset: 0, zIndex: 'var(--hub-z-popover)',
            background: 'rgba(11,15,23,0.7)', backdropFilter: 'blur(2px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'opacity 0.15s',
          }}>
            <div style={{ width: 36, height: 36, border: '3px solid var(--hub-border)',
              borderTopColor: 'var(--hub-accent)', borderRadius: '50%',
              animation: 'spin 0.7s linear infinite' }} />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        )}
        <Component {...pageProps} />
        <ChangelogNotice />
      </Layout>
    </StaticSeoContext.Provider>
    </TranslationVersionContext.Provider>
  );
}
