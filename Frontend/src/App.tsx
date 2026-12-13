import { useEffect, useId, useRef, useState } from "react";
import * as THREE from "three";

type IconName = "arrow" | "camera" | "compass" | "upload" | "spark" | "pin" | "close" | "play" | "search" | "heart";

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, React.ReactNode> = {
    arrow: <><path d="M5 12h14M14 6l6 6-6 6" /></>,
    camera: <><path d="M4 7h3l1.5-2h7L17 7h3v12H4Z" /><circle cx="12" cy="13" r="3.5" /></>,
    compass: <><circle cx="12" cy="12" r="9" /><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z" /></>,
    upload: <><path d="M12 16V4m-5 5 5-5 5 5" /><path d="M5 14v5h14v-5" /></>,
    spark: <path d="M12 2c.4 6.1 3.9 9.6 10 10-6.1.4-9.6 3.9-10 10-.4-6.1-3.9-9.6-10-10 6.1-.4 9.6-3.9 10-10Z" />,
    pin: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.3" /></>,
    close: <path d="m5 5 14 14M19 5 5 19" />,
    play: <path d="m9 7 8 5-8 5Z" />,
    search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></>,
    heart: <path d="M20 5.5a5 5 0 0 0-7.1 0L12 6.4l-.9-.9A5 5 0 0 0 4 12.6l8 7.6 8-7.6a5 5 0 0 0 0-7.1Z" />,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

const drops = [
  { title: "Flora Frequencies", artist: "Aya Nakamura", place: "Waterfront Plaza", distance: "0.8 km", image: "city" },
  { title: "Chromatic Memory", artist: "Lina Ortega", place: "Old Market Wall", distance: "1.4 km", image: "sculpture", position: "0% 0%" },
  { title: "Portal Studies No. 4", artist: "Studio Kibo", place: "Civic Arts Walk", distance: "2.1 km", image: "sculpture", position: "100% 100%" },
];

type CommunityDrop = { id: string; title: string; artist: string; place: string; prompt: string; image: string; createdAt: number };
const DROP_KEY = "artifex-community-drops-v1";
function readDrops(): CommunityDrop[] {
  try { return JSON.parse(localStorage.getItem(DROP_KEY) || "[]") as CommunityDrop[]; } catch { return []; }
}
async function smallImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * ratio)); canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.78);
}

function Logo() {
  return <span className="logo-crop" aria-label="Artifex">Artifex</span>;
}

function CreateModal({ close }: { close: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [place, setPlace] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState(1);
  async function publish() {
    if (!file) return;
    setSaving(true); setError("");
    try {
      const item: CommunityDrop = { id: crypto.randomUUID(), title: title.trim() || file.name.replace(/\.[^.]+$/, ""), artist: "You", place: place.trim() || "Anywhere · local draft", prompt: prompt.trim(), image: await smallImage(file), createdAt: Date.now() };
      const saved = [item, ...readDrops()].slice(0, 12);
      localStorage.setItem(DROP_KEY, JSON.stringify(saved));
      window.dispatchEvent(new Event("artifex-drops-updated"));
      close();
    } catch { setError("This image is too large to save in this browser. Try a smaller image."); }
    finally { setSaving(false); }
  }
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div className="create-modal" role="dialog" aria-modal="true" aria-labelledby="create-title">
        <div className="modal-head">
          <div><span>CREATE AN AR EXPERIENCE</span><h2 id="create-title">{step === 1 ? "Start with your art." : "Choose its new canvas."}</h2></div>
          <button onClick={close} aria-label="Close"><Icon name="close" /></button>
        </div>
        <div className="step-track"><span className="active">01 Artwork</span><i /><span className={step === 2 ? "active" : ""}>02 Location</span><i /><span>03 Publish</span></div>
        {step === 1 ? (
          <>
            <button className={`upload-zone ${file ? "has-file" : ""}`} onClick={() => input.current?.click()}>
              <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { const next = e.target.files?.[0]; if (next) { setFile(next); setPreview(URL.createObjectURL(next)); } }} />
              <span className="upload-icon"><Icon name={file ? "spark" : "upload"} /></span>
              {preview && <img src={preview} alt="Artwork preview" className="mb-2 max-h-24 max-w-40 rounded-lg object-contain" />}
              <strong>{file?.name || "Drop your artwork here"}</strong>
              <small>{file ? "Ready to place in the walking gallery" : "PNG, JPG or WEBP · choose an image"}</small>
            </button>
            <label className="mt-3 block text-xs text-[#adb9b3]">Artwork title<input value={title} onChange={e => setTitle(e.target.value)} placeholder="Name this piece" className="mt-1 min-h-11 w-full rounded-lg border border-white/10 bg-white/5 px-3 text-sm text-white" /></label>
            <label className="mt-3 block text-xs text-[#adb9b3]">Creative direction for the AI preview<input value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="e.g. make it feel like a floating garden" className="mt-1 min-h-11 w-full rounded-lg border border-white/10 bg-white/5 px-3 text-sm text-white" /></label>
            <div className="modal-note"><Icon name="spark" size={16} /><p><b>Your work stays yours.</b> You control the location, attribution, availability, and support options.</p></div>
          </>
        ) : (
          <div className="location-step">
            <div className="map-grid"><span className="map-pin"><Icon name="pin" /></span><span className="map-ring" /></div>
            <label><Icon name="search" size={17} /><input value={place} onChange={e => setPlace(e.target.value)} placeholder="Place name or anywhere (optional)" autoFocus /></label>
            <p className="absolute right-4 bottom-4 left-4 rounded-lg bg-[#0a1010]/90 p-3 text-xs leading-relaxed text-[#d4ddd8]">Choose any place name to describe where people might find it. This prototype saves drops on this device; publishing to a shared public map needs a connected server.</p>
          </div>
        )}
        {error && <p role="alert" className="mt-3 text-sm text-amber-200">{error}</p>}
        <div className="modal-actions"><button className="text-button" onClick={step === 1 ? close : () => setStep(1)}>{step === 1 ? "Cancel" : "Back"}</button><button className="button-primary" disabled={!file || saving} onClick={() => step === 1 ? setStep(2) : publish()}>{saving ? "Saving…" : step === 1 ? "Continue" : "Add to my gallery"} <Icon name="arrow" size={17} /></button></div>
      </div>
    </div>
  );
}

function Header({ create }: { create: () => void }) {
  return (
    <header className="site-header">
      <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><Logo /></button>
      <nav>
        <a href="#discover">Discover</a>
        <a href="#map">Live map</a>
        <a href="#artists">For artists</a>
        <a href="#about">How it works</a>
      </nav>
      <div className="header-actions">
        <button className="search-action" aria-label="Search Artifex"><Icon name="search" size={18} /></button>
        <button className="create-action" onClick={create}><Icon name="spark" size={15} /> Create a drop <span>↗</span></button>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero">
      <div className="hero-glow" />
      <div className="hero-copy">
        <div className="pill"><span /> AI · COMPUTER VISION · AR</div>
        <h1>The world is<br />your <em>canvas.</em></h1>
        <p>Turn original artwork into interactive experiences that live in the real world. Built for independent creators, discovered by everyone.</p>
        <div className="hero-actions">
          <a id="try-artifex" className="button-primary !text-sm" href="#ar"><Icon name="camera" size={18} /> Try ARtifex now <Icon name="arrow" size={17} /></a>
          <a className="button-secondary !text-sm" href="#discover"><Icon name="compass" size={18} /> Explore nearby</a>
        </div>
        <div className="hero-trust"><div className="avatar-stack"><i /><i /><i /></div><p><b>2,400+</b> independent artists<br />already placing new worlds</p></div>
      </div>
      <div className="hero-visual">
        <img src="/artifex-city-ar.png" alt="People experiencing a luminous augmented reality artwork in a city plaza" />
        <div className="scan-corners"><i /><i /><i /><i /></div>
        <div className="live-chip"><span /> LIVE AR EXPERIENCE</div>
        <a href="#ar" className="play-button" aria-label="Open the ARtifex webcam demo"><Icon name="play" size={22} /></a>
        <div className="art-credit">
          <div><small>FEATURED DROP · 01</small><strong>Bloom / After Dark</strong><span>by Amara Okafor</span></div>
          <div className="location-tag"><Icon name="pin" size={15} /> Harbor Plaza · 1.2 km</div>
        </div>
      </div>
      <div className="hero-index"><span>01</span><i /><span>04</span></div>
    </section>
  );
}

