import type * as THREE from 'three';
import type { Solid } from './solid';
export type V3 = [number, number, number];
export type Mood = 'day' | 'soft' | 'meadow' | 'forest' | 'swamp' | 'cave' | 'night';

export interface View { pos: V3; look: V3; fov?: number; mood?: Mood; pic?: string; size?: [number, number] }

export interface PlantOpt { s?: number; r?: number; tint?: number; y?: number; kind?: number }
export interface Plants {
  fir(x: number, z: number, o?: PlantOpt): void;
  tree(x: number, z: number, o?: PlantOpt): void;
  bush(x: number, z: number, o?: PlantOpt): void;
  hedge(x: number, z: number, w: number, h: number, d: number, r?: number, y?: number, kind?: number): void;
  palm(x: number, z: number, o?: PlantOpt): void;
  fern(x: number, z: number, o?: PlantOpt): void;
  tuft(x: number, z: number, o?: PlantOpt): void;
  flowers(x: number, z: number, o?: PlantOpt): void;
  rock(x: number, z: number, o?: PlantOpt): void;
  log(x: number, z: number, o?: PlantOpt): void;
  finish(): void;
  update?(t: number, dt: number, at: THREE.Vector3): void;
}

export interface Water {
  surface(outline: [number, number][], y: number, kind: 'lake' | 'swamp' | 'stream'): THREE.Object3D;
  fall(top: V3, bottom: V3, w: number, o?: { glow?: boolean; steps?: number }): THREE.Object3D;
  update?(t: number, dt: number, at: THREE.Vector3): void;
}

export interface Sky {
  set(mood: Mood, seconds?: number): void;
  mood: Mood;
  sun: THREE.DirectionalLight;
  update(t: number, dt: number, at: THREE.Vector3): void;
}

export interface Marks {
  circle(x: number, z: number, r: number, what?: 'none' | 'dirt' | 'gravel' | 'short'): void;
  box(x: number, z: number, w: number, d: number, r?: number, what?: 'none' | 'dirt' | 'gravel' | 'short'): void;
  hole(x: number, z: number, w: number, d: number): void;
  holes: [number, number, number, number][];
  list: { shape: 'circle' | 'box'; x: number; z: number; r: number; w: number; d: number; what: string }[];
}

export interface Ctx {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer;
  quality: 0 | 1;
  random(seed: number): () => number;
  height(x: number, z: number): number;
  uTime: { value: number }; uWind: { value: number };
  plants: Plants; water: Water; sky: Sky; solid: Solid; marks: Marks;
}

export interface Place {
  update?(t: number, dt: number, at: THREE.Vector3): void;
  near?: THREE.Object3D[];
}
export interface PlaceModule { views: Record<string, View>; build(ctx: Ctx): Place | void | Promise<Place | void> }
