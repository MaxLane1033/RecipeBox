import {
  back,
  feedPost,
  focus,
  goTab,
  ingredientRow,
  openPersonalRecipe,
  pause,
  readyImages,
  recipeResult,
  versionRow,
} from './helpers.mjs';

const screen = (page) => page.locator('.phone');
const top = (page) =>
  page.locator('#page-content').evaluate((element) => {
    element.scrollTop = 0;
  });

/** Collect stable screen states so navigation never has to appear in the film. */
export async function prepareDemo({ page, content, capture }) {
  const posts = page.getByRole('article');
  await posts.first().waitFor();
  if ((await posts.count()) < 2) throw new Error('Home needs at least two posts for the opening.');
  await top(page);
  await readyImages(page);
  await capture('feed-before-screen', screen(page), 'feed', false);
  await capture('feed-before-body', page.locator('#page-content'), 'feed', false);
  await capture('home-post-1', posts.nth(0), 'home');
  await capture('home-post-2', posts.nth(1), 'home');

  await goTab(page, 'Discover');
  await page.getByRole('searchbox', { name: 'Search recipes', exact: true }).fill('');
  await recipeResult(page, content).scrollIntoViewIfNeeded();
  await readyImages(page);
  await capture('discover-screen', screen(page), 'discover', false);
  await capture('discover-result', recipeResult(page, content), 'discover', false);
  await recipeResult(page, content).click();
  await page.getByRole('heading', { name: content.recipeName, exact: true }).waitFor();
  await readyImages(page);
  await capture('detail-screen', screen(page), 'recipe', false);
  await openPersonalRecipe(page);
  await page.getByRole('button', { name: 'Versions', exact: true }).click();
  await page.getByRole('heading', { name: 'Versions', exact: true }).waitFor();
  await versionRow(page, content).getByText(content.versionSummary, { exact: true }).waitFor();
  await back(page);

  await page.getByRole('button', { name: 'Edit recipe', exact: true }).click();
  await page.getByRole('heading', { name: 'Edit recipe', exact: true }).waitFor();
  const row = await ingredientRow(page, content.edit.ingredient);
  const amount = row.getByRole('textbox', { name: /^Amount for ingredient/ });
  if ((await amount.inputValue()) === content.edit.amount) {
    throw new Error('edit.amount already matches the recipe. Choose a visible ingredient adjustment.');
  }
  await row.scrollIntoViewIfNeeded();
  await capture('edit-screen-before', screen(page), 'edit', false);
  await capture('edit-before', row, 'edit', false);
  await back(page); // Personal recipe, without saving during preparation
  await back(page); // Source recipe
  await back(page); // Discover
  await goTab(page, 'Home');
  await focus(page, posts.nth(0), 0);
  await page.evaluate(() => document.fonts.ready);
}

export async function showHome({ page, ready, capture }) {
  await ready();
  await pause(1700);
  await focus(page, page.getByRole('article').nth(1), 1200);
  await capture('home-end-screen', screen(page), 'home', false);
}

export async function showDiscover({ page, content, ready, mark, targetSeconds }) {
  await goTab(page, 'Discover');
  await page.getByRole('searchbox', { name: 'Search recipes', exact: true }).fill('');
  const result = recipeResult(page, content);
  await result.scrollIntoViewIfNeeded();
  await readyImages(page);
  await ready();
  await pause(Math.max(0, targetSeconds * 1000 - 1200));
  mark('discover-click');
  await result.click();
}

export async function showRecipe({ page, content, ready, capture, mark }) {
  await page.getByRole('heading', { name: content.recipeName, exact: true }).waitFor();
  await ready();
  await pause(500);
  mark('detail-scroll-start');
  // Keep ingredients above the method so both are readable after one gentle scroll.
  await focus(page, page.getByRole('heading', { name: 'Method', exact: true }), 1200, 300);
  mark('detail-scroll-end');
  await capture('detail-screen-end', screen(page), 'recipe', false);
  // The renderer freezes the scrolled source while the personal copy opens.
  await openPersonalRecipe(page);
}