function Discover() {
  const [filter, setFilter] = useState("Near you");
  const [liked, setLiked] = useState<string[]>([]);
  const [community, setCommunity] = useState<CommunityDrop[]>([]);
  useEffect(() => { const update = () => setCommunity(readDrops()); update(); window.addEventListener("artifex-drops-updated", update); return () => window.removeEventListener("artifex-drops-updated", update); }, []);
  return (
    <section className="discover section" id="discover">
      <div className="section-title">
        <div><span className="kicker">EXPLORE THE LIVING GALLERY</span><h2>Art is happening<br />all around you.</h2></div>
        <p>Discover creator-owned experiences anchored to walls, plazas, parks, and unexpected corners of your city.</p>
      </div>
      <div className="filter-bar" id="map">
        <div>{["Near you", "New", "Most viewed", "Permanent"].map(item => <button className={filter === item ? "active" : ""} onClick={() => setFilter(item)} key={item}>{item}</button>)}</div>
        <button className="map-button"><Icon name="pin" size={16} /> View live map</button>
      </div>
      <div className="drop-grid">
        {community.map((drop, index) => <article className="drop-card" key={drop.id}>
          <div className="drop-image" style={{ backgroundImage: `url(${drop.image})` }}><span className="distance"><i /> YOUR DROP</span><button className={liked.includes(drop.id) ? "liked" : ""} onClick={() => setLiked(current => current.includes(drop.id) ? current.filter(item => item !== drop.id) : [...current, drop.id])} aria-label={`Save ${drop.title}`}><Icon name="heart" size={18} /></button></div>
          <div className="drop-meta"><div><small>YOUR DROP 0{index + 1}</small><h3>{drop.title}</h3><p>{drop.artist}{drop.prompt ? ` · ${drop.prompt}` : ""}</p></div><div className="place"><Icon name="pin" size={14} /><span>{drop.place}</span></div></div>
        </article>)}
        {drops.map((drop, index) => (
          <article className="drop-card" key={drop.title}>
            <div className={`drop-image ${drop.image}`} style={drop.position ? { backgroundPosition: drop.position } : undefined}>
              <span className="distance"><i /> LIVE · {drop.distance}</span>
              <button className={liked.includes(drop.title) ? "liked" : ""} onClick={() => setLiked(current => current.includes(drop.title) ? current.filter(item => item !== drop.title) : [...current, drop.title])} aria-label={`Save ${drop.title}`}><Icon name="heart" size={18} /></button>
              <div className="scan-brackets" />
            </div>
            <div className="drop-meta"><div><small>DROP 0{index + 1}</small><h3>{drop.title}</h3><p>{drop.artist}</p></div><div className="place"><Icon name="pin" size={14} /><span>{drop.place}</span></div></div>
          </article>
        ))}
      </div>
    </section>
  );
}

function CreatorSection({ create }: { create: () => void }) {
  return (
    <section className="creator-section" id="artists">
      <div className="creator-art">
        <div className="source-card"><span>YOUR ORIGINAL</span><div className="source-art" /></div>
        <div className="transform-line"><Icon name="spark" size={18} /><i /></div>
        <div className="world-card"><span>YOUR WORLD</span><img src="/artifex-city-ar.png" alt="" /></div>
      </div>
      <div className="creator-copy">
        <span className="kicker">BUILT FOR INDEPENDENT ARTISTS</span>
        <h2>From your studio<br />to the street.</h2>
        <p>You make the art. Artifex helps it move beyond the frame—transforming your work into an interactive, location-based experience in minutes.</p>
        <div className="creator-points">
          <div><b>01</b><span><strong>Upload your artwork</strong><small>Sketch, illustration, motion, 3D, or photography.</small></span></div>
          <div><b>02</b><span><strong>Shape it with AI</strong><small>Add motion, depth, sound, and interactive behavior.</small></span></div>
          <div><b>03</b><span><strong>Place it in the world</strong><small>Anchor it to a real location and publish through AR.</small></span></div>
        </div>
        <button className="button-primary" onClick={create}>Create your first drop <Icon name="arrow" size={17} /></button>
      </div>
    </section>
  );
}

function Values() {
  return (
    <section className="values section" id="about">
      <div><span className="kicker">THE ARTIFEX PROMISE</span><h2>A more open world<br />for art.</h2></div>
      <div className="value-grid">
        <article><span>01</span><Icon name="spark" /><h3>Creator owned</h3><p>Your name, your rights, your audience. Every experience keeps the artist at its center.</p></article>
        <article><span>02</span><Icon name="compass" /><h3>Accessible anywhere</h3><p>No gallery walls or expensive hardware—just a place, a phone, and a new way of seeing.</p></article>
        <article><span>03</span><Icon name="camera" /><h3>Made for wonder</h3><p>Computer vision and AR turn ordinary spaces into vivid, participatory encounters.</p></article>
      </div>
    </section>
  );
}

function Footer({ create }: { create: () => void }) {
  return (
    <footer>
      <div className="footer-cta"><Logo /><h2>Leave your mark<br />on the world.</h2><button onClick={create}>Start creating <Icon name="arrow" /></button></div>
      <div className="footer-bottom"><span>© 2025 Artifex. The world is your canvas.</span><div><a href="#discover">Discover</a><a href="#artists">For artists</a><a href="#about">About</a><a href="#">Instagram</a></div></div>
    </footer>
  );
}

const cameraWorks = [
  { title: "Prism Fold", medium: "Glass ribbon", colors: ["#d9faff", "#467bbf", "#7ce3ec"], path: "M103 47C62 25 38 64 71 85c28 18 110-5 114 30 4 34-111 26-119 53-8 25 50 35 79 12" },
  { title: "Soft Orbit", medium: "Sculptural knot", colors: ["#f5e6ff", "#794abd", "#bba4ff"], path: "M111 69c-53-54-112 46-40 74 42 17 118-48 83-87-30-34-84 14-68 64 13 44 81 68 100 20 15-38-31-64-75-71Z" },
  { title: "Cosmic Thread", medium: "Orbital light", colors: ["#fff0bd", "#cc4c83", "#e9a1cf"], path: "" },
];

function CameraArt({ index }: { index: number }) {
  const id = useId();
  const art = cameraWorks[index];
  const paint = `url(#${id})`;
  return (
    <svg viewBox="0 0 220 220" className="size-full overflow-visible" fill="none" aria-hidden="true">
      <defs><linearGradient id={id} x1="48" y1="33" x2="174" y2="191" gradientUnits="userSpaceOnUse">
        <stop stopColor={art.colors[0]} /><stop offset=".32" stopColor={art.colors[1]} /><stop offset=".56" stopColor={art.colors[0]} /><stop offset=".79" stopColor={art.colors[1]} /><stop offset="1" stopColor={art.colors[2]} />
      </linearGradient></defs>
      {art.path ? <>
        <path d={art.path} stroke={art.colors[1]} strokeWidth={index === 1 ? 33 : 23} strokeLinecap="round" />
        <path d={art.path} stroke={paint} strokeWidth={index === 1 ? 30 : 20} strokeLinecap="round" />
        <path d={art.path} transform="translate(-2 -5)" stroke={art.colors[0]} strokeOpacity=".6" strokeWidth="2" strokeLinecap="round" />
      </> : <>
        <circle cx="110" cy="110" r="39" fill={paint} /><circle cx="98" cy="94" r="9" fill="#fff4e0" opacity=".7" />
        {[-58, 5, 61].map(angle => <ellipse key={angle} cx="110" cy="110" rx="89" ry="42" transform={`rotate(${angle} 110 110)`} stroke={paint} strokeWidth="6" />)}
        <circle cx="53" cy="55" r="7" fill="#fbd1ef" /><circle cx="178" cy="146" r="5" fill="#ffe3b2" />
      </>}
    </svg>
  );
}

