'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import * as THREE from 'three';
import { ArrowLeft, AudioLines, Camera, CircleHelp, Expand, Info, LoaderCircle, LocateFixed, RotateCcw, ScanLine, Sparkles, X } from 'lucide-react';

type StyleId = 'nature' | 'future' | 'abstract';
type Mode = 'idle' | 'starting' | 'camera' | 'tracking' | 'unsupported' | 'error';
const styles: { id: StyleId; label: string; sub: string; color: string }[] = [
  { id: 'nature', label: 'Nature', sub: 'Living forms', color: '#b8f276' },
  { id: 'future', label: 'Futurism', sub: 'New dimensions', color: '#8bdfff' },
  { id: 'abstract', label: 'Abstract', sub: 'Pure expression', color: '#ff9cc7' },
];

function clearObject(root: THREE.Group) {
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); if (Array.isArray(m.material)) m.material.forEach(x => x.dispose()); else if (m.material) m.material.dispose(); });
  root.clear();
}

function buildInterpretation(root: THREE.Group, style: StyleId) {
  clearObject(root);
  const mat = (color: string, emissive = color, roughness = 0.34) => new THREE.MeshStandardMaterial({ color, roughness, metalness: style === 'future' ? 0.48 : 0.12, emissive, emissiveIntensity: style === 'future' ? 0.6 : 0.23 });
  if (style === 'nature') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.018, .035, 1.3, 10), mat('#4a9b68', '#175c39')); stem.position.y = .45; root.add(stem);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; const petal = new THREE.Mesh(new THREE.SphereGeometry(.22, 18, 14), mat(i % 2 ? '#efa7e7' : '#f2da83')); petal.scale.set(.62, .22, 1); petal.position.set(Math.cos(a) * .27, 1.05 + Math.sin(a) * .05, Math.sin(a) * .27); petal.rotation.y = -a; root.add(petal); }
    const core = new THREE.Mesh(new THREE.SphereGeometry(.19, 20, 18), mat('#ffd66b')); core.position.y = 1.08; root.add(core);
    for (let i = 0; i < 22; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(.027 + Math.random() * .035, 8, 8), new THREE.MeshBasicMaterial({ color: i % 2 ? '#cff8a9' : '#fff1af' })); p.position.set((Math.random() - .5) * 1.8, Math.random() * 1.8, (Math.random() - .5) * 1.1); root.add(p); }
  } else if (style === 'future') {
    const torus = new THREE.Mesh(new THREE.TorusGeometry(.58, .025, 10, 80), new THREE.MeshStandardMaterial({ color: '#72e3ff', emissive: '#32cfff', emissiveIntensity: 1.6, metalness: .8 })); torus.rotation.x = Math.PI / 2; root.add(torus);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.35, 1), mat('#b392ff', '#744dff')); root.add(core);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const orb = new THREE.Mesh(new THREE.OctahedronGeometry(.12, 1), mat(i % 2 ? '#ff7fce' : '#75edff')); orb.position.set(Math.cos(a) * .92, Math.sin(a * 2) * .33, Math.sin(a) * .92); root.add(orb); }
    for (let i = 0; i < 3; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(.82 + i * .14, .009, 6, 64), new THREE.MeshBasicMaterial({ color: i % 2 ? '#f38aff' : '#77edff', transparent: true, opacity: .7 })); ring.rotation.set(i * .6, i * .8, i * .2); root.add(ring); }
  } else {
    const colors = ['#ff754d', '#7d6bff', '#ffd451', '#45d8c0', '#ed69ac'];
    for (let i = 0; i < 10; i++) { const geo = i % 3 === 0 ? new THREE.TorusKnotGeometry(.22 + (i % 2) * .06, .055, 80, 10) : i % 3 === 1 ? new THREE.IcosahedronGeometry(.24 + (i % 2) * .08, 0) : new THREE.SphereGeometry(.18 + (i % 2) * .08, 16, 12); const shape = new THREE.Mesh(geo, mat(colors[i % colors.length], colors[i % colors.length])); const a = i * 2.4; shape.position.set(Math.cos(a) * (.35 + (i % 3) * .16), (i - 4.5) * .17, Math.sin(a) * .28); shape.rotation.set(a, a * .7, a * .4); root.add(shape); }
  }
  root.scale.setScalar(.74);
}

