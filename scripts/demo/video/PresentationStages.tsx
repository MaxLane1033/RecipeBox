import { Img, OffthreadVideo, staticFile } from 'remotion';
import { asset, clamp, ease, event, GREEN, mix, pressScale, scene } from './motion';
import { FocusOutline, MacCursor, Screen, ScreenImage } from './Screen';
import type { Box, DemoProps } from './types';

type StageProps = DemoProps & { seconds: number };
const COLUMN_HEIGHT = 928;
const COLUMN_WIDTH = 540;
const COLUMN_TOP = 76;

export function DiscoverStage({ take, reducedMotion, seconds }: StageProps) {
  const screen = asset(take, 'discover-screen');
  const result = asset(take, 'discover-result');
  const entry = scene(take, 'discover');
  const ready = entry.readySeconds ?? entry.startSeconds;
  const click = event(take, 'discover-click');
  const box: Box = { x: 744, y: 72, width: take.viewport.width, height: take.viewport.height };
  const move = reducedMotion ? 1 : ease((seconds - ready - 0.2) / 0.8);
  const hitX = box.x + result.box.x + result.box.width * 0.6;
  const hitY = box.y + result.box.y + result.box.height * 0.5;
  const pressed = seconds >= click && seconds < click + 0.12;
  const pulse = clamp((seconds - click) / 0.45);
  const pointerOpacity = clamp((seconds - entry.startSeconds) / 0.15);
  const transition = clamp((seconds - entry.startSeconds) / 0.28);
  return (
    <>
      <Screen box={box} style={{ borderRadius: 22 }}>
        <ScreenImage asset={asset(take, 'home-end-screen')} />
        <div style={{ position: 'absolute', inset: 0, opacity: transition }}>
          <ScreenImage asset={screen} />
          <div
            style={{
              position: 'absolute',
              left: result.box.x,
              top: result.box.y,
              width: result.box.width,
              height: result.box.height,
              backgroundColor: '#f0f2eb',
            }}
          />
          <Img
            src={staticFile(result.file)}
            style={{
              position: 'absolute',
              left: result.box.x,
              top: result.box.y,
              width: result.box.width,
              height: result.box.height,
              transform: `scale(${reducedMotion ? 1 : pressScale(seconds - click)})`,
              transformOrigin: 'center',
            }}
          />
        </div>
      </Screen>
      {seconds >= click && pulse < 1 && (
        <div
          style={{
            position: 'absolute',
            left: hitX - 26,
            top: hitY - 26,
            width: 52,
            height: 52,
            borderRadius: '50%',
            border: `3px solid ${GREEN}`,
            opacity: 1 - pulse,
            transform: `scale(${reducedMotion ? 1 : mix(0.25, 1, pulse)})`,
          }}
        />
      )}
      <MacCursor
        x={mix(box.x + box.width + 90, hitX, move)}
        y={mix(box.y + 680, hitY, move)}
        pressed={pressed}
        opacity={pointerOpacity * transition}
      />
    </>
  );
}

export function RecipeColumns({ take, reducedMotion, seconds }: StageProps) {
  const detail = scene(take, 'recipe');
  const editing = scene(take, 'edit');
  const versions = scene(take, 'versions');
  const editReady = editing.readySeconds ?? editing.startSeconds;
  const versionReady = versions.readySeconds ?? versions.startSeconds;
  const firstMove = reducedMotion ? 1 : ease((seconds - detail.startSeconds) / 0.55);
  const change = event(take, 'ingredient-change');
  const changed = clamp((seconds - change) / 0.16);
  const column = (x: number): Box => ({ x, y: COLUMN_TOP, width: COLUMN_WIDTH, height: COLUMN_HEIGHT });
  const reveal = (time: number) => ({
    opacity: clamp((seconds - time) / 0.22),
    transform: `translateY(${reducedMotion ? 0 : mix(20, 0, ease((seconds - time) / 0.4))}px)`,
  });
  const scale = COLUMN_WIDTH / take.viewport.width;
  const scrollStart = event(take, 'detail-scroll-start');
  const scrollEnd = event(take, 'detail-scroll-end');
  const detailLive =
    !reducedMotion && seconds >= (detail.readySeconds ?? detail.startSeconds) && seconds < scrollEnd;
  return (
    <>
      <Screen
        box={{
          ...column(mix(744, 100, firstMove)),
          width: mix(take.viewport.width, COLUMN_WIDTH, firstMove),
        }}
      >
        {detailLive ? (
          <OffthreadVideo src={staticFile(take.video)} muted style={{ width: '100%', display: 'block' }} />
        ) : (
          <ScreenImage asset={asset(take, 'detail-screen')} />
        )}
        {!detailLive && (
          <ScreenImage
            asset={asset(take, 'detail-screen-end')}
            opacity={reducedMotion ? clamp((seconds - scrollStart) / 0.25) : Number(seconds >= scrollEnd)}
          />
        )}
      </Screen>
      {seconds >= editReady && (
        <Screen box={column(690)} style={reveal(editReady)}>
          <ScreenImage asset={asset(take, 'edit-screen-before')} />
          <ScreenImage asset={asset(take, 'edit-screen-after')} opacity={changed} />
          <FocusOutline
            box={asset(take, 'edit-after').box}
            scale={scale}
            opacity={0.8 * clamp((seconds - editReady) / 0.3)}
          />
        </Screen>
      )}
      {seconds >= versionReady && (
        <Screen box={column(1280)} style={reveal(versionReady)}>
          <ScreenImage asset={asset(take, 'versions-screen')} />
          <FocusOutline
            box={asset(take, 'version-new').box}
            scale={scale}
            opacity={clamp((seconds - versionReady - 0.25) / 0.3)}
          />
        </Screen>
      )}
    </>
  );
}

