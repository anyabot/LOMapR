import {
  QUERY_OP_LABEL, compileQuery, isQueryEquality, pickQueryOptions, queryCompare, queryFlagField, queryNorm,
  queryNumberField, queryOptionField, queryTextField, splitQueryComparison,
  type CompiledQuery, type QueryFieldHandler, type QueryOption, type QuerySyntaxRow,
} from '@altterisk/game-hub';
import { textMatch } from '@altterisk/game-hub/filters';
import type { UnitData } from '@/interfaces/unit';
import type { MiscBuffEntry, MiscIndex } from '@/interfaces/misc';
import type { SkillBuff } from '@/interfaces/skill';
import { BUFF_TYPE_NAMES, RATIO_TYPES } from '@/components/buffList';
import { RANK_TAG, factionKey, factionName, unitDisplayName } from '@/lib/rank';
import { t } from '@/lib/strings';

export interface UnitQueryData {
  misc: MiscIndex | null;
  buffs: Record<number, MiscBuffEntry[]>;
}

export interface UnitQueryNeeds {
  misc: boolean;
  types: Set<number>;
}

type H = QueryFieldHandler<UnitData>;

export const buffValueAtLevel = (buff: SkillBuff, level: number) => buff.vals
  ? buff.vals[Math.min(level - 1, buff.vals.length - 1)]
  : Math.round((buff.val + buff.gain * (level - 1)) * 10000) / 10000;

const shownValue = (buff: SkillBuff) => {
  const v = Math.abs(buffValueAtLevel(buff, 10));
  return buff.fmt === 'pct' || RATIO_TYPES.has(buff.type) ? Math.round(v * 10000) / 100 : v;
};

const ATTRS = { buff: [0, 4], debuff: [1, 5] } as const;

export const TARGET_GROUPS = [
  { label: 'Self', types: [0], names: ['self'] },
  { label: 'Allies', types: [1, 2, 8], names: ['ally', 'allies', 'team'] },
  { label: 'Enemies', types: [3, 4, 9], names: ['enemy', 'enemies', 'foe'] },
  { label: 'Everyone', types: [5, 6, 7], names: ['everyone', 'all'] },
] as const;

const EXTRA_BUFF_NAMES: Record<string, string[]> = {
  CRIT: ['cri', 'critical'], EVA: ['evasion', 'evade', 'dodge'], ACC: ['accuracy', 'hit'], SPD: ['speed'],
  'DMG Reduction': ['dr', 'damage reduction'], Barrier: ['shield'], Counterattack: ['counter'],
  'Follow-up Attack': ['follow up', 'followup'], 'Battle Continuation': ['revive', 'survive'],
  'Status Resist': ['debuff resist', 'effect resist'], Provoked: ['taunt'], 'DEF Penetration': ['pierce', 'penetration'],
};

let buffOptionCache: QueryOption<number[]>[] | null = null;
function buffOptions(): QueryOption<number[]>[] {
  if (buffOptionCache) return buffOptionCache;
  const byName = new Map<string, number[]>();
  for (const [ord, name] of Object.entries(BUFF_TYPE_NAMES)) byName.set(name, [...(byName.get(name) ?? []), Number(ord)]);
  buffOptionCache = Array.from(byName, ([name, types]) => ({
    value: types, label: name, names: [name, ...(EXTRA_BUFF_NAMES[name] ?? [])],
  }));
  return buffOptionCache;
}

const GRADE_BY_TAG = Object.fromEntries(Object.entries(RANK_TAG).map(([g, tag]) => [tag.toLowerCase(), Number(g)]));

function gradeField(label: string, get: (u: UnitData) => number): H {
  return (op, value) => {
    const n = GRADE_BY_TAG[value.toLowerCase()] ?? Number(value);
    if (!RANK_TAG[n]) return `${label} is one of ${Object.values(RANK_TAG).join(', ')}.`;
    return { test: (u) => queryCompare(op, get(u), n), label: `${label} ${QUERY_OP_LABEL[op] || ''}${RANK_TAG[n]}` };
  };
}

export const unitCode = (u: UnitData) => (u.id || '').replace(/^Char_[^_]+_/, '');

export interface FactionOption { key: string; icon: string; label: string }

export function factionOptions(units: Record<string, UnitData>): FactionOption[] {
  const byKey = new Map<string, { icon: string; names: Map<string, number> }>();
  for (const u of Object.values(units)) {
    if (!u.faction) continue;
    const key = factionKey(u.faction.icon);
    const f = byKey.get(key) ?? { icon: u.faction.icon, names: new Map() };
    const name = factionName(u.faction.name);
    if (name !== u.faction.name && !/^\d+$/.test(name)) f.names.set(name, (f.names.get(name) ?? 0) + 1);
    byKey.set(key, f);
  }
  return Array.from(byKey, ([key, f]) => {
    const best = Array.from(f.names).sort((a, b) => b[1] - a[1])[0];
    return { key, icon: f.icon, label: best ? best[0] : key.replace(/([a-z])([A-Z])/g, '$1 $2') };
  }).sort((a, b) => a.label.localeCompare(b.label));
}

