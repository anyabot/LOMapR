import { useAppSelector, useAppDispatch } from '../hooks';
import { selectWorld, selectWorldStatus, fetchWorldAsync } from '@/store/worldSlice';
import { selectImage, fetchImageAsync } from '@/store/imageSlice';
import { useEffect } from 'react';
import {
  Heading, Text, Divider, VStack, HStack, Box,
  Wrap, WrapItem, Tag, TagLabel, Badge,
  AspectRatio,
} from '@altterisk/game-hub/ui';
import { HomeHero, SectionHead, SectionTiles } from '@altterisk/game-hub';
import { ArrowForwardIcon, ExternalLinkIcon } from '@altterisk/game-hub/ui';
import EventImage from '@/components/eventImage';
import { t } from '@/lib/strings';
import { useTranslationVersion } from '@/lib/translationVersion';
import Link from '@/components/link';
import { Seo, SITE_URL, HOME_TITLE, HOME_DESCRIPTION } from '@/components/seo';
import { worldHref } from '@/lib/href';
import { nextLink } from '@/components/layout/navbar';
import { HERO_SCENE, SECTION_ART } from '@/lib/homeArt';

const SECTIONS = [
  { href: '/units', title: 'Units', desc: 'Playable units with stats, skills and skins' },
  { href: '/equipment', title: 'Equipment', desc: 'All equipment with stats and set effects' },
  { href: '/world', title: 'World', desc: 'Story & event stages, waves and enemies' },
  { href: '/story', title: 'Story', desc: 'Main, event and character stories' },
  { href: '/enemies', title: 'Enemy List', desc: 'Every enemy with stats and skills' },
  { href: '/sanctum', title: 'Sanctum of Alteration', desc: 'Floors, restrictions and resource gain' },
  { href: '/iw', title: 'Infinite War', desc: 'Boss seasons and phases' },
  { href: '/misc', title: 'Misc Categories', desc: 'Units grouped by skill effect: buffs, debuffs and targets' },
].map((s) => ({ ...s, art: SECTION_ART[s.href] }));

const HERO_LINKS = [
  { href: '/units', label: 'Units' },
  { href: '/skins', label: 'Skins' },
  { href: '/equipment', label: 'Equipment' },
  { href: '/world', label: 'World' },
  { href: '/story', label: 'Story' },
  { href: '/enemies', label: 'Enemies' },
  { href: '/team', label: 'Team Builder' },
];

const LINKS: [string, string][] = [
  ['Original Korean Last Origin Map', 'https://lastoriginmap.github.io/index.html'],
  ['Swaytwig (KR Info Site)', 'https://lo.swaytwig.com'],
  ['Arca.live (KR Forum)', 'https://arca.live/b/lastorigin'],
  ['English Last Origin Wiki', 'https://lastorigin.fandom.com/wiki/Last_Origin_Wiki'],
  ['Official Global Discord', 'https://discord.com/invite/tgmbFm3JCA'],
  ['Community Discord', 'https://discord.com/invite/3kqR5XAGUk'],
  ['Community Discord (Alt)', 'https://discord.gg/jPHsNx8'],
];

const WEBSITE_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'LOMapR',
  alternateName: HOME_TITLE,
  url: `${SITE_URL}/`,
  description: HOME_DESCRIPTION,
  inLanguage: 'en',
};

export default function Home() {
  useTranslationVersion();
  const world = useAppSelector(selectWorld);
  const worldStatus = useAppSelector(selectWorldStatus);
  const imagelink = useAppSelector(selectImage);
  const dispatch = useAppDispatch();
  useEffect(() => {
    dispatch(fetchWorldAsync());
    dispatch(fetchImageAsync());
  }, [dispatch]);

  const id = Object.keys(world).find((k) => world[k].type == 'current');
  const current = id ? world[id] : null;

  return (
    <>
      <Seo jsonLd={WEBSITE_LD} />

      <VStack spacing={8} align="stretch" py={4}>
        <HomeHero
          scene={HERO_SCENE}
          eyebrow="Last Origin"
          title="LOMapR"
          sub="Units, equipment, stages and enemies for the mobile game Last Origin."
          links={HERO_LINKS}
          linksLabel="Main sections"
          renderLink={nextLink}
        />

        {current ? (
          <Box as="section">
            <SectionHead title="Now running" />
            <Box
              as={Link}
              href={worldHref(current.id)}
              display="block"
              w="100%"
              maxW="2xl"
              bg="surface.elevated"
              borderWidth="1px"
              borderColor="surface.border"
              borderRadius="xl"
              overflow="hidden"
              transition="transform .12s ease, border-color .12s ease, box-shadow .12s ease"
              _hover={{ transform: 'translateY(-3px)', borderColor: 'accent.400', boxShadow: 'var(--lo-shadow-card)' }}
            >
              <HStack spacing={4} align="stretch">
                <Box w={['120px', '180px', '220px']} flexShrink={0}>
                  <AspectRatio ratio={1}>
                    <EventImage src={imagelink[current.img]} alt={current.id} fit="cover" />
                  </AspectRatio>
                </Box>
                <VStack align="start" justify="center" py={3} pr={4} spacing={1}>
                  <Badge colorScheme="accent">Current Event</Badge>
                  <Heading as="h3" size={['sm', 'md', 'lg']}>{t(current.title)}</Heading>
                  <HStack color="accent.300" fontSize="sm">
                    <Text>View stages</Text>
                    <ArrowForwardIcon />
                  </HStack>
                </VStack>
              </HStack>
            </Box>
          </Box>
        ) : worldStatus === 'loading' ? (
          <Box as="section" aria-hidden>
            <SectionHead title="Now running" />
            <Box w="100%" maxW="2xl" bg="surface.elevated" borderWidth="1px" borderColor="surface.border" borderRadius="xl">
              <Box w={['120px', '180px', '220px']}>
                <AspectRatio ratio={1}><Box /></AspectRatio>
              </Box>
            </Box>
          </Box>
        ) : null}

        <Box as="section">
          <SectionHead title="Browse" />
          <SectionTiles items={SECTIONS} renderLink={nextLink} />
        </Box>

        <Divider />

        {/* External links */}
        <VStack spacing={3}>
          <Heading size="md" color="gray.300">Related Sites</Heading>
          <Wrap justify="center" spacing={3}>
            {LINKS.map(([label, url]) => (
              <WrapItem key={url}>
                <Tag
                  size="lg"
                  borderRadius="full"
                  variant="subtle"
                  colorScheme="blue"
                  as={Link}
                  href={url}
                  target="_blank"
                  _hover={{ bg: 'blue.600', color: 'white' }}
                >
                  <TagLabel>{label}</TagLabel>
                  <ExternalLinkIcon ml={2} />
                </Tag>
              </WrapItem>
            ))}
          </Wrap>
        </VStack>
      </VStack>
    </>
  );
}
