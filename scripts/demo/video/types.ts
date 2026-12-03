export type Box = { x: number; y: number; width: number; height: number };

export type Asset = {
  id: string;
  file: string;
  scene: string;
  box: Box;
  capturedAtSeconds: number | null;
};

export type Scene = {
  name: string;
  startSeconds: number;
  readySeconds?: number;
  durationSeconds: number;
  narration: string;
};

export type Take = {
  video: string;
  durationSeconds: number;
  viewport: { width: number; height: number };
  scenes: Scene[];
  assets: Asset[];
  events: { name: string; seconds: number }[];
};

export type DemoProps = { take: Take; reducedMotion: boolean };
