import {
  Box, Button, HStack, VStack, Text, Image, Center, SimpleGrid, Tag, Divider, Link,
} from '@altterisk/game-hub/ui';
import { StarIcon } from '@altterisk/game-hub/ui';
import NextLink from '@/components/link';
import { useRouter } from 'next/router';
import { Panel, StatRows, UrlTabs, TabPanel, tabParam, WaveNav, type StatItem } from '@altterisk/game-hub';
import { nextRouterAdapter } from '@altterisk/game-hub/filters';
import { Stage, WaveDrop, RewardEntry, StageMission, isBattleStage } from '@/interfaces/world';
import { encodeWaveRef } from '@/lib/waveRef';
import { t } from '@/lib/strings';
import { useTranslationVersion } from '@/lib/translationVersion';
import { unitDisplayName } from '@/lib/rank';
import { useEffect } from 'react';
import { useAppSelector, useAppDispatch } from '@/hooks';
import { selectUnits } from '@/store/unitSlice';
import { selectEnemy, setActive, fetchEnemyAsync } from '@/store/enemySlice';
import EnemyGrid from '@/components/enemyGrid';
import UnitHoverCard from '@/components/unitHoverCard';
import { RewardPanel } from '@/components/rewardList';
import styles from '@/styles/custom.module.css';

// seconds -> "1h 45m" / "45m" / "30s"
function fmtTime(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [h ? `${h}h` : '', m ? `${m}m` : '', !h && !m ? `${sec}s` : ''].filter(Boolean).join(' ');
}

