import { Composition, registerRoot } from 'remotion';
import { DemoVideo } from './DemoVideo';
import type { DemoProps } from './types';

const defaultProps: DemoProps = {
  take: {
    video: 'capture.webm',
    durationSeconds: 34,
    viewport: { width: 432, height: 936 },
    scenes: [],
    assets: [],
    events: [],
  },
  reducedMotion: false,
};

function Root() {
  return (
    <Composition
      id="RecipeBoxDemo"
      component={DemoVideo}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={1020}
      defaultProps={defaultProps}
      calculateMetadata={({ props }) => ({
        durationInFrames: Math.ceil(props.take.durationSeconds * 30),
      })}
    />
  );
}

registerRoot(Root);
