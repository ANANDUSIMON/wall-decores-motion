// Placement/corner-pin types now live in src/lib/room-kit — this reel just
// consumes that standard. Only reel-specific types (the text beat schedule)
// stay here.

export type BeatCue = {
  in: number;
  out: number;
  kicker: string;
  lines: [string, string];
  line2Delay: number;
};
