import { ReactNode, useMemo } from 'react'
import NextLink from '@/components/link'
import { useRouter } from 'next/router'
import { SiteShell, homeLink } from '@altterisk/game-hub'
import EnemyModal from './enemyTab/enemyModal';
import EquipModal from './equipModal';
import { NavActions, NavItems, navMenu, nextLink } from './layout/navbar'
import { FOOTER } from './layout/footer';
import GlobalLoader from './globalLoader';
import { navigateTo, searchEntries, unitQuerySuggest } from '@/lib/siteSearch';

const nextHome = homeLink(NextLink);
const SEARCH = {
  load: searchEntries,
  navigate: navigateTo,
  suggest: unitQuerySuggest,
  labels: { placeholder: 'Search units and pages, or g:ss buff:atk>=30…' },
};

export default function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useRouter();
  const menu = useMemo(() => navMenu(pathname), [pathname]);
  return (
    <SiteShell
      game="lo"
      renderHomeLink={nextHome}
      nav={<NavItems />}
      actions={<NavActions />}
      menu={menu}
      sidebar
      search={SEARCH}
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