export default function StageTabs({
  stage, currWave, setCurrWave, worldId,
}: {
  stage: Stage;
  currWave: number;
  setCurrWave: (n: number) => void;
  worldId?: string;   // enables the "simulate this wave" team-builder link
}) {
  useTranslationVersion();
  const router = useRouter();
  const isBattle = isBattleStage(stage);
  const r = stage.rewards;
  const tabs: { id: string; label: string; panel: React.ReactNode }[] = [];

  // ── Clear Rewards: `clear` (EXP) isn't shown here, so it doesn't gate the tab ─
  const hasClearTab = !!(r?.reward_f?.length || r?.reward_am?.length
    || stage.unlock || stage.missions?.length);
  if (hasClearTab) {
    tabs.push({
      id: 'clear',
      label: 'Clear Rewards',
      panel: (
        <SimpleGrid columns={[1, 1, 2]} spacing={4} alignItems="start">
          {/* left column: reward cards */}
          <VStack align="stretch" spacing={4}>
            {/* `clear` is just EXP (shown under the stage name already), so the
                panel lists only the first-clear item/unit rewards. */}
            <RewardPanel title="Clear Rewards" rewards={r?.reward_f ?? []} tone="gray" columns={2} />
            <RewardPanel
              title={<HStack as="span" spacing={1}><StarIcon boxSize={3} color="yellow.400" /><Text as="span">All Missions Rewards</Text></HStack>}
              rewards={r?.reward_am ?? []}
              tone="yellow"
              columns={2}
            />
          </VStack>

          {/* right column: unlock + missions */}
          <VStack align="stretch" spacing={4}>
            {stage.unlock ? (
              <Panel title="Unlock Condition">
                <HStack spacing={2}>
                  <Text fontSize="sm" color="gray.300">Clear</Text>
                  {stage.unlock.clearStages.map((sid) => (
                    <Tag key={sid} size="sm" colorScheme="yellow" variant="solid">{sid}</Tag>
                  ))}
                </HStack>
              </Panel>
            ) : null}
            {stage.missions?.length ? (
              <Panel title="Missions">
                <VStack align="stretch" spacing={0} divider={<Divider borderColor="surface.border" />}>
                  {stage.missions.map((m, i) => (
                    <MissionRow key={i} mission={m} />
                  ))}
                </VStack>
              </Panel>
            ) : null}
          </VStack>
        </SimpleGrid>
      ),
    });
  }

  // ── Drops: per-wave B/A/S aggregated into a stage-total pool, units vs items.
  //    exp/skillExp are hidden here and shown per wave under the Enemies tab.
  const dropPool = aggregateDrops(isBattle ? stage.drops : undefined);
  if (dropPool.items.length || dropPool.units.length) {
    tabs.push({
      id: 'drops',
      label: 'Drops',
      panel: (
        <SimpleGrid columns={[1, 1, 2]} spacing={4} alignItems="start">
          <RewardPanel title="Item Drops" rewards={dropPool.items} tone="gray" columns={2} sort />
          <RewardPanel title="Unit Drops" rewards={dropPool.units.map((c) => ({ char: c }))} tone="gray" columns={2} sort />
        </SimpleGrid>
      ),
    });
  }

  // ── Squad Info ─────────────────────────────────────────────────────────────
  if (stage.squad) {
    const sq = stage.squad;
    const rows: StatItem[] = [];
    if (sq.count != null) rows.push({ label: 'Squads', value: String(sq.count) });
    if (sq.shift != null) rows.push({ label: 'Shift limit', value: String(sq.shift) });
    rows.push({ label: 'Friend squad', value: sq.friend ? 'Allowed' : 'Not allowed' });
    if (sq.fixed?.length) rows.push({ label: 'Fixed members', value: sq.fixed.map((c) => c.replace(/^Char_[A-Za-z0-9]+_/, '')).join(', ') });
    tabs.push({
      id: 'squad',
      label: 'Squad Info',
      panel: <Panel title="Squad Info"><StatRows rows={rows} columns={1} /></Panel>,
    });
  }

  // ── Enemies (the wave grid) ────────────────────────────────────────────────
  if (isBattle) {
    tabs.push({
      id: 'enemies',
      label: 'Enemies',
      panel: (
        <VStack spacing={3}>
          {/* current wave's unit / skill EXP (pulled from its drop data), above
              the wave switcher */}
          {(() => {
            const { exp, skillExp } = waveExp(stage.drops?.[currWave]);
            if (exp == null && skillExp == null) return null;
            return (
              <HStack spacing={4} fontSize="sm" color="gray.400">
                {exp != null ? (
                  <Text>Unit EXP <Box as="span" color="green.300" fontWeight="bold">+{exp}</Box></Text>
                ) : null}
                {skillExp != null ? (
                  <Text>Skill EXP <Box as="span" color="green.300" fontWeight="bold">+{skillExp}</Box></Text>
                ) : null}
              </HStack>
            );
          })()}
          <HStack spacing={2} flexWrap="wrap" justify="center">
            {stage.waves.map((e, index) => (
              <div onClick={() => setCurrWave(index)} key={index} className={styles['lo-wave-button']}>
                {index === currWave ? (
                  <Image src="/images/map-current.png" alt="current-wave" className={styles['lo-wave-current']} />
                ) : null}
                <Image src="/images/tbaricon/TbarIcon_MP_NightChick_N.png" alt={`wave-${index}`} />
              </div>
            ))}
          </HStack>
          <WaveNav count={stage.waves.length} index={currWave} onChange={setCurrWave} />
          {stage.waves[currWave]?.enemies && (
            <Center w="100%">
              <EnemyGrid wave={stage.waves[currWave].enemies} />
            </Center>
          )}
          {worldId ? (
            <Button as={NextLink} size="xs" variant="outline" colorScheme="teal"
              href={`/team?w=${encodeURIComponent(encodeWaveRef({
                src: 'world', world: worldId, stage: stage.id, wave: currWave,
              }))}`}>
              Simulate this wave in Team Builder
            </Button>
          ) : null}
        </VStack>
      ),
    });
  }

  // ── Exploration (Search) ───────────────────────────────────────────────────
  if (stage.search) {
    const s = stage.search;
    const rows: StatItem[] = [];
    if (s.time != null) rows.push({ label: 'Time', value: fmtTime(s.time) });
    if (s.metal != null) rows.push({ label: 'Metal', value: `+${s.metal}` });
    if (s.nutrient != null) rows.push({ label: 'Nutrient', value: `+${s.nutrient}` });
    if (s.power != null) rows.push({ label: 'Power', value: `+${s.power}` });
    if (s.units != null) rows.push({ label: 'Dispatch units', value: String(s.units) });
    if (s.unitsLv != null) rows.push({ label: 'Required level', value: String(s.unitsLv) });
    tabs.push({
      id: 'exploration',
      label: 'Exploration',
      panel: <Panel title="Exploration"><StatRows rows={rows} columns={1} /></Panel>,
    });
  }

  const [tab, setTab] = tabParam(nextRouterAdapter(router), tabs.map(({ id, label }) => ({ id, label })));

  if (!tabs.length) return null;

  return (
    <Box w="100%">
      <UrlTabs tabs={tabs} active={tab} onChange={setTab} label="Stage sections" idBase="stage" />
      {tabs.filter((tb) => tb.id === tab).map((tb) => (
        <TabPanel key={tb.id} tab={tb.id} idBase="stage">{tb.panel}</TabPanel>
      ))}
    </Box>
  );
}

