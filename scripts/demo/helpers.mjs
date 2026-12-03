import { randomUUID } from 'node:crypto';
import { access, mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

export const pause = (milliseconds) => delay(Math.max(0, milliseconds));

export function errorMessage(error) {
  let message = error instanceof Error ? error.message : String(error);
  for (const secret of [process.env.DEMO_EMAIL, process.env.DEMO_PASSWORD]) {
    if (secret) message = message.replaceAll(secret, '[redacted]');
  }
  return message;
}

export async function loadContent(path, root) {
  const content = JSON.parse(await readFile(path, 'utf8'));
  for (const key of ['recipeName', 'versionName', 'versionSummary', 'logNote']) {
    if (typeof content[key] !== 'string' || !content[key].trim()) {
      throw new Error(`Demo content needs a nonempty ${key}.`);
    }
  }
  if (content.mealPhoto !== null && typeof content.mealPhoto !== 'string') {
    throw new Error('mealPhoto must be a local image path or null.');
  }
  for (const key of ['ingredient', 'amount', 'versionName', 'summary']) {
    if (typeof content.edit?.[key] !== 'string' || !content.edit[key].trim()) {
      throw new Error(`Demo content needs a nonempty edit.${key}.`);
    }
  }
  if (!Number.isFinite(Number(content.edit.amount)) || Number(content.edit.amount) < 0) {
    throw new Error('edit.amount must be a nonnegative number expressed as a string.');
  }
  if (content.edit.versionName === content.versionName) {
    throw new Error('Give the new edit a distinct version name.');
  }
  if (content.mealPhoto) {
    content.mealPhoto = resolve(root, content.mealPhoto);
    await access(content.mealPhoto);
  }
  return content;
}

export async function createRun(outputRoot, label) {
  const name = label
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .toLowerCase();
  if (!name) throw new Error('--name must contain at least one letter or number.');
  const startedAt = new Date().toISOString();
  const id = `${startedAt.replace(/[:.]/g, '-')}__${name}__${randomUUID().slice(0, 8)}`;
  await mkdir(outputRoot, { recursive: true });
  const directory = resolve(outputRoot, id);
  // No recursive mkdir here: a run must never reuse an existing directory.
  await mkdir(directory);
  return { id, startedAt, directory, video: resolve(directory, `${id}.webm`) };
}

export async function goTab(page, name) {
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name, exact: true })
    .click();
  const pathname = name === 'Home' ? '/home' : '/discover';
  await page.waitForURL((url) => url.pathname === pathname);
}

export async function back(page) {
  const previous = page.url();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.waitForURL((url) => url.href !== previous);
}

export function recipeResult(page, content) {
  return page.getByRole('button').filter({
    has: page.getByRole('heading', { name: content.recipeName, exact: true }),
  });
}

export function feedPost(page, content, own = false) {
  let post = page.getByRole('article').filter({
    has: page.getByRole('heading', { name: content.recipeName, exact: true }),
  });
  if (own) post = post.filter({ hasText: content.logNote });
  return post.first();
}

export function versionRow(page, content) {
  return page.getByRole('listitem').filter({
    has: page.getByText(content.versionName, { exact: true }),
  });
}

export async function ingredientRow(page, name) {
  const inputs = page.getByRole('textbox', { name: /^Ingredient \d+$/ });
  for (let index = 0; index < (await inputs.count()); index++) {
    const input = inputs.nth(index);
    if ((await input.inputValue()).toLowerCase() === name.toLowerCase()) return input.locator('..');
  }
  throw new Error(`The recipe editor has no ingredient named "${name}".`);
}

/** Scroll the app's inner pane, keeping its header in view. */
export async function focus(page, locator, duration = 450, offset = 16) {
  await locator.waitFor({ state: 'visible' });
  await locator.evaluate(
    async (element, { milliseconds, offset }) => {
      const pane = document.getElementById('page-content');
      if (!pane) throw new Error('Demo could not find the app content pane.');
      const from = pane.scrollTop;
      const target = Math.max(
        0,
        Math.min(
          pane.scrollHeight - pane.clientHeight,
          from + element.getBoundingClientRect().top - pane.getBoundingClientRect().top - offset,
        ),
      );
      if (!milliseconds) {
        pane.scrollTop = target;
        return;
      }
      const start = performance.now();
      await new Promise((done) => {
        const frame = (now) => {
          const progress = Math.min(1, (now - start) / milliseconds);
          pane.scrollTop = from + (target - from) * (1 - (1 - progress) ** 3);
          if (progress < 1) requestAnimationFrame(frame);
          else done();
        };
        requestAnimationFrame(frame);
      });
    },
    { milliseconds: duration, offset },
  );
  await readyImages(page);
}

export async function readyImages(page) {
  await page.waitForFunction(() => {
    const pane = document.getElementById('page-content');
    if (!pane) return false;
    const bounds = pane.getBoundingClientRect();
    return [...pane.querySelectorAll('img')].every((image) => {
      const rect = image.getBoundingClientRect();
      return (
        rect.bottom <= bounds.top || rect.top >= bounds.bottom || (image.complete && image.naturalWidth > 0)
      );
    });
  });
}

export async function openPersonalRecipe(page) {
  const open = page.getByRole('button', { name: 'Open my recipe', exact: true });
  const save = page.getByRole('button', { name: 'Save to my recipes', exact: true });
  await open.or(save).waitFor();
  if (await open.isVisible()) await open.click();
  else {
    await save.click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Save my copy', exact: true }).click();
    await dialog.getByRole('button', { name: 'Open my recipe', exact: true }).click();
  }
  await page.getByRole('heading', { name: 'My recipe', exact: true }).waitFor();
}
