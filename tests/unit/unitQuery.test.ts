import { describe, it, expect } from 'vitest';
import { compileUnitQuery, type UnitQueryData } from '@/lib/unitQuery';
import type { UnitData } from '@/interfaces/unit';
import type { MiscBuffEntry, MiscIndex } from '@/interfaces/misc';
import type { SkillBuff } from '@/interfaces/skill';

const unit = (id: string, canonName: string, over: Partial<UnitData> = {}): UnitData => ({
  id, name: canonName, canonName, rarity: 3, maxGrade: 5, type: 'Light', role: 'Attacker', body: 'Bioroid',
  icon: '', invenIcon: '', profile: null, faction: null, ...over,
});

const UNITS: Record<string, UnitData> = {
  Char_BR_A_N: unit('Char_BR_A_N', 'Alpha', { rarity: 5, role: 'Supporter', type: 'Air',
    faction: { name: 'Steel Line', desc: '', icon: 'UI_TroopIcon_SteelLine' }, exclusiveEquip: ['Equip_X'] }),
  Char_AGS_B_N: unit('Char_AGS_B_N', 'Bravo', { rarity: 2, maxGrade: 2, body: 'AGS', type: 'Heavy', role: 'Defender',
    loreGroups: [{ key: 'squad-21', name: 'Squad 21' }] }),
  Char_BR_C_N: unit('Char_BR_C_N', 'Charlie', { rarity: 4 }),
};

const MISC: MiscIndex = {
  units: ['Char_BR_A_N', 'Char_BR_C_N', 'Char_AGS_B_N'],
  buffTypes: {
    '1': { count: 3, attrs: [0, 1], units: 3, sig: [[0, 0, 1, 1], [1, 0, 0, 1], [2, 1, 3, -1]] },
  },
  aoe: [{ unit: 'Char_BR_C_N', skill: 'S', name: '', img: '', skillType: 'active', area: [], center: 4, cells: 3, ap: 5, range: 3 }],
  damage: { fire: [{ unit: 'Char_BR_A_N', skill: 'S', name: '', img: '', skillType: 'active', rate: 1 }] },
};

const buff = (val: number, attr: number, targetType: number): SkillBuff =>
  ({ type: 1, val, gain: 0, attr, targetType, fmt: 'pct' }) as unknown as SkillBuff;
const entry = (u: string, b: SkillBuff): MiscBuffEntry => ({ unit: u, skill: 'S', name: '', img: '', skillType: 'active', buff: b });
const BUFF_1: MiscBuffEntry[] = [
  entry('Char_BR_A_N', buff(0.35, 0, 1)),
  entry('Char_BR_C_N', buff(0.1, 0, 0)),
  entry('Char_AGS_B_N', buff(-0.2, 1, 3)),
];

const names = (q: string, data: UnitQueryData = { misc: MISC, buffs: { 1: BUFF_1 } }) => {
  const { query } = compileUnitQuery(q, UNITS, data);
  expect(query.errors).toEqual([]);
  return Object.values(UNITS).filter(query.test).map((u) => u.canonName);
};

describe('compileUnitQuery', () => {
  it('matches bare words on name and code', () => {
    expect(names('alp')).toEqual(['Alpha']);
    expect(names('b_n')).toEqual(['Bravo']);
  });

  it('reads grades by letter or number, with comparisons', () => {
    expect(names('g:ss')).toEqual(['Alpha']);
    expect(names('g>=s')).toEqual(['Alpha', 'Charlie']);
    expect(names('max:b')).toEqual(['Bravo']);
    expect(names('rarity<4')).toEqual(['Bravo']);
  });

  it('reads class, role, body, faction and lore', () => {
    expect(names('type:air')).toEqual(['Alpha']);
    expect(names('role:tank')).toEqual(['Bravo']);
    expect(names('-body:ags')).toEqual(['Alpha', 'Charlie']);
    expect(names('f:"steel line"')).toEqual(['Alpha']);
    expect(names('lore:"squad 21"')).toEqual(['Bravo']);
  });

  it('reads is: flags, damage types and area size', () => {
    expect(names('is:exclusive')).toEqual(['Alpha']);
    expect(names('is:promotable')).toEqual(['Charlie']);
    expect(names('dmg:fire')).toEqual(['Alpha']);
    expect(names('aoe>=3')).toEqual(['Charlie']);
  });

  it('separates buffs from debuffs and filters by target', () => {
    expect(names('buff:atk')).toEqual(['Alpha', 'Charlie']);
    expect(names('debuff:atk')).toEqual(['Bravo']);
    expect(names('buff:atk@self')).toEqual(['Charlie']);
    expect(names('fx:atk@enemy')).toEqual(['Bravo']);
  });

  it('compares effect values in percent at skill level 10', () => {
    expect(names('buff:atk>=30')).toEqual(['Alpha']);
    expect(names('debuff:atk>=20')).toEqual(['Bravo']);
    expect(names('buff:atk>=10@self')).toEqual(['Charlie']);
    expect(names('buff:atk@self>=10')).toEqual(['Charlie']);
  });

  it('asks for the data an effect field needs instead of guessing', () => {
    const noIndex = compileUnitQuery('buff:atk', UNITS, { misc: null, buffs: {} });
    expect(noIndex.needs.misc).toBe(true);
    expect(Object.values(UNITS).filter(noIndex.query.test)).toEqual([]);
    const noValues = compileUnitQuery('buff:atk>=30', UNITS, { misc: MISC, buffs: {} });
    expect(Array.from(noValues.needs.types)).toEqual([1]);
    expect(compileUnitQuery('g:ss', UNITS, { misc: null, buffs: {} }).needs.misc).toBe(false);
  });

  it('reports a term it cannot read and leaves it out', () => {
    const { query } = compileUnitQuery('buff:nonsense g:ss', UNITS, { misc: MISC, buffs: {} });
    expect(query.errors.length).toBe(1);
    expect(Object.values(UNITS).filter(query.test).map((u) => u.canonName)).toEqual(['Alpha']);
  });
});