function ThreeArtwork({ selected }: { selected: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sceneState = useRef<{ renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; art: THREE.Group } | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: element, alpha: true, antialias: true });
    } catch {
      setFallback(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = THREE.sRGBEncoding;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xf2fff9, 0x25203f, 2.1));
    const key = new THREE.DirectionalLight(0xffffff, 2.3);
    key.position.set(2, 3, 5);
    scene.add(key);
    const rim = new THREE.PointLight(0x8debd0, 2.6, 10);
    rim.position.set(-3, 1, -2);
    scene.add(rim);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 30);
    camera.position.set(0, 0, 4.5);
    const art = new THREE.Group();
    scene.add(art);
    const resize = () => {
      const { width, height } = element.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();
    let frame = 0;
    const animate = () => {
      frame = requestAnimationFrame(animate);
      const time = performance.now() * 0.001;
      art.rotation.y += 0.003;
      art.rotation.x = Math.sin(time * 0.6) * 0.08;
      art.position.y = Math.sin(time * 1.15) * 0.04;
      renderer.render(scene, camera);
    };
    animate();
    sceneState.current = { renderer, scene, camera, art };
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      art.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach(material => material.dispose());
        }
      });
      renderer.dispose();
      sceneState.current = null;
    };
  }, []);

  useEffect(() => {
    const art = sceneState.current?.art;
    if (!art) return;
    art.traverse(object => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach(material => material.dispose());
      }
    });
    art.clear();
    const material = (color: number, metalness = 0.45) => new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.24, emissive: color, emissiveIntensity: 0.18 });
    if (selected === 0) {
      const points = Array.from({ length: 13 }, (_, i) => {
        const angle = i / 12 * Math.PI * 2;
        return new THREE.Vector3(Math.cos(angle) * (0.75 + 0.2 * Math.sin(angle * 2)), Math.sin(angle * 1.5) * 0.55, Math.sin(angle) * 0.7);
      });
      const curve = new THREE.CatmullRomCurve3(points, true, "catmullrom", 0.35);
      const ribbon = new THREE.Mesh(new THREE.TubeGeometry(curve, 180, 0.075, 14, true), material(0x74dff0, 0.78));
      art.add(ribbon);
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 1), material(0xe8fbff, 0.65));
      art.add(core);
    } else if (selected === 1) {
      const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.48, 0.13, 180, 18, 2, 3), material(0xb995ff, 0.7));
      art.add(knot);
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.87 + i * 0.12, 0.018, 10, 100), new THREE.MeshBasicMaterial({ color: i === 1 ? 0xf6a4df : 0x8acbff, transparent: true, opacity: 0.82 }));
        ring.rotation.set(0.55 + i * 0.55, i * 0.7, i * 0.28);
        art.add(ring);
      }
    } else {
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 24), material(0xe87eaf, 0.58));
      art.add(core);
      [0, 1, 2].forEach(i => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78 + i * 0.12, 0.035, 12, 100), material([0xffd48b, 0xff8cbd, 0xa98cff][i], 0.72));
        ring.rotation.set(i * 0.72, i * 0.9, i * 0.34);
        art.add(ring);
      });
      for (let i = 0; i < 5; i++) {
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), material(0xffe8c2, 0.35));
        const angle = i * Math.PI * 0.4;
        bead.position.set(Math.cos(angle) * 1.05, Math.sin(angle * 1.6) * 0.42, Math.sin(angle) * 0.8);
        art.add(bead);
      }
    }
    art.scale.setScalar(0.8);
  }, [selected]);

  return fallback ? <CameraArt index={selected} /> : <canvas ref={canvas} className="size-full" aria-hidden="true" />;
}

type HandPoint = { x: number; y: number; z?: number };
type MediaPipeResults = { multiHandLandmarks?: HandPoint[][] };
type MediaPipeHands = {
  setOptions(options: Record<string, number | boolean>): void;
  onResults(callback: (results: MediaPipeResults) => void): void;
  send(input: { image: HTMLVideoElement }): Promise<void>;
  close(): void | Promise<void>;
};
type MediaPipeHandsConstructor = new (options: { locateFile: (file: string) => string }) => MediaPipeHands;
let mediaPipeHandsLoad: Promise<MediaPipeHandsConstructor> | null = null;

function loadMediaPipeHands() {
  const w = window as Window & { Hands?: MediaPipeHandsConstructor };
  if (w.Hands) return Promise.resolve(w.Hands);
  if (!mediaPipeHandsLoad) mediaPipeHandsLoad = new Promise<MediaPipeHandsConstructor>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/hands.js";
    script.crossOrigin = "anonymous";
    script.onload = () => w.Hands ? resolve(w.Hands) : reject(new Error("Hand tracking failed to initialize"));
    script.onerror = () => reject(new Error("Could not download the hand tracking model"));
    document.head.appendChild(script);
  }).catch(error => { mediaPipeHandsLoad = null; throw error; });
  return mediaPipeHandsLoad;
}

function convexHull(points: HandPoint[]) {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: HandPoint, a: HandPoint, b: HandPoint) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: HandPoint[] = [], upper: HandPoint[] = [];
  for (const point of sorted) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) lower.pop(); lower.push(point); }
  for (const point of sorted.reverse()) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) upper.pop(); upper.push(point); }
  lower.pop(); upper.pop();
  return lower.concat(upper);
}

