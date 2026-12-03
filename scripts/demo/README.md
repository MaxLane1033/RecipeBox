# Scripted product demo

The pipeline has two commands: Playwright captures the real app and component
images; Remotion composes those assets into a silent 16:9 MP4. No captions, titles,
or other text are added to either video. The app’s own UI text stays visible.

The landscape background is the original cream paper image extracted from slide
13 (Product Demo) of Little Chef.pptx, found in Downloads. Its slide placement is
preserved so a full-slide video matches the deck. The source asset and placement
metadata live in `video/assets/`. The PowerPoint file is not needed at render time.

## Run it

Install dependencies and Playwright’s Chromium once:

```sh
pnpm install
pnpm exec playwright install chromium
```

Start the API and web app separately using the repository’s normal setup. Create
a demo account through signup if needed. Add its credentials to the gitignored
root `.env.demo`:

```dotenv
DEMO_BASE_URL=http://localhost:8081
DEMO_EMAIL=your-demo-account@example.com
DEMO_PASSWORD=your-demo-account-password
```

Then run:

```sh
pnpm demo:record --plan
pnpm demo:record --name presentation-01
pnpm demo:render
```

The render command picks the latest completed capture from the new recorder.
It needs no running app or credentials. It reuses Playwright’s installed Chromium;
set `REMOTION_BROWSER_EXECUTABLE` if you need another compatible executable.
Rendering uses Chromium CPU compositing to avoid intermittent tiled-frame flashes
and captures lossless PNG frames before encoding the MP4. Shared-memory capture
and parallel encoding are disabled to avoid black texture tiles. Render settings
are saved in `render.json`; the temporary frame images are removed after rendering.
The revised layout requires a fresh schema-4 capture. Earlier recordings lack the
final Home frame, detail scroll, and visible submit-button interaction and cannot
be selected accidentally.

## Approved sequence

| Target | Stage                    | Presentation                                                                                                       |
| ------ | ------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| 0–8s   | Home                     | Existing footage and two post cards emerging left and right                                                        |
| 8–14s  | Discover                 | Short crossfade from held Home frame; populated list, original macOS arrow asset, click pulse and local card press |
| 14–22s | Detail / Edit / Versions | Brief detail scroll, then reveal the edit and saved version as the narration continues across the three columns    |
| 22–34s | Log / Feed               | Note entry, reveal the real Post attempt button, pointer click, then insert the new post into the right-hand feed  |

Each scene budget includes its interactions and a reading pause. The current
narration targets about 34 seconds; there is no fixed duration cap. The middle
stage lasts 8 seconds: Detail 2.5s, Edit 2.5s, and Versions 3s. Log runs from
22–28.5s, and sharing/post insertion runs from 28.5–34s.

The seven underlying capture steps use 8 / 6 / 2.5 / 2.5 / 3 / 6.5 / 5.5 second
budgets. The renderer groups them into four stages. Screen-state captures replace
navigation footage in Discover and after the detail scroll, so opening a personal
copy or saving an edit never causes a visible jump back to recipe detail. Home
holds its final captured frame under a 280 ms Discover crossfade; route changes
never reach that transition.

Discover keeps the unfiltered, populated list. The pointer’s click pulse and local
bounce follow the actual recorded click event. Reduced-motion mode keeps the
pointer and result stationary with a simple confirmation pulse.
The cursor artwork comes from daviddarnes/mac-cursors, pinned to a specific commit
in `video/assets/macos-arrow.json`. Original proportions and transparent padding
are preserved, with the cursor tip aligned to the captured button bounds.

Recipe detail uses an actual 1.2-second scroll to show ingredients and method,
then holds the final captured state while Edit and Versions appear. Their rounded
outlines have 12 presentation pixels of padding. Reduced-motion mode replaces the
scroll with a short fade between the initial and final captured states.

The Log view initially crops just below the photo/note and records actual note
entry. After a reading pause its crop opens and the panel eases back to fit the
full form and real Post attempt button. The pointer arrives, clicks that button, and then the feed
insertion follows the recorded post-click and feed-ready times. The feed header
stays fixed while existing content moves down and the new post enters. The left
panel holds the submitted form. There is no flying-post duplicate or added caption.

