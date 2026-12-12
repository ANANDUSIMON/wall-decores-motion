import { useEffect, useRef, useState } from 'react';
import { continueRender, delayRender, staticFile } from 'remotion';
import { RoomKitView } from './types';

// One fetch per (reel, view) pair, shared across every scene that reuses it —
// so swapping the painting in a dozen future reels never re-fetches the kit.
const cache = new Map<string, RoomKitView>();

/**
 * Loads `<reelPublicDir>/room-kit/<view>/room-kit.json` — the measurements a
 * bake produced for one wall angle. Use this instead of hand-authoring a
 * placement.json; the whole point of the Room Kit standard is that this
 * JSON is generated once and never hand-edited.
 */
export const useRoomKit = (reelPublicDir: string, view: string): RoomKitView | null => {
  const key = `${reelPublicDir}/${view}`;
  const [data, setData] = useState<RoomKitView | null>(cache.get(key) ?? null);
  const handleRef = useRef<number | null>(null);

  useEffect(() => {
    if (cache.has(key)) return;
    const handle = delayRender(`Loading room-kit/${key}`);
    handleRef.current = handle;
    fetch(staticFile(`${reelPublicDir}/room-kit/${view}/room-kit.json`))
      .then((res) => res.json())
      .then((json: RoomKitView) => {
        cache.set(key, json);
        setData(json);
        continueRender(handle);
      })
      .catch((err) => {
        continueRender(handle);
        throw err;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return data;
};