export async function editRecipe({ page, content, ready, capture, mark }) {
  await page.getByRole('button', { name: 'Edit recipe', exact: true }).click();
  await page.getByRole('heading', { name: 'Edit recipe', exact: true }).waitFor();
  const row = await ingredientRow(page, content.edit.ingredient);
  await row.scrollIntoViewIfNeeded();
  await ready();
  await pause(1200);
  await row.getByRole('textbox', { name: /^Amount for ingredient/ }).fill(content.edit.amount);
  mark('ingredient-change');
  await capture('edit-screen-after', screen(page), 'edit', false);
  await capture('edit-after', row, 'edit', false);
  await page.getByRole('button', { name: /^Version details/ }).click();
  await page.getByRole('textbox', { name: 'Version name', exact: true }).fill(content.edit.versionName);
  await page.getByRole('textbox', { name: 'Change summary', exact: true }).fill(content.edit.summary);
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await page.getByRole('heading', { name: 'My recipe', exact: true }).waitFor();
  await page.getByText(content.edit.versionName, { exact: true }).waitFor();
}

export async function showVersions({ page, content, ready, capture }) {
  await page.getByRole('button', { name: 'Versions', exact: true }).click();
  await page.getByRole('heading', { name: 'Versions', exact: true }).waitFor();
  const row = versionRow(page, { versionName: content.edit.versionName });
  await row.getByText(content.edit.summary, { exact: true }).waitFor();
  await top(page);
  await capture('versions-screen', screen(page), 'versions', false);
  await capture('version-new', row, 'versions', false);
  await ready();
}

export async function logAttempt({ page, content, ready, capture, mark }) {
  await back(page);
  await page.getByRole('button', { name: 'Log an attempt', exact: true }).click();
  await page.getByRole('heading', { name: 'Log a meal', exact: true }).waitFor();
  const version = page.getByRole('combobox', { name: 'Version', exact: true });
  if (!(await version.textContent())?.includes(content.edit.versionName)) {
    throw new Error('The cooking log did not select the newly saved recipe version.');
  }
  if (content.mealPhoto) {
    await page.getByLabel('Add a meal photo', { exact: true }).setInputFiles(content.mealPhoto);
    await page.getByRole('img', { name: 'Your meal', exact: true }).waitFor();
  }
  // Prepare these fixed sample stats before the visible note-entry portion.
  for (const name of ['Time taken', 'Difficulty score']) {
    await page.getByRole('button', { name, exact: false }).evaluate((button) => button.click());
  }
  const note = page.getByRole('textbox', { name: 'Your note', exact: false });
  await focus(page, note.locator('..'), 0, 220);
  await capture('log-screen-empty', screen(page), 'log', false);
  await capture('log-note', note, 'log', false);
  await ready();
  mark('note-input-start');
  // Bound typing duration even when a longer real reflection is supplied.
  await note.pressSequentially(content.logNote, { delay: Math.min(22, 1800 / content.logNote.length) });
  mark('note-input-end');
  await capture('log-screen', screen(page), 'log', false);
  await pause(1700);
  mark('share-reveal-start');
  const submit = page.getByRole('button', { name: 'Post attempt', exact: true });
  await focus(page, submit, 600, 600);
  await capture('log-submit-screen', screen(page), 'log', false);
  await capture('log-submit-button', submit, 'log', false);
  mark('share-ready');
}

export async function postToFeed({ page, content, ready, capture, mark }) {
  // Give the presentation pointer time to arrive before the genuine UI click.
  await pause(850);
  mark('post-click');
  await page.getByRole('button', { name: 'Post attempt', exact: true }).click();
  await page.waitForURL((url) => url.pathname === '/home');
  const post = feedPost(page, content, true);
  await top(page);
  await post.waitFor();
  await readyImages(page);
  await capture('feed-post', post, 'feed', false);
  await capture('feed-after-screen', screen(page), 'feed', false);
  await ready();
}

export const scenes = [
  { name: 'home', seconds: 8, run: showHome, message: 'Find inspiration in two cooking posts.' },
  {
    name: 'discover',
    seconds: 6,
    holdMilliseconds: 500,
    run: showDiscover,
    message: 'Choose from the populated recommendation list.',
  },
  {
    name: 'recipe',
    seconds: 2.5,
    holdMilliseconds: 500,
    run: showRecipe,
    message: 'Scroll the recipe detail in the first column.',
  },
  {
    name: 'edit',
    seconds: 2.5,
    holdMilliseconds: 500,
    run: editRecipe,
    message: 'Reveal the edit and show its ingredient change.',
  },
  {
    name: 'versions',
    seconds: 3,
    run: showVersions,
    message: 'Reveal the saved version in the third column.',
  },
  { name: 'log', seconds: 6.5, run: logAttempt, message: 'Enter the real note beside the existing feed.' },
  {
    name: 'feed',
    seconds: 5.5,
    run: postToFeed,
    message: 'Insert the new post while existing posts move down.',
  },
];
