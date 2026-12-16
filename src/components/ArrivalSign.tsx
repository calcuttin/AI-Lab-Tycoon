import { useLayoutEffect, useRef, type RefObject } from "react";
import { useGameStore } from "../store/gameStore";
import tracks from "../intro/signTracks.json";
import type { OfficeSizeId } from "../data/officeLayouts";
import "./arrival-sign.css";

type Track = {
  start: number;
  width: number;
  height: number;
  frames: number[][];
  masks: Record<number, number[]>;
};

type Props = {
  video: RefObject<HTMLVideoElement | null>;
  move?: OfficeSizeId;
  opening: boolean;
  portrait: boolean;
};

const width = 1000, height = 260;

export default function ArrivalSign({ video, move, opening, portrait }: Props) {
  const name = useGameStore(s => s.companyName);
  const stage = useRef<HTMLDivElement>(null);
  const plaque = useRef<HTMLDivElement>(null);
  const surface = move === "house" || move === "building" || move === "campus" ? move : null;
  // The opening cuts to the last four seconds of the founding shot at 00:20.
  const track: Track | null = move ? (surface && tracks[surface])
    : portrait ? tracks["founding-portrait"] : tracks.founding;

  useLayoutEffect(() => {
    const movie = video.current, layer = stage.current, sign = plaque.current;
    if (!movie || !layer || !sign || !track) return;
    const text = sign.querySelector("span")!;
    const fit = () => {
      const scale = Math.min(1, (width - 72) / text.offsetWidth, (height - 22) / text.offsetHeight);
      text.style.transform = `scale(${scale})`;
    };
    // Match object-fit for both letterboxed office films and cropped garage shots.
    const resize = () => {
      const fitVideo = getComputedStyle(movie).objectFit === "contain" ? Math.min : Math.max;
      const scale = fitVideo(movie.clientWidth / track.width, movie.clientHeight / track.height);
      layer.style.transform = `translate(-50%, -50%) scale(${scale})`;
      fit();
    };
    resize();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
    observer?.observe(movie);
    observer?.observe(text);
    let last = -1;
    const draw = (frame: number) => {
      if (frame === last) return;
      last = frame;
      const index = opening ? frame - 16 * 24 : frame;
      const position = opening && frame < 20 * 24 ? undefined : track.frames[index - track.start];
      sign.style.visibility = position ? "visible" : "hidden";
      if (!position) return;
      // Blender exports the two projected unit axes, origin and depth slopes.
      // A homogeneous transform keeps both ends on the facade during the dolly.
      const [a, b, c, d, x, y, g, k] = position;
      sign.style.transform = `matrix3d(${a/width},${b/width},0,${g/width},${c/height},${d/height},0,${k/height},0,0,1,0,${x},${y},0,1)`;
      const mask = track.masks[index];
      sign.style.clipPath = mask
        ? `polygon(0 ${mask[0]}%,${mask[1]}% ${mask[2]}%,100% ${mask[3]}%,100% 100%,0 100%)` : "";
    };
    // A callback queued before a chapter jump can arrive after seeked in
    // WebKit. A paused film has no subsequent frame to correct the sign.
    const sync = () => draw(Math.floor(movie.currentTime * 24 + .0001));
    sync();
    let callback = 0;
    const presented: VideoFrameRequestCallback = (_, metadata) => {
      if (movie.paused || movie.seeking || Math.abs(metadata.mediaTime - movie.currentTime) > 2 / 24) {
        sync();
      } else {
        draw(Math.round(metadata.mediaTime * 24));
      }
      callback = movie.requestVideoFrameCallback(presented);
    };
    const animate = () => {
      sync();
      if (!movie.paused) callback = requestAnimationFrame(animate);
    };
    const native = typeof movie.requestVideoFrameCallback === "function";
    if (native) callback = movie.requestVideoFrameCallback(presented);
    else movie.addEventListener("play", animate);
    const align = ["pause", "seeking", "seeked"];
    for (const event of align) movie.addEventListener(event, sync);
    return () => {
      observer?.disconnect();
      for (const event of align) movie.removeEventListener(event, sync);
      if (native) movie.cancelVideoFrameCallback(callback);
      else {
        movie.removeEventListener("play", animate);
        cancelAnimationFrame(callback);
      }
    };
  }, [video, track, name, opening]);

  if (!track) return null;
  return (
    <div ref={stage} className="arrival-sign" aria-hidden="true" style={{ width: track.width, height: track.height }}>
      <div ref={plaque} className="arrival-sign__face" data-site={surface} style={{ width, height }}>
        <span dir="auto">{name}</span>
      </div>
    </div>
  );
}