const DAMAGE: QueryOption<string>[] = [
  { value: 'physical', label: 'Physical', names: ['physical', 'phys'] },
  { value: 'fire', label: 'Fire', names: ['fire'] },
  { value: 'ice', label: 'Ice', names: ['ice'] },
  { value: 'electric', label: 'Electric', names: ['electric', 'lightning', 'elec'] },
];

const LOADING_RESULT = (label: string) => ({ test: () => false, label });

export function compileUnitQuery(text: string, units: Record<string, UnitData>, data: UnitQueryData): {
  query: CompiledQuery<UnitData>; needs: UnitQueryNeeds;
} {
  const needs: UnitQueryNeeds = { misc: false, types: new Set() };
  const all = Object.values(units);
  const misc = data.misc;

  const sigByType = new Map<number, Map<string, [number, number, number][]>>();
  const sigsOf = (type: number) => {
    let m = sigByType.get(type);
    if (m) return m;
    m = new Map();
    for (const [idx, attr, target, dir] of misc?.buffTypes[String(type)]?.sig ?? []) {
      const id = misc!.units[idx];
      m.set(id, [...(m.get(id) ?? []), [attr, target, dir]]);
    }
    sigByType.set(type, m);
    return m;
  };

  function effectField(what: string, attrs: readonly number[] | null): H {
    return (op, value) => {
      if (!isQueryEquality(op)) return `put the comparison after the effect: ${what}:atk>=20.`;
      const to = /@([^@<>=!]+)/.exec(value)?.[1] ?? '';
      const cmp = splitQueryComparison(value.replace(/@[^@<>=!]+/, ''));
      const effect = cmp.name;
      const hit = pickQueryOptions(buffOptions(), effect);
      if (!hit.length) return `no effect matches "${effect}".`;
      const group = to ? TARGET_GROUPS.find((g) => g.names.some((n) => n === queryNorm(to))) : null;
      if (to && !group) return `target is one of ${TARGET_GROUPS.map((g) => g.names[0]).join(', ')}.`;
      const types = hit.flatMap((o) => o.value);
      const neg = op === '!=';
      const label = `${neg ? 'no ' : ''}${what} ${hit.slice(0, 4).map((o) => o.label).join('/')}${hit.length > 4 ? '…' : ''}`
        + `${cmp.op ? ` ${QUERY_OP_LABEL[cmp.op] || '= '}${cmp.num}` : ''}${group ? ` on ${group.label.toLowerCase()}` : ''}`;
      if (!misc) { needs.misc = true; return LOADING_RESULT(label); }
      const okAttr = (a: number) => !attrs || attrs.includes(a);
      const okTarget = (tt: number) => !group || (group.types as readonly number[]).includes(tt);
      if (cmp.op === undefined) {
        const maps = types.map(sigsOf);
        return {
          test: (u) => maps.some((m) => (m.get(u.id) ?? []).some(([a, tt]) => okAttr(a) && okTarget(tt))) !== neg,
          label,
        };
      }
      const present = types.filter((ty) => misc.buffTypes[String(ty)]);
      const missing = present.filter((ty) => !data.buffs[ty]);
      if (missing.length) { missing.forEach((ty) => needs.types.add(ty)); return LOADING_RESULT(label); }
      const byUnit = new Map<string, MiscBuffEntry[]>();
      for (const ty of present) for (const e of data.buffs[ty]) byUnit.set(e.unit, [...(byUnit.get(e.unit) ?? []), e]);
      const match = (e: MiscBuffEntry) => okAttr(e.buff.attr) && okTarget(e.buff.targetType)
        && queryCompare(cmp.op!, shownValue(e.buff), Math.abs(cmp.num!));
      return { test: (u) => (byUnit.get(u.id) ?? []).some(match) !== neg, label };
    };
  }

  const aoeCells = new Map<string, number>();
  for (const e of misc?.aoe ?? []) aoeCells.set(e.unit, Math.max(aoeCells.get(e.unit) ?? 0, e.cells));
  const damageUnits = new Map<string, Set<string>>();
  for (const [kind, rows] of Object.entries(misc?.damage ?? {})) damageUnits.set(kind, new Set(rows.map((r) => r.unit)));

  const flags = queryFlagField<UnitData>({
    exclusive: { label: 'has exclusive gear', test: (u) => !!u.exclusiveEquip?.length },
    promotable: { label: 'can be promoted', test: (u) => u.maxGrade > u.rarity },
    aoe: { label: 'has an area skill', test: (u) => aoeCells.has(u.id) },
  }, { excl: 'exclusive', promo: 'promotable', area: 'aoe' });

  const fields: Record<string, H> = {
    name: queryTextField('name', (u) => [unitDisplayName(u), t(u.name), unitCode(u)]),
    g: gradeField('grade', (u) => u.rarity),
    max: gradeField('max grade', (u) => u.maxGrade),
    type: queryOptionField('type', () => [
      { value: 'Light', label: 'Light', names: ['light'] },
      { value: 'Heavy', label: 'Heavy', names: ['heavy'] },
      { value: 'Air', label: 'Air', names: ['air', 'flying', 'mobility'] },
    ], (u) => [u.type]),
    role: queryOptionField('role', () => [
      { value: 'Attacker', label: 'Attacker', names: ['attacker', 'atk'] },
      { value: 'Defender', label: 'Defender', names: ['defender', 'tank'] },
      { value: 'Supporter', label: 'Supporter', names: ['supporter', 'support'] },
    ], (u) => [u.role]),
    body: queryOptionField('body', () => [
      { value: 'Bioroid', label: 'Bioroid', names: ['bioroid'] },
      { value: 'AGS', label: 'AGS', names: ['ags', 'machine'] },
    ], (u) => [u.body]),
    f: queryOptionField('faction', () => factionOptions(units).map((f) => ({
      value: f.key, label: f.label, names: [f.label, f.key, f.key.replace(/([a-z])([A-Z])/g, '$1 $2')],
    })), (u) => (u.faction ? [factionKey(u.faction.icon)] : [])),
    lore: queryOptionField('lore group', () => {
      const seen = new Map<string, string>();
      for (const u of all) for (const g of u.loreGroups ?? []) seen.set(g.key, g.name);
      return Array.from(seen, ([key, name]) => ({ value: key, label: name, names: [name, key] }));
    }, (u) => (u.loreGroups ?? []).map((g) => g.key)),
    no: queryNumberField('dex no.', (u) => u.profile?.number || null),
    is: (op, value, msg) => {
      if (/^\s*(aoe|area)\s*$/i.test(value) && !misc) needs.misc = true;
      return flags(op, value, msg);
    },
    buff: effectField('buff', ATTRS.buff),
    debuff: effectField('debuff', ATTRS.debuff),
    fx: effectField('effect', null),
    dmg: (op, value, msg) => {
      if (!misc) needs.misc = true;
      return queryOptionField('damage', () => DAMAGE, (u: UnitData) => DAMAGE.filter((d) => damageUnits.get(d.value)?.has(u.id)).map((d) => d.value))(op, value, msg);
    },
    aoe: (op, value, msg) => {
      if (!misc) needs.misc = true;
      return queryNumberField<UnitData>('area cells', (u) => aoeCells.get(u.id))(op, value, msg);
    },
  };

  const query = compileQuery<UnitData>(text, {
    fields,
    aliases: {
      grade: 'g', rank: 'g', rarity: 'g', r: 'g', maxgrade: 'max', class: 'type', t: 'type', b: 'body',
      faction: 'f', squad: 'f', group: 'lore', number: 'no', dex: 'no', effect: 'fx', damage: 'dmg', area: 'aoe',
      buffs: 'buff', debuffs: 'debuff',
    },
    text: (value) => ({ test: (u) => textMatch(value, [unitDisplayName(u), unitCode(u)]), label: `"${value}"` }),
  });
  return { query, needs };
}

