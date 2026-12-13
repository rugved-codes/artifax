import { type MouseEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import Hls from "hls.js";

export type LiveCameraId = "stage" | "balcony";
export type LiveArtworkPlacement = {
  camera: LiveCameraId;
  x: number;
  y: number;
  width: number;
  opacity: number;
  surface: "display" | "ground";
  groundReference?: number[];
};
export type LiveArtworkItem = { id: string; title: string; image: string; livePlacement?: LiveArtworkPlacement };

const TRACK_FRAME_WIDTH = 320;
const TRACK_FRAME_HEIGHT = 180;
const TRACK_PATCH_SIZE = 13;

function normalizedPatch(pixels: Uint8ClampedArray, centerX: number, centerY: number) {
  const half = Math.floor(TRACK_PATCH_SIZE / 2);
  const left = Math.max(0, Math.min(TRACK_FRAME_WIDTH - TRACK_PATCH_SIZE, Math.round(centerX) - half));
  const top = Math.max(0, Math.min(TRACK_FRAME_HEIGHT - TRACK_PATCH_SIZE, Math.round(centerY) - half));
  const values = new Array<number>(TRACK_PATCH_SIZE * TRACK_PATCH_SIZE);
  let mean = 0;
  for (let y = 0; y < TRACK_PATCH_SIZE; y++) for (let x = 0; x < TRACK_PATCH_SIZE; x++) {
    const offset = ((top + y) * TRACK_FRAME_WIDTH + left + x) * 4;
    const value = pixels[offset] * 0.299 + pixels[offset + 1] * 0.587 + pixels[offset + 2] * 0.114;
    values[y * TRACK_PATCH_SIZE + x] = value;
    mean += value;
  }
  mean /= values.length;
  let norm = 0;
  for (let i = 0; i < values.length; i++) { values[i] -= mean; norm += values[i] * values[i]; }
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < values.length; i++) values[i] /= norm;
  return values;
}

function findPatchMatch(pixels: Uint8ClampedArray, template: number[], centerX: number, centerY: number) {
  const half = Math.floor(TRACK_PATCH_SIZE / 2);
  let best = { x: centerX, y: centerY, score: -1 };
  const search = (radius: number, stride: number) => {
    const minX = Math.max(half, Math.round(centerX - radius));
    const maxX = Math.min(TRACK_FRAME_WIDTH - half - 1, Math.round(centerX + radius));
    const minY = Math.max(half, Math.round(centerY - radius));
    const maxY = Math.min(TRACK_FRAME_HEIGHT - half - 1, Math.round(centerY + radius));
    for (let y = minY; y <= maxY; y += stride) for (let x = minX; x <= maxX; x += stride) {
      const candidate = normalizedPatch(pixels, x, y);
      let score = 0;
      for (let i = 0; i < candidate.length; i++) score += template[i] * candidate[i];
      if (score > best.score) best = { x, y, score };
    }
  };
  search(20, 2);
  if (best.score < 0.5) search(38, 4);
  if (best.score >= 0.5) {
    const coarse = best;
    best = { ...coarse, score: -1 };
    const minX = Math.max(half, coarse.x - 2);
    const maxX = Math.min(TRACK_FRAME_WIDTH - half - 1, coarse.x + 2);
    const minY = Math.max(half, coarse.y - 2);
    const maxY = Math.min(TRACK_FRAME_HEIGHT - half - 1, coarse.y + 2);
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const candidate = normalizedPatch(pixels, x, y);
      let score = 0;
      for (let i = 0; i < candidate.length; i++) score += template[i] * candidate[i];
      if (score > best.score) best = { x, y, score };
    }
  }
  return best;
}

