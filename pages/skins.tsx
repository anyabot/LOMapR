import { memo, useCallback, useDeferredValue, useEffect, useRef, useState, useMemo } from 'react';
import { useRouter } from 'next/router';
import { nextRouterAdapter } from '@altterisk/game-hub/filters';
import { useAppSelector } from '@/hooks';
import { selectRegion } from '@/store/regionSlice';
import {
  Box, Flex, HStack, VStack, Heading, Badge, Text, Image, Wrap, WrapItem,
  Button, InputGroup, Input, InputRightElement, IconButton,
  Tooltip, Center, Spinner,
  Table, Tbody, Tr, Td,
} from '@altterisk/game-hub/ui';
import { CloseIcon, SearchIcon } from '@altterisk/game-hub/ui';
import { tAny } from '@/lib/strings';
import { useTranslationVersion } from '@/lib/translationVersion';
import { Seo } from '@/components/seo';
import { fetchSkinList, SkinEntry } from '@/lib/fetchData';
import SkinViewer from '@/components/skinViewer';
import UnitHoverCard from '@/components/unitHoverCard';
import { KR_DIFF_ICON, KR_DIFF_LABEL, KrDiffBadge } from '@/components/krDiffBadge';
import { iconSrc } from '@/lib/imageSrc';

const DESCRIPTION = 'Every Last Origin skin with an in-browser skin viewer.';

// ── parts icon metadata (mirrors skinViewer.tsx PARTS_META) ──────────────────
const PARTS_META: Record<string, { icon: string; label: string }> = {
  LOBBY_ANIMATION:        { icon: '/images/shop/UI_ShopL2DIcon.png',        label: 'Live 2D lobby animation' },
  VOICE:                  { icon: '/images/shop/UI_ShopVoiceIcon.png',       label: 'Voice' },
  SD_EFFECT:              { icon: '/images/shop/UI_ShopFxIcon.png',          label: 'SD battle effects' },
  SD_ANIMATION:           { icon: '/images/shop/UI_ShopSDAnimIcon.png',      label: 'SD battle animation' },
  PROPS:                  { icon: '/images/shop/UI_ShopObjectIcon.png',      label: 'Props / objects' },
  DAMAGE_IMAGE:           { icon: '/images/shop/UI_ShopDamagedIcon.png',     label: 'Damaged skin image' },
  DAMAGE_LOBBY_ANIMATION: { icon: '/images/shop/UI_ShopDamagedL2DIcon.png', label: 'Damaged Live 2D animation' },
  RPLUS:                  { icon: '/images/shop/UI_ShopRPlusIcon.png',       label: 'R+ (uncensored) art' },
};

const SKIN_CATEGORIES: Record<string, string> = {
  Skin_Category_Name_ALL: "ALL",
  Skin_Category_Name_None: "None",
  Skin_Category_Name_Premium: "Premium",
  Skin_Category_Name_Lingerie: "Lingerie",
  Skin_Category_Name_Wedding: "Wedding",
  Skin_Category_Name_Maid: "Maid",
  Skin_Category_Name_Costume: "Costume",
  Skin_Category_Name_Everday_Dress: "Everday Dress",
  Skin_Category_Name_Suit_Dress: "Suit Dress",
  Skin_Category_Name_School: "School",
  Skin_Category_Name_Bunny_Girl: "Bunny Girl",
  Skin_Category_Name_AGS: "AGS",
  Skin_Category_Name_Winter_Theme: "Winter Theme",
  Skin_Category_Name_Halloween: "Halloween",
  Skin_Category_Name_SwimSuit: "SwimSuit",
  Skin_Category_Name_SwimSuit_2026: "SwimSuit 2026",
  Skin_Category_Name_SwimSuit_2025: "SwimSuit 2025",
  Skin_Category_Name_SwimSuit_2024: "SwimSuit 2024",
  Skin_Category_Name_SwimSuit_2023: "SwimSuit 2023",
  Skin_Category_Name_SwimSuit_2022: "SwimSuit 2022",
  Skin_Category_Name_SwimSuit_2021: "SwimSuit 2021",
  Skin_Category_Name_SwimSuit_2020: "SwimSuit 2020",
  Skin_Category_Name_SwimSuit_2019: "SwimSuit 2019",
};


