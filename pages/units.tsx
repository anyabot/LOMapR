import { useAppSelector, useAppDispatch } from '@/hooks';
import { selectUnits, selectUnitStatus, fetchUnitsAsync } from '@/store/unitSlice';
import { memo, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useTranslationVersion } from '@/lib/translationVersion';
import { UnitData } from '@/interfaces/unit';
import {
  VStack, HStack, Center, Text, Heading, Badge, Box, Image, Wrap, WrapItem,
} from '@altterisk/game-hub/ui';
import { useRouter } from 'next/router';
import {
  ListToolbar, SearchBox, FilterPanel, FilterRow, FilterChip, EmptyState, UnitTile, QueryStatus, QuerySyntax, useListContext,
} from '@altterisk/game-hub';
import { nextLink } from '@/lib/hubLink';
import { rankTag, rankColor, roleRankIcon, typeIcon, roleIcon, bodyIcon, factionIcon, factionKey,
  filterValueAllowed, unitDisplayName } from '@/lib/rank';
import { UNIT_QUERY_EXAMPLES, UNIT_QUERY_ROWS, factionOptions } from '@/lib/unitQuery';
import { useUnitQuery } from '@/lib/useUnitQuery';
import { chipColor, countActive, fillModes, useListUrl, useUrlText } from '@/lib/listUrl';
import { Seo } from '@/components/seo';
import { useStableList } from '@/lib/useStableList';
import { iconSrc } from '@/lib/imageSrc';
import { UNIT_LIST_KEY, unitHref } from '@/lib/href';

const DESCRIPTION = 'Playable Last Origin units with stats, skills and skins.';

// One table per class type (rows of the page); columns = role; rows = grade.
const TYPES = ['Light', 'Air', 'Heavy'] as const;
const ROLES = ['Attacker', 'Defender', 'Supporter'] as const;
const BODIES = ['Bioroid', 'AGS'] as const;
// No SSS (grade 6) units exist, so the grid stops at SS.
const GRADES = [2, 3, 4, 5] as const;  // B -> SS, top row first is SS below

type TypeKey = (typeof TYPES)[number];
type RoleKey = (typeof ROLES)[number];
type BodyKey = (typeof BODIES)[number];
const FILTER_KEYS = ['type', 'role', 'body', 'grade', 'faction'];

const unitName = unitDisplayName;
const EAGER_PER_COLUMN = 4;

const cellUnits = (shown: readonly UnitData[], type: TypeKey, role: RoleKey, grade: number) => shown
  .filter((u) => u.type === type && u.role === role && u.rarity === grade)
  .sort((a, b) => unitName(a).localeCompare(unitName(b)));

const gridOrder = (shown: readonly UnitData[], types: readonly TypeKey[], roles: readonly RoleKey[], grades: readonly number[]) =>
  types.flatMap((ty) => grades.flatMap((g) => roles.flatMap((r) => cellUnits(shown, ty, r, g).map((u) => u.id))));

