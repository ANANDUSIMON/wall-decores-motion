export type CornerOffset = [number, number];
export type AbsolutePoint = [number, number];

/** Offsets from a rectangle's own un-warped corner position — manual/legacy. */
export type PerspectiveCorners = {
  topLeft: CornerOffset;
  topRight: CornerOffset;
  bottomLeft: CornerOffset;
  bottomRight: CornerOffset;
};

/** Absolute target points in the plate's pixel space — what a Room Kit bake produces. */
export type AbsoluteCorners = {
  topLeft: AbsolutePoint;
  topRight: AbsolutePoint;
  bottomRight: AbsolutePoint;
  bottomLeft: AbsolutePoint;
};

export type RelightCoefficients = {
  /** Overall exposure multiplier sampled from the wall around the frame. */
  brightness: number;
  tintR: number;
  tintG: number;
  tintB: number;
};

/**
 * One calibrated camera angle on one physical wall, as produced by
 * `scripts/room-kit/bake.py`. Everything here is measured once, off the
 * photo; nothing in it depends on which painting is hanging.
 */
export type RoomKitView = {
  view: string;
  sourceSize: [number, number];
  canvasCorners: AbsoluteCorners;
  relight: RelightCoefficients;
  calibration: Record<string, unknown>;
};

/** Asset paths for one baked view, resolved via staticFile() by the caller. */
export type RoomKitAssets = {
  plateSrc: string;
  foregroundSrc: string;
  frameSrc: string;
};