const cameras: Record<LiveCameraId, { label: string; description: string; playlist: string; still: string }> = {
  stage: {
    label: "Stage webcam",
    description: "Elevated view across the main square toward Mississauga Civic Centre.",
    playlist: "https://webvideo.mississauga.ca/StageWebcam/LiveStageWebcam.stream-audiodestin/playlist.m3u8",
    still: "https://www7.mississauga.ca/Websites/WebLive/CameraStills/stage/stagewebcamstill.jpg",
  },
  balcony: {
    label: "Balcony webcam",
    description: "View of the square from the Civic Centre balcony.",
    playlist: "https://webvideo.mississauga.ca/BalconyWebcam/LiveWebcam.stream-audiodestin/playlist.m3u8",
    still: "https://www7.mississauga.ca/Websites/WebLive/CameraStills/balcony/balconywebcamstill.jpg",
  },
};

type PlaybackStatus = "connecting" | "live" | "manual" | "still";
type Props = {
  artworks: LiveArtworkItem[];
  cameraId: LiveCameraId;
  placing: boolean;
  pendingImage: string | null;
  selectedArtworkId: string | null;
  surface: "display" | "ground";
  onCameraChange: (camera: LiveCameraId) => void;
  onPlace: (placement: LiveArtworkPlacement) => string | null;
  onSelectArtwork: (id: string | null) => void;
  onUpdateArtwork: (id: string, placement: LiveArtworkPlacement) => void;
};

