interface Window {
  __sceneReady?: boolean;
  __sceneStats?: {
    calls: number;
    triangles: number;
    shadowCalls: number;
    shadowTriangles: number;
    frames: number;
  };
}
