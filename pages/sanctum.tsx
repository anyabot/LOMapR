import { useAppSelector, useAppDispatch } from "@/hooks";
import {
  selectSanctum,
  selectSanctumStatus,
  fetchSanctumAsync,
  setArea,
  setDiff,
  setFloor,
  selectActiveArea,
  selectActiveDiff,
  selectActiveFloor,
  selectFloorData,
} from "@/store/sanctumSlice";
import { useEffect, useState } from "react";
import Link from "@/components/link";
import { Seo } from "@/components/seo";
import { useRouter } from "next/router";
import {
  Flex,
  Button,
  Center,
  Select,
  IconButton,
  HStack,
  VStack,
  Text,
  Image,
  Divider,
  Box,
} from '@altterisk/game-hub/ui';
import { ArrowLeftIcon, ArrowRightIcon } from '@altterisk/game-hub/ui';
import {
  Table, Thead, Tbody, Tr, Th, Td, TableContainer, Wrap, WrapItem,
  Popover, PopoverTrigger, PopoverContent, PopoverBody,
} from '@altterisk/game-hub/ui';
import { Floor, Wave, Prohibition, Suitability, SquadGroup } from "@/interfaces/sanctum";
import EnemyGrid from "@/components/enemyGrid";
import { WaveNav } from "@altterisk/game-hub";
import GameText from "@/components/gameText";
import CopyLink from "@/components/copyLink";
import BuffList from "@/components/buffList";
import UnitHoverCard from "@/components/unitHoverCard";
import { fetchUnitsAsync, selectUnits } from "@/store/unitSlice";
import { factionIcon, unitDisplayName } from "@/lib/rank";
import { t } from "@/lib/strings";
import { useTranslationVersion } from "@/lib/translationVersion";
import { encodeWaveRef } from "@/lib/waveRef";
import styles from "@/styles/custom.module.css";
import { iconSrc } from '@/lib/imageSrc';

const DESCRIPTION = 'Last Origin Sanctum of Alteration floors, restrictions and resource gain.';

