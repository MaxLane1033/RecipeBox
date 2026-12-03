/** Clean recording-only frame. Narration stays in the sidecar, never in the pixels. */
export async function preparePresentation(page) {
  await page.addStyleTag({
    content: `
      html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; }
      .recipebox-app.stage { padding: 0; min-height: 100dvh; }
      .recipebox-app .phone {
        width: 100vw; max-width: none; height: 100dvh; max-height: none;
        border-radius: 0; box-shadow: none;
      }
    `,
  });
}

export function subtitles(scenes) {
  const timestamp = (seconds) =>
    new Date(Math.round(seconds * 1000)).toISOString().slice(11, 23).replace('.', ',');
  return scenes
    .filter((scene) => scene.readySeconds !== undefined)
    .map(
      (scene, index) =>
        `${index + 1}\n${timestamp(scene.readySeconds)} --> ${timestamp(scene.startSeconds + scene.durationSeconds)}\n${scene.narration}\n`,
    )
    .join('\n');
}
