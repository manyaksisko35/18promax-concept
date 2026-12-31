import { useSyncExternalStore } from 'react';

export type ColorId = 'burgundy' | 'black' | 'glacier' | 'silver';
type RGB = [number, number, number];

/** Renk başına malzeme değerleri; Apple'ın AR modelindeki renk varyantlarından alındı (doğrusal RGB). */
export type PhoneColor = {
  id: ColorId;
  name: string;
  swatch: string;
  light: boolean;
  aluminum: { c: RGB; m: number };
  glassMetal: number;
  logo: { c: RGB; m: number; r: number };
  screw: RGB;
  port: RGB;
  brushed: RGB;
  portRim: RGB;
  ccGlass: RGB;
  ccRim: RGB;
  ccBase: RGB;
  flashRing: RGB;
  flashRim: RGB;
  bandMetal: number;
};

export const COLORS: PhoneColor[] = [
  {
    id: 'burgundy', name: 'Burgonya', swatch: '#6b2f3b', light: false,
    aluminum: { c: [0.089, 0.041, 0.048], m: 0.87 }, glassMetal: 0.87,
    logo: { c: [0.078, 0.042, 0.049], m: 1, r: 0.22 },
    screw: [0.1, 0.04, 0.047], port: [0.046, 0.018, 0.023], brushed: [0.061, 0.033, 0.037], portRim: [0.056, 0.018, 0.021],
    ccGlass: [0.046, 0.009, 0.013], ccRim: [0.084, 0.045, 0.049], ccBase: [0.064, 0.023, 0.029],
    flashRing: [0.38, 0.233, 0.25], flashRim: [0.486, 0.473, 0.475], bandMetal: 0.3,
  },
  {
    id: 'black', name: 'Siyah', swatch: '#2b2b2d', light: false,
    aluminum: { c: [0.027, 0.026, 0.026], m: 0.87 }, glassMetal: 0.87,
    logo: { c: [0, 0, 0], m: 1, r: 0.22 },
    screw: [0.048, 0.049, 0.05], port: [0.02, 0.02, 0.02], brushed: [0.039, 0.039, 0.04], portRim: [0.02, 0.02, 0.02],
    ccGlass: [0.009, 0.008, 0.008], ccRim: [0.027, 0.026, 0.026], ccBase: [0.017, 0.017, 0.017],
    flashRing: [0.203, 0.255, 0.38], flashRim: [0.35, 0.366, 0.383], bandMetal: 0.3,
  },
  {
    id: 'glacier', name: 'Buzul Rengi', swatch: '#b6c6ea', light: true,
    aluminum: { c: [0.561, 0.667, 0.955], m: 0.77 }, glassMetal: 0.7,
    logo: { c: [0.449, 0.568, 0.911], m: 0.6, r: 0.2 },
    screw: [0.361, 0.456, 0.729], port: [0.224, 0.279, 0.434], brushed: [0.249, 0.314, 0.499], portRim: [0.327, 0.413, 0.621],
    ccGlass: [0.561, 0.667, 0.955], ccRim: [0.357, 0.427, 0.621], ccBase: [0.561, 0.667, 0.955],
    flashRing: [0.086, 0.157, 0.38], flashRim: [0.538, 0.565, 0.604], bandMetal: 0.4,
  },
  {
    id: 'silver', name: 'Gümüş Rengi', swatch: '#e4e3df', light: true,
    aluminum: { c: [0.855, 0.858, 0.839], m: 0.67 }, glassMetal: 0.67,
    logo: { c: [1, 1, 0.982], m: 0.4, r: 0.2 },
    screw: [0.5, 0.508, 0.523], port: [0.405, 0.406, 0.397], brushed: [0.499, 0.507, 0.522], portRim: [0.354, 0.355, 0.348],
    ccGlass: [0.733, 0.739, 0.706], ccRim: [0.654, 0.656, 0.642], ccBase: [0.733, 0.739, 0.706],
    flashRing: [0.38, 0.38, 0.38], flashRim: [0.577, 0.59, 0.604], bandMetal: 0.5,
  },
];

let current: ColorId = 'burgundy';
const listeners = new Set<() => void>();

export const getColor = () => current;
export const colorById = (id: ColorId) => COLORS.find((c) => c.id === id)!;

export function setColor(id: ColorId) {
  if (id === current) return;
  current = id;
  document.documentElement.dataset.color = id;
  listeners.forEach((l) => l());
}

export function subscribeColor(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

const serverColor = (): ColorId => 'burgundy';
export const useColor = () => useSyncExternalStore(subscribeColor, getColor, serverColor);