// Fallback display name from a Char_/MOB_-style key (Char_BR_Khan_N -> Khan).
const shortKey = (k: string) =>
  k.replace(/^Char_[A-Za-z0-9]+_/, '').replace(/_(N|EW\d*|TU\d+|CH)$/, '').replace(/_/g, ' ');

// t() passes an unknown key through, so compare against the lookup key.
function skillName(skillKey: string): string {
  const key = `SkillName_${skillKey}`;
  const resolved = t(key);
  return resolved !== key ? resolved : shortKey(skillKey).replace(/^MP /, '');
}

// {v} is the trigger value; {u}/{s} mark where MissionRow puts the unit/skill name.
// A trigger absent here shows its raw name.
const TRIGGER_TEXT: Record<string, string> = {
  ROUND_LIMIT_LESS: 'within {v} rounds',
  DEATH_COUNT_LESS: 'with {v} or fewer deaths',
  BEATEN_LESS: 'taking {v} or fewer hits',
  BY_ONESKILL: 'using a single skill',
  BY_SPCCHARACTER: 'using {u}',
  WITH_SPCCHARACTER: 'with {u} in the squad',
  SPCCHARACTER_ALIVE: 'keeping {u} alive',
  BY_SPC_SKILL: 'using {s}',
  NO_SPC_SKILL: 'without using {s}',
  WITH_TROOPER_LESS: 'with {v} or fewer Light units',
  WITH_TROOPER_MORE: 'with {v} or more Light units',
  WITH_ARMORED_LESS: 'with {v} or fewer Heavy units',
  WITH_ARMORED_MORE: 'with {v} or more Heavy units',
  WITH_MOBILITY_LESS: 'with {v} or fewer Air units',
  WITH_MOBILITY_MORE: 'with {v} or more Air units',
  WITH_ROBOT_LESS: 'with {v} or fewer AGS units',
  WITH_ROBOT_MORE: 'with {v} or more AGS units',
  WITH_ANDROID_LESS: 'with {v} or fewer Bioroid units',
  WITH_ANDROID_MORE: 'with {v} or more Bioroid units',
  SQUAD_LESS: 'using {v} or fewer squads',
  SQUAD_MORE: 'using {v} or more squads',
  SQUAD_CHANGE_LESS: 'with {v} or fewer squad changes',
  SQUAD_CHANGE_MORE: 'with {v} or more squad changes',
  DAMAGE_RECORD: 'dealing {v}+ recorded damage',
};

// Natural phrasing for the value-0 case of the "or fewer" triggers.
const TRIGGER_TEXT_ZERO: Record<string, string> = {
  DEATH_COUNT_LESS: 'without any deaths',
  BEATEN_LESS: 'without taking damage',
  WITH_TROOPER_LESS: 'with no Light units',
  WITH_ARMORED_LESS: 'with no Heavy units',
  WITH_MOBILITY_LESS: 'with no Air units',
  WITH_ROBOT_LESS: 'with no AGS units',
  WITH_ANDROID_LESS: 'with no Bioroid units',
  SQUAD_CHANGE_LESS: 'without changing squads',
};