export default function Units() {
  useTranslationVersion();
  const units = useAppSelector(selectUnits);
  const status = useAppSelector(selectUnitStatus);
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(fetchUnitsAsync());
  }, [dispatch]);

  const { list, ready } = useListUrl();
  const [searchTerm, setSearchTerm] = useUrlText(list, ready);
  const deferredSearch = useDeferredValue(searchTerm);
  const types = fillModes(TYPES, list.modes('type'));
  const roles = fillModes(ROLES, list.modes('role'));
  const bodies = fillModes(BODIES, list.modes('body'));
  const grades = fillModes(GRADES, list.modes('grade'));
  const factions = list.modes('faction');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const moreActive = countActive(bodies, factions);
  const activeFilters = countActive(types, roles, grades) + moreActive;

  const factionChips = useMemo(() => factionOptions(units), [units]);
  const { query, loading: queryLoading } = useUnitQuery(deferredSearch, units);

  function matches(u: UnitData) {
    if (!filterValueAllowed(u.type as TypeKey, types)) return false;
    if (!filterValueAllowed(u.role as RoleKey, roles)) return false;
    if (!filterValueAllowed(u.body as BodyKey, bodies)) return false;
    if (!filterValueAllowed(u.rarity, grades)) return false;
    if (!filterValueAllowed(u.faction ? factionKey(u.faction.icon) : '', factions)) return false;
    return query.test(u);
  }

  const shown = useStableList(Object.values(units).filter(matches));
  // a filtered-out type/role/grade drops its whole table / column / row
  const activeTypes = useStableList(TYPES.filter((ty) => filterValueAllowed(ty, types)));
  const activeRoles = useStableList(ROLES.filter((r) => filterValueAllowed(r, roles)));
  const activeGrades = useStableList([...GRADES].filter((g) => filterValueAllowed(g, grades)).reverse());  // SS at top
  const { asPath } = useRouter();
  const order = useMemo(() => gridOrder(shown, activeTypes, activeRoles, activeGrades), [shown, activeTypes, activeRoles, activeGrades]);
  useListContext(UNIT_LIST_KEY, order, asPath, ready && order.length > 0);

  if (status === 'failed') {
    return (<><Seo title="Units" description={DESCRIPTION} /><Center py={20}><Text color="red.300">Failed to load units.</Text></Center></>);
  }
  if (Object.keys(units).length === 0) {
    return (<><Seo title="Units" description={DESCRIPTION} /></>);
  }

  return (
    <>
      <Seo title="Units" description={DESCRIPTION} />
      <VStack align="stretch" spacing={4} py={4}>
        <Heading as="h1" size="xl">Units</Heading>

        <Box>
          <ListToolbar
            search={<SearchBox value={searchTerm} onChange={setSearchTerm} placeholder="Name, or g:ss buff:atk>=30…" />}
            count={`${shown.length} units`}
            activeFilters={activeFilters + (searchTerm ? 1 : 0)}
            onClearFilters={() => { setSearchTerm(''); list.clear(FILTER_KEYS); }}
          />
          <QueryStatus query={query} loading={queryLoading} />
          <QuerySyntax rows={UNIT_QUERY_ROWS} examples={UNIT_QUERY_EXAMPLES} onPick={setSearchTerm} />
          <FilterPanel open={filtersOpen} onToggle={() => setFiltersOpen((o) => !o)} activeCount={activeFilters} more={{
            summary: 'Body, Faction',
            active: moreActive,
            content: (
              <>
                <FilterRow label="Body">
                  {BODIES.map((b) => (
                    <FilterChip key={b} mode={bodies[b]} color={chipColor('teal')} onClick={() => list.cycleMode('body', b)}>
                      {bodyIcon(b) ? <Image src={bodyIcon(b)!} alt="" boxSize="16px" /> : null}{b}
                    </FilterChip>
                  ))}
                </FilterRow>
                <FilterRow label="Faction">
                  {factionChips.map((f) => (
                    <FilterChip key={f.key} mode={factions[f.key] ?? 0} color={chipColor('blue')}
                      onClick={() => list.cycleMode('faction', f.key)}>
                      {factionIcon(f.icon) ? <Image src={factionIcon(f.icon)!} alt="" boxSize="16px" /> : null}{f.label}
                    </FilterChip>
                  ))}
                </FilterRow>
              </>
            ),
          }}>
            <FilterRow label="Type">
              {TYPES.map((ty) => (
                <FilterChip key={ty} mode={types[ty]} color={chipColor('green')} onClick={() => list.cycleMode('type', ty)}>
                  {typeIcon(ty) ? <Image src={typeIcon(ty)!} alt="" boxSize="16px" /> : null}{ty}
                </FilterChip>
              ))}
            </FilterRow>
            <FilterRow label="Role">
              {ROLES.map((r) => (
                <FilterChip key={r} mode={roles[r]} color={chipColor('red')} onClick={() => list.cycleMode('role', r)}>
                  {roleIcon(r) ? <Image src={roleIcon(r)!} alt="" boxSize="16px" /> : null}{r}
                </FilterChip>
              ))}
            </FilterRow>
            <FilterRow label="Grade">
              {GRADES.map((g) => (
                <FilterChip key={g} mode={grades[g]} color={rankColor(g)} onClick={() => list.cycleMode('grade', String(g))}>
                  {rankTag(g)}
                </FilterChip>
              ))}
            </FilterRow>
          </FilterPanel>
        </Box>

        {shown.length === 0 ? (
          queryLoading ? null : <EmptyState title="No units match the current filters." />
        ) : (
          <UnitTables shown={shown} types={activeTypes} roles={activeRoles} grades={activeGrades} />
        )}
      </VStack>
    </>
  );
}

