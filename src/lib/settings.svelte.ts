// Per-device preferences, kept in localStorage.
import type { Rules } from './db';
import { randomName } from './names';
import type { PieceSetId } from './pieceSets';

export interface SettingsData {
  realm: string; // 'random' or a realm id
  sound: boolean;
  haptics: boolean;
  particles: boolean;
  coords: boolean;
  /** Contrasting edge around 2D pieces so they stand out on any square. */
  outlines: boolean;
  /** Piece look, shared by the 2D and 3D boards. */
  pieceSet: PieceSetId;
  /** Hold the screen on while a match is running. */
  keepAwake: boolean;
  /** Advantage bar with the engine's score, in pawns. */
  evalBar: boolean;
  /** Explain chess terms in reviews, with links to references. */
  glossary: boolean;
  /** In review walks, try the better move yourself before the Elder shows it. */
  findItYourself: boolean;
  /** Queue your next move while the opponent is still thinking. */
  premoves: boolean;
  /** On phones: the board runs edge to edge. */
  bigBoard: boolean;
  /** The first-visit tour has been shown. */
  toured: boolean;
  level: number;
  name: string;
  /** True while the name is one we generated rather than one the player typed. */
  nameAuto: boolean;
  useStun: boolean;
  /** Rules picked for the next match. */
  rules: Rules;
  /** Immersive three.js board instead of the flat one. */
  view3d: boolean;
  view3dAngle: 'player' | 'top' | 'low';
}

const KEY = 'frost-chess:settings';
const DEFAULTS: SettingsData = {
  realm: 'random',
  sound: true,
  haptics: true,
  particles: true,
  coords: true,
  outlines: true,
  pieceSet: 'staunton',
  keepAwake: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches,
  evalBar: false,
  glossary: true,
  findItYourself: true,
  premoves: true,
  bigBoard: false,
  toured: false,
  level: 3,
  name: '',
  nameAuto: true,
  useStun: true,
  // Turning the board each move suits a phone passed across a table, not a desktop screen.
  rules: { hints: true, undo: true, clock: null, flip: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches },
  view3d: false,
  view3dAngle: 'player',
};

function load(): SettingsData {
  try {
    const saved: Partial<SettingsData> = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    const s: SettingsData = { ...DEFAULTS, ...saved };
    // Saved before random names existed: 'Wanderer' was the old fixed default, anything else was typed.
    if (saved.name && saved.nameAuto === undefined) s.nameAuto = saved.name === 'Wanderer';
    if (!s.name || (s.nameAuto && s.name === 'Wanderer')) Object.assign(s, { name: randomName(), nameAuto: true });
    return s;
  } catch {
    return { ...DEFAULTS, name: randomName() };
  }
}

export const settings = $state<SettingsData>(load());

$effect.root(() => {
  $effect(() => {
    const snapshot = JSON.stringify(settings);
    try { localStorage.setItem(KEY, snapshot); } catch { /* private mode */ }
  });
});