function LiveCamera({ artworks, cameraId, placing, pendingImage, selectedArtworkId, surface, onPlace, onSelectArtwork, onUpdateArtwork }: Omit<Props, "onCameraChange">) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: string; pointerId: number } | null>(null);
  const trackingCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<PlaybackStatus>("connecting");
  const [frameSize, setFrameSize] = useState({ width: 0, height: 0 });
  const [dragPosition, setDragPosition] = useState<{ id: string; x: number; y: number } | null>(null);
  const [cursorPosition, setCursorPosition] = useState<{ x: number; y: number } | null>(null);
  const [trackedPositions, setTrackedPositions] = useState<Record<string, { x: number; y: number }>>({});
  const [groundTrackingMessage, setGroundTrackingMessage] = useState("");
  const camera = cameras[cameraId];

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let active = true;
    let hls: Hls | null = null;
    setStatus("connecting");

    const markLive = () => { if (active) setStatus("live"); };
    const markStill = () => { if (active) setStatus("still"); };
    const markManual = () => { if (active) setStatus("manual"); };
    video.addEventListener("playing", markLive);
    video.addEventListener("error", markStill);
    video.addEventListener("pause", markManual);

    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = camera.playlist;
      void video.play().catch(markManual);
    } else if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: true });
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal && active) {
          setStatus("still");
          hls?.destroy();
          hls = null;
        }
      });
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        void video.play().catch(markManual);
      });
      hls.loadSource(camera.playlist);
      hls.attachMedia(video);
    } else {
      setStatus("still");
    }

    return () => {
      active = false;
      video.removeEventListener("playing", markLive);
      video.removeEventListener("error", markStill);
      video.removeEventListener("pause", markManual);
      hls?.destroy();
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [camera.playlist]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const updateSize = () => {
      const { width, height } = viewport.getBoundingClientRect();
      const aspect = 16 / 9;
      const frameWidth = Math.min(width, height * aspect);
      setFrameSize({ width: frameWidth, height: frameWidth / aspect });
    };
    const observer = new ResizeObserver(updateSize);
    observer.observe(viewport);
    updateSize();
    return () => observer.disconnect();
  }, []);

  const normalizedPoint = (clientX: number, clientY: number) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return null;
    return {
      x: Math.max(0.03, Math.min(0.97, (clientX - rect.left) / rect.width)),
      y: Math.max(0.04, Math.min(0.94, (clientY - rect.top) / rect.height)),
    };
  };

  const readCameraFrame = () => {
    const video = videoRef.current;
    if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return null;
    const canvas = trackingCanvasRef.current ?? (trackingCanvasRef.current = document.createElement("canvas"));
    canvas.width = TRACK_FRAME_WIDTH;
    canvas.height = TRACK_FRAME_HEIGHT;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Could not initialize the camera-frame tracker");
    context.drawImage(video, 0, 0, TRACK_FRAME_WIDTH, TRACK_FRAME_HEIGHT);
    return context.getImageData(0, 0, TRACK_FRAME_WIDTH, TRACK_FRAME_HEIGHT).data;
  };

  const handlePlace = (event: MouseEvent<HTMLDivElement>) => {
    if (!placing) return;
    event.preventDefault();
    const point = normalizedPoint(event.clientX, event.clientY);
    if (!point) return;
    const placement: LiveArtworkPlacement = { camera: cameraId, ...point, width: 26, opacity: 0.9, surface };
    if (cameraId === "balcony" && surface === "ground") {
      try {
        const pixels = readCameraFrame();
        if (pixels) placement.groundReference = normalizedPatch(pixels, point.x * TRACK_FRAME_WIDTH, point.y * TRACK_FRAME_HEIGHT);
      } catch {
        setGroundTrackingMessage("Ground lock unavailable: this camera stream does not allow image tracking.");
      }
    }
    const id = onPlace(placement);
    if (id) onSelectArtwork(id);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const point = normalizedPoint(event.clientX, event.clientY);
    if (!point) return;
    if (placing) {
      setCursorPosition(point);
      return;
    }
    if (dragRef.current) setDragPosition({ id: dragRef.current.id, ...point });
  };

  const finishDrag = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const point = normalizedPoint(event.clientX, event.clientY);
    const artwork = artworks.find(item => item.id === drag.id);
    if (point && artwork?.livePlacement) onUpdateArtwork(drag.id, { ...artwork.livePlacement, ...point, groundReference: undefined });
    dragRef.current = null;
    setDragPosition(null);
  };

  const startDrag = (event: PointerEvent<HTMLButtonElement>, id: string) => {
    if (placing) return;
    event.preventDefault();
    event.stopPropagation();
    frameRef.current?.setPointerCapture(event.pointerId);
    dragRef.current = { id, pointerId: event.pointerId };
    onSelectArtwork(id);
  };

  const placedArtworks = artworks.filter(item => item.livePlacement?.camera === cameraId);
  const placedArtworksRef = useRef(placedArtworks);
  placedArtworksRef.current = placedArtworks;
  const onUpdateArtworkRef = useRef(onUpdateArtwork);
  onUpdateArtworkRef.current = onUpdateArtwork;
  const groundArtworks = placedArtworks.filter(item => item.livePlacement?.surface === "ground");
  const trackingKey = groundArtworks.map(item => {
    const placement = item.livePlacement!;
    return `${item.id}:${placement.x}:${placement.y}:${placement.groundReference?.length ?? 0}`;
  }).join("|");

  useEffect(() => {
    if (cameraId !== "balcony" || status !== "live" || !trackingKey) {
      setGroundTrackingMessage("");
      return;
    }

    const trackers = new Map<string, { x: number; y: number; reference: number[] }>();
    let frameId = 0;
    let lastFrameTime = 0;
    const step = (time: number) => {
      frameId = requestAnimationFrame(step);
      if (time - lastFrameTime < 120) return;
      lastFrameTime = time;
      try {
        const pixels = readCameraFrame();
        if (!pixels) return;
        let matched = false;
        let lost = false;
        for (const item of placedArtworksRef.current) {
          const placement = item.livePlacement;
          if (placement?.surface !== "ground" || dragRef.current?.id === item.id) continue;
          let tracker = trackers.get(item.id);
          if (!tracker) {
            tracker = {
              x: placement.x * TRACK_FRAME_WIDTH,
              y: placement.y * TRACK_FRAME_HEIGHT,
              reference: placement.groundReference ?? normalizedPatch(pixels, placement.x * TRACK_FRAME_WIDTH, placement.y * TRACK_FRAME_HEIGHT),
            };
            trackers.set(item.id, tracker);
            if (!placement.groundReference) {
              onUpdateArtworkRef.current(item.id, { ...placement, groundReference: tracker.reference });
            }
          }
          const result = findPatchMatch(pixels, tracker.reference, tracker.x, tracker.y);
          if (result.score < 0.5) { lost = true; continue; }
          tracker.x += (result.x - tracker.x) * 0.72;
          tracker.y += (result.y - tracker.y) * 0.72;
          setTrackedPositions(previous => ({
            ...previous,
            [item.id]: { x: tracker!.x / TRACK_FRAME_WIDTH, y: tracker!.y / TRACK_FRAME_HEIGHT },
          }));
          matched = true;
        }
        setGroundTrackingMessage(lost ? "Ground lock lost — keep the artwork area visible to reacquire it." : matched ? "Ground projection locked to the balcony scene." : "Locking ground artwork to the balcony scene…");
      } catch {
        cancelAnimationFrame(frameId);
        setGroundTrackingMessage("Ground lock unavailable: this camera stream does not allow image tracking.");
      }
    };
    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [cameraId, status, trackingKey]);

  return (
    <div ref={viewportRef} className={`absolute inset-0 grid place-items-center overflow-hidden bg-[#080b0b] ${placing ? "cursor-crosshair" : ""}`}>
      {frameSize.width > 0 && <div
        ref={frameRef}
        className="relative max-h-full max-w-full overflow-hidden"
        style={{ width: frameSize.width, height: frameSize.height }}
        onClick={handlePlace}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onPointerLeave={() => { if (!dragRef.current) setCursorPosition(null); }}
      >
        <img src={camera.still} alt={`Official City of Mississauga ${camera.label} still`} className={`absolute inset-0 size-full object-cover ${status === "live" && !placing ? "invisible" : ""}`} />
        <video
          ref={videoRef}
          className={`absolute inset-0 size-full object-cover ${status === "still" || placing ? "invisible" : ""}`}
          crossOrigin="anonymous"
          poster={camera.still}
          autoPlay
          muted
          playsInline
          controls={!placing}
          aria-label={`Live ${camera.label} at Celebration Square`}
        />
        {placedArtworks.map(item => {
          const placement = dragPosition?.id === item.id ? { ...item.livePlacement!, ...dragPosition } : {
            ...item.livePlacement!,
            ...(cameraId === "balcony" && item.livePlacement?.surface === "ground" ? trackedPositions[item.id] : undefined),
          };
          const isSelected = selectedArtworkId === item.id;
          const isGround = placement.surface === "ground";
          return <button
            type="button"
            key={item.id}
            aria-label={`Move ${item.title} artwork`}
            onClick={event => { event.stopPropagation(); onSelectArtwork(item.id); }}
            onPointerDown={event => startDrag(event, item.id)}
            className={`absolute z-10 block -translate-x-1/2 -translate-y-1/2 touch-none ${placing ? "pointer-events-none" : "cursor-grab active:cursor-grabbing"} ${isGround ? "mix-blend-screen drop-shadow-[0_0_16px_rgba(115,255,215,0.85)]" : "rounded-md border-2 border-white/60 bg-black/50 p-1 shadow-2xl"} ${isSelected && !placing ? "outline outline-2 outline-[#b8efcf]" : ""}`}
            style={{
              left: `${placement.x * 100}%`,
              top: `${placement.y * 100}%`,
              width: `${placement.width}%`,
              opacity: placement.opacity,
              transform: isGround ? "translate(-50%, -50%) perspective(900px) rotateX(38deg) scaleY(.72)" : undefined,
            }}
          >
            <img src={item.image} alt={item.title} draggable={false} className="block h-auto w-full rounded-[inherit] object-contain" />
          </button>;
        })}
        {placing && pendingImage && cursorPosition && <div
          className={`pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 ${surface === "ground" ? "mix-blend-screen drop-shadow-[0_0_16px_rgba(115,255,215,0.85)]" : "rounded-md border-2 border-dashed border-white/75 bg-black/40 p-1"}`}
          style={{
            left: `${cursorPosition.x * 100}%`,
            top: `${cursorPosition.y * 100}%`,
            width: "26%",
            opacity: 0.75,
            transform: surface === "ground" ? "translate(-50%, -50%) perspective(900px) rotateX(38deg) scaleY(.72)" : undefined,
          }}
        >
          <img src={pendingImage} alt="" className="block h-auto w-full rounded-[inherit] object-contain" />
        </div>}
        {placing && <div className="pointer-events-none absolute inset-x-0 top-3 z-30 flex justify-center">
          <span className="rounded-full border border-white/25 bg-black/75 px-4 py-2 text-xs font-medium text-white shadow-xl backdrop-blur">Click the camera view to place · drag to reposition</span>
        </div>}
      </div>}
      <div className="pointer-events-none absolute left-4 top-4 z-30">
        <span className="rounded-full border border-white/20 bg-black/70 px-3 py-2 text-[11px] font-semibold text-white backdrop-blur">
          {status === "live" ? <span className="mr-2 inline-block size-2 rounded-full bg-red-400" /> : null}
          {status === "live" ? "LIVE · CITY OF MISSISSAUGA" : status === "connecting" ? "CONNECTING TO CITY CAMERA…" : status === "manual" ? "PRESS PLAY FOR LIVE VIDEO" : "OFFICIAL CAMERA SNAPSHOT"}
        </span>
        {cameraId === "balcony" && groundArtworks.length > 0 && groundTrackingMessage && <span role="status" aria-live="polite" className={`mt-2 block max-w-xs rounded-lg border px-3 py-2 text-[11px] backdrop-blur ${groundTrackingMessage.startsWith("Ground projection locked") ? "border-emerald-300/30 bg-emerald-950/75 text-emerald-100" : "border-amber-200/30 bg-amber-950/80 text-amber-100"}`}>
          {groundTrackingMessage}
        </span>}
      </div>
      {status === "still" && <div className="pointer-events-none absolute bottom-4 left-4 z-30 rounded-lg border border-white/15 bg-black/75 px-3 py-2 text-xs text-white/85">Live video is unavailable right now. Showing the City’s latest camera snapshot.</div>}
    </div>
  );
}

