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

function Logo() {
  return <span className="logo-crop" aria-label="Artifex">Artifex</span>;
}

function CreateModal({ close }: { close: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState("");
  const [step, setStep] = useState(1);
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
              <input ref={input} type="file" accept="image/*" hidden onChange={(e) => setFile(e.target.files?.[0]?.name ?? "")} />
              <span className="upload-icon"><Icon name={file ? "spark" : "upload"} /></span>
              <strong>{file || "Drop your artwork here"}</strong>
              <small>{file ? "Ready for AI transformation" : "PNG, JPG, SVG or a 3D file · Up to 100 MB"}</small>
            </button>
            <div className="modal-note"><Icon name="spark" size={16} /><p><b>Your work stays yours.</b> You control the location, attribution, availability, and support options.</p></div>
          </>
        ) : (
          <div className="location-step">
            <div className="map-grid"><span className="map-pin"><Icon name="pin" /></span><span className="map-ring" /></div>
            <label><Icon name="search" size={17} /><input placeholder="Search for a wall, plaza or address" autoFocus /></label>
          </div>
        )}
        <div className="modal-actions"><button className="text-button" onClick={step === 1 ? close : () => setStep(1)}>{step === 1 ? "Cancel" : "Back"}</button><button className="button-primary" disabled={step === 1 && !file} onClick={() => setStep(2)}>{step === 1 ? "Continue" : "Preview location"} <Icon name="arrow" size={17} /></button></div>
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

function CameraPage() {
  const heading = useRef<HTMLHeadingElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const request = useRef(0);
  const [camera, setCamera] = useState<"off" | "starting" | "live">("off");
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState(0);
  const [scale, setScale] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [spot, setSpot] = useState({ x: 50, y: 49 });
  const reset = () => { setScale(100); setRotation(0); setSpot({ x: 50, y: 49 }); };

  useEffect(() => {
    heading.current?.focus();
    window.scrollTo(0, 0);
    return () => {
      request.current++;
      stream.current?.getTracks().forEach(track => track.stop());
      stream.current = null;
    };
  }, []);

  function stopCamera() {
    request.current++;
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setCamera("off");
  }

  async function startCamera() {
    const token = ++request.current;
    setMessage("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage("Camera access isn’t available here. Open Artifex in a secure browser tab, or keep using the sample scene.");
      return;
    }
    setCamera("starting");
    try {
      const feed = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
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
            <p className="mt-2 text-sm text-[#adb9b3]">Choose a piece, then place it in your camera view.</p>
          </div>
          <button className={`${camera === "off" ? "button-primary" : "button-secondary"} !text-sm`} onClick={camera === "off" ? startCamera : stopCamera}>
            <Icon name={camera === "off" ? "camera" : "close"} size={18} /> {camera === "off" ? "Enable camera" : camera === "starting" ? "Cancel camera request" : "Turn off camera"}
          </button>
        </div>
        {message && <p role="status" className="mb-4 rounded-xl border border-[#7b6242] bg-[#2c231a] px-4 py-3 text-sm text-[#ffe1b9]">{message}</p>}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_318px]">
          <section aria-label="Camera preview" className="relative isolate min-h-[390px] overflow-hidden rounded-[22px] border border-white/15 bg-[#18211f] sm:min-h-[535px]">
            <svg className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 1000 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
              <defs>
                <linearGradient id="room-wall" x2="1" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#466359" /><stop offset="1" stopColor="#212b2d" /></linearGradient>
                <linearGradient id="room-floor" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#242b2b" /><stop offset="1" stopColor="#101718" /></linearGradient>
              </defs>
              <path d="M0 0h1000v640H0Z" fill="url(#room-wall)" /><path d="M814 0h186v640H814Z" fill="#263230" />
              <path d="M0 440h814l186-65v265H0Z" fill="url(#room-floor)" />
              <path d="M0 440h814l186-65M240 440 32 640m392-200-67 200m235-200 77 200m84-200 250 168M0 485h1000M0 550h1000" stroke="#d0e3d8" strokeOpacity=".14" />
              <path d="M25 0h110v427H25Z" fill="#c4f1e0" opacity=".09" /><path d="M148 0h31v426h-31Z" fill="#c4f1e0" opacity=".06" />
            </svg>
            <video ref={video} muted playsInline className={`pointer-events-none absolute inset-0 size-full object-cover ${camera === "live" ? "" : "opacity-0"}`} />
            <button
              aria-label="Position artwork in the viewfinder. Use arrow keys to move it or Enter to center it."
              className="absolute inset-0 z-10 cursor-crosshair rounded-[22px] focus-visible:!outline-offset-[-5px]"
              onClick={event => {
                if (!event.detail) { setSpot({ x: 50, y: 49 }); return; }
                const bounds = event.currentTarget.getBoundingClientRect();
                setSpot({ x: Math.min(86, Math.max(14, (event.clientX - bounds.left) / bounds.width * 100)), y: Math.min(76, Math.max(24, (event.clientY - bounds.top) / bounds.height * 100)) });
              }}
              onKeyDown={event => {
                const moves: Record<string, [number, number]> = { ArrowUp: [0, -3], ArrowDown: [0, 3], ArrowLeft: [-3, 0], ArrowRight: [3, 0] };
                const move = moves[event.key];
                if (!move) return;
                event.preventDefault();
                setSpot(current => ({ x: Math.min(86, Math.max(14, current.x + move[0])), y: Math.min(76, Math.max(24, current.y + move[1])) }));
              }}
            />
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.36),transparent_23%,transparent_73%,rgba(0,0,0,.42))]" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[2] text-[#ebfaf2]"><div className="scan-corners"><i /><i /><i /><i /></div></div>
            <div aria-hidden="true" className="pointer-events-none absolute z-[3] aspect-square w-[min(43%,290px)] drop-shadow-[0_16px_26px_rgba(0,0,0,.5)]" style={{ left: `${spot.x}%`, top: `${spot.y}%`, transform: `translate(-50%, -50%) rotate(${rotation}deg) scale(${scale / 100})` }}>
              <ThreeArtwork selected={selected} />
            </div>
            <div role="status" className="pointer-events-none absolute top-5 left-5 z-10 flex items-center gap-2 rounded-full border border-white/20 bg-[#0a1010]/90 px-3 py-2 text-xs font-medium text-[#e1efe8]">
              <span className={`size-2 rounded-full ${camera === "live" ? "bg-emerald-300" : "bg-[#b4b9dd]"}`} /> {camera === "live" ? "Camera live" : camera === "starting" ? "Waiting for camera permission" : "Sample scene"}
            </div>
            <p className="pointer-events-none absolute right-4 bottom-5 left-4 z-10 mx-auto w-fit rounded-lg bg-[#0a1010]/90 px-3 py-2 text-center text-sm text-[#e1efe8]">Click or tap the scene to move the artwork</p>
          </section>
          <aside className="rounded-[22px] border border-white/10 bg-[#111615] p-4 sm:p-5" aria-label="Artwork controls">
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
        <p className="mt-4 text-sm text-[#adb9b3]">Your camera stays on your device. Artwork is a screen overlay, not anchored to a surface.</p>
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

