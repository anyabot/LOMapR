import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { createPersisted } from '@altterisk/game-hub/persist';
import { RootState } from '../store';

export type Region = 'global' | 'kr';

export interface RegionState {
  region: Region;
}

const regionStore = createPersisted<Region | null>({
  key: 'lomapr.region',
  version: 1,
  empty: () => null,
  sanitize: (raw) => (raw === 'kr' || raw === 'global' ? raw : null),
});

// Maps a ?server= value to a region; null when absent or unrecognized.
export function parseRegion(value: unknown): Region | null {
  const v = (typeof value === 'string' ? value : '').toLowerCase();
  if (v === 'global' || v === 'gl' || v === 'en') return 'global';
  if (v === 'kr' || v === 'korea' || v === 'korean') return 'kr';
  return null;
}

// NOT used for initialState: the store must start identical on server and client, so
// the persisted value is applied after mount (see RegionSync in _app).
export function loadRegion(): Region | null {
  return regionStore.load();
}

// Always 'global' initially so SSR and first client render agree.
const initialState: RegionState = {
  region: 'global',
};

export const regionSlice = createSlice({
  name: 'region',
  initialState,
  reducers: {
    setRegion: (state, action: PayloadAction<Region>) => {
      state.region = action.payload;
      regionStore.save(action.payload);
    },
    // A first-visit guess (the visitor's country): applied, not saved, so it never counts as the reader's choice.
    guessRegion: (state, action: PayloadAction<Region>) => {
      state.region = action.payload;
    },
  },
});

export const { setRegion, guessRegion } = regionSlice.actions;

const GEO_KEY = 'lomapr.geo';

/** The server a first visit most likely plays on: KR from Korea, else none (Global). Asks the site once per tab
 *  session; null when the lookup fails. */
export async function regionFromCountry(): Promise<Region | null> {
  let country: string | null = null;
  try {
    country = sessionStorage.getItem(GEO_KEY);
  } catch { /* storage blocked */ }
  if (country === null) {
    try {
      const res = await fetch('/api/geo', { credentials: 'omit' });
      if (!res.ok) return null;
      country = ((await res.json()) as { country?: string | null }).country ?? '';
      try { sessionStorage.setItem(GEO_KEY, country); } catch { /* storage blocked */ }
    } catch {
      return null;
    }
  }
  return country === 'KR' ? 'kr' : null;
}
export const selectRegion = (state: RootState) => state.region.region;

export default regionSlice.reducer;
