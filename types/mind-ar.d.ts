declare module 'mind-ar/dist/mindar-image-three.prod.js' {
  import type * as THREE from 'three';
  export class MindARThree {
    constructor(options: { container: HTMLElement; imageTargetSrc: string; maxTrack?: number; uiLoading?: string; uiScanning?: string; uiError?: string });
    scene: THREE.Scene;
    renderer: THREE.WebGLRenderer;
    addAnchor(targetIndex: number): { group: THREE.Group; onTargetFound?: () => void; onTargetLost?: () => void };
    start(): Promise<void>;
    stop(): void;
  }
}
