import { AbsoluteFill, Img, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import background from './assets/background.json';
import { asset, clamp, ease, GREEN, mix, SHADOW, scene } from './motion';
import { DiscoverStage, LogAndFeed, RecipeColumns } from './PresentationStages';
import type { Asset, Box, DemoProps } from './types';

type CardProps = {
  asset: Asset;
  screen: Box;
  x: number;
  y: number;
  width: number;
  time: number;
  duration: number;
  delay?: number;
  reduced: boolean;
  selected?: boolean;
};

/** A real captured component travels out of the app into the landscape margin. */
function DetailCard({
  asset,
  screen,
  x,
  y,
  width,
  time,
  duration,
  delay = 0,
  reduced,
  selected = false,
}: CardProps) {
  if (time < delay || time >= duration) return null;
  const progress = ease((time - delay) / 0.65);
  const opacity = clamp((time - delay) / 0.2) * clamp((duration - time) / 0.22);
  const displayWidth = Math.min(width, (700 * asset.box.width) / asset.box.height);
  const height = (displayWidth * asset.box.height) / asset.box.width;
  const left = reduced ? x : mix(screen.x + asset.box.x, x, progress);
  const top = reduced ? y : mix(screen.y + asset.box.y, y, progress);
  const scale = reduced ? 1 : mix(asset.box.width / displayWidth, 1, progress);
  return (
    <div
      style={{
        position: 'absolute',
        left,
        top,
        width: displayWidth,
        height,
        opacity,
        transform: `scale(${scale})`,
        transformOrigin: 'top left',
        borderRadius: 12,
        overflow: 'hidden',
        background: '#ffffff',
        boxShadow: SHADOW,
        outline: selected ? `3px solid ${GREEN}` : undefined,
        outlineOffset: selected ? 5 : undefined,
      }}
    >
      <Img src={staticFile(asset.file)} style={{ display: 'block', width: '100%', height: '100%' }} />
    </div>
  );
}

export function DemoVideo({ take, reducedMotion }: DemoProps) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const seconds = frame / fps;
  const screen: Box = {
    x: (width - take.viewport.width) / 2,
    y: (height - take.viewport.height) / 2,
    width: take.viewport.width,
    height: take.viewport.height,
  };
  const discover = take.scenes.length ? scene(take, 'discover') : undefined;
  const recipe = take.scenes.length ? scene(take, 'recipe') : undefined;
  const log = take.scenes.length ? scene(take, 'log') : undefined;
  const stage =
    !discover || seconds < discover.startSeconds
      ? 'home'
      : recipe && seconds < recipe.startSeconds
        ? 'discover'
        : log && seconds < log.startSeconds
          ? 'recipe'
          : 'log';
  const home = take.scenes.length ? scene(take, 'home') : undefined;
  const homeTime = seconds - (home?.readySeconds ?? 0);
  const props = { take, reducedMotion, seconds };
  const homeEnd = home ? asset(take, 'home-end-screen') : undefined;
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <Img
        src={staticFile(background.file)}
        style={{
          position: 'absolute',
          left: `${(background.placement.x / background.slide.width) * 100}%`,
          top: `${(background.placement.y / background.slide.height) * 100}%`,
          width: `${(background.placement.width / background.slide.width) * 100}%`,
          height: `${(background.placement.height / background.slide.height) * 100}%`,
        }}
      />
      {take.scenes.length > 0 && stage === 'home' && (
        <>
          <div
            style={{
              position: 'absolute',
              left: screen.x,
              top: screen.y,
              width: screen.width,
              height: screen.height,
              borderRadius: 22,
              overflow: 'hidden',
              boxShadow: SHADOW,
            }}
          >
            {homeEnd && seconds >= (homeEnd.capturedAtSeconds ?? 0) ? (
              <Img src={staticFile(homeEnd.file)} style={{ width: '100%', height: '100%' }} />
            ) : (
              <OffthreadVideo
                src={staticFile(take.video)}
                muted
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            )}
          </div>
          <DetailCard
            asset={asset(take, 'home-post-1')}
            screen={screen}
            x={100}
            y={150}
            width={560}
            time={homeTime}
            duration={discover?.startSeconds ?? 8}
            delay={0.5}
            reduced={reducedMotion}
          />
          <DetailCard
            asset={asset(take, 'home-post-2')}
            screen={screen}
            x={1260}
            y={230}
            width={560}
            time={homeTime}
            duration={discover?.startSeconds ?? 8}
            delay={3.1}
            reduced={reducedMotion}
          />
        </>
      )}
      {stage === 'discover' && <DiscoverStage {...props} />}
      {stage === 'recipe' && <RecipeColumns {...props} />}
      {stage === 'log' && <LogAndFeed {...props} />}
    </AbsoluteFill>
  );
}
