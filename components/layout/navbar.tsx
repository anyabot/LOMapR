import NextLink from '@/components/link';
import { useRouter } from 'next/router';
import { NavMenu, routerLinks, type HubMenuGroup } from '@altterisk/game-hub';
import NavLink from './navlink';
import { RegionSelect, TranslationMenu } from './navcontent';

export const nextLink = routerLinks(NextLink);

const MAIN_LINKS = [
  ["/", "Home"],
  ["/units", "Units"],
  ["/skins", "Skins"],
  ["/equipment", "Equipment"],
  ["/world", "World"],
  ["/story", "Story"],
  ["/sanctum", "Sanctum"],
  ["/enemies", "Enemies"],
  ["/iw", "Infinite War"],
] as const;

const ETC_LINKS = [
  ["/npcs", "NPC Viewer"],
  ["/gacha", "Gacha Simulator"],
  ["/team", "Team Builder"],
  ["/misc", "Misc Categories"],
  ["/exchange", "Exchange"],
] as const;

const isActive = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

export function NavItems() {
  const { pathname } = useRouter();
  return (
    <>
      {MAIN_LINKS.map(([href, label]) => <NavLink key={href} to={href}>{label}</NavLink>)}
      <NavMenu
        label="Etc"
        renderLink={nextLink}
        items={ETC_LINKS.map(([href, label]) => ({ href, label, active: isActive(pathname, href) }))}
      />
    </>
  );
}

export function navMenu(pathname: string): HubMenuGroup[] {
  const items = (links: readonly (readonly [string, string])[]) =>
    links.map(([href, label]) => ({ href, label, active: isActive(pathname, href) }));
  return [{ items: items(MAIN_LINKS) }, { title: "Etc", items: items(ETC_LINKS) }];
}

export function NavActions() {
  return (
    <>
      <RegionSelect />
      <TranslationMenu />
    </>
  );
}
