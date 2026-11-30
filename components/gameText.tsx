import { RichText, colorTag, ignoreTag, type MarkupRule } from '@altterisk/game-hub/text';

const flag = (re: RegExp, key: 'bold' | 'italic', on: boolean): MarkupRule => ({
  kind: 'style', re, apply: (_m, cur) => ({ ...cur, [key]: on }),
});

// The game's markup: [c][RRGGBB(AA)]text[-][/c], [i]…[/i], [b]…[/b]; unknown bracket tags pass through.
export const GAME_TEXT_RULES: MarkupRule[] = [
  ignoreTag(/\[c\]/),
  { kind: 'style', re: /\[\/c\]|\[-\]/, apply: (_m, { color: _color, ...rest }) => rest },
  colorTag(/\[([0-9a-fA-F]{6})(?:[0-9a-fA-F]{2})?\]/),
  flag(/\[i\]/, 'italic', true),
  flag(/\[\/i\]/, 'italic', false),
  flag(/\[b\]/, 'bold', true),
  flag(/\[\/b\]/, 'bold', false),
];

export default function GameText({ children }: { children: string }) {
  return <RichText text={children} rules={GAME_TEXT_RULES} />;
}
