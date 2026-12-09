import type { Release } from '@altterisk/game-hub';
import { createSeenStore } from '@altterisk/game-hub/persist';

export const RELEASES: Release[] = [
  {
    date: '2026-12-10',
    entries: [
      { kind: 'feature', text: 'Settings (gear in the bar): server, translation layers, voice volume, motion, high contrast and internal IDs, in one place.' },
      { kind: 'feature', text: 'Previous / next on unit pages, in the order of the unit list you came from (← → keys too).' },
      { kind: 'feature', text: 'Rarely used filters on units, enemies and equipment fold under "More filters".' },
      { kind: 'feature', text: 'Time left on the current event, and links back to the main lists on the not-found page.' },
    ],
  },
  {
    date: '2026-10-08',
    title: 'Global 1.4.7 / KR 2.6.18',
    entries: [
      { kind: 'data', text: 'Game data for Global 1.4.7 and KR 2.6.18.' },
      { kind: 'feature', text: 'New site bar, theme and footer shared with the other altterisk.cc game sites.' },
    ],
  },
  {
    date: '2026-10-03',
    title: 'Global 1.4.6 / KR 2.6.17',
    entries: [
      { kind: 'data', text: 'Game data for Global 1.4.6 and KR 2.6.17.' },
      { kind: 'fix', text: 'Added a missing skin.' },
      { kind: 'fix', text: 'L2D picture downloads save at full resolution.' },
    ],
  },
  {
    date: '2026-09-22',
    title: 'KR 2.6.16',
    entries: [
      { kind: 'data', text: 'Game data for KR 2.6.16.' },
      { kind: 'fix', text: 'Spine picture downloads save at full resolution.' },
      { kind: 'fix', text: 'Skinned skins draw the face on the right sorting layer.' },
    ],
  },
  {
    date: '2026-09-10',
    entries: [{ kind: 'data', text: 'Game data update.' }],
  },
  {
    date: '2026-08-31',
    entries: [{ kind: 'fix', text: 'Story-only stages such as 13-3 no longer show as battles with drops.' }],
  },
  {
    date: '2026-08-27',
    entries: [
      { kind: 'data', text: 'Game data update.' },
      { kind: 'fix', text: 'Skinned viewer fixes: face layering, face swaps on load, spline-driven parts.' },
    ],
  },
  {
    date: '2026-08-13',
    entries: [
      { kind: 'data', text: 'Game data update.' },
      { kind: 'feature', text: 'New skinned skin viewer with smooth animation transitions.' },
    ],
  },
];

export const KIND_LABEL: Record<string, string> = { data: 'Data', feature: 'New', fix: 'Fix' };

export const seen = createSeenStore('lomapr.seen');

const releaseKey = (r: Release) => `changelog:${r.date}`;

export const changelogKey = releaseKey(RELEASES[0]);

const RELEASE_KEYS = RELEASES.map(releaseKey);

export const useUnseenReleases = () => seen.useUnseenCount(RELEASE_KEYS);
