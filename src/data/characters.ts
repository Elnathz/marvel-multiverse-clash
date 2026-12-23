import type { CharacterDef, FactionId } from '../types/game';
import { CHARACTERS_PART_A } from './charactersA';
import { CHARACTERS_PART_B } from './charactersB';

export const CHARACTERS: CharacterDef[] = [...CHARACTERS_PART_A, ...CHARACTERS_PART_B];

export const CHARACTER_MAP: Record<string, CharacterDef> = Object.fromEntries(
  CHARACTERS.map((c) => [c.id, c])
);

export function getCharactersByFaction(faction: FactionId | 'all'): CharacterDef[] {
  if (faction === 'all') return CHARACTERS;
  return CHARACTERS.filter((c) => c.faction === faction);
}