function CameraPage() {
  const heading = useRef<HTMLHeadingElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const uploadInput = useRef<HTMLInputElement>(null);
  const wrapCanvas = useRef<HTMLCanvasElement>(null);
  const uploadImage = useRef<HTMLImageElement | null>(null);
  const inferBusy = useRef(false);
  const request = useRef(0);
  const [camera, setCamera] = useState<"off" | "starting" | "live">("off");
  const [cameraFacing, setCameraFacing] = useState<"environment" | "user">("environment");
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState(0);
  const [scale, setScale] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [spot, setSpot] = useState({ x: 50, y: 49 });
  const [uploaded, setUploaded] = useState("");
  const [artworkName, setArtworkName] = useState("");
  const [aiEnabled, setAiEnabled] = useState(false);
  const [handMode, setHandMode] = useState(false);
  const [handPoints, setHandPoints] = useState<HandPoint[] | null>(null);
  const [handStatus, setHandStatus] = useState("");
  const [surfaceFit, setSurfaceFit] = useState(false);
  const [surfaceRect, setSurfaceRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const surfaceDragStart = useRef<{ x: number; y: number } | null>(null);
  const surfaceRectRef = useRef(surfaceRect);
  surfaceRectRef.current = surfaceRect;
  const surfaceSelectionVersion = useRef(0);
  const [trackingStatus, setTrackingStatus] = useState("");
  const [trackingConfidence, setTrackingConfidence] = useState<number | null>(null);
  const [aiStatus, setAiStatus] = useState("AI object wrap is off");
  const [classes, setClasses] = useState<string[]>([]);
  const [objectClass, setObjectClass] = useState("");
  const [mask, setMask] = useState<{ width: number; height: number; legend: Record<string, number[]>; data: Uint8ClampedArray } | null>(null);
  const [direction, setDirection] = useState("");
  const [worldAR, setWorldAR] = useState(false);
  const [worldARSupported, setWorldARSupported] = useState(false);
  const xrCleanup = useRef<(() => void) | null>(null);
  const reset = () => { setScale(100); setRotation(0); setSpot({ x: 50, y: 49 }); };

  useEffect(() => {
    if (!handMode || camera !== "live" || !uploaded) { setHandPoints(null); return; }
    let alive = true, busy = false, timer = 0;
    let hands: MediaPipeHands | null = null;
    let previous: HandPoint[] | null = null;
    setHandStatus("Loading hand tracker…");
    (async () => {
      try {
        const Hands = await loadMediaPipeHands();
        if (!alive) return;
        hands = new Hands({ locateFile: file => `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/${file}` });
        hands.setOptions({ maxNumHands: 1, modelComplexity: 0, minDetectionConfidence: 0.55, minTrackingConfidence: 0.5 });
        hands.onResults(results => {
          if (!alive) return;
          const points = results.multiHandLandmarks?.[0];
          if (!points?.length) { previous = null; setHandPoints(null); setHandStatus("Show one open hand in the center of the camera."); return; }
          const smoothed = points.map((point, index) => ({
            x: previous ? previous[index].x * 0.35 + point.x * 0.65 : point.x,
            y: previous ? previous[index].y * 0.35 + point.y * 0.65 : point.y,
            z: point.z,
          }));
          previous = smoothed;
          setHandPoints(smoothed);
          setHandStatus("Hand locked — move it slowly to keep the artwork aligned.");
        });
        setHandStatus("Show one open hand in the center of the camera.");
        const scan = async () => {
          if (!alive) return;
          const source = video.current;
          if (!busy && source && source.readyState >= 2) {
            busy = true;
            try { await hands?.send({ image: source }); }
            catch { if (alive) setHandStatus("Hand tracking paused — keep your hand visible and try again."); }
            finally { busy = false; }
          }
          if (alive) timer = window.setTimeout(scan, 65);
        };
        void scan();
      } catch (error) {
        if (alive) setHandStatus(error instanceof Error ? error.message : "Hand tracker could not start.");
      }
    })();
    return () => { alive = false; window.clearTimeout(timer); void hands?.close(); };
  }, [handMode, camera, uploaded]);

  useEffect(() => {
    const canvas = wrapCanvas.current;
    if (!canvas || !handMode || camera !== "live" || !handPoints || !uploadImage.current?.complete) return;
    const source = video.current;
    const width = source?.videoWidth || 0, height = source?.videoHeight || 0;
    if (!width || !height) return;
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    const points = convexHull(handPoints).map(point => ({ x: point.x * width, y: point.y * height }));
    if (points.length < 3) return;
    const minX = Math.min(...points.map(point => point.x)), maxX = Math.max(...points.map(point => point.x));
    const minY = Math.min(...points.map(point => point.y)), maxY = Math.max(...points.map(point => point.y));
    const boxWidth = maxX - minX, boxHeight = maxY - minY;
    if (boxWidth < width * 0.035 || boxHeight < height * 0.04) return;
    ctx.drawImage(uploadImage.current, minX, minY, boxWidth, boxHeight);
    ctx.globalCompositeOperation = "destination-in";
    ctx.beginPath(); ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = "source-atop";
    const shade = ctx.createRadialGradient(minX + boxWidth * 0.5, minY + boxHeight * 0.52, boxHeight * 0.08, minX + boxWidth * 0.5, minY + boxHeight * 0.52, Math.max(boxWidth, boxHeight) * 0.72);
    shade.addColorStop(0, "rgba(255,255,255,.12)"); shade.addColorStop(0.7, "rgba(0,0,0,.04)"); shade.addColorStop(1, "rgba(0,0,0,.38)");
    ctx.fillStyle = shade; ctx.fillRect(minX, minY, boxWidth, boxHeight);
    ctx.globalCompositeOperation = "source-over";
  }, [handMode, camera, handPoints, uploaded]);

  // Track the manually selected surface in camera frames using normalized
  // cross-correlation of its visual texture. This keeps a flat target such as
  // a keyboard anchored as the camera shifts, even when semantic AI mislabels it.
  useEffect(() => {
    if (camera !== "live" || !surfaceFit) { setTrackingStatus(""); return; }
    let alive = true;
    let raf = 0;
    let lastFrame = 0;
    const frameWidth = 320;
    const view = video.current?.parentElement;
    const viewBox = view?.getBoundingClientRect();
    const frameHeight = Math.max(180, Math.min(420, Math.round(frameWidth * ((viewBox?.height || 320) / (viewBox?.width || 320)))));
    const trackerCanvas = document.createElement("canvas");
    trackerCanvas.width = frameWidth; trackerCanvas.height = frameHeight;
    const trackerCtx = trackerCanvas.getContext("2d", { willReadFrequently: true });
    const patchSize = 24;
    let template: Float32Array | null = null;
    let tracked: { x: number; y: number; width: number; height: number } | null = null;
    let currentVersion = -1;
    let lostFrames = 0;

    const drawCamera = () => {
      const source = video.current;
      if (!source || !trackerCtx || source.readyState < 2 || !source.videoWidth || !source.videoHeight) return null;
      const aspect = frameWidth / frameHeight;
      const sourceAspect = source.videoWidth / source.videoHeight;
      let sx = 0, sy = 0, sw = source.videoWidth, sh = source.videoHeight;
      if (sourceAspect > aspect) { sw = source.videoHeight * aspect; sx = (source.videoWidth - sw) / 2; }
      else { sh = source.videoWidth / aspect; sy = (source.videoHeight - sh) / 2; }
      trackerCtx.drawImage(source, sx, sy, sw, sh, 0, 0, frameWidth, frameHeight);
      return trackerCtx.getImageData(0, 0, frameWidth, frameHeight).data;
    };
    const normalizedPatch = (pixels: Uint8ClampedArray, box: { x: number; y: number; width: number; height: number }) => {
      const values = new Float32Array(patchSize * patchSize);
      let mean = 0;
      for (let py = 0; py < patchSize; py++) for (let px = 0; px < patchSize; px++) {
        const x = Math.max(0, Math.min(frameWidth - 1, Math.round(box.x + (px + 0.5) / patchSize * box.width)));
        const y = Math.max(0, Math.min(frameHeight - 1, Math.round(box.y + (py + 0.5) / patchSize * box.height)));
        const offset = (y * frameWidth + x) * 4;
        const luma = pixels[offset] * 0.299 + pixels[offset + 1] * 0.587 + pixels[offset + 2] * 0.114;
        values[py * patchSize + px] = luma; mean += luma;
      }
      mean /= values.length;
      let norm = 0;
      for (let i = 0; i < values.length; i++) { values[i] -= mean; norm += values[i] * values[i]; }
      norm = Math.sqrt(norm) || 1;
      for (let i = 0; i < values.length; i++) values[i] /= norm;
      return values;
    };
    const correlate = (pixels: Uint8ClampedArray, box: { x: number; y: number; width: number; height: number }) => {
      if (!template) return -1;
      const candidate = normalizedPatch(pixels, box);
      let score = 0;
      for (let i = 0; i < candidate.length; i++) score += template[i] * candidate[i];
      return score;
    };

    const step = (time: number) => {
      if (!alive) return;
      raf = requestAnimationFrame(step);
      if (time - lastFrame < 140) return;
      lastFrame = time;
      const pixels = drawCamera();
      if (!pixels) return;
      if (surfaceDragStart.current) return;

      if (currentVersion !== surfaceSelectionVersion.current) {
        const rect = surfaceRectRef.current;
        currentVersion = surfaceSelectionVersion.current;
        if (!rect || rect.width < 0.03 || rect.height < 0.03) { template = null; tracked = null; return; }
        tracked = { x: rect.left * frameWidth, y: rect.top * frameHeight, width: rect.width * frameWidth, height: rect.height * frameHeight };
        template = normalizedPatch(pixels, tracked);
        lostFrames = 0;
        setTrackingConfidence(0);
        setTrackingStatus("Learning the surface pattern — hold the camera steady.");
        return;
      }
      const oldTracked = tracked;
      if (!template || !oldTracked) return;

      const search = (anchor: { x: number; y: number; width: number; height: number }, radius: number, stride: number, scales: number[]) => {
        let best = { score: -1, x: anchor.x, y: anchor.y, width: anchor.width, height: anchor.height };
        for (const scale of scales) {
          const width = anchor.width * scale, height = anchor.height * scale;
          const minX = Math.max(0, Math.round(anchor.x + anchor.width / 2 - width / 2 - radius));
          const maxX = Math.min(frameWidth - width, Math.round(anchor.x + anchor.width / 2 - width / 2 + radius));
          const minY = Math.max(0, Math.round(anchor.y + anchor.height / 2 - height / 2 - radius));
          const maxY = Math.min(frameHeight - height, Math.round(anchor.y + anchor.height / 2 - height / 2 + radius));
          for (let y = minY; y <= maxY; y += stride) for (let x = minX; x <= maxX; x += stride) {
            const candidate = { x, y, width, height };
            const score = correlate(pixels, candidate);
            if (score > best.score) best = { score, ...candidate };
          }
        }
        return best;
      };
      let best = search(oldTracked, 42, 5, [0.94, 1, 1.06]);
      if (best.score < 0.38) {
        const recovered = search(oldTracked, Math.round(frameWidth * 0.28), 12, [0.84, 1, 1.16]);
        if (recovered.score >= 0.48) best = recovered;
      }
      if (best.score >= 0.38) {
        best = search(best, 5, 1, [best.width / oldTracked.width]);
        lostFrames = 0;
        const confidence = Math.max(0, Math.min(100, Math.round((best.score - 0.2) / 0.65 * 100)));
        setTrackingConfidence(confidence);
        const smooth = best.score > 0.72 ? 0.78 : 0.58;
        tracked = {
          x: oldTracked.x * (1 - smooth) + best.x * smooth,
          y: oldTracked.y * (1 - smooth) + best.y * smooth,
          width: oldTracked.width * (1 - smooth) + best.width * smooth,
          height: oldTracked.height * (1 - smooth) + best.height * smooth,
        };
        setSurfaceRect({ left: tracked.x / frameWidth, top: tracked.y / frameHeight, width: tracked.width / frameWidth, height: tracked.height / frameHeight });
        if (best.score > 0.78 && template) {
          const fresh = normalizedPatch(pixels, best);
          let norm = 0;
          for (let i = 0; i < template.length; i++) { template[i] = template[i] * 0.96 + fresh[i] * 0.04; norm += template[i] * template[i]; }
          norm = Math.sqrt(norm) || 1;
          for (let i = 0; i < template.length; i++) template[i] /= norm;
        }
        setTrackingStatus(confidence >= 72 ? `Surface locked · ${confidence}% tracking quality.` : `Tracking surface · ${confidence}% quality. Move slowly and keep it visible.`);
      } else {
        lostFrames++;
        setTrackingConfidence(0);
        if (lostFrames === 1 || lostFrames % 4 === 0) setTrackingStatus("Reacquiring surface — sweep slowly until its pattern is visible again.");
      }
    };
    raf = requestAnimationFrame(step);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [camera, surfaceFit]);

  useEffect(() => {
    heading.current?.focus();
    window.scrollTo(0, 0);
    return () => {
      request.current++;
      xrCleanup.current?.();
      stream.current?.getTracks().forEach(track => track.stop());
      stream.current = null;
    };
  }, []);

  useEffect(() => {
    const xr = (navigator as Navigator & { xr?: { isSessionSupported?: (mode: string) => Promise<boolean> } }).xr;
    let alive = true;
    xr?.isSessionSupported?.("immersive-ar").then(value => { if (alive) setWorldARSupported(value); }).catch(() => { if (alive) setWorldARSupported(false); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (handMode) return;
    if (!aiEnabled) { setAiStatus("AI object wrap is off"); return; }
    let alive = true;
    let timer = 0;
    let model: import("@tensorflow-models/deeplab").SemanticSegmentation | null = null;
    setAiStatus(uploaded ? "Loading AI to understand your artwork…" : camera === "live" ? "Loading the on-device AI model…" : "Turn on the camera or upload artwork to scan.");
    if (!uploaded && camera !== "live") return;
    (async () => {
      try {
        const tf = await import("@tensorflow/tfjs");
        await tf.ready();
        const deeplab = await import("@tensorflow-models/deeplab");
        // ADE20K covers more everyday indoor objects than Pascal VOC.
        model = await deeplab.load({ base: "ade20k", quantizationBytes: 2 });
        if (!alive) { await model.dispose(); return; }
        setAiStatus("Looking for an object…");
        const scan = async () => {
          const currentVideo = video.current;
          if (!alive) return;
          const input = camera === "live" && currentVideo && currentVideo.readyState >= 2 ? currentVideo : uploaded && uploadImage.current?.complete ? uploadImage.current : null;
          if (input && !inferBusy.current) {
            inferBusy.current = true;
            try {
              const result = await model!.segment(input);
              if (alive) {
                const scenery = new Set(["background", "wall", "floor", "ceiling", "sky", "road", "sidewalk", "earth", "field", "grass", "mountain", "sea", "river", "water", "cloud", "building"]);
                const names = Object.keys(result.legend).filter(name => !scenery.has(name.toLowerCase()));
                const areas = new Map(names.map(name => [name, 0]));
                const colorNames = new Map(names.map(name => [result.legend[name].join(","), name]));
                for (let i = 0; i < result.width * result.height; i++) {
                  const offset = i * 4;
                  const name = colorNames.get(`${result.segmentationMap[offset]},${result.segmentationMap[offset + 1]},${result.segmentationMap[offset + 2]}`);
                  if (name) areas.set(name, (areas.get(name) || 0) + 1);
                }
                names.sort((a, b) => (areas.get(b) || 0) - (areas.get(a) || 0));
                setMask({ width: result.width, height: result.height, legend: result.legend, data: result.segmentationMap });
                setClasses(names);
                setObjectClass(current => names.includes(current) ? current : names[0] || "");
                setAiStatus(names.length ? `AI found ${names.slice(0, 3).join(", ")}${names.length > 3 ? "…" : ""}` : "No clear object yet — try another image or move the camera slowly");
              }
            } catch { if (alive) setAiStatus("AI scan hit a snag. Try moving the camera or reload the model."); }
            finally { inferBusy.current = false; }
          }
          // Keep refreshing the mask while the camera is live, even when an
          // artwork has been uploaded. Otherwise we only capture one stale frame.
          if (alive && camera === "live") timer = window.setTimeout(scan, 500);
        };
        scan();
      } catch (error) { if (alive) setAiStatus(`Could not load the AI model: ${error instanceof Error ? error.message.slice(0, 100) : "check your connection"}`); }
    })();
    return () => { alive = false; window.clearTimeout(timer); model?.dispose(); };
  }, [aiEnabled, camera, uploaded, handMode]);

  useEffect(() => {
    const canvas = wrapCanvas.current;
    if (handMode || !canvas || !mask || !objectClass || !uploadImage.current?.complete) return;
    const color = mask.legend[objectClass]; if (!color) return;
    canvas.width = mask.width; canvas.height = mask.height;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    const pixels = new ImageData(mask.width, mask.height);
    const pixelCount = mask.width * mask.height;
    const labels = new Int32Array(pixelCount);
    const queue = new Int32Array(pixelCount);
    let nextLabel = 0, bestLabel = 0, bestScore = 0;
    for (let i = 0; i < pixelCount; i++) {
      const source = i * 4;
      if (labels[i] || mask.data[source] !== color[0] || mask.data[source + 1] !== color[1] || mask.data[source + 2] !== color[2]) continue;
      const label = ++nextLabel;
      let head = 0, tail = 0, sumX = 0, sumY = 0;
      labels[i] = label; queue[tail++] = i;
      while (head < tail) {
        const at = queue[head++], x = at % mask.width, y = Math.floor(at / mask.width);
        sumX += x; sumY += y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || nx >= mask.width || ny < 0 || ny >= mask.height) continue;
          const ni = ny * mask.width + nx, no = ni * 4;
          if (labels[ni] || mask.data[no] !== color[0] || mask.data[no + 1] !== color[1] || mask.data[no + 2] !== color[2]) continue;
          labels[ni] = label; queue[tail++] = ni;
        }
      }
      const cx = sumX / tail / mask.width - 0.5, cy = sumY / tail / mask.height - 0.5;
      const centerDistance = Math.min(1, Math.hypot(cx, cy) / Math.SQRT1_2);
      const score = tail * (1.35 - centerDistance);
      if (score > bestScore) { bestScore = score; bestLabel = label; }
    }
    let minX = mask.width, minY = mask.height, maxX = -1, maxY = -1;
    const rowBounds = Array.from({ length: mask.height }, () => [mask.width, -1]);
    for (let i = 0; i < pixelCount; i++) if (labels[i] === bestLabel && bestLabel) {
      const source = i * 4, x = i % mask.width, y = Math.floor(i / mask.width);
      pixels.data[source + 3] = 255;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      rowBounds[y][0] = Math.min(rowBounds[y][0], x); rowBounds[y][1] = Math.max(rowBounds[y][1], x);
    }
    if (maxX < 0) { ctx.clearRect(0, 0, canvas.width, canvas.height); return; }
    const img = uploadImage.current;
    const maskCanvas = document.createElement("canvas"); maskCanvas.width = mask.width; maskCanvas.height = mask.height;
    maskCanvas.getContext("2d")!.putImageData(pixels, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const inputIsArtwork = uploaded && camera !== "live";
    const sourceY0 = inputIsArtwork ? 0 : minY;
    const sourceYSpan = inputIsArtwork ? mask.height : maxY - minY + 1;
    for (let y = minY; y <= maxY; y++) {
      const [left, right] = rowBounds[y];
      if (right < left) continue;
      const sourceY = (y - sourceY0) / sourceYSpan * img.naturalHeight;
      const sourceHeight = Math.max(1, img.naturalHeight / sourceYSpan);
      ctx.drawImage(img, 0, sourceY, img.naturalWidth, sourceHeight, left, y, right - left + 1, 1.25);
    }
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(maskCanvas, 0, 0);
    ctx.globalCompositeOperation = "source-atop";
    const curvature = ctx.createLinearGradient(minX, 0, maxX, 0);
    curvature.addColorStop(0, "rgba(0,0,0,.52)"); curvature.addColorStop(0.16, "rgba(0,0,0,.15)"); curvature.addColorStop(0.5, "rgba(255,255,255,.08)"); curvature.addColorStop(0.84, "rgba(0,0,0,.15)"); curvature.addColorStop(1, "rgba(0,0,0,.52)");
    ctx.fillStyle = curvature; ctx.fillRect(minX, minY, maxX - minX + 1, maxY - minY + 1);
    ctx.globalCompositeOperation = "source-over";
  }, [mask, objectClass, uploaded, camera, handMode]);

  function chooseArtwork(file?: File) {
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file); setUploaded(url); setArtworkName(file.name);
    const img = new Image(); img.onload = () => { uploadImage.current = img; setMask(current => current ? { ...current } : null); }; img.src = url;
  }
  function useSampleArtwork() {
    const url = "/artifex-city-ar.png";
    setUploaded(url); setArtworkName("City light sample");
    const img = new Image(); img.onload = () => { uploadImage.current = img; }; img.src = url;
  }
  const promptStyle = (() => {
    const idea = direction.toLowerCase();
    if (/mono|black and white|noir/.test(idea)) return "grayscale(1) contrast(1.12)";
    if (/warm|gold|sun|autumn|amber/.test(idea)) return "sepia(.35) saturate(1.35) hue-rotate(-8deg)";
    if (/dream|soft|pastel|gentle/.test(idea)) return "saturate(.82) brightness(1.12)";
    if (/cosmic|neon|cyber|electric/.test(idea)) return "saturate(1.65) hue-rotate(18deg) contrast(1.08)";
    if (/ocean|ice|cool|blue/.test(idea)) return "saturate(1.25) hue-rotate(28deg)";
    return "none";
  })();
  const aiMessage = aiEnabled && camera !== "live" && uploaded
    ? `Artwork ready. Enable the camera to detect a live object and track its silhouette.`
    : aiStatus;

  function switchCamera() {
    const next = cameraFacing === "environment" ? "user" : "environment";
    setSurfaceFit(false);
    setSurfaceRect(null);
    setTrackingConfidence(null);
    setTrackingStatus("");
    stopCamera();
    void startCamera(next);
  }

  async function saveCameraMoment() {
    const source = video.current;
    const view = source?.parentElement?.getBoundingClientRect();
    if (!source || source.readyState < 2 || !source.videoWidth || !source.videoHeight || !view?.width || !view.height) {
      setMessage("Wait for the live camera picture before saving a camera moment.");
      return;
    }
    const viewAspect = view.width / view.height;
    const sourceAspect = source.videoWidth / source.videoHeight;
    let sx = 0, sy = 0, sw = source.videoWidth, sh = source.videoHeight;
    if (sourceAspect > viewAspect) { sw = source.videoHeight * viewAspect; sx = (source.videoWidth - sw) / 2; }
    else { sh = source.videoWidth / viewAspect; sy = (source.videoHeight - sh) / 2; }
    const factor = Math.min(1, 1920 / Math.max(sw, sh));
    const width = Math.max(1, Math.round(sw * factor)), height = Math.max(1, Math.round(sh * factor));
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) { setMessage("Could not prepare the camera capture on this device."); return; }
    context.drawImage(source, sx, sy, sw, sh, 0, 0, width, height);
    const overlay = wrapCanvas.current;
    if ((handMode || aiEnabled) && overlay?.width && overlay.height) {
      context.save();
      context.filter = handMode ? `${promptStyle} brightness(1.16) saturate(1.22)` : promptStyle;
      context.drawImage(overlay, sx, sy, sw, sh, 0, 0, width, height);
      context.restore();
    } else if (surfaceFit && surfaceRect && uploadImage.current?.complete) {
      const left = surfaceRect.left * width, top = surfaceRect.top * height;
      const boxWidth = surfaceRect.width * width, boxHeight = surfaceRect.height * height;
      context.save();
      context.translate(left + boxWidth / 2, top + boxHeight / 2);
      context.rotate(rotation * Math.PI / 180);
      context.filter = `${promptStyle} brightness(1.12) saturate(1.15)`;
      context.globalAlpha = 0.98;
      context.drawImage(uploadImage.current, -boxWidth / 2, -boxHeight / 2, boxWidth, boxHeight);
      context.restore();
    }
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
    if (!blob) { setMessage("The browser could not export this camera capture."); return; }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `artifex-camera-${new Date().toISOString().replace(/[:.]/g, "-")}.png`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage("Camera moment saved as a PNG.");
  }

  async function startWorldAR() {
    const xr = (navigator as Navigator & { xr?: { requestSession?: (mode: string, options: object) => Promise<any> } }).xr;
    if (!xr?.requestSession) { setMessage("World AR is not supported in this browser. Try Chrome on an ARCore compatible Android phone."); return; }
    let session: any;
    try {
      session = await xr.requestSession("immersive-ar", { requiredFeatures: ["hit-test"], optionalFeatures: ["anchors"] });
      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor(0x000000, 0); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType("local");
      renderer.domElement.style.cssText = "position:fixed;inset:0;width:100vw;height:100dvh;z-index:9999;touch-action:none";
      document.body.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 2));
      const keyLight = new THREE.DirectionalLight(0xffffff, 2); keyLight.position.set(1, 3, 2); scene.add(keyLight);
      const xrCamera = new THREE.PerspectiveCamera();
      const reticle = new THREE.Mesh(new THREE.RingGeometry(0.09, 0.12, 32), new THREE.MeshBasicMaterial({ color: 0xb8efcf }));
      reticle.rotation.x = -Math.PI / 2; reticle.matrixAutoUpdate = false; scene.add(reticle);
      const artwork = new THREE.Group(); artwork.matrixAutoUpdate = false; artwork.visible = false; scene.add(artwork);
      if (uploaded) {
        const texture = await new THREE.TextureLoader().loadAsync(uploaded);
        texture.encoding = THREE.sRGBEncoding;
        const ratio = texture.image.width / texture.image.height;
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.65 * ratio, 0.65), new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide }));
        artwork.add(plane);
      } else {
        const sculpture = new THREE.Mesh(new THREE.TorusKnotGeometry(0.18, 0.055, 100, 14), new THREE.MeshStandardMaterial({ color: [0x74dff0, 0xb995ff, 0xe87eaf][selected], metalness: 0.45, roughness: 0.22, emissive: [0x164955, 0x392252, 0x54283e][selected], emissiveIntensity: 0.6 }));
        artwork.add(sculpture);
      }
      await renderer.xr.setSession(session);
      const viewerSpace = await session.requestReferenceSpace("viewer");
      const hitSource = await session.requestHitTestSource({ space: viewerSpace });
      let placed = false;
      let latestHit: any = null;
      const place = () => { if (latestHit) { artwork.matrix.fromArray(latestHit.transform.matrix); artwork.visible = true; placed = true; } };
      session.addEventListener("select", place);
      session.addEventListener("end", () => {
        renderer.setAnimationLoop(null); hitSource.cancel(); renderer.dispose(); renderer.domElement.remove(); setWorldAR(false); xrCleanup.current = null;
      }, { once: true });
      renderer.setAnimationLoop((_time, frame) => {
        if (frame && !placed) {
          const referenceSpace = renderer.xr.getReferenceSpace();
          const hits = referenceSpace ? frame.getHitTestResults(hitSource) : [];
          latestHit = hits[0]?.getPose(referenceSpace!);
          if (latestHit) { reticle.matrix.fromArray(latestHit.transform.matrix); reticle.visible = true; artwork.matrix.fromArray(latestHit.transform.matrix); artwork.visible = true; }
          else { reticle.visible = false; artwork.visible = false; }
        }
        renderer.render(scene, xrCamera);
      });
      xrCleanup.current = () => { if (session && session.visibilityState !== "ended") void session.end(); };
      setWorldAR(true); setMessage("");
    } catch (error) {
      if (session) void session.end().catch(() => undefined);
      setMessage(error instanceof Error ? `Couldn’t start world AR: ${error.message}` : "Couldn’t start world AR. Check camera permission and AR support.");
    }
  }

  function stopCamera() {
    request.current++;
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setTrackingConfidence(null);
    setCamera("off");
  }

  async function startCamera(facing: "environment" | "user" = cameraFacing) {
    const token = ++request.current;
    setMessage("");
    setCameraFacing(facing);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage("Camera access isn’t available here. Open Artifex in a secure browser tab, or keep using the sample scene.");
      return;
    }
    setCamera("starting");
    try {
      const feed = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing } }, audio: false });
      if (request.current !== token || !video.current) {
        feed.getTracks().forEach(track => track.stop());
        return;
      }
      stream.current = feed;
      video.current.srcObject = feed;
      feed.getVideoTracks().forEach(track => track.addEventListener("ended", () => {
        if (request.current !== token) return;
        stopCamera();
        setMessage("The camera disconnected. You can reconnect it or keep using the sample scene.");
      }, { once: true }));
      await video.current.play();
      if (request.current === token) setCamera("live");
    } catch (error) {
      if (request.current !== token) return;
      stopCamera();
      const name = error instanceof Error ? error.name : "";
      setMessage(name === "NotAllowedError" ? "Camera access was blocked. Allow camera access in your browser settings and try again." : name === "NotFoundError" ? "No camera was found. Connect a webcam or try the sample scene." : "Couldn’t start the camera. Check whether another app is using it and try again.");
    }
  }

  return (
    <div className="min-h-dvh bg-[#0a0c0c]">
      <header className="flex min-h-[96px] items-center justify-between gap-3 border-b border-white/10 bg-[#090b0b] px-4 sm:px-[4vw]">
        <a href="#" aria-label="Artifex home"><Logo /></a>
        <a href="#" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 px-3 text-sm text-[#e1e8e4] hover:bg-white/10"><Icon name="arrow" size={16} /> Back to gallery</a>
      </header>
      <main className="mx-auto max-w-[1540px] px-4 py-7 sm:px-[4vw] sm:py-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[.16em] text-[#b8efcf]"><Icon name="spark" size={15} /> ARTIFEX STUDIO</p>
            <h1 ref={heading} tabIndex={-1} className="text-4xl tracking-tight sm:text-5xl">Art in your space.</h1>
            <p className="mt-2 text-sm text-[#adb9b3]">On a supported phone, scan a surface, place your art, then walk around it.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="button-secondary !text-sm" onClick={camera === "off" ? () => { void startCamera(); } : stopCamera}>
              <Icon name={camera === "off" ? "camera" : "close"} size={18} /> {camera === "off" ? "Enable camera" : camera === "starting" ? "Cancel camera request" : "Turn off camera"}
            </button>
            {camera === "live" && <button className="button-secondary !text-sm" onClick={switchCamera} title="Switch between the front and rear cameras">Flip camera · {cameraFacing === "environment" ? "Rear" : "Front"}</button>}
            {camera === "live" && <button className="button-secondary !text-sm" onClick={() => { void saveCameraMoment(); }} title="Save the live camera view with your artwork as a PNG"><Icon name="camera" size={18} /> Save camera moment</button>}
            <button className="button-primary !text-sm" onClick={startWorldAR} disabled={worldAR} title={worldARSupported ? "Start camera tracked AR" : "Requires a browser and phone with WebXR AR support"}>
              <Icon name="compass" size={18} /> {worldAR ? "AR is running" : worldARSupported ? "Start world AR" : "Try phone AR"}
            </button>
          </div>
        </div>
        {message && <p role="status" className="mb-4 rounded-xl border border-[#7b6242] bg-[#2c231a] px-4 py-3 text-sm text-[#ffe1b9]">{message}</p>}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_318px]">
          <section aria-label="Camera preview" className="relative isolate min-h-[390px] overflow-hidden rounded-[22px] border border-white/15 bg-[#18211f] sm:min-h-[535px]">
            <svg className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 1000 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
              <defs>
                <linearGradient id="room-wall" x2="1" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#466359" /><stop offset="1" stopColor="#212b2d" /></linearGradient>
              </defs>
              <path d="M0 0h1000v640H0Z" fill="url(#room-wall)" /><path d="M814 0h186v640H814Z" fill="#263230" />
              <path d="M0 440h814l186-65v265H0Z" fill="#192120" />
              <path d="M0 440h814l186-65M240 440 32 640m392-200-67 200m235-200 77 200m84-200 250 168M0 485h1000M0 550h1000" stroke="#d0e3d8" strokeOpacity=".14" />
              <path d="M25 0h110v427H25Z" fill="#c4f1e0" opacity=".09" /><path d="M148 0h31v426h-31Z" fill="#c4f1e0" opacity=".06" />
            </svg>
            <video ref={video} muted playsInline className={`pointer-events-none absolute inset-0 size-full object-cover ${camera === "live" ? "" : "opacity-0"}`} />
            <button
              aria-label={surfaceFit ? "Drag across the flat surface to fit artwork" : "Position artwork in the viewfinder. Use arrow keys to move it or Enter to center it."}
              className={`absolute inset-0 z-10 cursor-crosshair rounded-[22px] focus-visible:!outline-offset-[-5px] ${surfaceFit ? "touch-none" : ""}`}
              onPointerDown={event => {
                if (!surfaceFit) return;
                const bounds = event.currentTarget.getBoundingClientRect();
                const point = { x: (event.clientX - bounds.left) / bounds.width, y: (event.clientY - bounds.top) / bounds.height };
                surfaceDragStart.current = point;
                event.currentTarget.setPointerCapture(event.pointerId);
                const initialRect = { left: point.x, top: point.y, width: 0, height: 0 };
                surfaceRectRef.current = initialRect;
                setSurfaceRect(initialRect);
              }}
              onPointerMove={event => {
                const start = surfaceDragStart.current;
                if (!surfaceFit || !start) return;
                const bounds = event.currentTarget.getBoundingClientRect();
                const x = (event.clientX - bounds.left) / bounds.width, y = (event.clientY - bounds.top) / bounds.height;
                const nextRect = { left: Math.min(start.x, x), top: Math.min(start.y, y), width: Math.abs(x - start.x), height: Math.abs(y - start.y) };
                surfaceRectRef.current = nextRect;
                setSurfaceRect(nextRect);
              }}
              onPointerUp={event => {
                const start = surfaceDragStart.current;
                surfaceDragStart.current = null;
                if (!surfaceFit || !start) return;
                const bounds = event.currentTarget.getBoundingClientRect();
                const x = (event.clientX - bounds.left) / bounds.width, y = (event.clientY - bounds.top) / bounds.height;
                const rect = { left: Math.min(start.x, x), top: Math.min(start.y, y), width: Math.abs(x - start.x), height: Math.abs(y - start.y) };
                surfaceRectRef.current = rect;
                setSurfaceRect(rect);
                if (rect.width > 0.03 && rect.height > 0.03) surfaceSelectionVersion.current++;
              }}
              onClick={event => {
                if (surfaceFit) return;
                if (!event.detail) { setSpot({ x: 50, y: 49 }); return; }
                const bounds = event.currentTarget.getBoundingClientRect();
                setSpot({ x: Math.min(86, Math.max(14, (event.clientX - bounds.left) / bounds.width * 100)), y: Math.min(76, Math.max(24, (event.clientY - bounds.top) / bounds.height * 100)) });
              }}
              onKeyDown={event => {
                if (surfaceFit) return;
                const moves: Record<string, [number, number]> = { ArrowUp: [0, -3], ArrowDown: [0, 3], ArrowLeft: [-3, 0], ArrowRight: [3, 0] };
                const move = moves[event.key];
                if (!move) return;
                event.preventDefault();
                setSpot(current => ({ x: Math.min(86, Math.max(14, current.x + move[0])), y: Math.min(76, Math.max(24, current.y + move[1])) }));
              }}
            />
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.36),transparent_23%,transparent_73%,rgba(0,0,0,.42))]" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[2] text-[#ebfaf2]"><div className="scan-corners"><i /><i /><i /><i /></div></div>
            {uploaded && handMode && camera === "live" && handPoints && <canvas ref={wrapCanvas} aria-label="Artwork wrapped to the tracked hand" className="pointer-events-none absolute inset-0 z-[5] size-full object-cover" style={{ filter: `${promptStyle} brightness(1.16) saturate(1.22)`, mixBlendMode: "normal", opacity: 0.99 }} />}
            {uploaded && !handMode && aiEnabled && !surfaceFit && camera === "live" && objectClass && <canvas ref={wrapCanvas} aria-label={`Artwork wrapped to the live ${objectClass} silhouette`} className="pointer-events-none absolute inset-0 z-[4] size-full object-cover" style={{ filter: promptStyle, mixBlendMode: "soft-light", opacity: 0.94 }} />}
            {uploaded && !handMode && surfaceFit && camera === "live" && surfaceRect && surfaceRect.width > 0.02 && surfaceRect.height > 0.02 && <div aria-label="Artwork fitted to selected flat surface" className="pointer-events-none absolute z-[5] overflow-hidden rounded-md border border-[#b8efcf]/80 shadow-[0_0_18px_rgba(184,239,207,.28)]" style={{ left: `${surfaceRect.left * 100}%`, top: `${surfaceRect.top * 100}%`, width: `${surfaceRect.width * 100}%`, height: `${surfaceRect.height * 100}%`, transform: `rotate(${rotation}deg)` }}><img src={uploaded} alt="" className="size-full object-fill" style={{ filter: `${promptStyle} brightness(1.12) saturate(1.15)`, mixBlendMode: "normal", opacity: 0.98 }} /><div className="pointer-events-none absolute inset-0 bg-[linear-gradient(100deg,rgba(0,0,0,.12),transparent_22%,rgba(255,255,255,.12)_52%,rgba(0,0,0,.12))]" /></div>}
            {handMode && uploaded && camera === "live" && !handPoints && <p className="pointer-events-none absolute top-1/2 left-1/2 z-[6] -translate-x-1/2 -translate-y-1/2 rounded-lg bg-[#0a1010]/90 px-4 py-3 text-center text-sm text-white">Show your open hand in the center of the camera</p>}
            {surfaceFit && uploaded && camera === "live" && (!surfaceRect || surfaceRect.width < 0.02 || surfaceRect.height < 0.02) && <p className="pointer-events-none absolute top-1/2 left-1/2 z-[6] -translate-x-1/2 -translate-y-1/2 rounded-lg bg-[#0a1010]/90 px-4 py-3 text-center text-sm text-white">Drag over the keyboard or another flat surface</p>}
            {!handMode && !(uploaded && camera === "live" && ((aiEnabled && objectClass && !surfaceFit) || (surfaceFit && surfaceRect && surfaceRect.width > 0.02 && surfaceRect.height > 0.02))) && !(surfaceFit && uploaded && camera === "live") && <div aria-hidden="true" className="pointer-events-none absolute z-[3] aspect-square w-[min(43%,290px)] drop-shadow-[0_16px_26px_rgba(0,0,0,.5)]" style={{ left: `${spot.x}%`, top: `${spot.y}%`, transform: `translate(-50%, -50%) rotate(${rotation}deg) scale(${scale / 100})` }}>
              {uploaded ? <img src={uploaded} alt="" style={{ filter: promptStyle }} className="size-full rounded-xl object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,.6)]" /> : <ThreeArtwork selected={selected} />}
            </div>}
            <div role="status" className="pointer-events-none absolute top-5 left-5 z-10 flex items-center gap-2 rounded-full border border-white/20 bg-[#0a1010]/90 px-3 py-2 text-xs font-medium text-[#e1efe8]">
              <span className={`size-2 rounded-full ${camera === "live" ? "bg-emerald-300" : "bg-[#b4b9dd]"}`} /> {camera === "live" ? "Camera live" : camera === "starting" ? "Waiting for camera permission" : "Sample scene"}
            </div>
            {surfaceFit && camera === "live" && <div className="pointer-events-none absolute top-5 right-5 z-20 w-52 rounded-xl border border-white/15 bg-[#0a1010]/90 p-3 text-xs text-[#e1efe8]" role="status" aria-live="polite">
              <div className="mb-2 flex items-center justify-between gap-2"><span className="font-semibold">Surface tracking</span><span>{trackingConfidence === null ? "READY" : `${trackingConfidence}%`}</span></div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/15"><div className={`h-full rounded-full transition-[width] duration-150 ${trackingConfidence !== null && trackingConfidence >= 72 ? "bg-emerald-300" : "bg-amber-300"}`} style={{ width: `${trackingConfidence ?? 0}%` }} /></div>
              <p className="mt-2 leading-relaxed text-[#b8c5be]">{trackingStatus || "Select a textured patch, then hold steady to lock."}</p>
            </div>}
            <p className="pointer-events-none absolute right-4 bottom-5 left-4 z-10 mx-auto w-fit rounded-lg bg-[#0a1010]/90 px-3 py-2 text-center text-sm text-[#e1efe8]">{camera === "live" ? surfaceFit ? "Drag around a detailed surface; keep it in frame to maintain lock." : handMode ? "Show one open hand to place your uploaded artwork." : "Aim the camera at a surface or turn on a live wrap mode." : "Click or tap the scene to move the artwork"}</p>
          </section>
          <aside className="rounded-[22px] border border-white/10 bg-[#111615] p-4 sm:p-5" aria-label="Artwork controls">
            <input ref={uploadInput} hidden type="file" accept="image/*" onChange={event => chooseArtwork(event.currentTarget.files?.[0])} />
            <button className="mb-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#91c8aa]/50 bg-[#17201b] px-3 text-sm text-[#dff5e8]" onClick={() => uploadInput.current?.click()}><Icon name="upload" size={17} /> {artworkName || "Upload your artwork"}</button>
            {!uploaded && <button className="mb-3 min-h-10 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-xs text-[#b8efcf]" onClick={useSampleArtwork}>Try sample artwork</button>}
            {uploaded && <button className="mb-3 min-h-10 text-xs text-[#b8efcf] underline" onClick={() => { setUploaded(""); setArtworkName(""); setAiEnabled(false); setHandMode(false); setHandPoints(null); }}>Clear uploaded art</button>}
            {uploaded && <button aria-pressed={handMode} onClick={() => { const next = !handMode; setHandMode(next); setHandPoints(null); setAiEnabled(false); setMask(null); setSurfaceFit(false); setSurfaceRect(null); setHandStatus(next ? "Starting hand tracking…" : ""); if (next && (camera !== "live" || cameraFacing !== "user")) { stopCamera(); void startCamera("user"); } }} className={`mb-3 min-h-12 w-full rounded-xl border px-3 text-sm ${handMode ? "border-[#91c8aa] bg-[#1d302a] text-[#dff5e8]" : "border-white/10 bg-white/5 text-[#d1dbd5]"}`}>{handMode ? "Hand wrap: on · front camera" : "Wrap artwork on my hand"}</button>}
            <button aria-pressed={aiEnabled} onClick={() => { const next = !aiEnabled; setAiEnabled(next); if (next) { setHandMode(false); setHandPoints(null); setSurfaceFit(false); } setMask(null); if (next && camera === "off") void startCamera(); }} className={`mb-3 min-h-12 w-full rounded-xl border px-3 text-sm ${aiEnabled ? "border-[#91c8aa] bg-[#1d302a] text-[#dff5e8]" : "border-white/10 bg-white/5 text-[#d1dbd5]"}`}><Icon name="spark" size={16} /> {aiEnabled ? "AI object wrap: on" : "Scan live object with AI"}</button>
            {handMode && <p role="status" className="mb-3 rounded-lg bg-black/20 p-2 text-xs text-[#b8c5be]">{handStatus || "Show one open hand in the center of the camera."}</p>}
            {uploaded && !handMode && <button aria-pressed={surfaceFit} disabled={camera !== "live"} onClick={() => { setSurfaceFit(value => !value); setSurfaceRect(null); surfaceSelectionVersion.current++; setTrackingConfidence(null); setTrackingStatus(""); }} className={`mb-3 min-h-11 w-full rounded-xl border px-3 text-sm disabled:cursor-not-allowed disabled:opacity-45 ${surfaceFit ? "border-[#91c8aa] bg-[#1d302a] text-[#dff5e8]" : "border-white/10 bg-white/5 text-[#d1dbd5]"}`}>{surfaceFit ? "Cancel surface lock" : "Lock onto keyboard / flat surface"}</button>}
            {!handMode && <p role="status" className="mb-3 rounded-lg bg-black/20 p-2 text-xs text-[#b8c5be]">{aiMessage}</p>}
            {aiEnabled && classes.length > 0 && <label className="mb-1 block text-xs text-[#b8c5cf]">Detected object<select value={objectClass} onChange={event => setObjectClass(event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-white/10 bg-[#101615] px-2 text-sm text-white">{classes.map(name => <option key={name}>{name}</option>)}</select></label>}
            {aiEnabled && <p className="mb-4 text-xs leading-relaxed text-[#84928a]">Keep one well-lit object centered. The on-device model tracks its silhouette and updates the artwork mask as it moves. For stronger tracking, use a supported phone with the rear camera.</p>}
            {uploaded && !handMode && surfaceFit && trackingStatus && <p role="status" className="mb-3 rounded-lg bg-black/20 p-2 text-xs text-[#b8c5be]">{trackingStatus}</p>}
            {uploaded && !handMode && <p className="mb-4 text-xs leading-relaxed text-[#84928a]">For a keyboard or other flat object, choose “Lock onto keyboard / flat surface,” then drag around it once. The tracker follows its visual pattern while it stays in view.</p>}
            {handMode && <p className="mb-4 text-xs leading-relaxed text-[#84928a]">Hold one open hand in the center of the live camera. The hand tracker follows your palm and fingers and masks the artwork to your moving hand.</p>}
            {uploaded && <label className="mb-4 block text-xs text-[#b8c5b0]">Creative direction<input value={direction} onChange={event => setDirection(event.target.value)} placeholder="dreamy, warm, cosmic, ocean, monochrome…" className="mt-1 min-h-10 w-full rounded-lg border border-white/10 bg-white/5 px-3 text-sm text-white" /><span className="mt-1 block text-[#84928a]">Direction applies a matching visual treatment to your image.</span></label>}
            <div className="mb-4 flex items-center justify-between gap-2"><h2 className="text-lg font-medium">Select artwork</h2><span className="rounded-full border border-white/15 px-2 py-1 text-xs text-[#b8efcf]">3 pieces</span></div>
            <div className="grid gap-2">
              {cameraWorks.map((work, index) => <button key={work.title} aria-pressed={index === selected} onClick={() => setSelected(index)} className={`flex min-h-16 items-center gap-3 rounded-xl border p-2 text-left ${index === selected ? "border-[#89beaa] bg-[#1d302a]" : "border-white/10 hover:bg-white/5"}`}>
                <span className="size-12 shrink-0 rounded-lg bg-[#141e22] p-0.5"><CameraArt index={index} /></span>
                <span className="min-w-0 grow"><span className="block text-sm font-semibold">{work.title}</span><span className="block text-sm text-[#b2beb8]">{work.medium}</span></span>
                {index === selected && <span aria-hidden="true" className="mr-1 size-2 shrink-0 rounded-full bg-[#b8efcf]" />}
              </button>)}
            </div>
            <div className="mt-5 border-t border-white/10 pt-3">
              <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-medium">Placement</h2><button className="min-h-11 px-2 text-sm font-medium text-[#b8efcf] hover:underline" onClick={reset}>Reset</button></div>
              <label className="block text-sm text-[#e1e8e4]"><span className="flex justify-between">Size <span aria-hidden="true">{scale}%</span></span><input type="range" min="40" max="160" value={scale} aria-valuetext={`${scale} percent`} onChange={event => setScale(event.currentTarget.valueAsNumber)} className="h-11 w-full cursor-pointer accent-[#b8efcf]" /></label>
              <label className="block text-sm text-[#e1e8e4]"><span className="flex justify-between">Rotation <span aria-hidden="true">{rotation}°</span></span><input type="range" min="-180" max="180" value={rotation} aria-valuetext={`${rotation} degrees`} onChange={event => setRotation(event.currentTarget.valueAsNumber)} className="h-11 w-full cursor-pointer accent-[#b8efcf]" /></label>
            </div>
          </aside>
        </div>
        <p className="mt-4 text-sm text-[#adb9b3]">AI silhouette tracking and artwork masking run on this device while the camera is live. On compatible Android phones, World AR places artwork on detected surfaces and keeps it fixed as you move. This build wraps artwork to a tracked 2D silhouette; full 3D wrapping around depth and hidden sides needs a device depth mesh. {direction && `Visual treatment: “${direction}”.`}</p>
      </main>
    </div>
  );
}

export default function App() {
  const [createOpen, setCreateOpen] = useState(false);
  const [cameraPage, setCameraPage] = useState(() => window.location.hash === "#ar");
  useEffect(() => {
    const sync = () => setCameraPage(window.location.hash === "#ar");
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const visitedCamera = useRef(false);
  useEffect(() => {
    if (cameraPage) visitedCamera.current = true;
    else if (visitedCamera.current && !window.location.hash) document.getElementById("try-artifex")?.focus({ preventScroll: true });
  }, [cameraPage]);

  if (cameraPage) return <CameraPage />;

  return (
    <div className="app">
      <Header create={() => setCreateOpen(true)} />
      <main>
        <Hero />
        <Discover />
        <CreatorSection create={() => setCreateOpen(true)} />
        <Values />
      </main>
      <Footer create={() => setCreateOpen(true)} />
      {createOpen && <CreateModal close={() => setCreateOpen(false)} />}
    </div>
  );
}


