import type { Asset, Scene, Take } from './types';

export const GREEN = '#275640';
export const SHADOW = '0 22px 65px rgba(29, 68, 50, 0.17)';
export const clamp = (value: number) => Math.max(0, Math.min(1, value));
export const ease = (value: number) => 1 - (1 - clamp(value)) ** 3;
export const mix = (from: number, to: number, progress: number) => from + (to - from) * progress;

export function asset(take: Take, id: string): Asset {
  const item = take.assets.find((item) => item.id === id);
  if (!item) throw new Error(`Missing captured screen: ${id}. Make a fresh recording.`);
  return item;
}

export function scene(take: Take, name: string): Scene {
  const item = take.scenes.find((item) => item.name === name);
  if (!item) throw new Error(`Missing scene: ${name}`);
  return item;
}

export function event(take: Take, name: string): number {
  const item = take.events.find((item) => item.name === name);
  if (!item) throw new Error(`Missing interaction: ${name}. Make a fresh recording.`);
  return item.seconds;
}

export function pressScale(seconds: number): number {
  if (seconds < 0 || seconds > 0.42) return 1;
  if (seconds < 0.1) return mix(1, 0.97, ease(seconds / 0.1));
  if (seconds < 0.23) return mix(0.97, 1.018, ease((seconds - 0.1) / 0.13));
  return mix(1.018, 1, ease((seconds - 0.23) / 0.19));
}
