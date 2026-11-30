import { useAppSelector, useAppDispatch } from '@/hooks';
import { selectWorld, selectWorldStageStatus, fetchWorldAsync, fetchWorldStageAsync } from '@/store/worldSlice';
import { fetchItemsAsync } from '@/store/itemSlice';
import { Stage, Zone, STAGE_ICON_SRC, isBattleStage } from '@/interfaces/world';
import { t } from '@/lib/strings';
import { useTranslationVersion } from '@/lib/translationVersion';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/router'
import StageGrid from '@/components/stageGrid'
import CopyLink from '@/components/copyLink'
import StageTabs from '@/components/stageTabs'
import { ClearExp } from '@/components/rewardList'
import NotFound from '@/components/notFound';
import { Box, Image, VStack, Center, Badge, Heading, Divider, Button, ButtonGroup, Spinner } from '@altterisk/game-hub/ui';
import { Breadcrumbs, PageHeader } from '@altterisk/game-hub';
import { nextLink } from '@/lib/hubLink';
import { Seo } from '@/components/seo';
import { stageHref, worldHref } from '@/lib/href';

export default function Home() {
  useTranslationVersion();
  const world = useAppSelector(selectWorld);
  const dispatch = useAppDispatch();
  useEffect(() => {
    dispatch(fetchWorldAsync());
    dispatch(fetchItemsAsync());
  }, [dispatch]);
  const router = useRouter()
  const id = router.query.id as string
  const region = useAppSelector((s) => s.region.region);
  const stageStatus = useAppSelector((s) => (id ? selectWorldStageStatus(s, id) : 'idle'));
  useEffect(() => { if (id) dispatch(fetchWorldStageAsync(id)); }, [id, region, dispatch]);
  const zone = router.query.zone as string
  const real_zone_index = parseInt(zone) - 1
  const [realZone, setRealZone] = useState<Zone | undefined | null>(null)
  const stage = (router.query.stage as string) || ""
  const [currStage, setCurrStage] = useState(stage)
  const [realCurrStage, setRealCurrStage] = useState<Stage | undefined | null>(null)
  const [currWave, setCurrWave] = useState(0)
  const [currSubzone, setCurrSubzone] = useState(0)

  useEffect(() => setCurrStage(stage), [stage])
  useEffect(() => {
    world[id]? world[id].zones ? world[id].zones[real_zone_index]? setRealZone(world[id].zones[real_zone_index]) : null : null : null
  }, [world, id, real_zone_index]);
  useEffect(() => {
    // inlined so the effect's deps fully cover the lookup (no unstable findStage ref)
    if (!realZone) return;
    const stages = realZone.subzones ? realZone.subzones.flat() : realZone.stages;
    setRealCurrStage(stages.find(e => e.title.toLowerCase() === currStage.toLowerCase()));
  }, [realZone, currStage]);
  // a specific stage request (e.g. an appearance link) switches to its subzone
  useEffect(() => {
    if (realZone?.subzones && currStage) {
      const idx = realZone.subzones.findIndex(
        sz => sz.some(s => s.title.toLowerCase() === currStage.toLowerCase())
      )
      if (idx >= 0) setCurrSubzone(idx)
    }
  }, [realZone, currStage]);
  useEffect(() => {
    if (currWave && realCurrStage) {
      currWave >= 0 ? null : setCurrWave(0)
      currWave <= realCurrStage!.waves.length - 1 ? null : setCurrWave(realCurrStage!.waves.length - 1)
    }
  }, [realCurrStage, currWave])

  const stagesPending = id in world && stageStatus !== 'loaded' && stageStatus !== 'failed';
  if (Object.keys(world).length === 0 || !id || !zone || stagesPending) {
    return (<>
      <Seo title="Stage List" pending />
      {stagesPending ? (
        <Center py={20}><Spinner size="xl" color="accent.400" thickness="3px" /></Center>
      ) : null}
    </>)
  }
  else if (!(id in world) || !(real_zone_index in world[id].zones)) {
    return     (<>
      <NotFound />
    </>)
  }
  else {
    let z = world[id].zones[real_zone_index]
    const subzones: Stage[][] | null = z.subzones ?? null
    const sub = Math.min(currSubzone, (subzones?.length ?? 1) - 1)
    const shownStages: Stage[] = subzones ? subzones[sub] : z.stages
    const urlStage = stage ? (subzones ? subzones.flat() : z.stages).find(s => s.title.toLowerCase() === stage.toLowerCase()) : undefined
    const urlStageName = urlStage?.name && t(urlStage.name) !== urlStage.title ? ` ${t(urlStage.name)}` : ''
    const seo = urlStage
      ? {
          title: `${urlStage.title}${urlStageName} · ${t(z.title)}`,
          description: `${urlStage.title}${urlStageName} in ${t(z.title)} (${t(world[id].title)}), Last Origin: ${isBattleStage(urlStage) ? 'enemy waves, drops, rewards and missions' : 'story stage and rewards'}.`,
        }
      : { title: t(z.title), description: `${t(z.title)} stages in Last Origin: enemy waves, rewards and missions.` }

    return (
      <>
      <Seo {...seo} />
      <VStack align="stretch" spacing={4} py={4}>
        <Breadcrumbs renderLink={nextLink} items={[
          { label: 'World', href: '/world' },
          { label: t(world[id].title), href: worldHref(id) },
          { label: t(z.title) },
        ]} />
        <Heading as="h1" size="xl">{t(z.title)}</Heading>

        {/* subzone switcher (chapters 12/13) — show one sub-map at a time */}
        {subzones && subzones.length > 1 ? (
          <ButtonGroup isAttached size="sm" alignSelf="center" flexWrap="wrap" justifyContent="center">
            {subzones.map((_, i) => (
              <Button
                key={i}
                variant="outline"
                bg={i === sub ? 'whiteAlpha.100' : 'transparent'}
                color={i === sub ? 'accent.300' : 'gray.400'}
                borderColor={i === sub ? 'accent.400' : 'surface.border'}
                _hover={{ bg: 'whiteAlpha.200' }}
                onClick={() => setCurrSubzone(i)}
              >
                Part {i + 1}
              </Button>
            ))}
          </ButtonGroup>
        ) : null}

        <Box p={3} bg="surface.elevated" borderRadius="xl" borderWidth="1px" borderColor="surface.border" w="100%" overflowX="auto">
          <StageGrid stages={shownStages} selected={currStage} onSelect={setCurrStage} />
        </Box>

        {realCurrStage ? (
          <>
            <Divider />
            <VStack as={Center} spacing={4}>
              {realCurrStage.title ? (
                (() => {
                  const isBattle = isBattleStage(realCurrStage);
                  const icon = STAGE_ICON_SRC[realCurrStage.subtype] ?? STAGE_ICON_SRC.Main;
                  const hasName = realCurrStage.name && t(realCurrStage.name) !== realCurrStage.title;
                  const shareLink = (
                    <CopyLink
                      path={stageHref(id, zone, realCurrStage.title)}
                    />
                  );
                  return (
                    <Box w="100%" maxW="container.md">
                      <PageHeader
                        level={2}
                        className={isBattle ? 'lo-stage-header lo-stage-header--battle' : 'lo-stage-header'}
                        art={<Image src={icon} alt={realCurrStage.subtype} boxSize="40px" objectFit="contain"
                          filter="drop-shadow(0 2px 4px rgba(0,0,0,.5))" />}
                        title={realCurrStage.title}
                        subtitle={hasName ? t(realCurrStage.name) : undefined}
                        badges={
                          <Badge
                            colorScheme={isBattle ? 'teal' : 'purple'}
                            variant="solid"
                            borderRadius="full"
                            px={2}
                            textTransform="none"
                            fontSize="0.7rem"
                          >
                            {isBattle ? 'Battle' : 'Story'}
                          </Badge>
                        }
                        actions={shareLink}
                        meta={realCurrStage.rewards?.clear ? <ClearExp rewards={realCurrStage.rewards.clear} /> : undefined}
                      />
                    </Box>
                  );
                })()
              ) : null}

              {/* per-stage detail tabs: Clear Rewards / Drops / Squad / Enemies
                  / Exploration — only the sections this stage has are shown. */}
              <Box w="100%" maxW="container.lg">
                <StageTabs stage={realCurrStage} currWave={currWave} setCurrWave={setCurrWave} worldId={id} />
              </Box>
            </VStack>
          </>
        ) : null}
      </VStack>
      </>
    )
  }
}
