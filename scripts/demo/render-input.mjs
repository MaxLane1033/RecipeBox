import { access, copyFile, mkdir, readdir, readFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';

const requiredAssets = [
  'home-post-1',
  'home-post-2',
  'home-end-screen',
  'discover-screen',
  'discover-result',
  'detail-screen',
  'detail-screen-end',
  'edit-screen-before',
  'edit-screen-after',
  'edit-before',
  'edit-after',
  'versions-screen',
  'version-new',
  'log-screen-empty',
  'log-screen',
  'log-note',
  'log-submit-screen',
  'log-submit-button',
  'feed-before-screen',
  'feed-before-body',
  'feed-after-screen',
  'feed-post',
];
const sceneNames = ['home', 'discover', 'recipe', 'edit', 'versions', 'log', 'feed'];

function inside(directory, file) {
  if (typeof file !== 'string' || !file || isAbsolute(file)) throw new Error('Invalid capture file path.');
  const path = resolve(directory, file);
  const child = relative(directory, path);
  if (child.startsWith('..') || isAbsolute(child))
    throw new Error('A capture path leaves its run directory.');
  return path;
}

export async function findTake(root, requested, outputRoot) {
  if (requested !== 'latest') {
    const directory = resolve(root, requested);
    return { directory, report: JSON.parse(await readFile(resolve(directory, 'run.json'), 'utf8')) };
  }
  const entries = await readdir(outputRoot, { withFileTypes: true }).catch((error) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  const names = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .reverse();
  for (const name of names) {
    const directory = resolve(outputRoot, name);
    let report;
    try {
      report = JSON.parse(await readFile(resolve(directory, 'run.json'), 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT' || error instanceof SyntaxError) continue;
      throw error;
    }
    if (report.schemaVersion === 4 && report.status === 'complete') return { directory, report };
  }
  throw new Error(
    'No completed capture for the revised layout found. Run pnpm demo:record to capture the new screen states.',
  );
}

export async function validateTake({ directory, report }) {
  if (report.schemaVersion !== 4 || report.status !== 'complete') {
    throw new Error(
      'This take is incomplete or from the old recorder. Make a fresh take with pnpm demo:record.',
    );
  }
  if (!Number.isFinite(report.durationSeconds) || report.durationSeconds <= 0) {
    throw new Error('The recording must have a valid positive duration.');
  }
  if (report.viewport?.width !== 432 || report.viewport?.height !== 936) {
    throw new Error('This composition expects the recorder’s 432×936 viewport.');
  }
  if (report.scenes?.map((scene) => scene.name).join(',') !== sceneNames.join(',')) {
    throw new Error('This take does not contain the approved seven-scene flow.');
  }
  let previousEnd = 0;
  for (const scene of report.scenes) {
    const end = scene.startSeconds + scene.durationSeconds;
    if (
      scene.status !== 'complete' ||
      !Number.isFinite(scene.startSeconds) ||
      !Number.isFinite(scene.durationSeconds) ||
      scene.durationSeconds <= 0 ||
      scene.startSeconds < previousEnd - 0.05 ||
      end > report.durationSeconds + 0.05 ||
      !Number.isFinite(scene.readySeconds) ||
      scene.readySeconds < scene.startSeconds ||
      scene.readySeconds >= end
    ) {
      throw new Error(`Invalid recorded timing for ${scene.name}. Make a fresh capture.`);
    }
    previousEnd = end;
  }
  if (!Array.isArray(report.assets)) throw new Error('The take has no component assets.');
  const ids = report.assets.map((asset) => asset.id);
  if (new Set(ids).size !== ids.length) throw new Error('Duplicate component assets in the take.');
  for (const id of requiredAssets) {
    if (!ids.includes(id)) throw new Error(`Missing ${id}. Make a fresh asset capture.`);
  }
  for (const name of [
    'discover-click',
    'detail-scroll-start',
    'detail-scroll-end',
    'ingredient-change',
    'note-input-start',
    'note-input-end',
    'share-reveal-start',
    'share-ready',
    'post-click',
  ]) {
    const event = report.events?.find((item) => item.name === name);
    if (
      !event ||
      !Number.isFinite(event.seconds) ||
      event.seconds < 0 ||
      event.seconds >= report.durationSeconds
    ) {
      throw new Error(`Missing or invalid ${name} event. Make a fresh capture.`);
    }
  }
  await access(inside(directory, report.video));
  for (const asset of report.assets) {
    if (
      !asset.box ||
      !['x', 'y', 'width', 'height'].every((key) => Number.isFinite(asset.box[key])) ||
      asset.box.width <= 0 ||
      asset.box.height <= 0
    ) {
      throw new Error(`Invalid component geometry: ${asset.id}`);
    }
    await access(inside(directory, asset.file));
  }
}

export async function stageTake({ directory, report }, publicDirectory) {
  await mkdir(publicDirectory, { recursive: true });
  await copyFile(inside(directory, report.video), resolve(publicDirectory, 'capture.webm'));
  for (const asset of report.assets) {
    const destination = inside(publicDirectory, asset.file);
    await mkdir(dirname(destination), { recursive: true });
    await copyFile(inside(directory, asset.file), destination);
  }
  return {
    video: 'capture.webm',
    durationSeconds: report.durationSeconds,
    viewport: report.viewport,
    scenes: report.scenes,
    assets: report.assets,
    events: report.events ?? [],
  };
}