export default function Home() {
  useTranslationVersion();
  const sanctum = useAppSelector(selectSanctum);
  const sanctumStatus = useAppSelector(selectSanctumStatus);
  const activeFloor = useAppSelector(selectActiveFloor);
  const activeDiff = useAppSelector(selectActiveDiff);
  const activeArea = useAppSelector(selectActiveArea);
  const floorData = useAppSelector(selectFloorData);
  const units = useAppSelector(selectUnits);
  const [wave, setWave] = useState(0);
  const [waveData, setWaveData] = useState<Wave | null>(null);

  const dispatch = useAppDispatch();
  const router = useRouter();

  useEffect(() => {
    dispatch(fetchSanctumAsync());
    dispatch(fetchUnitsAsync());   // suitable/banned unit names + icons via the unit list
  }, [dispatch]);

  // Deep link ?area&floor&diff; floor/diff are array indices, clamped by the reducers.
  useEffect(() => {
    if (!router.isReady || Object.keys(sanctum).length === 0) return;
    const { area, floor, diff } = router.query;
    if (typeof area === "string" && sanctum[area]) dispatch(setArea(area));
    if (typeof floor === "string") dispatch(setFloor(parseInt(floor, 10) || 0));
    if (typeof diff === "string") dispatch(setDiff(parseInt(diff, 10) || 0));
    // run once data is present / query resolves
  }, [router.isReady, router.query, sanctum, dispatch]);
  useEffect(() => {
    if (floorData?.waves) {
      if (wave >= floorData.waves.length) {
        setWave(floorData.waves.length - 1);
        setWaveData(floorData.waves[floorData.waves.length - 1][0]);
      } else {
        setWaveData(floorData.waves[wave][0])
      }
    }
  }, [sanctum, floorData, wave]);

  // segmented toggle buttons (area / difficulty): subtle accent when active
  const toggleProps = (active: boolean) => ({
    size: 'sm' as const,
    variant: 'outline' as const,
    bg: active ? 'whiteAlpha.100' : 'transparent',
    color: active ? 'accent.300' : 'gray.400',
    borderColor: active ? 'accent.400' : 'surface.border',
    _hover: { bg: 'whiteAlpha.200' },
  });

  function decreaseWave() {
    wave > 0 ? setWave(wave - 1) : null;
  }
  function increaseWave() {
    if (floorData) {
      wave < floorData!.waves.length - 1 ? setWave(wave + 1) : null;
    }
  }

  const DIFF_LABEL = ["Easy", "Normal", "Extreme"];

    // Name resolves via the unit list, NOT the item map, whose item-grant name id
    // often lacks EN and would show Korean.
  function unitBadge(id: string) {
    const u = units[id];
    return (
      <UnitHoverCard key={id} unitId={id}>
        <HStack spacing={1.5} px={2} py={1} borderWidth="1px" borderColor="surface.border"
          borderRadius="lg" bg="blackAlpha.300" cursor="pointer"
          _hover={{ borderColor: "accent.400", bg: "whiteAlpha.100" }}>
          {u?.icon ? (
            <Image src={iconSrc(u.icon)} alt={id} boxSize="22px"
              borderRadius="md" objectFit="cover" flexShrink={0} />
          ) : null}
          <Text fontSize="sm" color="gray.100" whiteSpace="nowrap">
            {u ? unitDisplayName(u) : id.replace(/^Char_/, "")}
          </Text>
        </HStack>
      </UnitHoverCard>
    );
  }

    // Tolerates stale data where a squad ban is still a raw key string: no popover then.
  function bannedSquadChip(sq: SquadGroup | string) {
    if (typeof sq === "string" || !Array.isArray(sq.units)) {
      const key = typeof sq === "string" ? sq : sq.key;
      const name = typeof sq === "string" ? sq : sq.name;
      return <Text key={key} fontSize="sm" color="red.100">{t(name)}</Text>;
    }
    return (
      <Popover key={sq.key} trigger="hover" placement="top" isLazy>
        <PopoverTrigger>
          <HStack spacing={1} cursor="pointer" _hover={{ textDecoration: "underline" }}>
            {factionIcon(sq.icon) ? (
              <Image src={factionIcon(sq.icon)!} alt={t(sq.name)} boxSize="16px" />
            ) : null}
            <Text fontSize="sm" color="red.100">{t(sq.name)}</Text>
          </HStack>
        </PopoverTrigger>
        <PopoverContent w="auto" bg="surface.elevated" borderColor="surface.border">
          <PopoverBody>
            <Wrap spacing={2}>
              {sq.units.map((id) => (
                <WrapItem key={id}>{unitBadge(id)}</WrapItem>
              ))}
            </Wrap>
          </PopoverBody>
        </PopoverContent>
      </Popover>
    );
  }

    // Attribute parts stay descriptive; squad bans render as a hover-to-list chip.
  function prohibitionRow(p: Prohibition, i: number) {
    const attrs = [p.filter.body, p.filter.type, p.filter.role].filter(Boolean) as string[];
    const squads = Array.isArray(p.filter.squads) ? p.filter.squads : [];
    return (
      <WrapItem key={i}>
        <HStack spacing={1} bg="red.900" borderColor="red.500" borderWidth="1px"
          borderRadius="md" px={2} py={1}>
          {attrs.map((x, j) => (
            <Text key={j} fontSize="sm" color="red.100">
              {x}{j < attrs.length - 1 ? " ·" : ""}
            </Text>
          ))}
          {squads.map((sq) => bannedSquadChip(sq))}
        </HStack>
      </WrapItem>
    );
  }

    // Optional squad header(s) + content-sized badges that wrap freely.
  function suitabilityRow(s: Suitability, i: number) {
    return (
      <Box key={i} w="100%">
        {s.squads.map((sq) => (
          <HStack key={sq.key} spacing={2} mb={1}>
            {factionIcon(sq.icon) ? (
              <Image src={factionIcon(sq.icon)!} alt={t(sq.name)} boxSize="18px" />
            ) : null}
            <Text fontWeight="bold" fontSize="sm" color="green.200">{t(sq.name)}</Text>
          </HStack>
        ))}
        <Wrap spacing={2}>
          {s.units.map((id) => (
            <WrapItem key={id}>{unitBadge(id)}</WrapItem>
          ))}
        </Wrap>
      </Box>
    );
  }

    // One row per difficulty variant of the current floor, plus a total.
  function gainRows(): { label: string; gain: Floor["gain"] }[] {
    const floor = sanctum[activeArea]?.[activeFloor] || [];
    return floor.map((f, i) => ({ label: DIFF_LABEL[i] ?? `Diff ${i}`, gain: f.gain }));
  }
  function gainTotal() {
    return gainRows().reduce(
      (acc, r) => ({
        mineralCharge: acc.mineralCharge + r.gain.mineralCharge,
        mineralMax: acc.mineralMax + r.gain.mineralMax,
        refinedCharge: acc.refinedCharge + r.gain.refinedCharge,
        refinedMax: acc.refinedMax + r.gain.refinedMax,
      }),
      { mineralCharge: 0, mineralMax: 0, refinedCharge: 0, refinedMax: 0 }
    );
  }

  if (sanctumStatus == "failed") {
    return (
      <>
        <Seo title="Sanctum of Alteration" description={DESCRIPTION} />
        <Center py={20}><Text color="red.300">Failed to load Sanctum.</Text></Center>
      </>
    );
  }
  if (Object.keys(sanctum).length === 0) {
    return (
      <>
        <Seo title="Sanctum of Alteration" description={DESCRIPTION} />
      </>
    );
  } else {
    return (
      <>
        <Seo title="Sanctum of Alteration" description={DESCRIPTION} />

        <VStack as={Center} pt={4}>
          <Text as="h1" fontSize="6xl" fontWeight="bold" textAlign="center">
            Sanctum of Alteration
          </Text>
          <Flex
            flexWrap={"wrap"}
            justifyContent="center"
            margin="auto"
            gap={{ base: "1", md: "2" }}
          >
            {Object.keys(sanctum).map((e, index) => (
              <Button
                key={e}
                {...toggleProps(activeArea == e)}
                onClick={() => dispatch(setArea(e))}
              >
                Sanctum {index + 1}
              </Button>
            ))}
          </Flex>
          <Flex
            flexWrap={"wrap"}
            width="100%"
            justifyContent="center"
            gap={{ base: "1", md: "2" }}
            flexDirection={{ base: "column", md: "row" }}
          >
            <Box flex={1}>
              <Select
                value={activeFloor}
                onChange={(e) => dispatch(setFloor(parseInt(e.target.value)))}
                width="100%"
              >
                {sanctum[activeArea].map((e, index) => {
                  return e && e[0] ? (
                    <option key={index} value={index}>
                      Floor {e[0].stage}
                    </option>
                  ) : null;
                })}
              </Select>
            </Box>
            <Flex
              flex={1}
              flexWrap={"wrap"}
              justifyContent="space-evenly"
              margin="auto"
            >
              <Button {...toggleProps(activeDiff == 0)} onClick={() => dispatch(setDiff(0))}>
                EASY
              </Button>
              {sanctum[activeArea][activeFloor]?.length >= 2 ? (
                <Button {...toggleProps(activeDiff == 1)} onClick={() => dispatch(setDiff(1))}>
                  NORMAL
                </Button>
              ) : null}
              {sanctum[activeArea][activeFloor]?.length >= 3 ? (
                <Button {...toggleProps(activeDiff == 2)} onClick={() => dispatch(setDiff(2))}>
                  EXTREME
                </Button>
              ) : null}
            </Flex>
          </Flex>

          <CopyLink
            path={`/sanctum?area=${encodeURIComponent(activeArea)}&floor=${activeFloor}&diff=${activeDiff}`}
            label={`Share — ${activeArea} Floor ${floorData?.stage ?? activeFloor + 1} (${DIFF_LABEL[activeDiff] ?? activeDiff})`}
          />

          <Divider />

          {floorData ? (
            <HStack>
              {floorData.waves.map((e, index) => (
                <div
                  onClick={() => setWave(index)}
                  key={index}
                  className={styles["lo-wave-button"]}
                >
                  {index == wave ? (
                    <Image
                      src="/images/map-current.png"
                      alt="current-wave"
                      className={styles["lo-wave-current"]}
                    />
                  ) : null}
                  <Image
                    src="/images/tbaricon/TbarIcon_MP_NightChick_N.png"
                    alt={`wave-${index}`}
                  />
                </div>
              ))}
            </HStack>
          ) : null}
          {/* Wave/enemy grid and the info tables, side by side (wrap on mobile) */}
          <Flex
            w="100%"
            justifyContent="center"
            alignItems="flex-start"
            gap={{ base: 4, lg: 8 }}
            flexDirection={{ base: "column", lg: "row" }}
            flexWrap="wrap"
          >
          {waveData ? (
            <VStack spacing={2}>
              <Box display={{ base: "block", sm: "none" }}>
                <WaveNav count={floorData!.waves.length} index={wave} onChange={setWave} />
              </Box>
              <HStack as={Center} gap={[2, 4]}>
                <IconButton aria-label="Previous wave" icon={<ArrowLeftIcon />}
                  isRound size="md" variant="outline" colorScheme="gray" display={{ base: "none", sm: "inline-flex" }}
                  isDisabled={wave == 0} onClick={decreaseWave} />
                <EnemyGrid wave={waveData.e} />
                <IconButton aria-label="Next wave" icon={<ArrowRightIcon />}
                  isRound size="md" variant="outline" colorScheme="gray" display={{ base: "none", sm: "inline-flex" }}
                  isDisabled={wave == floorData!.waves.length - 1} onClick={increaseWave} />
              </HStack>
              <Button as={Link} size="xs" variant="outline" colorScheme="teal"
                href={`/team?w=${encodeURIComponent(encodeWaveRef({
                  src: 'sanctum', area: activeArea, floor: activeFloor, diff: activeDiff, wave,
                }))}`}>
                Simulate this wave in Team Builder
              </Button>
            </VStack>
          ) : null}

          <VStack align="stretch" flex={1} minW={{ base: "100%", lg: "320px" }} maxW="min(100%, 640px)">
          {/* Ban / Suitable groups for the active floor (group member lists TBD) */}
          {floorData ? (
            <Box w="100%">
              <Text as="b" fontSize="xl">Restrictions</Text>
              {/* Stacked full-width sections (not a 2-col table) so the unit grid
                  and buff list get the whole panel width and don't clip. */}
              <VStack align="stretch" spacing={3} mt={2}>
                <Box>
                  <Text fontSize="sm" fontWeight="bold" color="red.300" textTransform="uppercase" mb={1}>
                    Banned Units
                  </Text>
                  {floorData.prohibition?.length ? (
                    <Wrap>
                      {floorData.prohibition.map((p, i) => prohibitionRow(p, i))}
                    </Wrap>
                  ) : (
                    <Text color="gray.500">None</Text>
                  )}
                </Box>

                <Box>
                  <Text fontSize="sm" fontWeight="bold" color="green.300" textTransform="uppercase" mb={1}>
                    Suitable Units
                  </Text>
                  {floorData.suitability?.length ? (
                    <VStack align="stretch" spacing={2}>
                      {floorData.suitability.map((s, i) => suitabilityRow(s, i))}
                    </VStack>
                  ) : (
                    <Text color="gray.500">None</Text>
                  )}
                </Box>

                {(() => {
                  const buffs = (floorData.suitability ?? []).flatMap((s) => s.buffs);
                  return buffs.length ? (
                    <Box>
                      <Text fontSize="sm" fontWeight="bold" color="green.300" textTransform="uppercase" mb={1}>
                        Suitability Buff
                      </Text>
                      <BuffList buffs={buffs} />
                    </Box>
                  ) : null;
                })()}

                {floorData.suitabilityDesc ? (
                  <Box>
                    <Text fontSize="sm" fontWeight="bold" color="gray.400" textTransform="uppercase" mb={1}>
                      Note
                    </Text>
                    <GameText>{t(floorData.suitabilityDesc)}</GameText>
                  </Box>
                ) : null}
              </VStack>
            </Box>
          ) : null}

          {/* Resource gain for the current floor: one row per difficulty + total */}
          <Box w="100%">
            <Text as="b" fontSize="xl">
              Resource Gain (Floor {floorData ? floorData.stage : ""})
            </Text>
            <TableContainer>
              <Table size="sm" variant="striped">
                <Thead>
                  <Tr>
                    <Th>Difficulty</Th>
                    <Th isNumeric>Mineral +Regen</Th>
                    <Th isNumeric>Mineral +Max</Th>
                    <Th isNumeric>Refined +Regen</Th>
                    <Th isNumeric>Refined +Max</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {gainRows().map((r) => (
                    <Tr key={r.label}>
                      <Td>{r.label}</Td>
                      <Td isNumeric>{r.gain.mineralCharge || ""}</Td>
                      <Td isNumeric>{r.gain.mineralMax || ""}</Td>
                      <Td isNumeric>{r.gain.refinedCharge || ""}</Td>
                      <Td isNumeric>{r.gain.refinedMax || ""}</Td>
                    </Tr>
                  ))}
                </Tbody>
                <Thead>
                  <Tr>
                    <Th>Total</Th>
                    <Th isNumeric>{gainTotal().mineralCharge}</Th>
                    <Th isNumeric>{gainTotal().mineralMax}</Th>
                    <Th isNumeric>{gainTotal().refinedCharge}</Th>
                    <Th isNumeric>{gainTotal().refinedMax}</Th>
                  </Tr>
                </Thead>
              </Table>
            </TableContainer>
          </Box>
          </VStack>
          </Flex>
        </VStack>
      </>
    );
  }
}