export function LogAndFeed({ take, reducedMotion, seconds }: StageProps) {
  const log = scene(take, 'log');
  const feed = scene(take, 'feed');
  const logReady = log.readySeconds ?? log.startSeconds;
  const feedReady = feed.readySeconds ?? feed.startSeconds;
  const noteEnd = event(take, 'note-input-end');
  const revealStart = event(take, 'share-reveal-start');
  const shareReady = event(take, 'share-ready');
  const click = event(take, 'post-click');
  const typing = seconds >= logReady && seconds < noteEnd;
  const revealing = !reducedMotion && seconds >= revealStart && seconds < shareReady;
  const baseScale = COLUMN_WIDTH / take.viewport.width;
  const note = asset(take, 'log-note');
  const noteHeight = Math.min(COLUMN_HEIGHT, (note.box.y + note.box.height + 14) * baseScale);
  const reveal = reducedMotion ? Number(seconds >= revealStart) : ease((seconds - revealStart) / 0.6);
  // Fit the complete portrait form for the submit beat, including its actual button.
  const scale = mix(baseScale, COLUMN_HEIGHT / take.viewport.height, reveal);
  const leftWidth = take.viewport.width * scale;
  const leftHeight = mix(noteHeight, COLUMN_HEIGHT, reveal);
  const left: Box = {
    x: 570 - leftWidth / 2,
    y: (1080 - leftHeight) / 2,
    width: leftWidth,
    height: leftHeight,
  };
  const right: Box = { x: 1080, y: COLUMN_TOP, width: COLUMN_WIDTH, height: COLUMN_HEIGHT };
  const pane = asset(take, 'feed-before-body');
  const post = asset(take, 'feed-post');
  const insertTime = seconds - Math.max(click + 0.16, feedReady);
  const insert = insertTime < 0 ? 0 : reducedMotion ? 1 : ease(insertTime / 0.85);
  const settle = clamp((insertTime - 1.05) / 0.2);
  const shift = (post.box.height + 8) * baseScale;
  const button = asset(take, 'log-submit-button');
  const hitX = left.x + (button.box.x + button.box.width * 0.65) * scale;
  const hitY = left.y + (button.box.y + button.box.height * 0.5) * scale;
  const moveStart = Math.max(shareReady, feed.startSeconds);
  const move = reducedMotion ? 1 : ease((seconds - moveStart) / Math.max(0.1, click - moveStart - 0.12));
  const cursorOpacity = clamp((seconds - moveStart) / 0.15) * (1 - clamp((seconds - click - 0.4) / 0.25));
  const pulse = clamp((seconds - click) / 0.45);
  return (
    <>
      <Screen box={left}>
        {typing || revealing ? (
          <OffthreadVideo
            src={staticFile(take.video)}
            muted
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: take.viewport.height * scale,
            }}
          />
        ) : (
          <ScreenImage
            asset={asset(
              take,
              seconds >= shareReady
                ? 'log-submit-screen'
                : seconds < logReady
                  ? 'log-screen-empty'
                  : 'log-screen',
            )}
          />
        )}
        <FocusOutline
          box={note.box}
          scale={scale}
          opacity={clamp((seconds - log.startSeconds) / 0.3) * (1 - clamp((seconds - revealStart) / 0.15))}
        />
        {seconds >= shareReady && (
          <FocusOutline box={button.box} scale={scale} opacity={0.6 * clamp((seconds - shareReady) / 0.2)} />
        )}
      </Screen>
      <Screen box={right}>
        <ScreenImage asset={asset(take, 'feed-before-screen')} />
        <div
          style={{
            position: 'absolute',
            left: pane.box.x * baseScale,
            top: pane.box.y * baseScale,
            width: pane.box.width * baseScale,
            height: pane.box.height * baseScale,
            overflow: 'hidden',
            backgroundColor: '#f0f2eb',
          }}
        >
          <Img
            src={staticFile(pane.file)}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              transform: `translateY(${shift * insert}px)`,
            }}
          />
          <Img
            src={staticFile(post.file)}
            style={{
              position: 'absolute',
              left: (post.box.x - pane.box.x) * baseScale,
              top: (post.box.y - pane.box.y) * baseScale,
              width: post.box.width * baseScale,
              height: post.box.height * baseScale,
              transform: `translateY(${shift * (insert - 1)}px)`,
              opacity: reducedMotion ? clamp(insertTime / 0.25) : 1,
            }}
          />
        </div>
        <ScreenImage asset={asset(take, 'feed-after-screen')} opacity={settle} />
      </Screen>
      {seconds >= click && pulse < 1 && (
        <div
          style={{
            position: 'absolute',
            left: hitX - 26,
            top: hitY - 26,
            width: 52,
            height: 52,
            borderRadius: '50%',
            border: `3px solid ${GREEN}`,
            opacity: 1 - pulse,
            transform: `scale(${reducedMotion ? 1 : mix(0.25, 1, pulse)})`,
          }}
        />
      )}
      <MacCursor
        x={mix(left.x + left.width + 65, hitX, move)}
        y={mix(hitY + 100, hitY, move)}
        pressed={seconds >= click && seconds < click + 0.12}
        opacity={cursorOpacity}
      />
    </>
  );
}
