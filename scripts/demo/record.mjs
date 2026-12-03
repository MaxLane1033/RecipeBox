import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createCapture } from './capture.mjs';
import { createRun, errorMessage, loadContent, pause } from './helpers.mjs';
import { preparePresentation, subtitles } from './presentation.mjs';
import { prepareDemo, scenes } from './scenes.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const viewport = { width: 432, height: 936 };

async function signIn(page, baseURL) {
  await page.goto(new URL('/home', baseURL).href);
  await page.getByRole('textbox', { name: 'Email', exact: true }).waitFor();
  await page.getByLabel('Email', { exact: true }).fill(process.env.DEMO_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(process.env.DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL((url) => url.pathname === '/home', { timeout: 30_000 });
  await page.getByRole('navigation', { name: 'Main navigation' }).waitFor();
}

async function runScene(scene, state, report, start, narration) {
  console.log(`Recording ${scene.name} (${scene.seconds}s target)`);
  const sceneStart = performance.now();
  const entry = {
    name: scene.name,
    message: scene.message,
    narration,
    targetSeconds: scene.seconds,
    startSeconds: (sceneStart - start) / 1000,
    status: 'running',
  };
  report.scenes.push(entry);
  try {
    await scene.run({
      ...state,
      targetSeconds: scene.seconds,
      ready: async () => {
        entry.readySeconds = (performance.now() - start) / 1000;
      },
      mark: (name) => {
        report.events.push({ name, seconds: (performance.now() - start) / 1000 });
      },
    });
    entry.actionSeconds = (performance.now() - sceneStart) / 1000;
    // Each scene includes its actions AND its reading pause in the target budget.
    await pause(
      Math.max(scene.holdMilliseconds ?? 1500, scene.seconds * 1000 - (performance.now() - sceneStart)),
    );
    entry.status = 'complete';
  } finally {
    entry.durationSeconds = (performance.now() - sceneStart) / 1000;
    if (entry.status === 'running') entry.status = 'failed';
  }
}

export async function main() {
  const { values } = parseArgs({
    options: {
      name: { type: 'string', default: 'recipebox-flow' },
      output: { type: 'string', default: 'artifacts/demos' },
      content: { type: 'string', default: 'scripts/demo/content.json' },
      narration: { type: 'string', default: 'scripts/demo/narration.json' },
      'base-url': { type: 'string', default: process.env.DEMO_BASE_URL || 'http://localhost:8081' },
      headed: { type: 'boolean', default: false },
      plan: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) {
    console.log(`Usage: pnpm demo:record [options]
  --plan             Print the storyboard without opening a browser
  --name LABEL       Label this take (default: recipebox-flow)
  --content FILE     Demo content JSON, relative to the repository root
  --narration FILE   Narration sidecar JSON (no text is burned into the video)
  --output FOLDER    Output root (default: artifacts/demos)
  --base-url URL     Already-running web app (default: http://localhost:8081)
  --headed           Show the recording browser

Set DEMO_EMAIL and DEMO_PASSWORD in the gitignored .env.demo file.
See scripts/demo/README.md for setup and data requirements.`);
    return;
  }
  const content = await loadContent(resolve(root, values.content), root);
  const narration = JSON.parse(await readFile(resolve(root, values.narration), 'utf8'));
  for (const scene of scenes) {
    if (typeof narration[scene.name] !== 'string' || !narration[scene.name].trim()) {
      throw new Error(`Narration needs a nonempty ${scene.name} line.`);
    }
  }
  const targetSeconds = scenes.reduce((sum, scene) => sum + scene.seconds, 0);
  if (values.plan) {
    let seconds = 0;
    for (const scene of scenes) {
      console.log(`${seconds}–${seconds + scene.seconds}s | ${scene.name} | ${scene.message}`);
      console.log(`  Narration: ${narration[scene.name]}`);
      seconds += scene.seconds;
    }
    console.log(`Target: ${targetSeconds}s · flexible pacing, no fixed duration limit`);
    console.log(`Recipe: ${content.recipeName} · version: ${content.versionName}`);
    console.log(`Photo: ${content.mealPhoto || 'not supplied yet'}`);
    return;
  }
  if (!process.env.DEMO_EMAIL || !process.env.DEMO_PASSWORD) {
    throw new Error('Set DEMO_EMAIL and DEMO_PASSWORD in .env.demo, using an existing demo account.');
  }
  const baseURL = new URL(values['base-url']);
  if (!['http:', 'https:'].includes(baseURL.protocol)) throw new Error('--base-url must use HTTP or HTTPS.');
  const { chromium } = await import('playwright');
  const run = await createRun(resolve(root, values.output), values.name);
  const report = {
    schemaVersion: 4,
    id: run.id,
    startedAt: run.startedAt,
    status: 'preparing',
    targetSeconds,
    viewport,
    videoSize: viewport,
    recipeName: content.recipeName,
    versionName: content.versionName,
    newVersionName: content.edit.versionName,
    hasMealPhoto: Boolean(content.mealPhoto),
    video: null,
    subtitles: null,
    assets: [],
    events: [],
    scenes: [],
  };
  let browser;
  let page;
  let recording = false;
  let start;
  let failure;
  try {
    browser = await chromium.launch({ headless: !values.headed });
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: 'en-US',
      timezoneId: 'America/Denver',
      colorScheme: 'light',
    });
    page = await context.newPage();
    page.setDefaultTimeout(10_000);
    page.setDefaultNavigationTimeout(30_000);
    console.log('Signing in and preparing the story (outside the recording)…');
    await signIn(page, baseURL);
    await preparePresentation(page);
    const capture = createCapture(page, run, report, () =>
      start === undefined ? null : (performance.now() - start) / 1000,
    );
    await prepareDemo({ page, content, capture });
    page.setDefaultTimeout(4_000);
    page.setDefaultNavigationTimeout(4_000);
    // Start only after sign-in, route checks, and asset warming have completed.
    // Match capture and viewport sizes: Playwright pads rather than upscales frames.
    await page.screencast.start({ path: run.video, size: viewport, fps: 30 });
    recording = true;
    report.video = `${run.id}.webm`;
    report.status = 'recording';
    start = performance.now();
    for (const scene of scenes) {
      await runScene(scene, { page, content, capture }, report, start, narration[scene.name]);
    }
    report.durationSeconds = (performance.now() - start) / 1000;
    report.status = 'complete';
  } catch (error) {
    failure = error;
    report.status = 'failed';
    report.error = errorMessage(error);
    if (start !== undefined) report.durationSeconds = (performance.now() - start) / 1000;
    // Only capture the app after recording has begun; never save login credentials.
    if (recording) {
      await page.screenshot({ path: resolve(run.directory, 'failure.png') }).catch(() => {});
    }
  } finally {
    try {
      if (recording) await page.screencast.stop();
    } catch (error) {
      report.status = 'failed';
      report.videoError = errorMessage(error);
      failure ??= error;
    }
    await browser?.close().catch(() => {});
    if (report.scenes.some((scene) => scene.readySeconds !== undefined)) {
      report.subtitles = `${run.id}.srt`;
      await writeFile(resolve(run.directory, report.subtitles), subtitles(report.scenes));
    }
    await writeFile(resolve(run.directory, 'run.json'), `${JSON.stringify(report, null, 2)}\n`);
    console.log(`Output: ${run.directory}`);
  }
  if (failure) throw failure;
  console.log(`Saved ${report.durationSeconds.toFixed(2)}s demo: ${run.video}`);
}

main().catch((error) => {
  console.error(`Demo recording failed: ${errorMessage(error)}`);
  process.exitCode = 1;
});