// Memoized so keystrokes and URL updates that leave the result set unchanged skip the grid.
const UnitTables = memo(function UnitTables({ shown, types, roles, grades }: {
  shown: UnitData[]; types: readonly TypeKey[]; roles: readonly RoleKey[]; grades: number[];
}) {
  useTranslationVersion();
  const cell = (type: TypeKey, role: RoleKey, grade: number) => cellUnits(shown, type, role, grade);
  return (
    <>
    {types.map((type, ti) => (
      <Box key={type} borderWidth="1px" borderColor="surface.border" borderRadius="xl"
        overflow="hidden" bg="surface.elevated">
        <Box px={4} py={2} bg="blackAlpha.300" borderBottomWidth="1px" borderBottomColor="surface.border">
          <HStack spacing={2}>
            {typeIcon(type) ? <Image src={typeIcon(type)!} alt="" boxSize="20px" objectFit="contain" /> : null}
            <Heading size="sm" color="green.200">{type}</Heading>
          </HStack>
        </Box>
        <Box overflowX="auto">
          <Box as="table" w="100%" style={{ borderCollapse: 'collapse', tableLayout: 'fixed' }}>
            <Box as="thead">
              <Box as="tr">
                <Box as="th" w="44px" />
                {roles.map((role) => (
                  <Box as="th" key={role} px={2} py={1.5}
                    borderBottomWidth="1px" borderColor="surface.border"
                    fontSize="xs" color="red.200" textTransform="uppercase" letterSpacing="wide">
                    <HStack spacing={1.5} justify="center">
                      {roleIcon(role) ? <Image src={roleIcon(role)!} alt="" boxSize="16px" objectFit="contain" /> : null}
                      <span>{role}</span>
                    </HStack>
                  </Box>
                ))}
              </Box>
            </Box>
            <Box as="tbody">
              {grades.map((grade, gi) => (
                <Box as="tr" key={grade}>
                  <Box as="th" px={2} py={2} textAlign="center" verticalAlign="middle"
                    borderTopWidth="1px" borderColor="surface.border">
                    <Badge fontSize="sm" bg={rankColor(grade)} color="blackAlpha.800">{rankTag(grade)}</Badge>
                  </Box>
                  {roles.map((role) => (
                    <Box as="td" key={role} px={2} py={2} verticalAlign="top"
                      borderTopWidth="1px" borderLeftWidth="1px" borderColor="surface.border">
                      <Wrap spacing={2} justify="center">
                        {cell(type, role, grade).map((u, ui) => (
                          <WrapItem key={u.id} w="88px">
                            {/* the top row's first tiles in every column are on screen at load */}
                            <UnitCell unit={u} eager={ti === 0 && gi === 0 && ui < EAGER_PER_COLUMN} />
                          </WrapItem>
                        ))}
                      </Wrap>
                    </Box>
                  ))}
                </Box>
              ))}
            </Box>
          </Box>
        </Box>
      </Box>
    ))}
    </>
  );
});

function UnitCell({ unit, eager }: { unit: UnitData; eager: boolean }) {
  const rankIcon = roleRankIcon(unit.role, unit.rarity);
  return (
    <UnitTile
      density="icon"
      href={unitHref(unit.id)}
      renderLink={nextLink}
      title={unitName(unit)}
      art={unit.icon ? <Image src={iconSrc(unit.icon)} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" /> : undefined}
      start={rankIcon ? (
        <Image src={iconSrc(rankIcon)} alt={`${rankTag(unit.rarity)} ${unit.role}`} h="26px" w="26px" objectFit="contain"
          loading="lazy" decoding="async" filter="drop-shadow(0 1px 1px rgba(0,0,0,.8))" />
      ) : undefined}
    />
  );
}
