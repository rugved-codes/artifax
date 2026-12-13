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
};
export type LiveArtworkItem = { id: string; title: string; image: string; livePlacement?: LiveArtworkPlacement };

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
  const [status, setStatus] = useState<PlaybackStatus>("connecting");
  const [frameSize, setFrameSize] = useState({ width: 0, height: 0 });
  const [dragPosition, setDragPosition] = useState<{ id: string; x: number; y: number } | null>(null);
  const [cursorPosition, setCursorPosition] = useState<{ x: number; y: number } | null>(null);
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

  const handlePlace = (event: MouseEvent<HTMLDivElement>) => {
    if (!placing) return;
    event.preventDefault();
    const point = normalizedPoint(event.clientX, event.clientY);
    if (!point) return;
    const id = onPlace({ camera: cameraId, ...point, width: 26, opacity: 0.9, surface });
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
    if (point && artwork?.livePlacement) onUpdateArtwork(drag.id, { ...artwork.livePlacement, ...point });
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
          poster={camera.still}
          autoPlay
          muted
          playsInline
          controls={!placing}
          aria-label={`Live ${camera.label} at Celebration Square`}
        />
        {placedArtworks.map(item => {
          const placement = dragPosition?.id === item.id ? { ...item.livePlacement!, ...dragPosition } : item.livePlacement!;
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
