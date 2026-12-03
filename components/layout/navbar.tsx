import NextLink from '@/components/link';
import { useRouter } from 'next/router';
import { NavMenu, routerLinks, type HubMenuGroup, type NavIconName } from '@altterisk/game-hub';
import NavLink from './navlink';
import { RegionSelect, TranslationMenu } from './navcontent';

export const nextLink = routerLinks(NextLink);

type NavEntry = readonly [href: string, label: string, icon: NavIconName];

const NAV_GROUPS: readonly { title: string; links: readonly NavEntry[] }[] = [
  {
    title: "Database",
    links: [
      ["/units", "Units", "units"],
      ["/skins", "Skins", "cards"],
      ["/equipment", "Equipment", "equipment"],
      ["/enemies", "Enemies", "enemies"],
      ["/world", "World", "stages"],
      ["/story", "Story", "story"],
      ["/sanctum", "Sanctum", "buffs"],
      ["/iw", "Infinite War", "dps"],
      ["/npcs", "NPC Viewer", "people"],
      ["/misc", "Misc Categories", "collection"],
      ["/exchange", "Exchange", "items"],
    ],
  },
  {
    title: "Tools",
    links: [
      ["/team", "Team Builder", "team"],
      ["/gacha", "Gacha Simulator", "gacha"],
    ],
  },
  {
    title: "Site",
    links: [["/changelog", "Changelog", "changelog"]],
  },
];

const HOME: NavEntry = ["/", "Home", "home"];

const isActive = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

const menuItems = (links: readonly NavEntry[], pathname: string) =>
  links.map(([href, label, icon]) => ({ href, label, icon, active: isActive(pathname, href) }));

export function NavItems() {
  const { pathname } = useRouter();
  return (
    <>
      <NavLink to={HOME[0]}>{HOME[1]}</NavLink>
      {NAV_GROUPS.map((g) => (
        <NavMenu key={g.title} label={g.title} renderLink={nextLink} items={menuItems(g.links, pathname)} />
      ))}
    </>
  );
}

export function navMenu(pathname: string): HubMenuGroup[] {
  return [
    { items: menuItems([HOME], pathname) },
    ...NAV_GROUPS.map((g) => ({ title: g.title, items: menuItems(g.links, pathname) })),
  ];
}

export const navPages = (): [href: string, label: string][] =>
  [HOME, ...NAV_GROUPS.flatMap((g) => g.links)].map(([href, label]) => [href, label]);

export function NavActions() {
  return (
    <>
      <RegionSelect />
      <TranslationMenu />
    </>
  );
}