export const UNIT_QUERY_ROWS: QuerySyntaxRow[] = [
  { code: 'nymph', text: 'name or code contains the words' },
  { code: 'g:ss  g>=s  max:sss', text: 'starting grade, or the highest grade after promotion' },
  { code: 'type:air  role:support  body:ags', text: 'class, role and body type' },
  { code: 'f:"steel line"  lore:"squad 21"', text: 'faction, or lore group' },
  { code: 'buff:atk  debuff:def>=20', text: 'gives a buff or debuff of that effect; a value compares skill level 10 (in %)' },
  { code: 'buff:spd@self  buff:barrier@ally', text: 'only effects on self, ally, enemy or everyone' },
  { code: 'fx:stun', text: 'any effect of that kind, buff, debuff or other' },
  { code: 'dmg:fire  aoe>=3', text: 'has a skill of that damage type; area skill hitting at least that many cells' },
  { code: 'is:exclusive  is:promotable  is:aoe', text: 'has exclusive gear, can be promoted, has an area skill' },
  { code: 'no>=200', text: 'dex number' },
  { code: 'a or b  -term  (a b)', text: 'or, not, brackets; space means and' },
];

export const UNIT_QUERY_EXAMPLES = ['role:supporter buff:atk>=30@ally', 'type:air debuff:eva', 'g:ss -body:ags dmg:fire'];
