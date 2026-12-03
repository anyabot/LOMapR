import Router from 'next/router';
import { querySuggest, type SearchEntry } from '@altterisk/game-hub';
import { store } from '@/store';
import { fetchUnitsAsync, selectUnits } from '@/store/unitSlice';
import { fetchMiscAsync, fetchMiscBuffAsync, selectMiscBuffMap, selectMiscIndex } from '@/store/miscSlice';
import type { UnitData } from '@/interfaces/unit';
import { compileUnitQuery, unitCode, type UnitQueryData } from '@/lib/unitQuery';
import { unitDisplayName } from '@/lib/rank';
import { t } from '@/lib/strings';
import { iconSrc } from '@/lib/imageSrc';
import { unitHref, withSlash } from '@/lib/href';
import { navPages } from '@/components/layout/navbar';

const SUGGEST_UNITS = 30;

async function loadUnits(): Promise<Record<string, UnitData>> {
  await store.dispatch(fetchUnitsAsync());
  return selectUnits(store.getState());
}

const queryData = (): UnitQueryData => {
  const s = store.getState();
  return { misc: selectMiscIndex(s), buffs: selectMiscBuffMap(s) };
};

function unitEntry(u: UnitData): SearchEntry {
  const name = unitDisplayName(u);
  const loc = t(u.name);
  return {
    name,
    alt: [unitCode(u), ...(loc && loc !== name && loc !== u.name ? [loc] : [])],
    kind: 'Unit',
    href: unitHref(u.id),
    icon: u.icon ? iconSrc(u.icon) : undefined,
  };
}

export async function searchEntries(): Promise<SearchEntry[]> {
  const units = await loadUnits();
  return [
    ...navPages().map(([href, name]): SearchEntry => ({ name, href: withSlash(href), kind: 'Page' })),
    ...Object.values(units).map(unitEntry),
  ];
}

export async function unitQuerySuggest(text: string): Promise<SearchEntry[]> {
  const units = await loadUnits();
  return querySuggest<UnitData, UnitQueryData>(text, {
    items: () => Object.values(units),
    compile: (q, _all, data) => compileUnitQuery(q, units, data ?? queryData()).query,
    load: async () => {
      for (let pass = 0; pass < 2; pass++) {
        const { needs } = compileUnitQuery(text, units, queryData());
        if (!needs.misc && !needs.types.size) break;
        if (needs.misc) await store.dispatch(fetchMiscAsync());
        await Promise.all(Array.from(needs.types, (ty) => store.dispatch(fetchMiscBuffAsync(ty))));
      }
      return queryData();
    },
    sort: (a, b) => b.rarity - a.rarity || unitDisplayName(a).localeCompare(unitDisplayName(b)),
    limit: SUGGEST_UNITS,
    list: (n, label) => ({
      name: `${n === 1 ? '1 unit' : `All ${n.toLocaleString()} units`}: ${label}`,
      kind: 'Unit list',
      href: `/units/?q=${encodeURIComponent(text)}`,
    }),
    entry: unitEntry,
  });
}

export const navigateTo = (href: string) => { void Router.push(href); };