export default function CelebrationSquareLive({ artworks, cameraId, placing, pendingImage, selectedArtworkId, surface, onCameraChange, onPlace, onSelectArtwork, onUpdateArtwork }: Props) {
  const camera = cameras[cameraId];

  return (
    <div className="absolute inset-0 bg-[#080b0b]">
      <LiveCamera
        artworks={artworks}
        cameraId={cameraId}
        placing={placing}
        pendingImage={pendingImage}
        selectedArtworkId={selectedArtworkId}
        surface={surface}
        onPlace={onPlace}
        onSelectArtwork={onSelectArtwork}
        onUpdateArtwork={onUpdateArtwork}
      />
      <div className="absolute right-4 top-4 z-40 flex gap-2 sm:right-6 sm:top-6" role="tablist" aria-label="Official Celebration Square camera">
        {(Object.keys(cameras) as LiveCameraId[]).map(id => (
          <button
            key={id}
            role="tab"
            aria-selected={cameraId === id}
            onClick={() => onCameraChange(id)}
            className={`min-h-10 rounded-full border px-4 text-xs font-medium shadow-lg backdrop-blur ${cameraId === id ? "border-white/45 bg-white text-[#101515]" : "border-white/25 bg-black/70 text-white hover:bg-black/90"}`}
          >
            {cameras[id].label}
          </button>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-x-4 bottom-4 z-40 flex justify-center sm:inset-x-6 sm:bottom-6">
        <div className="max-w-2xl rounded-xl border border-white/15 bg-black/75 px-4 py-3 text-center text-xs text-white shadow-xl backdrop-blur">
          <span className="font-semibold">{camera.label}</span>
          <span className="mx-2 text-white/45">·</span>
          <span className="text-white/75">{camera.description}</span>
          <a href="https://www.mississauga.ca/events-and-attractions/civic-centre-and-celebration-square-webcams/" target="_blank" rel="noreferrer" className="pointer-events-auto ml-2 whitespace-nowrap text-[#b8efcf] underline underline-offset-2">City camera page ↗</a>
        </div>
      </div>
    </div>
  );
}