// Falls back to t(desc) when older data has no structured `object`.
function MissionRow({ mission: m }: { mission: StageMission }) {
  const dispatch = useAppDispatch();
  const units = useAppSelector(selectUnits);
  const enemies = useAppSelector(selectEnemy);

  // UnitHoverCard loads the unit list itself, so only enemies need a fetch here.
  useEffect(() => { if (m.enemy) dispatch(fetchEnemyAsync()); }, [m.enemy, dispatch]);

  if (!m.object) {
    return (
      <HStack spacing={2} py={2} align="center">
        <StarIcon boxSize={3} color="gray.400" flexShrink={0} />
        <Text fontSize="sm" color="gray.200">{t(m.desc)}</Text>
      </HStack>
    );
  }

  // inline so the reference sits inside the requirement sentence, not on its own line
  const unitLink = (id: string) => {
    const u = units[id];
    const label = u ? unitDisplayName(u) : shortKey(id);
    return (
      <UnitHoverCard unitId={id} inline>
        <Box as="span" color="accent.300" fontWeight="semibold" cursor="pointer"
          _hover={{ textDecoration: 'underline' }}>{label}</Box>
      </UnitHoverCard>
    );
  };

  // a clickable enemy reference (opens the global enemy modal at lv 1).
  const enemyLink = (id: string) => {
    const e = enemies[id];
    const label = e ? t(e.name) : shortKey(id);
    return (
      <Link color="red.300" fontWeight="semibold" onClick={() => dispatch(setActive([id, 1]))}
        _hover={{ textDecoration: 'underline' }}>{label}</Link>
    );
  };

  // base goal phrase.
  const goal: React.ReactNode =
    m.object === 'KILL_SPCENEMY' && m.enemy
      ? <>Defeat {enemyLink(m.enemy)}</>
      : m.object === 'KILL_ENEMY'
        ? `Defeat ${m.count ?? 0} ${(m.count ?? 0) === 1 ? 'enemy' : 'enemies'}`
        : 'Clear the stage';

  // trigger constraint phrase, with {v}/{u}/{s} substituted (unit/skill -> links).
  let constraint: React.ReactNode = null;
  if (m.trigger) {
    const tpl = (m.value === 0 && TRIGGER_TEXT_ZERO[m.trigger]) || TRIGGER_TEXT[m.trigger];
    if (tpl) {
      // split on the placeholders so we can inject link nodes, not just strings.
      const parts = tpl.split(/(\{v\}|\{u\}|\{s\})/);
      constraint = (
        <>{' '}{parts.map((p, i) => {
          if (p === '{v}') return <Text as="span" key={i} fontWeight="semibold" color="gray.100">{m.value ?? 0}</Text>;
          if (p === '{u}') return <Box as="span" key={i}>{m.unit ? unitLink(m.unit) : 'a unit'}</Box>;
          if (p === '{s}') return <Text as="span" key={i} fontWeight="semibold" color="gray.100">{m.skill ? skillName(m.skill) : 'a skill'}</Text>;
          return <Box as="span" key={i}>{p}</Box>;
        })}</>
      );
    } else {
      constraint = <> ({m.trigger})</>;   // unknown trigger: show raw, don't hide it
    }
  }

  return (
    <HStack spacing={2} py={2} align="center">
      <StarIcon boxSize={3} color="gray.400" flexShrink={0} />
      <Text fontSize="sm" color="gray.200">{goal}{constraint}</Text>
    </HStack>
  );
}

// EXP entries are ignored here; they are surfaced per wave in the Enemies tab.
function aggregateDrops(drops?: WaveDrop[]): { units: string[]; items: { item: string; count?: number }[] } {
  const units: string[] = [];
  const seenUnits = new Set<string>();
  const itemCount = new Map<string, number | undefined>();
  const itemOrder: string[] = [];
  for (const wave of drops ?? []) {
    for (const rank of ['B', 'A', 'S'] as const) {
      for (const e of wave[rank] ?? []) {
        if (e.char) {
          if (!seenUnits.has(e.char)) { seenUnits.add(e.char); units.push(e.char); }
        } else if (e.item) {
          if (!itemCount.has(e.item)) { itemOrder.push(e.item); itemCount.set(e.item, e.count); }
          else {
            const prev = itemCount.get(e.item);
            if (e.count != null && (prev == null || e.count > prev)) itemCount.set(e.item, e.count);
          }
        }
      }
    }
  }
  const items = itemOrder.map((item) => {
    const count = itemCount.get(item);
    return count != null ? { item, count } : { item };
  });
  return { units, items };
}

// A wave's unit / skill EXP, read from its drop reward (same across B/A/S).
function waveExp(wave?: WaveDrop): { exp?: number; skillExp?: number } {
  const entries: RewardEntry[] = wave?.B ?? wave?.A ?? wave?.S ?? [];
  const out: { exp?: number; skillExp?: number } = {};
  for (const e of entries) {
    if (e.exp != null) out.exp = e.exp;
    if (e.skillExp != null) out.skillExp = e.skillExp;
  }
  return out;
}
