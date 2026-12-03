import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { errorMessage } from './helpers.mjs';
import { findTake, stageTake, validateTake } from './render-input.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));

export async function main() {
  const { values } = parseArgs({
    options: {
      run: { type: 'string', default: 'latest' },
      captures: { type: 'string', default: 'artifacts/demos' },
      concurrency: { type: 'string', default: '2' },
      scale: { type: 'string', default: '1' },
      still: { type: 'string' },
      'reduced-motion': { type: 'boolean', default: false },
      plan: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) {
    console.log(`Usage: pnpm demo:render [options]
  --run FOLDER       Capture directory, or latest completed capture (default: latest)
  --captures FOLDER  Where to find latest captures (default: artifacts/demos)
  --still SECONDS    Render one PNG preview instead of an MP4
  --scale NUMBER     Render scale, from 0.25 to 1 (default: 1 = 1920×1080)
  --concurrency N    Parallel rendering workers, from 1 to 8 (default: 2)
  --reduced-motion   Use stationary details and gentle fades
  --plan             Validate the take and print its scene timings without rendering

Output is saved in a unique renders/ subdirectory inside the selected capture.
No servers or credentials are needed; rendering uses the captured assets only.`);
    return;
  }
  const scale = Number(values.scale);
  const concurrency = Number(values.concurrency);
  if (!Number.isFinite(scale) || scale < 0.25 || scale > 1)
    throw new Error('--scale must be between 0.25 and 1.');
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8) {
    throw new Error('--concurrency must be an integer from 1 to 8.');
  }
  const take = await findTake(root, values.run, resolve(root, values.captures));
  await validateTake(take);
  const still = values.still === undefined ? undefined : Number(values.still);
  if (still !== undefined && (!Number.isFinite(still) || still < 0 || still >= take.report.durationSeconds)) {
    throw new Error('--still must be a time within the recording, expressed in seconds.');
  }
  console.log(`Capture: ${take.directory}`);
  if (values.plan) {
    console.log(`Output: ${Math.round(1920 * scale)}×${Math.round(1080 * scale)} · 30 fps · no added text`);
    for (const scene of take.report.scenes) {
      console.log(`${scene.startSeconds.toFixed(2)}s | ${scene.name} | ${scene.durationSeconds.toFixed(2)}s`);
    }
    console.log(
      `Assets: ${take.report.assets.length} · duration: ${take.report.durationSeconds.toFixed(2)}s`,
    );
    return;
  }
  const [{ bundle }, renderer] = await Promise.all([
    import('@remotion/bundler'),
    import('@remotion/renderer'),
  ]);
  // Reuse the Chromium already installed for recording. This avoids a second browser download.
  const { chromium } = await import('playwright');
  const browserExecutable = process.env.REMOTION_BROWSER_EXECUTABLE || chromium.executablePath();
  // This 2D composition does not need GPU layers. Use CPU compositing together
  // with the lossless screenshot capture path below.
  const chromiumOptions = {
    flags: {
      'disable-gpu': true,
      'disable-gpu-compositing': true,
      'disable-gpu-rasterization': true,
    },
  };
  // Capture complete, lossless screenshots before encoding. Avoid the raw
  // shared-memory/parallel capture path that produced isolated black tiles.
  const frameCapture = {
    imageFormat: 'png',
    disableSharedMemoryCapture: true,
    disallowParallelEncoding: true,
  };
  const temporary = await mkdtemp(resolve(tmpdir(), 'recipebox-render-'));
  const renderId = `${new Date().toISOString().replace(/[:.]/g, '-')}__${randomUUID().slice(0, 8)}`;
  const outputDirectory = resolve(take.directory, 'renders', renderId);
  await mkdir(outputDirectory, { recursive: true });
  const basename = `${take.report.id}__presentation__${renderId}`;
  const outputLocation = resolve(outputDirectory, `${basename}.${still === undefined ? 'mp4' : 'png'}`);
  const receipt = {
    source: take.report.id,
    startedAt: new Date().toISOString(),
    status: 'preparing',
    reducedMotion: values['reduced-motion'],
    scale,
    chromiumOptions,
    frameCapture,
    stillSeconds: still ?? null,
    output: outputLocation,
  };
  try {
    const props = {
      take: await stageTake(take, resolve(temporary, 'public')),
      reducedMotion: values['reduced-motion'],
    };
    await copyFile(
      resolve(root, 'scripts/demo/video/assets/slide-background.png'),
      resolve(temporary, 'public/slide-background.png'),
    );
    await copyFile(
      resolve(root, 'scripts/demo/video/assets/macos-arrow.svg'),
      resolve(temporary, 'public/macos-arrow.svg'),
    );
    console.log('Bundling the landscape composition…');
    const serveUrl = await bundle({
      entryPoint: resolve(root, 'scripts/demo/video/index.tsx'),
      publicDir: resolve(temporary, 'public'),
      outDir: resolve(temporary, 'bundle'),
      rootDir: root,
    });
    const composition = await renderer.selectComposition({
      serveUrl,
      id: 'RecipeBoxDemo',
      inputProps: props,
      browserExecutable,
      chromiumOptions,
    });
    receipt.status = 'rendering';
    if (still !== undefined) {
      await renderer.renderStill({
        serveUrl,
        composition,
        inputProps: props,
        browserExecutable,
        chromiumOptions,
        output: outputLocation,
        frame: Math.floor(still * composition.fps),
        imageFormat: 'png',
        scale,
      });
    } else {
      let reported = -1;
      await renderer.renderMedia({
        ...frameCapture,
        serveUrl,
        composition,
        inputProps: props,
        browserExecutable,
        chromiumOptions,
        outputLocation,
        codec: 'h264',
        crf: 18,
        pixelFormat: 'yuv420p',
        concurrency,
        scale,
        onProgress: ({ progress }) => {
          const percent = Math.floor(progress * 10) * 10;
          if (percent > reported) {
            reported = percent;
            console.log(`Rendering ${percent}%`);
          }
        },
      });
    }
    receipt.status = 'complete';
    console.log(`Saved: ${outputLocation}`);
  } catch (error) {
    receipt.status = 'failed';
    receipt.error = errorMessage(error);
    throw error;
  } finally {
    await writeFile(resolve(outputDirectory, 'render.json'), `${JSON.stringify(receipt, null, 2)}\n`);
    await rm(temporary, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(`Demo rendering failed: ${errorMessage(error)}`);
  process.exitCode = 1;
});