const getAllUniqueCategoryKeys = (list: any[]) => {
  const categorySet = new Set<string>();

  for (const s of list) {
    const categories = Array.isArray(s.category) ? s.category : [];
    for (const catKey of categories) {
      if (catKey !== 'Skin_Category_Name_ALL') categorySet.add(catKey);
    }
  }

  return Array.from(categorySet).sort((a, b) => categoryLabel(a).localeCompare(categoryLabel(b)));
};

const ALL_PARTS = Object.keys(PARTS_META);

const categoryLabel = (key: string) =>
  SKIN_CATEGORIES[key] ?? key.replace(/^Skin_Category_Name_/, '').replace(/_/g, ' ');


function skinFaceIcon(faceKey: string) {
  return iconSrc(faceKey.replace(/^CharFace_/, 'FormationIcon_'));
}

const isDefault = (s: SkinEntry) => s.key.startsWith('default_');

function skinDisplayName(s: SkinEntry) {
  if (isDefault(s)) return 'Default';
  return tAny(s.name) || tAny(s.packName) || tAny(s.itemName) || s.key;
}

// ── page ─────────────────────────────────────────────────────────────────────

export default function Skins() {
  useTranslationVersion();
  const region = useAppSelector(selectRegion);

  const [skins, setSkins] = useState<SkinEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [allCategories, setAllCategories] = useState<string[]>([]);

  const [activeCats, setActiveCats] = useState<Set<string>>(new Set());
  const [activeParts, setActiveParts] = useState<Set<string>>(new Set());
  const [krOnly, setKrOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const deferredSearch = useDeferredValue(searchTerm);

  const [selected, setSelected] = useState<SkinEntry | null>(null);
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const selectedKeyRef = useRef<string | undefined>(undefined);
  selectedKeyRef.current = selected?.key;

  useEffect(() => {
    if (!router.isReady) return;
    setLoading(true);
    setSelected(null);
    fetchSkinList(region).then((list) => {
      setSkins([...list].reverse());
      const wanted = nextRouterAdapter(routerRef.current).get('skin');
      setSelected(wanted ? list.find((s) => s.key === wanted) ?? null : null);

      // Usage
      const cats = getAllUniqueCategoryKeys(list);
      setAllCategories(cats);
      setLoading(false);
    });
  }, [region, router.isReady]);

  function toggleCat(cat: string) {
    setActiveCats((prev) => { const n = new Set(prev); n.has(cat) ? n.delete(cat) : n.add(cat); return n; });
  }
  function togglePart(part: string) {
    setActiveParts((prev) => { const n = new Set(prev); n.has(part) ? n.delete(part) : n.add(part); return n; });
  }

  const shown = useMemo(() => skins.filter((s) => {
    // Category filter - now using raw keys
    if (activeCats.size > 0) {
      const skinCategories = Array.isArray(s.category) ? s.category : [];
      if (!skinCategories.some((c) => activeCats.has(c))) return false;
    }

    // Parts filter
    if (activeParts.size > 0) {
      const skinParts = Array.isArray(s.parts) ? s.parts : [];
      if (!skinParts.some((p) => activeParts.has(p))) return false;
    }

    if (krOnly && !s.krDiff) return false;

    // Search
    if (deferredSearch) {
      const q = deferredSearch.toLowerCase();
      const name = skinDisplayName(s).toLowerCase();
      const unit = (s.unitEngName || tAny(s.unitName) || '').toLowerCase();
      if (!name.includes(q) && !unit.includes(q)) return false;
    }

    return true;
  }), [skins, activeCats, activeParts, krOnly, deferredSearch]);
  const toggleSelected = useCallback((s: SkinEntry) => {
    const next = selectedKeyRef.current === s.key ? null : s;
    setSelected(next);
    nextRouterAdapter(routerRef.current).set({ skin: next?.key ?? null, dam: null, version: null, speed: null, aspect: null });
  }, []);

  return (
    <>
      <Seo title="Skins" description={DESCRIPTION} />
      <VStack align="stretch" spacing={4} py={4}>
        <HStack>
          <Heading as="h1" size="xl">Skins</Heading>
          {!loading && (
            <Badge colorScheme="accent" borderRadius="full" px={2}>{shown.length}</Badge>
          )}
        </HStack>

        {/* Filters */}
        <Box bg="surface.elevated" borderWidth="1px" borderColor="surface.border"
          borderRadius="xl" p={3}>
          <VStack align="stretch" spacing={3}>
            <Box>
              <Text fontSize="xs" color="gray.400" mb={1.5} textTransform="uppercase" letterSpacing="wide">
                Category
              </Text>
              <Wrap spacing={1.5}>
                {allCategories.map((catKey) => (
                  <WrapItem key={catKey}>
                    <Button size="xs"
                      colorScheme={activeCats.has(catKey) ? 'accent' : 'gray'}
                      variant={activeCats.has(catKey) ? 'solid' : 'outline'}
                      onClick={() => toggleCat(catKey)}>
                      {categoryLabel(catKey)}
                    </Button>
                  </WrapItem>
                ))}
                {activeCats.size > 0 && (
                  <WrapItem>
                    <Button size="xs" variant="ghost" color="gray.400"
                      onClick={() => setActiveCats(new Set())}>Clear</Button>
                  </WrapItem>
                )}
              </Wrap>
            </Box>

            <Box>
              <Text fontSize="xs" color="gray.400" mb={1.5} textTransform="uppercase" letterSpacing="wide">
                Features
              </Text>
              <Wrap spacing={1.5}>
                {ALL_PARTS.map((part) => {
                  const meta = PARTS_META[part];
                  return (
                    <WrapItem key={part}>
                      <Tooltip label={meta.label} placement="top" openDelay={300}>
                        <Button size="xs"
                          variant={activeParts.has(part) ? 'solid' : 'outline'}
                          colorScheme={activeParts.has(part) ? 'accent' : 'gray'}
                          leftIcon={<Image src={meta.icon} alt="" boxSize="14px" />}
                          onClick={() => togglePart(part)}>
                          {meta.label}
                        </Button>
                      </Tooltip>
                    </WrapItem>
                  );
                })}
                <WrapItem>
                  <Tooltip label={KR_DIFF_LABEL} placement="top" openDelay={300}>
                    <Button size="xs"
                      variant={krOnly ? 'solid' : 'outline'}
                      colorScheme={krOnly ? 'accent' : 'gray'}
                      leftIcon={<Image src={KR_DIFF_ICON} alt="" boxSize="14px" />}
                      onClick={() => setKrOnly((v) => !v)}>
                      KR art differs
                    </Button>
                  </Tooltip>
                </WrapItem>
                {(activeParts.size > 0 || krOnly) && (
                  <WrapItem>
                    <Button size="xs" variant="ghost" color="gray.400"
                      onClick={() => { setActiveParts(new Set()); setKrOnly(false); }}>Clear</Button>
                  </WrapItem>
                )}
              </Wrap>
            </Box>

            <HStack>
              <InputGroup size="sm" maxW="300px">
                <Input placeholder="Search skin or unit name" value={searchTerm}
                  borderColor="surface.border"
                  onChange={(e) => setSearchTerm(e.target.value)} />
                <InputRightElement>
                  {searchTerm ? (
                    <IconButton aria-label="Clear" icon={<CloseIcon boxSize={2.5} />}
                      size="xs" variant="ghost" onClick={() => setSearchTerm('')} />
                  ) : (
                    <SearchIcon color="gray.500" boxSize={3} />
                  )}
                </InputRightElement>
              </InputGroup>
            </HStack>
          </VStack>
        </Box>

        {loading ? (
          <Center py={20}><Spinner color="accent.300" /></Center>
        ) : shown.length === 0 ? (
          <Center py={16}><Text color="gray.500">No skins match the current filters.</Text></Center>
        ) : (
          <>
            {/* Horizontal scrollable skin row */}
            <SkinRow shown={shown} selectedKey={selected?.key} onSelect={toggleSelected} />

            {/* Viewer panel */}
            {selected && (
              <SkinPanel skin={selected} key={selected.key + region} />
            )}
          </>
        )}
      </VStack>
    </>
  );
}

// Memoized so keystrokes that leave the result set unchanged skip the row.
const SkinRow = memo(function SkinRow({ shown, selectedKey, onSelect }: {
  shown: SkinEntry[]; selectedKey: string | undefined; onSelect: (s: SkinEntry) => void;
}) {
  useTranslationVersion();
  return (
    <Box overflowX="auto" pb={2}>
      <HStack spacing={3} align="stretch" minW="max-content">
        {shown.map((s, i) => (
          <SkinCard key={s.key} skin={s} eager={i < 6} selected={selectedKey === s.key} onClick={() => onSelect(s)} />
        ))}
      </HStack>
    </Box>
  );
});

// ── skin card (same style as unit detail picker) ──────────────────────────────

function SkinCard({ skin, selected, onClick, eager }: {
  skin: SkinEntry; selected: boolean; onClick: () => void; eager: boolean;
}) {
  const faceIcon = skin.faceKey ? skinFaceIcon(skin.faceKey) : null;
  const name = skinDisplayName(skin);
  return (
    <Box as="button" onClick={onClick} position="relative"
      borderWidth={2}
      borderColor={selected ? 'accent.400' : 'gray.600'}
      borderRadius="md"
      bg={selected ? 'whiteAlpha.100' : 'transparent'}
      p={2} textAlign="center" minW="100px" maxW="120px"
      cursor="pointer" _hover={{ borderColor: 'accent.300' }}
      transition="border-color 0.15s">
      {skin.krDiff && <KrDiffBadge />}
      {faceIcon && (
        <Image src={faceIcon} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" boxSize="80px" objectFit="contain"
          mx="auto" mb={1} borderRadius="sm" />
      )}
      <Text fontSize="xs" fontWeight={selected ? 'bold' : 'normal'} noOfLines={2} lineHeight="1.3">
        {name}
      </Text>
      <Text fontSize="xs" color="gray.500" noOfLines={1} mt={0.5}>{skin.unitEngName}</Text>
      <Box mt={1}>
        {isDefault(skin) ? (
          <Badge colorScheme="gray" fontSize="2xs">Base</Badge>
        ) : skin.price != null ? (
          <HStack spacing={1} justify="center">
            <Image src="/images/icons/UI_Icon_Currency_Tuna.png" boxSize="14px" alt="tuna" />
            <Text fontSize="xs" color="yellow.300" fontWeight="bold">{skin.price}</Text>
          </HStack>
        ) : (
          <Badge colorScheme="red" fontSize="2xs">Not For Sale</Badge>
        )}
      </Box>
    </Box>
  );
}

// ── viewer panel (mirrors SkinTab body from unit detail) ──────────────────────

function SkinPanel({ skin }: { skin: SkinEntry }) {
  const region = useAppSelector(selectRegion);
  const router = useRouter();
  const [showDam, setShowDamState] = useState(() => !!skin.modelDam && router.query.skin === skin.key && router.query.dam === '1');
  const setShowDam = (on: boolean) => {
    setShowDamState(on);
    nextRouterAdapter(router).set({ dam: on ? '1' : null, version: null });
  };

  const hasDam = !!skin.modelDam;
  const baseAsset = skin.model;
  const damAsset = skin.modelDam;
  const asset = showDam && hasDam ? damAsset : baseAsset;
  const isSkinnedBase = skin.viewerKind === 'skinned' && !(showDam && hasDam);
  const diverged = showDam && hasDam ? skin.modelDamDiverged : skin.modelDiverged;
  const archiveKey = diverged ? `${asset}__${region}` : asset;
  const effectiveViewerKind = isSkinnedBase
    ? 'skinned'
    : skin.viewerKind === 'skinned' ? undefined : skin.viewerKind;

  return (
    <VStack align="stretch" spacing={4}
      bg="surface.elevated" borderWidth="1px" borderColor="surface.border"
      borderRadius="xl" p={4}>
      {/* Info table */}
      <Box borderWidth={1} borderColor="whiteAlpha.200" borderRadius="md" overflow="hidden" fontSize="sm">
        <Table size="sm" variant="simple">
          <Tbody>
            <Tr>
              <Td fontWeight="semibold" color="gray.400" w="90px" whiteSpace="nowrap">Name</Td>
              <Td>{isDefault(skin) ? 'Default' : (tAny(skin.name) || tAny(skin.packName) || skin.key)}</Td>
            </Tr>
            {skin.packName && tAny(skin.packName) !== (tAny(skin.itemName) || tAny(skin.name)) && (
              <Tr>
                <Td fontWeight="semibold" color="gray.400" whiteSpace="nowrap">Item</Td>
                <Td>{tAny(skin.itemName)}</Td>
              </Tr>
            )}
            <Tr>
              <Td fontWeight="semibold" color="gray.400" whiteSpace="nowrap">Unit</Td>
              <Td>
              <UnitHoverCard unitId={skin.unitId} inline>
                <Box as="span" color="accent.100" fontWeight="semibold" cursor="pointer"
                  textDecoration='underline'>{skin.unitEngName}</Box>
              </UnitHoverCard>
              </Td>
            </Tr>
            {skin.category.length > 0 && (
              <Tr>
                <Td fontWeight="semibold" color="gray.400" whiteSpace="nowrap">Category</Td>
                <Td>
                  <Wrap spacing={1}>
                    {skin.category.map((c) => (
                      <WrapItem key={c}><Badge colorScheme="accent" variant="subtle">{categoryLabel(c)}</Badge></WrapItem>
                    ))}
                  </Wrap>
                </Td>
              </Tr>
            )}
            {skin.parts.filter((p) => p !== 'NONE').length > 0 && (
              <Tr>
                <Td fontWeight="semibold" color="gray.400" whiteSpace="nowrap">Features</Td>
                <Td>
                  <HStack spacing={2}>
                    {skin.parts.filter((p) => p !== 'NONE').map((p) => {
                      const meta = PARTS_META[p];
                      if (!meta) return null;
                      return (
                        <Tooltip key={p} label={meta.label} placement="top">
                          <Image src={meta.icon} alt={meta.label} boxSize="24px" />
                        </Tooltip>
                      );
                    })}
                  </HStack>
                </Td>
              </Tr>
            )}
            {tAny(skin.desc) && (
              <Tr>
                <Td fontWeight="semibold" color="gray.400" verticalAlign="top">Description</Td>
                <Td whiteSpace="pre-wrap">{tAny(skin.desc)}</Td>
              </Tr>
            )}
          </Tbody>
        </Table>
      </Box>

      {/* Viewer */}
      {!asset ? (
        <Text color="gray.500" fontSize="sm">No model data.</Text>
      ) : !skin.viewerKind ? (
        <Text color="gray.500" fontSize="sm">Not processed yet.</Text>
      ) : (
        <SkinViewer
          key={isSkinnedBase ? asset : archiveKey}
          skin={isSkinnedBase ? asset : archiveKey}
          height="60vh"
          parts={skin.parts}
          hasDam={hasDam}
          showDam={showDam}
          onToggleDam={() => setShowDam(!showDam)}
          viewerKind={effectiveViewerKind}
          hasBg={skin.bgUse}
          shareKey={skin.key}
        />
      )}
    </VStack>
  );
}
