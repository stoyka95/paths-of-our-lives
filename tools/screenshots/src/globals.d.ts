interface Window {
  __sceneReady?: boolean;
  /** Snímky z `/dev/portraits`. */
  __portraits?: { name: string; image: string }[];
  __sceneStats?: {
    calls: number;
    triangles: number;
    shadowCalls: number;
    shadowTriangles: number;
    frames: number;
  };
}