The animations are presentation effects, separate from the product’s behavior.
Only real captured UI components are used. Ingredient editing creates a genuine
session-only recipe snapshot; the log is checked to reference that new version.
Post attempt publishes through the existing app UI. No backend persistence or
product animations are added.

## Output and repeated takes

Every capture gets a sortable UTC timestamp, take label, and random suffix:

```text
artifacts/demos/<timestamp>__presentation-01__<id>/
  <capture-id>.webm
  <capture-id>.srt
  assets/
    home-post-1.png
    home-post-2.png
    home-end-screen.png
    discover-screen.png
    discover-result.png
    detail-screen.png
    detail-screen-end.png
    edit-screen-before.png
    edit-screen-after.png
    edit-before.png
    edit-after.png
    versions-screen.png
    version-new.png
    log-screen-empty.png
    log-screen.png
    log-note.png
    log-submit-screen.png
    log-submit-button.png
    feed-before-screen.png
    feed-before-body.png
    feed-after-screen.png
    feed-post.png
  run.json
  renders/<render-timestamp>__<render-id>/
    <capture-id>__presentation__<render-id>.mp4
    render.json
```

`run.json` contains actual scene timings, component bounds, image provenance
(component ID and capture time), and events. Component and screen-state screenshots use 2× device
resolution. Click, ingredient-change, note-entry, and post events synchronize the
animation with recorded actions. The clean video matches the 432×936 viewport at 30 fps, with no padded
capture area. The presentation is 1920×1080 at 30 fps. Narration is saved separately
in the SRT and manifest for rehearsal or later voiceover; it is never burned in.

Every render gets a new directory, so changes to animation do not overwrite prior
results. Temporary bundling files are cleaned up. Failed renders retain a receipt.
The default output tree is gitignored. No credentials or session files are saved.

## Render options

```sh
# Validate assets and inspect the recorded timings without rendering:
pnpm demo:render --plan

# Pick a particular capture directory:
pnpm demo:render --run artifacts/demos/<capture-directory>

# Faster 960×540 draft, or one PNG preview at 20 seconds:
pnpm demo:render --scale 0.5
pnpm demo:render --still 20

# Stationary callouts with gentle fades:
pnpm demo:render --reduced-motion
```

`--concurrency 1` lowers rendering memory use. `--captures FOLDER` changes where
latest captures are found. Run either command with `--help` for all flags.

## Adjust the data and narration

Edit `content.json` or pass `--content path/to/content.json` when recording.
`recipeName`, `versionName`, and `versionSummary` must match existing app content.
The `edit` object names the ingredient, its new displayed amount (for two servings),
the new version name, and its change summary. Use a genuinely different amount.

The draft uses Garlic butter pasta and its existing v4 Perfected snapshot, then
reduces butter from 2 tbsp to 1.5 tbsp and saves v5 Lighter butter. These are still
sample data until your real cooking evidence is supplied. The initial log note is
a placeholder. `mealPhoto` accepts a local image path under 10 MB or `null`; no
meal photo is invented. Keep personal images under `artifacts/demos/assets/`.
Changing the JSON does not import an entirely new dish into the app; new recipes
must also exist in its demo data.

Edit `narration.json` or pass `--narration FILE` to change the spoken script and SRT.
The seven keys must match the scene names. Preparation captures existing content
before recording; only the new edit, saved version, and published post are captured
during the story. Navigation uses app controls throughout to preserve session state.

## Implementation

- `record.mjs`: main capture orchestrator, authentication, timeline, manifest.
- `scenes.mjs`: seven child scene functions and their target timing.
- `capture.mjs`: component screenshots with source bounds and timestamps.
- `helpers.mjs`: browser and file utilities.
- `presentation.mjs`: clean portrait frame and optional subtitle sidecar.
- `render.mjs` / `render-input.mjs`: take validation, asset staging, rendering.
- `video/DemoVideo.tsx`: stage orchestration, deck background, unchanged Home.
- `video/PresentationStages.tsx`: Discover, three-column and two-column sequences.
- `video/Screen.tsx` / `video/motion.ts`: screen framing, cursor and motion utilities.
- `video/index.tsx`: Remotion entry point and composition metadata.

`pnpm typecheck:demo` checks the composition. No tests are created by this workflow.
The first fresh capture should be reviewed for real-data fit and live-app pacing.
