import { useEffect, useMemo } from 'react';
import { useAppDispatch, useAppSelector } from '@/hooks';
import type { UnitData } from '@/interfaces/unit';
import {
  fetchMiscAsync, fetchMiscBuffAsync, selectMiscBuffMap, selectMiscBuffStatusMap, selectMiscIndex, selectMiscStatus,
} from '@/store/miscSlice';
import { compileUnitQuery } from '@/lib/unitQuery';

export function useUnitQuery(text: string, units: Record<string, UnitData>) {
  const dispatch = useAppDispatch();
  const misc = useAppSelector(selectMiscIndex);
  const miscStatus = useAppSelector(selectMiscStatus);
  const buffs = useAppSelector(selectMiscBuffMap);
  const buffStatus = useAppSelector(selectMiscBuffStatusMap);
  const { query, needs } = useMemo(() => compileUnitQuery(text, units, { misc, buffs }), [text, units, misc, buffs]);
  const wantedTypes = Array.from(needs.types).filter((ty) => buffStatus[ty] !== 'failed');
  const typeKey = wantedTypes.join(',');

  useEffect(() => {
    if (needs.misc) dispatch(fetchMiscAsync());
  }, [needs.misc, dispatch]);
  useEffect(() => {
    if (typeKey) typeKey.split(',').forEach((ty) => dispatch(fetchMiscBuffAsync(Number(ty))));
  }, [typeKey, dispatch]);

  const loading = (needs.misc && miscStatus !== 'failed') || wantedTypes.length > 0;
  return { query, loading };
}
