/**
 * Minimal MP4 duration reader (owner: P1) — no ffprobe needed on the seeding machine.
 * Reads `moov/mvhd` (movie timescale + duration), the same field `ffprobe -show_entries format=duration` reports.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const CONTAINERS = new Set(["moov", "trak", "mdia", "minf", "stbl", "edts"]);

export function mp4DurationSec(buf: Buffer): number | null {
  const walk = (start: number, end: number): number | null => {
    let p = start;
    while (p + 8 <= end) {
      let size = buf.readUInt32BE(p);
      const type = buf.toString("latin1", p + 4, p + 8);
      let hdr = 8;
      if (size === 1) {
        size = Number(buf.readBigUInt64BE(p + 8));
        hdr = 16;
      } else if (size === 0) size = end - p;
      if (size < hdr) return null;
      const body = p + hdr;
      if (type === "mvhd") {
        const v1 = buf[body] === 1;
        const timescale = buf.readUInt32BE(body + (v1 ? 20 : 12));
        const duration = v1 ? Number(buf.readBigUInt64BE(body + 24)) : buf.readUInt32BE(body + 16);
        return timescale > 0 ? duration / timescale : null;
      }
      if (CONTAINERS.has(type)) {
        const found = walk(body, p + size);
        if (found !== null) return found;
      }
      p += size;
    }
    return null;
  };
  return walk(0, buf.length);
}

/** Duration of a video served from `public/` (e.g. "/demo-samples/voltz-pass.mp4"); null for remote URLs or missing files. */
export function publicVideoDurationSec(videoUrl: string): number | null {
  if (!videoUrl.startsWith("/")) return null;
  const file = path.join(process.cwd(), "public", videoUrl);
  if (!existsSync(file)) return null;
  return mp4DurationSec(readFileSync(file));
}
