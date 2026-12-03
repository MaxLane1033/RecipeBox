import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { focus } from './helpers.mjs';

/** Capture actual DOM components at device resolution, with viewport coordinates. */
export function createCapture(page, run, report, elapsed) {
  return async (id, locator, scene, scroll = true) => {
    if (report.assets.some((asset) => asset.id === id)) throw new Error(`Duplicate demo asset: ${id}`);
    if (scroll) await focus(page, locator, 0);
    const box = await locator.boundingBox();
    if (!box || box.width <= 0 || box.height <= 0)
      throw new Error(`Cannot capture ${id}: component is empty.`);
    await mkdir(resolve(run.directory, 'assets'), { recursive: true });
    const file = `assets/${id}.png`;
    await locator.screenshot({ path: resolve(run.directory, file), animations: 'disabled', scale: 'device' });
    const asset = { id, file, scene, box, capturedAtSeconds: elapsed() };
    report.assets.push(asset);
    return asset;
  };
}
