import { useRouter } from 'next/router';
import { Center, Spinner } from '@altterisk/game-hub/ui';
import { useAppSelector } from '@/hooks';
import { selectEnemyStatus } from '@/store/enemySlice';
import { selectWorldStatus } from '@/store/worldSlice';
import { selectSanctumStatus } from '@/store/sanctumSlice';
import { selectIWStatus } from '@/store/IWSlice';
import { selectUnitStatus } from '@/store/unitSlice';
import { selectEquipStatus } from '@/store/equipSlice';

// Slices each route depends on; routes not listed never block.
type Dep = 'enemy' | 'world' | 'sanctum' | 'iw' | 'unit' | 'equip';
const ROUTE_DEPS: { test: (path: string) => boolean; deps: Dep[] }[] = [
  { test: (p) => p === '/enemies', deps: ['enemy'] },
  { test: (p) => p.startsWith('/sanctum'), deps: ['sanctum'] },
  { test: (p) => p.startsWith('/iw'), deps: ['iw'] },
  { test: (p) => p.startsWith('/units'), deps: ['unit'] },
  { test: (p) => p.startsWith('/equipment'), deps: ['equip'] },
  { test: (p) => p.startsWith('/world'), deps: ['world'] },
];

// App-wide overlay rendered once in the layout, so pages need no loading state.
export default function GlobalLoader() {
  const router = useRouter();
  const status = {
    enemy: useAppSelector(selectEnemyStatus),
    world: useAppSelector(selectWorldStatus),
    sanctum: useAppSelector(selectSanctumStatus),
    iw: useAppSelector(selectIWStatus),
    unit: useAppSelector(selectUnitStatus),
    equip: useAppSelector(selectEquipStatus),
  };

  const match = ROUTE_DEPS.find((r) => r.test(router.pathname));
  const loading = !!match && match.deps.some((d) => status[d] === 'loading');
  if (!loading) return null;

  return (
    <Center
      position="fixed"
      inset={0}
      zIndex="var(--hub-z-popover)"
      bg="blackAlpha.600"
      backdropFilter="blur(2px)"
    >
      <Spinner size="xl" color="accent.400" thickness="3px" speed="0.7s" emptyColor="whiteAlpha.200" />
    </Center>
  );
}
