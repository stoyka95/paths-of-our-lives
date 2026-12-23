import type { Avatar, AvatarLook, HairTone, SkinTone, VehicleKind } from '@paths/engine';
import { AVATAR_LOOKS, HAIR_TONES, SKIN_TONES } from '@paths/protocol';

/** Odstíny postav (DESIGN.md kap. 2). Bere je scéna i portréty, proto jsou na jednom místě. */
export const SKIN_HEX: Readonly<Record<SkinTone, string>> = {
  porcelain: '#fadbc4',
  light: '#f0c39c',
  honey: '#dda06c',
  olive: '#bd8251',
  brown: '#8f5a38',
  deep: '#5f3a27',
};

export const HAIR_HEX: Readonly<Record<HairTone, string>> = {
  black: '#26211f',
  brown: '#5a3b28',
  chestnut: '#8d4a2c',
  ginger: '#cf6a2b',
  blond: '#e5bd68',
  silver: '#c3c8cd',
  rose: '#ea7fa9',
  azure: '#3f9fd8',
};

/** Postavy, u kterých odstín pleti nebo vlasů nic nezmění. */
const NO_SKIN: readonly AvatarLook[] = ['robot'];
const NO_HAIR: readonly AvatarLook[] = ['robot', 'scarf', 'astronaut'];
export const showsSkin = ({ look }: Avatar): boolean => !NO_SKIN.includes(look);
export const showsHair = ({ look }: Avatar): boolean => !NO_HAIR.includes(look);

/** Co dostane ten, kdo si nevybere; osm míst, osm na pohled jiných lidí. */
const STARTERS: readonly Avatar[] = [
  { look: 'crop', skin: 'light', hair: 'brown' },
  { look: 'ponytail', skin: 'honey', hair: 'chestnut' },
  { look: 'glasses', skin: 'olive', hair: 'black' },
  { look: 'fringe', skin: 'porcelain', hair: 'ginger' },
  { look: 'cap', skin: 'brown', hair: 'black' },
  { look: 'bun', skin: 'light', hair: 'blond' },
  { look: 'beard', skin: 'honey', hair: 'ginger' },
  { look: 'afro', skin: 'deep', hair: 'black' },
];

const pick = <T>(items: readonly T[], fallback: T): T =>
  items[Math.floor(Math.random() * items.length)] ?? fallback;

/** Jen pro vzhled, na hru nemá vliv; proto stačí náhoda prohlížeče. */
export const randomAvatar = (): Avatar => ({
  look: pick(AVATAR_LOOKS, 'crop'),
  skin: pick(SKIN_TONES, 'light'),
  hair: pick(HAIR_TONES, 'brown'),
});

export const starterAvatar = (index: number): Avatar =>
  STARTERS[index % STARTERS.length] ?? { look: 'crop', skin: 'light', hair: 'brown' };

/** Auta, se kterými se začíná: na první pohled co nejrůznější. */
const STARTER_CARS: readonly VehicleKind[] = [
  'coupe',
  'offroad',
  'mini',
  'classic',
  'sport',
  'van',
  'muscle',
  'pickup',
];

export const starterVehicle = (index: number): VehicleKind =>
  STARTER_CARS[index % STARTER_CARS.length] ?? 'ev';