export default function ARExperience() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mindarMountRef = useRef<HTMLDivElement>(null);
  const mindarRef = useRef<{ stop: () => void; renderer?: THREE.WebGLRenderer; art?: THREE.Group } | null>(null);
  const threeRef = useRef<{ renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; art: THREE.Group } | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef<number>(0);
  const [mode, setMode] = useState<Mode>('idle');
  const [style, setStyle] = useState<StyleId>('nature');
  const [trackingReady, setTrackingReady] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [message, setMessage] = useState('');
  const [full, setFull] = useState(false);
  const [targetFound, setTargetFound] = useState(false);
  const dragRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });

  useEffect(() => { fetch('/tracking/celebration-square.mind', { method: 'HEAD' }).then(r => setTrackingReady(r.ok)).catch(() => setTrackingReady(false)); }, []);

  const setupScene = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || threeRef.current) return;
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); renderer.outputEncoding = THREE.sRGBEncoding;
    const scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight('#fff5dc', '#292036', 2.2));
    const key = new THREE.DirectionalLight('#ffffff', 2); key.position.set(2, 4, 4); scene.add(key);
    const camera = new THREE.PerspectiveCamera(38, canvas.clientWidth / canvas.clientHeight, .1, 50); camera.position.set(0, 0, 5);
    const art = new THREE.Group(); scene.add(art); buildInterpretation(art, style);
    threeRef.current = { renderer, scene, camera, art };
    const animate = () => { frameRef.current = requestAnimationFrame(animate); const t = performance.now() * .001; art.rotation.y = Math.sin(t * .42) * .14; art.position.y = Math.sin(t * .8) * .045; art.children.forEach((o, i) => { if (o instanceof THREE.Mesh) { if (style === 'future' && o.geometry.type === 'TorusGeometry') o.rotation.z += .002; if (style === 'nature' && o.geometry.type === 'SphereGeometry' && i > 10) o.position.y += Math.sin(t + i) * .0006; } }); renderer.render(scene, camera); };
    animate();
    const resize = () => { if (!canvasRef.current || !threeRef.current) return; const w = canvasRef.current.clientWidth, h = canvasRef.current.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    window.addEventListener('resize', resize);
    (renderer as THREE.WebGLRenderer & { _artifexResize?: () => void })._artifexResize = resize;
  }, [style]);

  useEffect(() => { if (mode === 'camera') { setupScene(); if (threeRef.current) buildInterpretation(threeRef.current.art, style); } if (mode === 'tracking' && mindarRef.current?.art) buildInterpretation(mindarRef.current.art, style); }, [mode, style, setupScene]);
  useEffect(() => () => { cancelAnimationFrame(frameRef.current); streamRef.current?.getTracks().forEach(t => t.stop()); try { mindarRef.current?.stop(); } catch {} threeRef.current?.renderer.dispose(); threeRef.current = null; }, []);

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) { setMode('unsupported'); setMessage('Camera access needs a supported browser and a secure connection (HTTPS).'); return; }
    setMode('starting'); setMessage('');
    try {
      if (trackingReady && mindarMountRef.current) {
        const { MindARThree } = await import('mind-ar/dist/mindar-image-three.prod.js');
        const mindar = new MindARThree({ container: mindarMountRef.current, imageTargetSrc: '/tracking/celebration-square.mind', maxTrack: 1, uiLoading: 'no', uiScanning: 'no', uiError: 'no' });
        const { scene } = mindar;
        scene.add(new THREE.HemisphereLight('#fff6e8', '#282137', 2.1));
        const light = new THREE.DirectionalLight('#ffffff', 2); light.position.set(1, 3, 4); scene.add(light);
        const anchor = mindar.addAnchor(0);
        const art = new THREE.Group(); buildInterpretation(art, style); anchor.group.add(art);
        anchor.onTargetFound = () => { setTargetFound(true); setMessage('Artwork target recognized. Move your phone to explore the interpretation.'); };
        anchor.onTargetLost = () => { setTargetFound(false); setMessage('Looking for the artwork target…'); };
        mindarRef.current = { stop: () => mindar.stop(), renderer: mindar.renderer, art };
        await mindar.start();
        setMode('tracking'); setMessage('Point your camera at the printed or on-screen artwork target.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      setMode('camera');
      setMessage('Live camera is ready. Image tracking needs a compiled demo target; use the floating preview to explore the artwork.');
    } catch (e) {
      const err = e as DOMException;
      setMode('error');
      setMessage(err.name === 'NotAllowedError' ? 'Camera permission was declined. Allow camera access in your browser settings, then try again.' : err.name === 'NotFoundError' ? 'No camera was found on this device.' : 'The camera could not start. Check browser permissions and try again.');
    }
  };

  const stopCamera = () => { streamRef.current?.getTracks().forEach(t => t.stop()); streamRef.current = null; if (videoRef.current) videoRef.current.srcObject = null; try { mindarRef.current?.stop(); } catch {} mindarRef.current?.renderer?.domElement.remove(); mindarRef.current = null; mindarMountRef.current?.replaceChildren(); setMode('idle'); setTargetFound(false); };
  const resetView = () => { if (threeRef.current) { threeRef.current.camera.position.set(0, 0, 5); threeRef.current.art.rotation.set(0, 0, 0); } if (mindarRef.current?.art) mindarRef.current.art.rotation.set(0, 0, 0); setTargetFound(false); };
  const beginTracking = async () => {
    if (!trackingReady) { setMessage('No image-target file is installed yet. The camera preview remains available, but target detection is not being simulated.'); return; }
    await startCamera();
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => { if (mode !== 'camera' && mode !== 'tracking') return; dragRef.current = { x: e.clientX, y: e.clientY, active: true }; e.currentTarget.setPointerCapture(e.pointerId); };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => { if (!dragRef.current.active) return; const dx = e.clientX - dragRef.current.x, dy = e.clientY - dragRef.current.y; dragRef.current.x = e.clientX; dragRef.current.y = e.clientY; const art = mindarRef.current?.art ?? threeRef.current?.art; if (art) { art.rotation.y += dx * .009; art.rotation.x += dy * .007; } };

  return <main className="shell">
    <header className="topbar"><a className="brand" href="/"><span className="brand-mark"><span/><span/><span/><span/></span>ARTIFEX</a><span className="top-context">CELEBRATION SQUARE · PILOT EXPERIENCE</span><button className="icon-button" aria-label="About this experience" onClick={() => setShowInfo(true)}><CircleHelp size={19}/></button></header>
    <section className="experience">
      <div className="intro"><a className="back-link" href="/"><ArrowLeft size={15}/> Back to ARTIFEX</a><div className="eyebrow"><span className="live-dot"/> DIGITAL ART EXPERIENCE</div><h1>Soft Signal<span>.</span></h1><p className="artist">A sculptural study by <b>Studio North</b> <span className="demo-tag">DEMO ARTWORK</span></p></div>
      <div className={`stage ${full ? 'stage-full' : ''}`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={() => { dragRef.current.active = false; }} onPointerCancel={() => { dragRef.current.active = false; }}>
        <div ref={mindarMountRef} className={`mindar-mount ${mode === 'tracking' ? 'visible' : ''}`} />
        <video ref={videoRef} className={`camera-feed ${mode === 'camera' ? 'visible' : ''}`} playsInline muted autoPlay />
        <div className="stage-art" aria-hidden="true"><canvas ref={canvasRef}/></div>
        {mode !== 'camera' && mode !== 'tracking' && <div className="art-backdrop"><div className="backdrop-grid"/><div className="halo halo-a"/><div className="halo halo-b"/><div className="mock-sculpture"><span className="sculpture-loop loop-a"/><span className="sculpture-loop loop-b"/><span className="sculpture-core"/></div><span className="float-label label-one">A NEW PERSPECTIVE</span><span className="float-label label-two">43° 35′ 17″ N</span></div>}
        <div className="stage-shade"/>
        <div className="stage-top"><button className="glass-button" onClick={() => setShowInfo(true)}><Info size={16}/> About the artwork</button><div className="stage-status"><span className={mode === 'tracking' && targetFound ? 'green-dot' : 'orange-dot'}/>{mode === 'tracking' ? (targetFound ? 'TARGET FOUND' : 'SEARCHING FOR TARGET') : mode === 'camera' ? 'CAMERA PREVIEW' : 'INTERACTIVE PREVIEW'}</div></div>
        {(mode === 'camera' || mode === 'tracking') && !targetFound && <div className="scan-frame"><span/><span/><span/><span/><ScanLine size={18}/></div>}
        {mode === 'idle' && <div className="stage-center"><div className="center-icon"><Sparkles size={23}/></div><p>Point your camera at the world<br/>and let art find a new dimension.</p><button className="primary-button" onClick={startCamera}><Camera size={17}/> Experience with camera <span>↗</span></button><small>Camera permission is requested only when you continue.</small></div>}
        {mode === 'starting' && <div className="stage-center"><LoaderCircle size={30} className="spin"/><p>Waking up your camera…</p></div>}
        {(mode === 'error' || mode === 'unsupported') && <div className="stage-center error-card"><Camera size={24}/><p>{message}</p><button className="primary-button" onClick={() => { setMode('idle'); setMessage(''); }}>Return to preview</button></div>}
        {(mode === 'camera' || mode === 'tracking') && <div className="camera-actions"><button className="round-glass" aria-label="Reset view" onClick={resetView}><RotateCcw size={17}/></button><button className="round-glass" aria-label="Toggle fullscreen" onClick={() => setFull(v => !v)}><Expand size={17}/></button></div>}
        {message && (mode === 'camera' || mode === 'tracking') && <div className="tracking-note"><LocateFixed size={15}/><span>{message}</span>{trackingReady && mode === 'camera' && <button onClick={beginTracking}>Find artwork</button>}</div>}
        {(mode === 'camera' || mode === 'tracking') && <button className="exit-camera" onClick={stopCamera}><X size={15}/> Exit camera</button>}
        <div className="stage-caption"><span>MISSISSAUGA, ONTARIO</span><span>01 / 03</span></div>
      </div>
      <div className="below-stage"><div className="interpret-head"><div><div className="eyebrow">CHOOSE YOUR LENS</div><h2>Three ways to see it.</h2></div><span className="interpret-count">01 <i>/</i> 03</span></div>
        <div className="interpretations">{styles.map(s => <button key={s.id} className={`interpret-card ${style === s.id ? 'selected' : ''}`} onClick={() => setStyle(s.id)}><span className={`swatch ${s.id}`}><span/><span/><span/></span><span className="interpret-text"><b>{s.label}</b><small>{s.sub}</small></span><span className="select-mark">{style === s.id ? '●' : '○'}</span></button>)}</div>
        <p className="footnote"><AudioLines size={15}/> Each interpretation is an original, real-time 3D scene. Move your phone or drag the artwork to explore.</p>
      </div>
    </section>
    {showInfo && <div className="modal-backdrop" onClick={() => setShowInfo(false)}><div className="info-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setShowInfo(false)}><X size={18}/></button><div className="eyebrow">THE ARTWORK · DEMO</div><h2>Soft Signal</h2><p>A fictional public sculpture imagined for the ARTIFEX pilot at Celebration Square. Its quiet, interlocking forms become a canvas for three digital interpretations.</p><div className="modal-meta"><span>LOCATION</span><b>Celebration Square · Mississauga</b><span>ARTIST</span><b>Studio North · fictional demo profile</b></div><p className="modal-note">This is a product demonstration. No public installation or official partnership is implied.</p></div></div>}
    <footer><span>ARTIFEX <i>·</i> SEE BEYOND THE PHYSICAL</span><span>AN INTERACTIVE ART DEMONSTRATION</span></footer>
  </main>;
}
