import type { Mood } from './ctx';
export interface Spot { x: number; z: number; y: number; pad: number; soft: number; r: number; mood: Mood; title: string }
const p = (title: string, x: number, z: number, y: number, pad: number, soft: number, r: number, mood: Mood): Spot => ({ title, x, z, y, pad, soft, r, mood });
export const PLACES = {
  square: p('The square', 0, 0, 6, 46, 26, 60, 'day'),
  road: p('The green houses', 92, 14, 6.3, 0, 0, 60, 'soft'),
  arch: p('The stone arch', -96, 28, 7, 0, 0, 34, 'day'),
  park: p('The park under the dam', -150, -78, 11, 28, 22, 44, 'day'),
  meadow: p('The flower meadow', -188, 74, 26, 0, 0, 60, 'meadow'),
  glasshouse: p('The glass house', -100, 172, 8, 18, 22, 44, 'soft'),
  giants: p('The giants', 246, 96, 30, 0, 0, 50, 'soft'),
  plane: p('Flight 72', 150, 140, 9, 20, 18, 46, 'forest'),
  swamp: p('The swamp', 62, 234, 1, 0, 0, 58, 'swamp'),
  waterfall: p('The waterfall', 150, -132, 2, 0, 0, 80, 'soft'),
  cave: p('The crystal cave', 150, -296, 3, 0, 0, 46, 'cave'),
};
export type PlaceName = keyof typeof PLACES;
export const LAKE = { x: 150, z: -132, rx: 74, rz: 58, y: 2 }, SWAMP = { x: 62, z: 234, r: 50, y: 0.6 };
export const ROAD_W = 7, WALK_W = 2.2;
export const ROADS: [number, number, number][][] = [
  [[-232, 74, 14], [-190, 58, 11], [-150, 42, 9], [-96, 28, 7], [-66, 14, 6.2], [-44, 4, 6]],
  [[44, 2, 6], [66, 5, 6], [92, 11, 6.3], [124, 14, 7], [160, 6, 8.5], [204, -8, 10.5], [246, -34, 12]],
];
export const PATHS: [number, number][][] = [
  [[-100, 22], [-118, -14], [-136, -50], [-148, -66]],
  [[-160, -62], [-190, -34], [-202.8, 8], [-199.6, 45]],
  [[-183, 76], [-172, 100], [-138, 140], [-112, 160]],
  [[-84, 178], [-40, 168], [10, 140], [62, 124], [108, 126], [134, 136]],
  [[112, 18], [120, 56], [134, 100], [144, 124]],
  [[152, 158], [140, 186], [116, 204], [106.8, 208.2]],
  [[152, 2], [156, -26], [150, -58], [146, -70]],
  [[206, -2], [224, 34], [238, 74], [244, 92]],
];
export const HALF = 330;
