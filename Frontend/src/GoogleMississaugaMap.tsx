import { type FormEvent, useEffect, useRef, useState } from "react";

export type MapArtwork = { id: string; title: string; x: number; z: number; lat?: number; lng?: number };

const SQUARE = { lat: 43.589, lng: -79.644 };
type MapElement = HTMLElement & {
  center: { lat: number; lng: number; altitude?: number };
  range: number;
  tilt: number;
  heading: number;
  mode: string;
  qualityMode: string;
  gestureHandling: string;
  flyCameraTo?: (options: { endCamera: Record<string, unknown>; durationMillis?: number }) => Promise<void> | void;
};
type Maps3dLibrary = {
  Map3DElement: new (options?: Record<string, unknown>) => MapElement;
  Marker3DElement: new (options?: Record<string, unknown>) => HTMLElement;
};
type StreetViewPanoramaElement = HTMLElement & {
  setPosition: (position: { lat: number; lng: number }) => void;
  setPov: (pov: { heading: number; pitch: number }) => void;
};
type StreetViewLibrary = {
  StreetViewPanorama: new (container: HTMLElement, options?: Record<string, unknown>) => StreetViewPanoramaElement;
};
type StreetViewServiceLibrary = {
  StreetViewService: new () => {
    getPanorama: (request: Record<string, unknown>) => Promise<{
      data: { location?: { latLng?: { lat: () => number; lng: () => number } } };
    }>;
  };
};

declare global {
  interface Window {
    google?: { maps?: { importLibrary?: (name: string) => Promise<unknown> } };
    __artifexGoogleMapsReady?: () => void;
    gm_authFailure?: () => void;
  }
}

let mapsLibraryPromise: Promise<Maps3dLibrary> | null = null;

