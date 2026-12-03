import type { SectionTileArt } from '@altterisk/game-hub';

const cut = (name: string, pos?: string): SectionTileArt => ({ src: `/images/home/${name}.webp`, pos });

export const HERO_SCENE = { src: '/images/home/Cut_BridalClass_1.webp', pos: 'center' };

export const SECTION_ART: Record<string, SectionTileArt> = {
  '/units': cut('Cut_ProjectSunrising_3-3-5'),
  '/equipment': cut('Cut_LastCorruptedRecord_4-1'),
  '/world': { src: ['/images/home/2025_LivingDead.webp', '/images/world/banner/UI_EventBanner_2025_LivingDead.png'], pos: '30% center' },
  '/story': cut('Cut_VargrCry_01'),
  '/enemies': cut('Cut_26SummerShark1_3'),
  '/sanctum': cut('Cut_LastCorruptedRecord_1-3'),
  '/iw': cut('BG_13_1'),
  '/misc': cut('Cut_OrcaExpo_5'),
};
