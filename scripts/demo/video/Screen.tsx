import type { CSSProperties, ReactNode } from 'react';
import { Img, staticFile } from 'remotion';
import { GREEN, SHADOW } from './motion';
import type { Asset, Box } from './types';

export function Screen({ box, children, style }: { box: Box; children: ReactNode; style?: CSSProperties }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: box.x,
        top: box.y,
        width: box.width,
        height: box.height,
        overflow: 'hidden',
        borderRadius: 16,
        boxShadow: SHADOW,
        backgroundColor: '#f0f2eb',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function ScreenImage({ asset, opacity = 1 }: { asset: Asset; opacity?: number }) {
  return (
    <Img
      src={staticFile(asset.file)}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: '100%',
        height: 'auto',
        display: 'block',
        opacity,
      }}
    />
  );
}

export function FocusOutline({
  box,
  scale = 1,
  opacity = 1,
  padding = 12,
}: {
  box: Box;
  scale?: number;
  opacity?: number;
  padding?: number;
}) {
  return (
    <div
      style={{
        position: 'absolute',
        left: Math.max(6, box.x * scale - padding),
        top: Math.max(6, box.y * scale - padding),
        width: box.width * scale + padding * 2,
        height: box.height * scale + padding * 2,
        boxSizing: 'border-box',
        border: `2px solid ${GREEN}`,
        borderRadius: 12,
        opacity,
        pointerEvents: 'none',
      }}
    />
  );
}

/** Large, text-free pointer. Its tip is aligned to the captured click target. */
export function MacCursor({
  x,
  y,
  pressed = false,
  opacity = 1,
}: {
  x: number;
  y: number;
  pressed?: boolean;
  opacity?: number;
}) {
  // Do not retain an invisible SVG/filter compositing layer after the click.
  if (opacity <= 0) return null;
  return (
    <Img
      aria-hidden="true"
      src={staticFile('macos-arrow.svg')}
      style={{
        position: 'absolute',
        // The original 32×32 SVG includes transparent padding. Align its actual tip.
        left: x - 30.033,
        top: y - 22.221,
        width: 96,
        height: 96,
        opacity,
        transform: `scale(${pressed ? 0.92 : 1})`,
        transformOrigin: '30.033px 22.221px',
        filter: 'drop-shadow(1px 2px 1px rgba(0,0,0,0.22))',
        pointerEvents: 'none',
      }}
    />
  );
}