function loadMaps3d(apiKey: string): Promise<Maps3dLibrary> {
  if (window.google?.maps?.importLibrary) {
    return window.google.maps.importLibrary("maps3d") as Promise<Maps3dLibrary>;
  }
  if (mapsLibraryPromise) return mapsLibraryPromise;

  mapsLibraryPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.dataset.artifexMaps3d = "true";
    script.async = true;
    window.__artifexGoogleMapsReady = resolve;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=beta&loading=async&libraries=maps3d&callback=__artifexGoogleMapsReady`;
    script.onerror = () => reject(new Error("Google Maps could not load. Check the key and network."));
    document.head.append(script);
  }).then(async () => {
    delete window.__artifexGoogleMapsReady;
    const importLibrary = window.google?.maps?.importLibrary;
    if (!importLibrary) throw new Error("Google Maps loaded without its 3D map library.");
    return (await importLibrary("maps3d")) as Maps3dLibrary;
  }).catch(error => {
    delete window.__artifexGoogleMapsReady;
    mapsLibraryPromise = null;
    throw error;
  });
  return mapsLibraryPromise;
}

function artworkPosition(artwork: MapArtwork) {
  const lat = artwork.lat ?? SQUARE.lat - artwork.z / 111_320;
  const lng = artwork.lng ?? SQUARE.lng + artwork.x / (111_320 * Math.cos(SQUARE.lat * Math.PI / 180));
  return { lat, lng, altitude: 12 };
}

export default function GoogleMississaugaMap({ apiKey, artworks, placing, onPlace, startInImmersive = false }: {
  apiKey: string; artworks: MapArtwork[]; placing: boolean; onPlace: (lat: number, lng: number) => void; startInImmersive?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const panoramaHostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapElement | null>(null);
  const panoramaRef = useRef<StreetViewPanoramaElement | null>(null);
  const callbacksRef = useRef({ placing, onPlace });
  const [sessionApiKey, setSessionApiKey] = useState(() => {
    try { return sessionStorage.getItem("artifex-google-map-key") || ""; } catch { return ""; }
  });
  const [keyInput, setKeyInput] = useState("");
  const effectiveApiKey = apiKey || sessionApiKey;
  const [status, setStatus] = useState<"key" | "loading" | "ready" | "error">(effectiveApiKey ? "loading" : "key");
  const [errorMessage, setErrorMessage] = useState("");
  const [immersive, setImmersive] = useState(startInImmersive);
  const [panoramaStatus, setPanoramaStatus] = useState<"idle" | "loading" | "ready" | "missing" | "error">("idle");
  const [panoramaError, setPanoramaError] = useState("");
  callbacksRef.current = { placing, onPlace };

  useEffect(() => setImmersive(startInImmersive), [startInImmersive]);

  useEffect(() => {
    if (!effectiveApiKey) { setStatus("key"); return; }
    let cancelled = false;
    let mapElement: MapElement | null = null;
    let markers: HTMLElement[] = [];
    const host = hostRef.current;
    if (!host) return;

    setStatus("loading"); setErrorMessage("");
    const previousAuthFailure = window.gm_authFailure;
    const handleAuthFailure = () => {
      if (cancelled) return;
      const message = "Google Maps rejected this API key. Enable billing, the Maps JavaScript API, and local website referrers in Google Cloud.";
      setStatus("error");
      setErrorMessage(message);
      setPanoramaStatus("error");
      setPanoramaError(message);
      previousAuthFailure?.();
    };
    window.gm_authFailure = handleAuthFailure;
    loadMaps3d(effectiveApiKey).then(({ Map3DElement, Marker3DElement }) => {
      if (cancelled) return;
      mapElement = new Map3DElement({
        center: { lat: SQUARE.lat, lng: SQUARE.lng, altitude: 0 },
        range: 15_000,
        tilt: 58,
        heading: 12,
        mode: "HYBRID",
        qualityMode: "FIDELITY",
        gestureHandling: "GREEDY",
        description: "Photorealistic 3D map of Mississauga, Ontario",
      });
      mapElement.style.display = "block";
      mapElement.style.width = "100%";
      mapElement.style.height = "100%";
      mapElement.addEventListener("gmp-error", () => {
        if (!cancelled) {
          const message = "Google Maps could not initialize. Check Maps JavaScript API, billing, and allowed website referrers.";
          setStatus("error");
          setErrorMessage(message);
          setPanoramaStatus("error");
          setPanoramaError(message);
        }
      });
      mapElement.addEventListener("gmp-click", event => {
        if (!callbacksRef.current.placing) return;
        const position = (event as Event & { position?: { lat?: number | (() => number); lng?: number | (() => number) } }).position;
        const lat = typeof position?.lat === "function" ? position.lat() : position?.lat;
        const lng = typeof position?.lng === "function" ? position.lng() : position?.lng;
        if (typeof lat === "number" && typeof lng === "number") callbacksRef.current.onPlace(lat, lng);
      });
      host.replaceChildren(mapElement);
      mapRef.current = mapElement;

      const squareMarker = new Marker3DElement({
        position: { lat: SQUARE.lat, lng: SQUARE.lng, altitude: 8 },
        label: "CELEBRATION SQUARE",
        altitudeMode: "RELATIVE_TO_GROUND",
        extruded: true,
        drawsWhenOccluded: true,
      });
      mapElement.append(squareMarker);
      markers = [squareMarker];
      setStatus("ready");
    }).catch(error => {
      if (cancelled) return;
      setStatus("error");
      setErrorMessage(error instanceof Error ? error.message : "Google Maps could not load.");
    });

    return () => {
      cancelled = true;
      markers.forEach(marker => marker.remove());
      host.replaceChildren();
      mapRef.current = null;
      if (window.gm_authFailure === handleAuthFailure) window.gm_authFailure = previousAuthFailure;
    };
  }, [effectiveApiKey]);

  useEffect(() => {
    if (!immersive || status !== "ready" || !effectiveApiKey) return;
    let cancelled = false;
    setPanoramaStatus("loading");
    setPanoramaError("");
    const host = panoramaHostRef.current;
    if (!host) return;
    const importLibrary = window.google?.maps?.importLibrary;
    if (!importLibrary) {
      setPanoramaStatus("error");
      setPanoramaError("The Google Street View library is unavailable.");
      return;
    }
    void importLibrary("streetView").then(library => {
      if (cancelled) return;
      const { StreetViewPanorama } = library as StreetViewLibrary;
      const { StreetViewService } = library as StreetViewServiceLibrary;
      const service = new StreetViewService();
      void service.getPanorama({ location: SQUARE, radius: 400, preference: "nearest", sources: ["outdoor"] }).then(({ data }) => {
        if (cancelled) return;
        const position = data.location?.latLng;
        if (!position) { setPanoramaStatus("missing"); return; }
        const panorama = new StreetViewPanorama(host, {
          position: { lat: position.lat(), lng: position.lng() },
          pov: { heading: 25, pitch: 0 },
          zoom: 0,
          addressControl: false,
          linksControl: true,
          panControl: true,
          zoomControl: true,
          fullscreenControl: true,
          clickToGo: true,
          motionTracking: true,
          motionTrackingControl: true,
          visible: true,
        });
        panoramaRef.current = panorama;
        setPanoramaStatus("ready");
      }).catch(error => {
        if (cancelled) return;
        setPanoramaStatus("error");
        setPanoramaError(error instanceof Error ? error.message : "The Street View panorama could not be found.");
      });
    }).catch(error => {
      if (cancelled) return;
      setPanoramaStatus("error");
      setPanoramaError(error instanceof Error ? error.message : "The Google Street View library could not start.");
    });
    return () => { cancelled = true; panoramaRef.current = null; host.replaceChildren(); };
  }, [immersive, status, effectiveApiKey]);

  useEffect(() => {
    const mapElement = mapRef.current;
    if (!mapElement || status !== "ready") return;
    const oldMarkers = Array.from(mapElement.querySelectorAll("gmp-marker-3d[data-artifex-art]") );
    oldMarkers.forEach(marker => marker.remove());
    const Marker3DElement = window.google?.maps?.importLibrary;
    if (!Marker3DElement) return;
    void Marker3DElement("maps3d").then(library => {
      if (mapRef.current !== mapElement) return;
      const Marker = (library as Maps3dLibrary).Marker3DElement;
      for (const artwork of artworks) {
        const marker = new Marker({ position: artworkPosition(artwork), label: "ART", altitudeMode: "RELATIVE_TO_GROUND", extruded: true });
        marker.dataset.artifexArt = artwork.id;
        marker.setAttribute("aria-label", "Artwork installation");
        mapElement.append(marker);
      }
    });
  }, [artworks, status]);

  const flyTo = (city: boolean) => {
    const mapElement = mapRef.current;
    if (!mapElement?.flyCameraTo) return;
    void mapElement.flyCameraTo({
      endCamera: {
        center: { lat: SQUARE.lat, lng: SQUARE.lng, altitude: 0 },
        range: city ? 15_000 : 700,
        tilt: city ? 55 : 68,
        heading: city ? 12 : 25,
      },
      durationMillis: 1_700,
    });
  };
  const connectMap = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const key = keyInput.trim();
    if (!key) return;
    try { sessionStorage.setItem("artifex-google-map-key", key); } catch { /* The key still works for this render. */ }
    setSessionApiKey(key); setStatus("loading"); setErrorMessage("");
  };

  return (
    <>
      {effectiveApiKey && <div ref={hostRef} className="absolute inset-0 bg-[#263a3b]" aria-label="Google 3D map of Mississauga" />}
      {effectiveApiKey && immersive && <div ref={panoramaHostRef} className="absolute inset-0 z-[5] bg-[#101717]" aria-label="Immersive Google Street View of Celebration Square" />}
      {status === "key" && <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_center,#294546_0%,#101a1b_72%)] p-5 sm:p-10">
        <div className="max-w-xl rounded-3xl border border-white/15 bg-[#091112]/90 p-6 shadow-2xl backdrop-blur-xl sm:p-9">
          <p className="text-[10px] font-semibold tracking-[.2em] text-[#98e2c4]">GOOGLE PHOTOREALISTIC 3D</p>
          <h2 className="mt-3 text-2xl font-medium sm:text-3xl">Bring real Mississauga into the gallery.</h2>
          <p className="mt-3 text-sm leading-relaxed text-[#b1c2bd]">The map view is wired up. Add a restricted Google Maps API key to load real 3D buildings and terrain across the city.</p>
          <ol className="mt-5 grid gap-3 text-sm leading-relaxed text-[#d9e4df]">
            <li><span className="mr-2 text-[#98e2c4]">01</span>Create a Google Cloud API key and enable Maps JavaScript API with billing.</li>
            <li><span className="mr-2 text-[#98e2c4]">02</span>Restrict the key to your local website and only the Maps JavaScript API.</li>
          </ol>
          <a href="https://console.cloud.google.com/google/maps-apis/credentials" target="_blank" rel="noreferrer" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-gradient-to-r from-[#b8efcf] to-[#b4d1ef] px-4 text-sm font-semibold text-[#081110]">Open Google Cloud key setup ↗</a>
          <form onSubmit={connectMap} className="mt-5 border-t border-white/10 pt-4">
            <label className="block text-xs text-[#b9c7c2]">Paste your restricted browser key<input type="password" value={keyInput} onChange={event => setKeyInput(event.target.value)} autoComplete="off" spellCheck={false} placeholder="AIza…" className="mt-2 min-h-11 w-full rounded-xl border border-white/15 bg-[#0b1111] px-3 text-sm text-white placeholder:text-white/30" /></label>
            <button type="submit" disabled={!keyInput.trim()} className="mt-3 min-h-11 rounded-xl border border-[#9ee2c4]/40 px-4 text-sm text-[#d8ffeb] disabled:opacity-40">Load Google 3D map</button>
          </form>
          <p className="mt-4 text-[11px] text-[#82938d]">The key stays in this tab session and is sent to Google Maps to load the map. Restrict it by website, enable quotas, and never use an unrestricted key.</p>
        </div>
      </div>}
      {status === "loading" && <div className="absolute inset-0 grid place-items-center bg-[#182525] text-sm text-[#c2d3cc]">Loading the photorealistic Mississauga map…</div>}
      {status === "error" && <div className="absolute inset-0 z-30 grid place-items-center bg-[#182525] p-6 text-center"><div><p className="text-lg font-medium">The Google 3D map did not load.</p><p className="mt-2 max-w-md text-sm leading-relaxed text-[#a8bab2]">{errorMessage}</p><div className="mt-4 flex flex-wrap justify-center gap-2"><a href="https://console.cloud.google.com/google/maps-apis/credentials" target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center rounded-lg bg-gradient-to-r from-[#b8efcf] to-[#b4d1ef] px-4 text-sm font-semibold text-[#081110]">Check Google Cloud setup ↗</a><button onClick={() => { try { sessionStorage.removeItem("artifex-google-map-key"); } catch { /* Session storage is optional. */ } setSessionApiKey(""); window.location.reload(); }} className="min-h-10 rounded-lg border border-white/20 px-4 text-sm">Retry map</button></div></div></div>}
      {status === "ready" && <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap justify-between gap-2 p-4 sm:p-6">
        <div className="rounded-full border border-white/25 bg-[#07110f]/80 px-3 py-2 text-[11px] text-white shadow backdrop-blur">{placing ? "PLACEMENT MODE · CLICK A LOCATION" : "GOOGLE 3D · MISSISSAUGA"}</div>
        <div className="pointer-events-auto flex flex-wrap gap-2">
          {immersive ? <><a href="https://www.mississauga.ca/events-and-attractions/civic-centre-and-celebration-square-webcams/" target="_blank" rel="noreferrer" className="pointer-events-auto inline-flex min-h-10 items-center rounded-full border border-white/25 bg-[#07110f]/80 px-3 text-[11px] text-white backdrop-blur">Official live cams ↗</a><button onClick={() => setImmersive(false)} className="min-h-10 rounded-full border border-white/25 bg-[#07110f]/90 px-4 text-[11px] font-semibold text-white shadow-lg backdrop-blur">← Back to 3D gallery</button></> : <><button onClick={() => flyTo(true)} className="min-h-10 rounded-full border border-white/25 bg-[#07110f]/80 px-3 text-[11px] text-white backdrop-blur">City overview</button><button onClick={() => flyTo(false)} className="min-h-10 rounded-full border border-white/25 bg-[#07110f]/80 px-3 text-[11px] text-white backdrop-blur">Celebration Square</button><button onClick={() => setImmersive(true)} className="min-h-10 rounded-full bg-gradient-to-r from-[#b8efcf] to-[#b4d1ef] px-4 text-[11px] font-semibold text-[#081110] shadow-lg">Enter immersive walk ↗</button></>}
        </div>
      </div>}
      {immersive && panoramaStatus !== "ready" && <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-[#101717]/75 p-6 text-center backdrop-blur-sm"><div className="max-w-sm rounded-2xl border border-white/15 bg-[#08100f]/90 p-6 text-white shadow-2xl"><p className="text-sm font-semibold">{panoramaStatus === "loading" ? "Finding a real-world view…" : panoramaStatus === "missing" ? "No Street View panorama is available close to the square." : panoramaStatus === "error" ? "Street View could not start." : "Preparing the real-world view…"}</p><p className="mt-2 text-xs leading-relaxed text-white/70">{panoramaStatus === "error" ? panoramaError : "The 3D gallery remains available. Street View coverage depends on what Google has captured at this location."}</p>{panoramaStatus !== "loading" && <button onClick={() => setImmersive(false)} className="pointer-events-auto mt-4 rounded-full border border-white/25 px-4 py-2 text-xs">Return to 3D gallery</button>}</div></div>}
      {immersive && panoramaStatus === "ready" && <div className="pointer-events-none absolute bottom-5 left-1/2 z-20 -translate-x-1/2 rounded-full border border-white/20 bg-[#07110f]/80 px-4 py-2 text-[11px] text-white shadow-lg backdrop-blur">Drag to look around · use the Street View arrows to walk · tilt your phone for motion view</div>}
      {status === "ready" && placing && <div className="pointer-events-none absolute bottom-5 left-1/2 z-10 -translate-x-1/2 rounded-xl border border-white/20 bg-[#07110f]/85 px-4 py-3 text-center text-xs text-white shadow-xl backdrop-blur">Click a visible place in Mississauga to anchor your artwork.</div>}
    </>
  );
}
