import { ReactNode, useMemo } from 'react'
import NextLink from '@/components/link'
import { useRouter } from 'next/router'
import { SiteShell, homeLink, type FeedbackLabels } from '@altterisk/game-hub'
import EnemyModal from './enemyTab/enemyModal';
import EquipModal from './equipModal';
import { NavItems, navMenu, nextLink } from './layout/navbar'
import { RegionSetting, TranslationSettings } from './layout/navcontent';
import { FOOTER } from './layout/footer';
import GlobalLoader from './globalLoader';
import { navigateTo, searchEntries, unitQuerySuggest } from '@/lib/siteSearch';
import { HERO_SCENE } from '@/lib/homeArt';
import { useUnseenReleases } from '@/lib/changelog';

const nextHome = homeLink(NextLink);
const SEARCH = {
  load: searchEntries,
  navigate: navigateTo,
  suggest: unitQuerySuggest,
  labels: { placeholder: 'Search units and pages, or g:ss buff:atk>=30…' },
};

const VERSION = process.env.NEXT_PUBLIC_BUILD_DATE || undefined;
// Set in the build environment only; without it there is no feedback button.
const FEEDBACK_URL = process.env.NEXT_PUBLIC_FEEDBACK_URL || undefined;
const FEEDBACK_LABELS: Partial<FeedbackLabels> = {
  messageHint: 'A wrong stat or skill text, a missing unit, skin or stage, a translation problem, or an idea. No account needed.',
};

const SETTINGS = {
  panel: {
    sound: true,
    ids: true,
    version: VERSION,
    sections: [
      { title: 'Server', children: <RegionSetting /> },
      { title: 'Translation', children: <TranslationSettings /> },
    ],
  },
  feedback: FEEDBACK_URL ? { endpoint: FEEDBACK_URL, site: 'lo', labels: FEEDBACK_LABELS } : undefined,
};

const AMBIENCE = { image: HERO_SCENE.src, opacity: 0.25, position: 'center 30%' };

export default function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useRouter();
  const unseen = useUnseenReleases();
  const menu = useMemo(() => navMenu(pathname, unseen), [pathname, unseen]);
  return (
    <SiteShell
      game="lo"
      renderHomeLink={nextHome}
      nav={<NavItems />}
      menu={menu}
      sidebar
      search={SEARCH}
      settings={SETTINGS}
      displayFont
      ambience={AMBIENCE}
      renderLink={nextLink}
      belowBar={<GlobalLoader />}
      footer={FOOTER}
      resetKey={pathname}
      contentWidth="80rem"
      scrollTop
    >
      <EnemyModal />
      <EquipModal />
      {children}
    </SiteShell>
  )
}
