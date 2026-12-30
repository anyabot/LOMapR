import NextLink from '@/components/link';
import { routerLinks, type HubMenuGroup, type NavIconName } from '@altterisk/game-hub';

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
    links: [["/changelog", "What's new", "changelog"]],
  },
];

const HOME: NavEntry = ["/", "Home", "home"];

const isActive = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

const menuItems = (links: readonly NavEntry[], pathname: string, unseen = 0) =>
  links.map(([href, label, icon]) => ({
    href, label, icon, active: isActive(pathname, href),
    ...(href === '/changelog' && unseen > 0
      ? { badge: unseen, badgeLabel: unseen === 1 ? '1 unseen update' : `${unseen} unseen updates` }
      : {}),
  }));

export function navMenu(pathname: string, unseen = 0): HubMenuGroup[] {
  return [
    { items: menuItems([HOME], pathname) },
    ...NAV_GROUPS.map((g) => ({ title: g.title, items: menuItems(g.links, pathname, unseen) })),
  ];
}

export const navPages = (): [href: string, label: string][] =>
  [HOME, ...NAV_GROUPS.flatMap((g) => g.links)].map(([href, label]) => [href, label]);
