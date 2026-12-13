import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import GoogleMississaugaMap, { type MapArtwork } from "./GoogleMississaugaMap";
import CelebrationSquareLive, { type LiveArtworkPlacement, type LiveCameraId } from "./CelebrationSquareLive";

type SquareArtwork = MapArtwork & { image: string; createdAt: number; surface?: "display" | "ground"; livePlacement?: LiveArtworkPlacement };
const SQUARE_KEY = "artifex-celebration-square-v1";
const SAMPLE_GROUND_ART = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 680"><defs><radialGradient id="a"><stop stop-color="#fff5ad" stop-opacity=".98"/><stop offset=".24" stop-color="#70ffd0" stop-opacity=".9"/><stop offset=".62" stop-color="#62baff" stop-opacity=".54"/><stop offset="1" stop-color="#bd6aff" stop-opacity="0"/></radialGradient><linearGradient id="b"><stop stop-color="#a9ffe0"/><stop offset=".5" stop-color="#62c8ff"/><stop offset="1" stop-color="#df8cff"/></linearGradient><filter id="g"><feGaussianBlur stdDeviation="13"/></filter></defs><g opacity=".72" filter="url(#g)" fill="url(#a)"><ellipse cx="500" cy="340" rx="295" ry="205"/><circle cx="500" cy="340" r="210"/></g><g fill="none" stroke="url(#b)" stroke-linecap="round"><ellipse cx="500" cy="340" rx="390" ry="245" stroke-width="7" opacity=".72"/><ellipse cx="500" cy="340" rx="330" ry="205" stroke-width="4" opacity=".65"/><circle cx="500" cy="340" r="125" stroke-width="8"/><circle cx="500" cy="340" r="78" stroke-width="3" stroke-dasharray="5 13"/></g><g fill="url(#b)" opacity=".9"><path d="M500 130 C560 220 560 270 500 340 C440 270 440 220 500 130Z"/><path d="M710 340 C620 400 570 400 500 340 C570 280 620 280 710 340Z"/><path d="M500 550 C440 460 440 410 500 340 C560 410 560 460 500 550Z"/><path d="M290 340 C380 280 430 280 500 340 C430 400 380 400 290 340Z"/><path d="M648 192 C630 286 595 320 500 340 C520 245 554 210 648 192Z"/><path d="M648 488 C554 470 520 435 500 340 C595 360 630 394 648 488Z"/><path d="M352 488 C370 394 405 360 500 340 C480 435 446 470 352 488Z"/><path d="M352 192 C446 210 480 245 500 340 C405 320 370 286 352 192Z"/></g><g fill="#fff6c1"><circle cx="500" cy="340" r="13"/><circle cx="500" cy="154" r="5"/><circle cx="686" cy="340" r="5"/><circle cx="500" cy="526" r="5"/><circle cx="314" cy="340" r="5"/></g></svg>`)}`;

function loadSquareArtwork(): SquareArtwork[] {
  try { return JSON.parse(localStorage.getItem(SQUARE_KEY) || "[]") as SquareArtwork[]; } catch { return []; }
}

async function artworkData(file: File) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 780 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return file.type === "image/jpeg" ? canvas.toDataURL("image/jpeg", 0.82) : canvas.toDataURL("image/png");
}

function SquareWorld({ artworks, placing, winter, resetToken, showSampleGroundArt, canvasRef, onPlace, onLockChange }: {
  artworks: SquareArtwork[]; placing: boolean; winter: boolean; resetToken: number;
  showSampleGroundArt: boolean; canvasRef: RefObject<HTMLCanvasElement | null>;
  onPlace: (x: number, z: number) => void; onLockChange: (locked: boolean) => void;
}) {
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const yaw = useRef(0);
  const pitch = useRef(-0.06);
  const dragging = useRef(false);
  const keys = useRef(new Set<string>());
  const callbacks = useRef({ onPlace, onLockChange, placing });
  callbacks.current = { onPlace, onLockChange, placing };
  const placedGroup = useRef<THREE.Group | null>(null);
  const fountainBeams = useRef<THREE.Mesh[]>([]);
  const fountainRipples = useRef<THREE.Mesh[]>([]);
  const plazaWater = useRef<THREE.Mesh | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); }
    catch { return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x91b3c6);
    scene.fog = new THREE.Fog(0x91b3c6, 150, 300);
    scene.add(new THREE.HemisphereLight(0xf0f6ff, 0x514b3d, 1.1));
    scene.add(new THREE.AmbientLight(0xffe6c8, 0.12));
    const sun = new THREE.DirectionalLight(0xffe9ca, 2);
    sun.position.set(-32, 58, 28);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -75; sun.shadow.camera.right = 75; sun.shadow.camera.top = 75; sun.shadow.camera.bottom = -75;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 180; sun.shadow.radius = 3;
    sun.shadow.bias = -0.0002;
    scene.add(sun);
    const glow = new THREE.PointLight(0x8eebd2, 3.2, 55);
    glow.position.set(0, 8, -23);
    scene.add(glow);

    const camera = new THREE.PerspectiveCamera(64, 1, 0.1, 320);
    camera.position.set(0, 1.72, 20);
    cameraRef.current = camera;
    const root = new THREE.Group();
    scene.add(root);
    const skyCanvas = document.createElement("canvas");
    skyCanvas.width = 2048; skyCanvas.height = 1024;
    const skyContext = skyCanvas.getContext("2d")!;
    const skyGradient = skyContext.createLinearGradient(0, 0, 0, skyCanvas.height);
    skyGradient.addColorStop(0, "#5185b0");
    skyGradient.addColorStop(0.52, "#91b5c8");
    skyGradient.addColorStop(0.78, "#d4d8cf");
    skyGradient.addColorStop(1, "#e5d6bd");
    skyContext.fillStyle = skyGradient; skyContext.fillRect(0, 0, skyCanvas.width, skyCanvas.height);
    let skySeed = 881;
    const skyRandom = () => { skySeed = (skySeed * 16807) % 2147483647; return (skySeed - 1) / 2147483646; };
    for (let i = 0; i < 44; i++) {
      const x = skyRandom() * skyCanvas.width, y = 180 + skyRandom() * 490;
      const width = 90 + skyRandom() * 240, height = 18 + skyRandom() * 48;
      const cloud = skyContext.createRadialGradient(x, y, 2, x, y, width);
      cloud.addColorStop(0, "rgba(255,255,255,.32)");
      cloud.addColorStop(0.48, "rgba(255,255,255,.15)");
      cloud.addColorStop(1, "rgba(255,255,255,0)");
      skyContext.fillStyle = cloud;
      skyContext.fillRect(x - width, y - height, width * 2, height * 2);
    }
    const skyTexture = new THREE.CanvasTexture(skyCanvas);
    skyTexture.encoding = THREE.sRGBEncoding;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(420, 48, 32),
      new THREE.MeshBasicMaterial({ map: skyTexture, side: THREE.BackSide, depthWrite: false, fog: false }),
    );
    skyDome.renderOrder = -1;
    root.add(skyDome);
    const mat = (color: number, roughness = 0.76, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
    const concrete = mat(0x8d9290, 0.88), darkStone = mat(0x242b2f, 0.78), glass = new THREE.MeshStandardMaterial({ color: 0x688695, roughness: 0.2, metalness: 0.24, emissive: 0x10252c, emissiveIntensity: 0.12 });
    const makeGroundTexture = (turf: boolean) => {
      const canvasTexture = document.createElement("canvas"); canvasTexture.width = 1024; canvasTexture.height = 1024;
      const context = canvasTexture.getContext("2d")!;
      context.fillStyle = turf ? "#63764b" : "#777b78"; context.fillRect(0, 0, 1024, 1024);
      let seed = turf ? 714 : 91;
      const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
      if (!turf) {
        for (let y = 0; y < 1024; y += 128) for (let x = 0; x < 1024; x += 128) {
          const shade = Math.round(112 + rand() * 25);
          context.fillStyle = `rgb(${shade},${shade + 3},${shade + 1})`;
          context.fillRect(x + 2, y + 2, 124, 124);
          context.fillStyle = "rgba(255,255,255,.12)";
          context.fillRect(x + 3, y + 3, 122, 2);
          context.fillStyle = "rgba(20,25,24,.24)";
          context.fillRect(x + 2, y + 125, 124, 3);
          context.fillRect(x + 125, y + 2, 3, 126);
        }
      }
      for (let i = 0; i < 30000; i++) {
        const x = rand() * 1024, y = rand() * 1024;
        if (turf) {
          context.strokeStyle = rand() > 0.5 ? "rgba(195,205,143,.22)" : "rgba(21,48,27,.24)";
          context.lineWidth = 0.6 + rand() * 1.4; context.beginPath(); context.moveTo(x, y); context.lineTo(x + (rand() - 0.5) * 5, y - 2 - rand() * 8); context.stroke();
        } else {
          const shade = rand() > 0.5 ? 255 : 0;
          context.fillStyle = `rgba(${shade},${shade},${shade},${rand() * 0.045})`; context.fillRect(x, y, 1 + rand() * 3, 1 + rand() * 3);
        }
      }
      const map = new THREE.CanvasTexture(canvasTexture); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(turf ? 9 : 24, turf ? 8 : 24); map.anisotropy = renderer.capabilities.getMaxAnisotropy(); map.encoding = THREE.sRGBEncoding; return map;
    };
    const pavingMap = makeGroundTexture(false), turfMap = makeGroundTexture(true);
    concrete.map = pavingMap; concrete.bumpMap = pavingMap; concrete.bumpScale = 0.025; concrete.needsUpdate = true;
    const turfMaterial = new THREE.MeshStandardMaterial({ color: 0xb4bd8b, map: turfMap, roughness: 0.98 });
    const grass = mat(0x568361), treeMat = mat(0x2f7357), trunkMat = mat(0x604c38), benchMat = mat(0x735b3d), gold = new THREE.MeshStandardMaterial({ color: 0xd7bd8e, metalness: 0.48, roughness: 0.36 });
    const addBox = (parent: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, material: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
    };
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(190, 190), new THREE.MeshStandardMaterial({ color: 0xb6b6ad, map: pavingMap, roughness: 0.94 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.08; floor.receiveShadow = true; root.add(floor);
    const plaza = addBox(root, 0, -0.04, -15, 74, 0.22, 70, concrete);
    plaza.receiveShadow = true;
    // Keep the central event plaza paved; landscaped turf and trees sit along its edges.
    for (const x of [-30, 30]) {
      const eventLawn = addBox(root, x, 0.105, -12, 12, 0.08, 48, turfMaterial);
      eventLawn.receiveShadow = true;
    }
    // Broad paving joints make the square readable while keeping the route open and accessible.
    const jointMat = new THREE.MeshBasicMaterial({ color: 0xc7d1ce, transparent: true, opacity: 0.15 });
    for (let x = -35; x <= 35; x += 7) addBox(root, x, 0.076, -15, 0.035, 0.012, 70, jointMat);
    for (let z = -47; z <= 17; z += 7) addBox(root, 0, 0.076, z, 72, 0.012, 0.035, jointMat);

    // The reference photos show the City Hall facade and clock tower behind the stage,
    // with downtown condo towers enclosing the square at either side.
    const civic = new THREE.Group(); civic.position.set(0, 0, -62); root.add(civic);
    const civicStone = mat(0xb4a98f, 0.86), civicShadow = mat(0x827966, 0.82), windowMat = new THREE.MeshStandardMaterial({ color: 0x466a7b, roughness: 0.28, metalness: 0.14, emissive: 0x152c36, emissiveIntensity: 0.08 });
    addBox(civic, 0, 8.5, 0, 58, 17, 15, civicStone);
    addBox(civic, 0, 17.2, 0, 62, 0.55, 17, civicShadow);
    addBox(civic, 0, 2.2, 7.6, 60, 0.6, 0.3, civicShadow);
    // Recessed window bays and strong horizontal bands give the civic facade its stepped rhythm.
    for (let row = 0; row < 4; row++) {
      const y = 3.1 + row * 3.5;
      for (let col = 0; col < 22; col++) {
        const x = -27.2 + col * 2.58;
        addBox(civic, x, y, 7.64, 1.22, 1.95, 0.12, windowMat);
        addBox(civic, x, y - 1.08, 7.73, 1.32, 0.09, 0.14, civicShadow);
      }
    }
    const civicRoof = new THREE.MeshStandardMaterial({ color: 0x58766a, roughness: 0.48, metalness: 0.32 });
    for (const x of [-18, 18]) {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4), civicRoof);
      roof.scale.set(13, 3.8, 8);
      roof.rotation.y = Math.PI / 4;
      roof.position.set(x, 18.5, 0);
      civic.add(roof);
    }
    addBox(civic, 0, 1.45, 9.5, 10, 0.22, 4, civicShadow);
    for (const x of [-4, -2, 0, 2, 4]) addBox(civic, x, 0.72, 10.1, 0.14, 1.45, 0.14, civicStone);
    // The clock tower rises above the broad, pale City Hall roofline.
    const tower = new THREE.Group(); tower.position.set(0, 0, -64); root.add(tower);
    addBox(tower, 0, 26, 0, 9.2, 18, 9.4, civicStone);
    addBox(tower, 0, 35.4, 0, 10.8, 0.8, 10.6, civicShadow);
    addBox(tower, 0, 44, 0, 7.2, 16, 7.2, mat(0xa7a28d, 0.8));
    addBox(tower, 0, 52.1, 0, 9.1, 0.55, 9.1, civicShadow);
    const clockFace = new THREE.Mesh(new THREE.CircleGeometry(2.1, 48), new THREE.MeshStandardMaterial({ color: 0xe4e1ce, roughness: 0.5, emissive: 0x1a1b18, emissiveIntensity: 0.03 }));
    clockFace.position.set(0, 44.1, 3.7); tower.add(clockFace);
    const clockRing = new THREE.Mesh(new THREE.TorusGeometry(2.24, 0.09, 10, 48), gold);
    clockRing.position.set(0, 44.1, 3.76); tower.add(clockRing);
    for (let tick = 0; tick < 12; tick++) {
      const angle = tick / 12 * Math.PI * 2;
      const mark = addBox(tower, Math.sin(angle) * 1.78, 44.1 + Math.cos(angle) * 1.78, 3.79, 0.07, 0.2, 0.04, darkStone);
      mark.rotation.z = -angle;
    }
    const clockHand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.25, 0.08), new THREE.MeshBasicMaterial({ color: 0x263136 }));
    clockHand.position.set(0, 44.1, 3.78); clockHand.rotation.z = -0.8; tower.add(clockHand);
    const minuteHand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.75, 0.06), new THREE.MeshBasicMaterial({ color: 0x263136 }));
    minuteHand.position.set(0.22, 44.35, 3.79); minuteHand.rotation.z = 0.4; tower.add(minuteHand);
    for (let y = 20; y < 34; y += 3.5) for (let x = -3; x <= 3; x += 2) addBox(tower, x, y, 4.78, 0.72, 1.35, 0.08, windowMat);

    // Distinct background condo silhouettes with dense, repeating balcony/window grids.
    const makeTower = (x: number, z: number, width: number, height: number, color: number, seed: number) => {
      const building = new THREE.Group(); building.position.set(x, 0, z); root.add(building);
      const bodyMat = mat(color, 0.56, 0.12), balconyMat = mat(0xb6b1a5, 0.74);
      const railingMat = mat(0x788079, 0.58, 0.32);
      addBox(building, 0, height / 2, 0, width, height, width * 0.58, bodyMat);
      addBox(building, 0, height + 0.25, 0, width * 0.9, 0.5, width * 0.53, civicShadow);
      const floors = Math.floor(height / 2.45), bays = Math.max(4, Math.floor(width / 1.5));
      const bayCount = bays * Math.max(0, floors - 1);
      const windows = new THREE.InstancedMesh(new THREE.BoxGeometry(width / bays * 0.66, 1.42, 0.055), windowMat, bayCount);
      const balconies = new THREE.InstancedMesh(new THREE.BoxGeometry(width / bays * 0.84, 0.07, 0.42), balconyMat, bayCount);
      const railings = new THREE.InstancedMesh(new THREE.BoxGeometry(width / bays * 0.8, 0.5, 0.055), railingMat, bayCount);
      const instance = new THREE.Object3D(); let slot = 0;
      let windowSeed = seed;
      const randomWindow = () => { windowSeed = (windowSeed * 16807) % 2147483647; return (windowSeed - 1) / 2147483646; };
      const windowColors = [0x385b6c, 0x6f96a1, 0x9caeaa, 0xc3ac84];
      for (let floorNo = 1; floorNo < floors; floorNo++) {
        const y = floorNo * 2.45;
        for (let bay = 0; bay < bays; bay++) {
          const bx = -width / 2 + width * (bay + 0.5) / bays;
          instance.position.set(bx, y, width * 0.295); instance.updateMatrix(); windows.setMatrixAt(slot, instance.matrix);
          windows.setColorAt(slot, new THREE.Color(windowColors[Math.floor(randomWindow() * windowColors.length)]));
          instance.position.set(bx, y - 0.72, width * 0.32); instance.updateMatrix(); balconies.setMatrixAt(slot, instance.matrix);
          instance.position.set(bx, y - 0.42, width * 0.34); instance.updateMatrix(); railings.setMatrixAt(slot, instance.matrix);
          slot++;
        }
      }
      windows.count = slot; balconies.count = slot; railings.count = slot;
      windows.instanceMatrix.needsUpdate = true; balconies.instanceMatrix.needsUpdate = true; railings.instanceMatrix.needsUpdate = true;
      if (windows.instanceColor) windows.instanceColor.needsUpdate = true;
      windows.castShadow = true; windows.receiveShadow = true; balconies.castShadow = true; balconies.receiveShadow = true;
      building.add(windows, balconies, railings);
      for (let unit = 0; unit < 3; unit++) addBox(building, -width / 3 + unit * width / 3, height + 0.62, 0, 1.2, 0.75, 1.1, civicShadow);
      return building;
    };
    makeTower(-47, -43, 15, 49, 0x77746d, 1);
    makeTower(-34, -74, 13, 65, 0x9a8c78, 2);
    makeTower(48, -47, 16, 57, 0x777e80, 0);
    makeTower(34, -80, 14, 68, 0x8b8983, 1);

    // Celebration Square's signature rig: broad black canopy, exposed truss,
    // center performance bay, two tall LED screens and the ribbon display row.
    const stageZ = -25;
    const stageMetal = new THREE.MeshStandardMaterial({ color: 0x22282b, roughness: 0.46, metalness: 0.62 });
    const stageDeck = mat(0x45494a, 0.84);
    addBox(root, 0, 0.65, stageZ, 16.5, 1.25, 13, stageDeck);
    addBox(root, 0, 8.5, stageZ - 1.5, 46, 0.72, 15, stageMetal);
    addBox(root, 0, 8.9, stageZ - 1.5, 44, 0.15, 13.6, darkStone);
    for (const x of [-21, -15, 15, 21]) addBox(root, x, 4.5, stageZ - 1.2, 0.42, 8.3, 0.42, stageMetal);
    for (const zOffset of [-7.5, 4.9]) addBox(root, 0, 8.3, stageZ + zOffset, 46, 0.32, 0.32, stageMetal);
    for (let x = -21; x <= 21; x += 3.5) {
      addBox(root, x, 8.32, stageZ - 7.45, 0.12, 0.48, 0.12, stageMetal);
      addBox(root, x, 8.32, stageZ + 4.86, 0.12, 0.48, 0.12, stageMetal);
    }
    const stageBackdrop = new THREE.MeshStandardMaterial({ color: 0x272e31, roughness: 0.7, metalness: 0.28 });
    addBox(root, 0, 4.25, stageZ + 5.55, 22, 6, 0.7, stageBackdrop);
    for (let x = -10; x <= 10; x += 1.25) addBox(root, x, 4.25, stageZ + 5.93, 0.035, 5.8, 0.025, stageMetal);
    const centerScreen = document.createElement("canvas"); centerScreen.width = 1280; centerScreen.height = 480;
    const centerContext = centerScreen.getContext("2d")!;
    const centerGradient = centerContext.createLinearGradient(0, 0, 1280, 480);
    centerGradient.addColorStop(0, "#102e40"); centerGradient.addColorStop(0.52, "#1c5660"); centerGradient.addColorStop(1, "#26254b");
    centerContext.fillStyle = centerGradient; centerContext.fillRect(0, 0, 1280, 480);
    const centerGlow = centerContext.createRadialGradient(660, 240, 16, 660, 240, 420);
    centerGlow.addColorStop(0, "rgba(255,199,119,.7)"); centerGlow.addColorStop(0.36, "rgba(224,94,152,.35)"); centerGlow.addColorStop(1, "rgba(14,32,55,0)");
    centerContext.fillStyle = centerGlow; centerContext.fillRect(0, 0, 1280, 480);
    centerContext.strokeStyle = "rgba(199,255,235,.52)"; centerContext.lineWidth = 3;
    for (let line = 0; line < 7; line++) {
      centerContext.beginPath();
      centerContext.ellipse(650, 252, 100 + line * 54, 35 + line * 24, -0.24, 0.15, Math.PI * 1.78);
      centerContext.stroke();
    }
    centerContext.fillStyle = "rgba(3,10,16,.48)"; centerContext.fillRect(0, 0, 1280, 78);
    centerContext.fillStyle = "#e7fff4"; centerContext.font = "700 36px Arial";
    centerContext.fillText("MISSISSAUGA  ·  CELEBRATION SQUARE", 42, 52);
    centerContext.fillStyle = "#e7fff4"; centerContext.font = "600 24px Arial";
    centerContext.fillText("ART · MUSIC · COMMUNITY", 44, 436);
    const centerTexture = new THREE.CanvasTexture(centerScreen); centerTexture.encoding = THREE.sRGBEncoding;
    const centerDisplay = new THREE.Mesh(new THREE.PlaneGeometry(19.2, 4.8), new THREE.MeshBasicMaterial({ map: centerTexture }));
    centerDisplay.position.set(0, 4.25, stageZ + 5.94); root.add(centerDisplay);
    // Rigging crossbars, hanging line-array speakers, and event lamps.
    for (let zOffset = -6; zOffset <= 4; zOffset += 2.5) addBox(root, 0, 7.9, stageZ + zOffset, 39, 0.1, 0.1, gold);
    for (const x of [-18, -10, 0, 10, 18]) {
      const fixture = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 12), new THREE.MeshBasicMaterial({ color: 0xe4e0c7 }));
      fixture.rotation.x = Math.PI / 2; fixture.position.set(x, 7.45, stageZ + 1.8); root.add(fixture);
      const speaker = addBox(root, x < 0 ? -19 : 19, 5.5, stageZ + 4.5, 1.2, 4.5, 1.35, darkStone); speaker.rotation.z = x < 0 ? 0.08 : -0.08;
    }
    const makeScreen = (x: number, title: string, color: string) => {
      const screenCanvas = document.createElement("canvas"); screenCanvas.width = 900; screenCanvas.height = 560;
      const ctx = screenCanvas.getContext("2d")!;
      const gradient = ctx.createLinearGradient(0, 0, 900, 560); gradient.addColorStop(0, "#101a25"); gradient.addColorStop(0.5, color); gradient.addColorStop(1, "#151b37");
      ctx.fillStyle = gradient; ctx.fillRect(0, 0, 900, 560);
      const bloom = ctx.createRadialGradient(430, 260, 15, 430, 260, 340); bloom.addColorStop(0, "rgba(255,205,124,.85)"); bloom.addColorStop(.3, "rgba(230,76,141,.58)"); bloom.addColorStop(1, "rgba(23,33,73,0)"); ctx.fillStyle = bloom; ctx.fillRect(0, 0, 900, 560);
      ctx.strokeStyle = "rgba(218,255,239,.55)"; ctx.lineWidth = 3;
      for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse(450, 285, 60 + i * 45, 26 + i * 27, -0.45, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = "rgba(3,7,12,.62)"; ctx.fillRect(0, 0, 900, 74);
      ctx.fillStyle = "#eafff5"; ctx.font = "700 32px Arial"; ctx.fillText("CELEBRATION SQUARE", 38, 48);
      ctx.font = "600 26px Arial"; ctx.fillText(title, 38, 515);
      const texture = new THREE.CanvasTexture(screenCanvas); texture.encoding = THREE.sRGBEncoding;
      const caseBox = addBox(root, x, 8.15, stageZ + 4.8, 15.5, 9, 0.8, stageMetal);
      caseBox.castShadow = true;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(14.7, 8.15), new THREE.MeshBasicMaterial({ map: texture }));
      mesh.position.set(x, 8.18, stageZ + 5.28); root.add(mesh);
      const ribbon = document.createElement("canvas"); ribbon.width = 1024; ribbon.height = 96;
      const rctx = ribbon.getContext("2d")!;
      const rg = rctx.createLinearGradient(0, 0, 1024, 0); rg.addColorStop(0, "#122f43"); rg.addColorStop(.5, "#356e58"); rg.addColorStop(1, "#34204c");
      rctx.fillStyle = rg; rctx.fillRect(0, 0, 1024, 96); rctx.fillStyle = "#d7f5e8"; rctx.font = "700 38px Arial"; rctx.fillText("MISSISSAUGA  ·  CELEBRATION SQUARE  ·  ART & COMMUNITY", 28, 61);
      const rtex = new THREE.CanvasTexture(ribbon); rtex.encoding = THREE.sRGBEncoding;
      addBox(root, x, 2.45, stageZ + 3.7, 15.8, 1.7, 0.6, stageMetal);
      const ribbonMesh = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 1.42), new THREE.MeshBasicMaterial({ map: rtex })); ribbonMesh.position.set(x, 2.45, stageZ + 4.08); root.add(ribbonMesh);
    };
    makeScreen(-25.5, "A CITY THAT CREATES TOGETHER", "#397a80");
    makeScreen(25.5, "CELEBRATION SQUARE", "#664d91");

    // Amphitheatre: shallow curved seating rows facing the stage.
    for (let row = 0; row < 5; row++) {
      const radius = 11 + row * 2.5;
      const count = 15 + row * 3;
      for (let seat = 0; seat < count; seat++) {
        const angle = Math.PI + (seat / (count - 1)) * Math.PI;
        const x = 39 + Math.cos(angle) * radius;
        const z = -27 + Math.sin(angle) * radius * 0.62;
        const bench = addBox(root, x, 0.42 + row * 0.34, z, 2.0, 0.34, 0.66, benchMat);
        bench.rotation.y = angle - Math.PI / 2;
      }
    }

    // Reflecting fountain / summer splash pad becomes the skating rink in winter mode.
    const fountainGroup = new THREE.Group(); root.add(fountainGroup);
    const waterMaterial = new THREE.MeshPhysicalMaterial({ color: winter ? 0xc1e9f5 : 0x4b8994, roughness: winter ? 0.1 : 0.2, metalness: winter ? 0.1 : 0.16, transparent: !winter, opacity: winter ? 0.98 : 0.48, clearcoat: 1, clearcoatRoughness: 0.16, emissive: winter ? 0x25495b : 0x073444, emissiveIntensity: winter ? 0.2 : 0.16 });
    const water = addBox(fountainGroup, 0, 0.13, -9, 22, 0.12, 18, waterMaterial); waterRefSet(water);
    const rimMat = mat(0xc2c9bf, 0.34, 0.32);
    addBox(fountainGroup, 0, 0.1, -18.2, 22.7, 0.18, 0.35, rimMat);
    addBox(fountainGroup, 0, 0.1, 0.2, 22.7, 0.18, 0.35, rimMat);
    addBox(fountainGroup, -11.2, 0.1, -9, 0.35, 0.18, 18, rimMat);
    addBox(fountainGroup, 11.2, 0.1, -9, 0.35, 0.18, 18, rimMat);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 11; i++) {
      const x = -9 + i * 1.8, z = -13 + row * 4;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.1, 2.3, 10), new THREE.MeshBasicMaterial({ color: (i + row) % 2 ? 0xb4fff7 : 0x83d9ff, transparent: true, opacity: 0.42 }));
      beam.position.set(x, 1.3, z); fountainGroup.add(beam); fountainBeams.current.push(beam);
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.1, 12), darkStone); nozzle.position.set(x, 0.25, z); fountainGroup.add(nozzle);
      if ((i + row) % 3 === 0) {
        const rippleMaterial = new THREE.MeshBasicMaterial({ color: 0xc3f5ef, transparent: true, opacity: 0.34, depthWrite: false });
        for (let ring = 0; ring < 2; ring++) {
          const ripple = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 6, 24), rippleMaterial.clone());
          ripple.rotation.x = -Math.PI / 2;
          ripple.position.set(x, 0.22, z);
          fountainGroup.add(ripple); fountainRipples.current.push(ripple);
        }
      }
    }

    // Market trellis and a small lawn edge, with accessible walkways between them.
    const trellis = new THREE.Group(); trellis.position.set(-38, 0, -10); root.add(trellis);
    for (let x = -7; x <= 7; x += 3.5) addBox(trellis, x, 3.5, 0, 0.24, 7, 8, gold);
    for (let z = -3.5; z <= 3.5; z += 1.6) addBox(trellis, 0, 7, z, 16, 0.22, 0.18, gold);
    // A few small figures give the lawn a sense of scale without turning the square into a crowd scene.
    const personHead = new THREE.SphereGeometry(0.15, 16, 12), personBody = new THREE.CylinderGeometry(0.2, 0.23, 0.78, 12), personLeg = new THREE.CylinderGeometry(0.075, 0.09, 0.52, 10);
    const personArm = new THREE.CylinderGeometry(0.055, 0.075, 0.62, 8);
    const visitorColors = [0x9d593f, 0x3e6682, 0xb5a071, 0x42594b, 0x774965, 0x4c4b49];
    [[-15,-12],[15,-11],[-17,-4],[18,-5],[-19,2],[5,8],[22,5],[-14,-19]].forEach(([x,z], index) => {
      const visitor = new THREE.Group(); visitor.position.set(x, 0.12, z); root.add(visitor);
      const jacket = mat(visitorColors[index % visitorColors.length], 0.82);
      const torso = new THREE.Mesh(personBody, jacket); torso.position.y = 0.94; torso.castShadow = true; visitor.add(torso);
      const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), jacket); shoulders.scale.set(1.15, 0.58, 0.86); shoulders.position.y = 1.28; visitor.add(shoulders);
      const head = new THREE.Mesh(personHead, mat(0xc59572, 0.88)); head.position.y = 1.53; head.castShadow = true; visitor.add(head);
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(personLeg, darkStone); leg.position.set(side * 0.11, 0.32, 0); leg.castShadow = true; visitor.add(leg);
        const arm = new THREE.Mesh(personArm, jacket); arm.position.set(side * 0.3, 0.91, 0); arm.rotation.z = side * -0.12; arm.castShadow = true; visitor.add(arm);
      }
    });

    // Trees, low-glare plaza lights, and a few readable scale markers.
    const leafGeometry = new THREE.SphereGeometry(1, 16, 12);
    const leafMaterials = [0x537b4b, 0x668653, 0x78915a].map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.92 }));
    const makeTree = (x: number, z: number, height: number) => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, height, 12), trunkMat);
      trunk.position.set(x, height / 2, z); trunk.castShadow = true; root.add(trunk);
      for (let i = 0; i < 5; i++) {
        const angle = i * Math.PI * 0.4;
        const start = new THREE.Vector3(x, height * 0.67, z);
        const end = new THREE.Vector3(x + Math.cos(angle) * 1.7, height + 0.3 + (i % 2) * 0.7, z + Math.sin(angle) * 1.7);
        const direction = end.clone().sub(start);
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.13, direction.length(), 7), trunkMat);
        branch.position.copy(start).add(end).multiplyScalar(0.5);
        branch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
        branch.castShadow = true; root.add(branch);
      }
      for (let i = 0; i < 9; i++) {
        const angle = i * 2.399;
        const crown = new THREE.Mesh(leafGeometry, leafMaterials[i % leafMaterials.length]);
        crown.position.set(x + Math.cos(angle) * (0.75 + (i % 3) * 0.3), height + 0.7 + (i % 4) * 0.58, z + Math.sin(angle) * (0.7 + (i % 2) * 0.4));
        crown.scale.set(1.35 + (i % 3) * 0.12, 1.15 + (i % 2) * 0.2, 1.25);
        crown.castShadow = true; root.add(crown);
      }
    };
    [[-35,-4,6],[-34,-22,7],[-30,3,5],[-20,7,6],[31,7,5],[35,-25,7],[31,-33,6],[19,8,5],[-40,-40,8],[48,-15,7]].forEach(([x,z,h]) => makeTree(x,z,h));
    for (let i = 0; i < 11; i++) {
      const x = -33 + i * 6.5;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 5.2, 8), darkStone); pole.position.set(x, 2.6, 10); root.add(pole);
      const lamp = new THREE.PointLight(0xcce7ff, 2.8, 13); lamp.position.set(x, 5.25, 10); root.add(lamp);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), new THREE.MeshBasicMaterial({ color: 0xe9f5dc })); bulb.position.copy(lamp.position); root.add(bulb);
    }

    const placementGroup = new THREE.Group(); root.add(placementGroup); placedGroup.current = placementGroup;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const movePointer = (event: MouseEvent) => {
      if (document.pointerLockElement !== canvas && !dragging.current) return;
      yaw.current -= event.movementX * 0.0022;
      pitch.current = Math.max(-0.42, Math.min(0.3, pitch.current - event.movementY * 0.0016));
    };
    const down = (event: MouseEvent) => {
      if (callbacks.current.placing) {
        const bounds = canvas.getBoundingClientRect();
        pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, -((event.clientY - bounds.top) / bounds.height * 2 - 1));
        raycaster.setFromCamera(pointer, camera);
        const hit = raycaster.intersectObject(floor)[0];
        if (hit && Math.abs(hit.point.x) < 43 && hit.point.z < 15 && hit.point.z > -62) callbacks.current.onPlace(hit.point.x, hit.point.z);
        return;
      }
      if (!canvas.requestPointerLock) { dragging.current = true; return; }
      try {
        const result = canvas.requestPointerLock();
        if (result instanceof Promise) void result.catch(() => { dragging.current = true; });
      } catch { dragging.current = true; }
    };
    const dragStart = (event: PointerEvent) => { if (!callbacks.current.placing && document.pointerLockElement !== canvas) { dragging.current = true; canvas.setPointerCapture?.(event.pointerId); } };
    const dragStop = () => { dragging.current = false; };
    const lock = () => { const active = document.pointerLockElement === canvas; if (active) dragging.current = false; callbacks.current.onLockChange(active); };
    const keyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright","shift"].includes(key)) { keys.current.add(key); event.preventDefault(); }
      if (key === "escape" && document.pointerLockElement === canvas) document.exitPointerLock();
    };
    const keyUp = (event: KeyboardEvent) => keys.current.delete(event.key.toLowerCase());
    canvas.addEventListener("click", down);
    canvas.addEventListener("pointerdown", dragStart);
    canvas.addEventListener("pointerup", dragStop);
    canvas.addEventListener("pointercancel", dragStop);
    document.addEventListener("mousemove", movePointer);
    document.addEventListener("pointerlockchange", lock);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect(); if (!width || !height) return;
      renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize); observer.observe(canvas); resize();
    let frame = 0, last = performance.now();
    const animate = () => {
      frame = requestAnimationFrame(animate);
      const now = performance.now(); const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const fast = keys.current.has("shift") ? 1.8 : 1;
      const fwd = Number(keys.current.has("w") || keys.current.has("arrowup")) - Number(keys.current.has("s") || keys.current.has("arrowdown"));
      const side = Number(keys.current.has("d") || keys.current.has("arrowright")) - Number(keys.current.has("a") || keys.current.has("arrowleft"));
      camera.position.x += (-Math.sin(yaw.current) * fwd + Math.cos(yaw.current) * side) * dt * 8 * fast;
      camera.position.z += (-Math.cos(yaw.current) * fwd - Math.sin(yaw.current) * side) * dt * 8 * fast;
      camera.position.x = THREE.MathUtils.clamp(camera.position.x, -48, 48);
      camera.position.z = THREE.MathUtils.clamp(camera.position.z, -68, 34);
      camera.position.y = 1.72;
      camera.rotation.order = "YXZ"; camera.rotation.y = yaw.current; camera.rotation.x = pitch.current;
      const t = now * 0.001;
      fountainBeams.current.forEach((beam, i) => { beam.scale.y = winter ? 0.001 : 0.72 + Math.abs(Math.sin(t * 1.7 + i)) * 0.42; });
      fountainRipples.current.forEach((ripple, i) => {
        const phase = (t * 0.32 + i * 0.17) % 1;
        ripple.visible = !winter;
        ripple.scale.setScalar(0.65 + phase * 1.5);
        (ripple.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * 0.3;
      });
      renderer.render(scene, camera);
    };
    animate();
    const resizeObserver = observer;
    return () => {
      cancelAnimationFrame(frame); resizeObserver.disconnect();
      canvas.removeEventListener("click", down); canvas.removeEventListener("pointerdown", dragStart); canvas.removeEventListener("pointerup", dragStop); canvas.removeEventListener("pointercancel", dragStop); document.removeEventListener("mousemove", movePointer); document.removeEventListener("pointerlockchange", lock);
      window.removeEventListener("keydown", keyDown); window.removeEventListener("keyup", keyUp);
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      root.traverse(object => { if (object instanceof THREE.Mesh) { object.geometry.dispose(); const materials = Array.isArray(object.material) ? object.material : [object.material]; materials.forEach(material => { if ("map" in material && material.map) material.map.dispose(); material.dispose(); }); } });
      renderer.dispose(); cameraRef.current = null; placedGroup.current = null; fountainBeams.current = []; fountainRipples.current = []; plazaWater.current = null;
    };
    function waterRefSet(mesh: THREE.Mesh) { plazaWater.current = mesh; }
  }, [winter]);

  useEffect(() => {
    const camera = cameraRef.current;
    if (!camera || resetToken === 0) return;
    camera.position.set(0, 1.72, 20); yaw.current = 0; pitch.current = -0.06;
  }, [resetToken]);

  useEffect(() => {
    const group = placedGroup.current;
    if (!group) return;
    group.clear();
    const loader = new THREE.TextureLoader();
    const addGroundArt = (imageUrl: string, x: number, z: number, width: number, height: number) => {
      const texture = loader.load(imageUrl);
      texture.encoding = THREE.sRGBEncoding;
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.98, depthWrite: false, side: THREE.DoubleSide }));
      decal.rotation.x = -Math.PI / 2;
      decal.position.set(x, 0.19, z);
      group.add(decal);
      const glow = new THREE.PointLight(0x67e8e0, 2.8, 13);
      glow.position.set(x, 0.8, z);
      group.add(glow);
    };
    if (showSampleGroundArt) addGroundArt(SAMPLE_GROUND_ART, 0, 8, 13, 8.8);
    for (const artwork of artworks) {
      if (artwork.surface === "ground") {
        addGroundArt(artwork.image, artwork.x, artwork.z, 6.8, 4.6);
        continue;
      }
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.8, 0.42, 24), new THREE.MeshStandardMaterial({ color: 0x314248, metalness: 0.66, roughness: 0.26, emissive: 0x14333a, emissiveIntensity: 0.4 }));
      stand.position.set(artwork.x, 0.22, artwork.z); stand.castShadow = true; group.add(stand);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.7, 2.6, 0.22), new THREE.MeshStandardMaterial({ color: 0xc1e8db, metalness: 0.62, roughness: 0.24, emissive: 0x2d6f68, emissiveIntensity: 0.25 }));
      frame.position.set(artwork.x, 2.05, artwork.z); group.add(frame);
      const texture = loader.load(artwork.image);
      texture.encoding = THREE.sRGBEncoding;
      const image = new THREE.Mesh(new THREE.PlaneGeometry(3.48, 2.36), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
      image.position.set(artwork.x, 2.05, artwork.z + 0.126); group.add(image);
      const title = document.createElement("canvas"); title.width = 512; title.height = 64;
      const ctx = title.getContext("2d")!; ctx.fillStyle = "#07100d"; ctx.fillRect(0,0,512,64); ctx.fillStyle = "#c5f1dc"; ctx.font = "600 24px Arial"; ctx.fillText(artwork.title.slice(0,36), 18, 41);
      const titleTexture = new THREE.CanvasTexture(title); titleTexture.encoding = THREE.sRGBEncoding;
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(3.48, 0.42), new THREE.MeshBasicMaterial({ map: titleTexture, side: THREE.DoubleSide }));
      plaque.position.set(artwork.x, 0.72, artwork.z + 0.32); group.add(plaque);
      const halo = new THREE.PointLight(0x83f3d2, 3, 8); halo.position.set(artwork.x, 3, artwork.z + 1); group.add(halo);
    }
  }, [artworks, showSampleGroundArt, winter]);

  return <canvas ref={canvasRef} aria-label="Walkable 3D Celebration Square scene" className={`absolute inset-0 size-full ${placing ? "cursor-crosshair" : "cursor-grab"}`} />;
}

export default function CelebrationSquare() {
  const [artworks, setArtworks] = useState<SquareArtwork[]>(loadSquareArtwork);
  const [pending, setPending] = useState<{ image: string; title: string } | null>(null);
  const [titleInput, setTitleInput] = useState("");
  const [placing, setPlacing] = useState(false);
  const [winter, setWinter] = useState(false);
  const [locked, setLocked] = useState(false);
  const [resetToken, setResetToken] = useState(0);
  const [notice, setNotice] = useState("");
  const [startRealWalk, setStartRealWalk] = useState(false);
  const [activeTab, setActiveTab] = useState<"live" | "map" | "walk" | "ground">("live");
  const [surface, setSurface] = useState<"display" | "ground">("display");
  const [activeLiveCamera, setActiveLiveCamera] = useState<LiveCameraId>("stage");
  const [selectedArtworkId, setSelectedArtworkId] = useState<string | null>(null);
  const [pendingArtworkId, setPendingArtworkId] = useState<string | null>(null);
  const walkCanvasRef = useRef<HTMLCanvasElement>(null);
  const googleMapView = activeTab === "map";
  const liveView = activeTab === "live";
  const googleMapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
  const inputRef = useRef<HTMLInputElement>(null);
  const persistArtworks = useCallback((next: SquareArtwork[]) => {
    try { localStorage.setItem(SQUARE_KEY, JSON.stringify(next)); }
    catch { setNotice("This image is too large for local storage. Try a smaller file."); return false; }
    setArtworks(next);
    return true;
  }, []);
  const placeArtwork = useCallback((x: number, z: number, location?: { lat: number; lng: number }) => {
    if (!pending) return;
    const item: SquareArtwork = { id: crypto.randomUUID(), title: pending.title.trim() || "Untitled artwork", image: pending.image, x, z, ...location, surface, createdAt: Date.now() };
    const next = [...artworks, item].slice(-8);
    if (!persistArtworks(next)) return;
    setPending(null); setPendingArtworkId(null); setTitleInput(""); setPlacing(false); setNotice(`“${item.title}” is now on the square in this browser.`);
  }, [artworks, pending, persistArtworks, surface]);
  const placeArtworkOnLive = useCallback((placement: LiveArtworkPlacement) => {
    let id = pendingArtworkId;
    let next: SquareArtwork[];
    if (id) {
      if (!artworks.some(artwork => artwork.id === id)) { setNotice("That saved artwork is no longer available."); return null; }
      next = artworks.map(artwork => artwork.id === id ? { ...artwork, livePlacement: placement, surface: placement.surface } : artwork);
    } else if (pending) {
      id = crypto.randomUUID();
      const item: SquareArtwork = { id, title: pending.title.trim() || "Untitled artwork", image: pending.image, x: 0, z: 0, surface: placement.surface, livePlacement: placement, createdAt: Date.now() };
      next = [...artworks, item].slice(-8);
    } else {
      setNotice("Upload or select artwork before placing it on the live view.");
      return null;
    }
    if (!persistArtworks(next)) return null;
    setSelectedArtworkId(id);
    setPending(null); setPendingArtworkId(null); setTitleInput(""); setPlacing(false);
    setNotice("Artwork placed on this live-camera preview. It is visible only in this browser.");
    return id;
  }, [artworks, pending, pendingArtworkId, persistArtworks]);
  const updateLiveArtwork = useCallback((id: string, placement: LiveArtworkPlacement) => {
    const next = artworks.map(artwork => artwork.id === id ? { ...artwork, surface: placement.surface, livePlacement: placement } : artwork);
    if (persistArtworks(next)) setSelectedArtworkId(id);
  }, [artworks, persistArtworks]);
  const removeArtwork = useCallback((id: string) => {
    if (!persistArtworks(artworks.filter(artwork => artwork.id !== id))) return;
    setSelectedArtworkId(null);
    setNotice("Artwork removed from this browser.");
  }, [artworks, persistArtworks]);
  const selectedArtwork = artworks.find(artwork => artwork.id === selectedArtworkId);
  const selectedLivePlacement = selectedArtwork?.livePlacement?.camera === activeLiveCamera ? selectedArtwork.livePlacement : null;
  const placeArtworkOnMap = useCallback((lat: number, lng: number) => {
    const x = (lng + 79.644) * 111_320 * Math.cos(43.589 * Math.PI / 180);
    const z = -(lat - 43.589) * 111_320;
    placeArtwork(x, z, { lat, lng });
  }, [placeArtwork]);
  async function chooseFile(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setNotice("Choose an image file to add it to the square."); return; }
    try { const image = await artworkData(file); const title = file.name.replace(/\.[^.]+$/, ""); setPending({ image, title }); setPendingArtworkId(null); setTitleInput(title); setNotice(liveView ? "Artwork ready. Choose a surface, then click the live camera view to place it." : surface === "ground" ? "Artwork ready. It will appear as a glowing ground installation on the lawn." : "Artwork ready. Choose Place artwork, then click a spot in the square."); }
    catch { setNotice("This image could not be prepared. Try a PNG or JPG."); }
  }

  useEffect(() => {
    const preventDrop = (event: DragEvent) => event.preventDefault();
    window.addEventListener("dragover", preventDrop); window.addEventListener("drop", preventDrop);
    return () => { window.removeEventListener("dragover", preventDrop); window.removeEventListener("drop", preventDrop); };
  }, []);

  return (
    <div className="min-h-screen bg-[#081014] text-[#f3f6f4]">
      <header className="relative z-20 flex min-h-[76px] items-center justify-between gap-4 border-b border-white/10 bg-[#081014]/95 px-4 backdrop-blur-xl sm:px-8">
        <a href="#" className="flex items-center gap-3" aria-label="Return to Artifex home"><span className="text-xl font-semibold tracking-tight text-[#c1ebd4]">Artifex</span><span className="hidden h-5 w-px bg-white/20 sm:block" /><span className="hidden text-xs tracking-[.15em] text-white/55 sm:block">MISSISSAUGA · FIELD STUDIO</span></a>
        <nav className="flex items-center gap-2"><a href="#" className="rounded-xl px-3 py-2 text-xs text-white/70 hover:bg-white/10">Home</a><a href="#ar" className="rounded-xl border border-white/15 px-3 py-2 text-xs text-white/80 hover:bg-white/10">Camera AR</a></nav>
      </header>

      <main className="mx-auto max-w-[1700px] px-4 pb-10 pt-6 sm:px-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div><p className="mb-2 text-[10px] font-semibold tracking-[.2em] text-[#9bdfc2]">MISSISSAUGA · OFFICIAL LIVE CAMERAS</p><h1 className="text-3xl font-medium tracking-tight sm:text-4xl">Celebration Square</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#a7b3b3]">See the real square through City of Mississauga webcams. Explore the map or the separate 3D concept view.</p></div>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Celebration Square views">
            {([{ id: "live", label: "Live square" }, { id: "walk", label: "3D concept" }, { id: "ground", label: "Ground art" }, { id: "map", label: "City map" }] as const).map(tab => <button key={tab.id} id={`square-tab-${tab.id}`} role="tab" aria-selected={activeTab === tab.id} aria-controls="square-panel" onClick={() => { setActiveTab(tab.id); setStartRealWalk(false); setPlacing(false); setPendingArtworkId(null); setSelectedArtworkId(null); setLocked(false); if (tab.id === "ground") setSurface("ground"); else setSurface("display"); if (tab.id === "walk" || tab.id === "ground") setResetToken(value => value + 1); }} className={`min-h-11 rounded-xl border px-3 text-sm ${activeTab === tab.id ? "border-[#9ee2c4]/50 bg-[#17302a] text-[#d8ffeb]" : "border-white/15 text-white/75 hover:bg-white/10"}`}>{tab.label}</button>)}
            {activeTab === "walk" && <button onClick={() => { setStartRealWalk(true); setActiveTab("map"); setPlacing(false); setLocked(false); }} className="min-h-11 rounded-xl bg-gradient-to-r from-[#b8efcf] to-[#b4d1ef] px-3 text-sm font-semibold text-[#07100c] hover:brightness-110">Walk the real square ↗</button>}
            {!googleMapView && !liveView && <button onClick={() => setResetToken(value => value + 1)} className="min-h-11 rounded-xl border border-white/15 px-3 text-sm hover:bg-white/10">Reset walk</button>}
          </div>
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_350px]">
          <section id="square-panel" role="tabpanel" aria-labelledby={`square-tab-${activeTab}`} className="relative isolate min-h-[64vh] overflow-hidden rounded-[24px] border border-white/15 bg-[#152222] shadow-[0_35px_100px_rgba(0,0,0,.42)] sm:min-h-[700px]" aria-label="Celebration Square and Mississauga 3D experience">
            {liveView ? <CelebrationSquareLive artworks={artworks} cameraId={activeLiveCamera} placing={placing} pendingImage={pending?.image ?? null} selectedArtworkId={selectedArtworkId} surface={surface} onCameraChange={setActiveLiveCamera} onPlace={placeArtworkOnLive} onSelectArtwork={setSelectedArtworkId} onUpdateArtwork={updateLiveArtwork} /> : googleMapView ? <GoogleMississaugaMap apiKey={googleMapsApiKey} artworks={artworks} placing={placing} onPlace={placeArtworkOnMap} startInImmersive={startRealWalk} /> : <SquareWorld canvasRef={walkCanvasRef} artworks={artworks} placing={placing} winter={winter} resetToken={resetToken} showSampleGroundArt onPlace={placeArtwork} onLockChange={setLocked} />}
            {!googleMapView && !liveView && <>
              <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-between p-4 sm:p-6"><div className="rounded-full border border-white/30 bg-[#07110f]/75 px-3 py-2 text-[11px] text-white shadow-lg backdrop-blur"><span className="mr-2 inline-block size-2 rounded-full bg-emerald-300" />{placing ? (surface === "ground" ? "GROUND ART PLACEMENT · CLICK THE LAWN" : "PLACEMENT MODE · CLICK THE PLAZA") : locked ? "YOU’RE WALKING THE SQUARE" : activeTab === "ground" ? "SAMPLE GROUND ART · DEMO MODE" : "WALK MODE · SAMPLE PROJECTION PREVIEW"}</div><div className="rounded-full border border-white/25 bg-[#07110f]/70 px-3 py-2 text-[11px] text-white/90 backdrop-blur">300 City Centre Dr · Mississauga</div></div>
              {!placing && !locked && activeTab === "walk" && <div className="absolute inset-0 z-[8] grid place-items-center bg-gradient-to-b from-transparent via-transparent to-black/25"><button onClick={() => { const canvas = walkCanvasRef.current; if (!canvas?.requestPointerLock) { setNotice("Pointer lock is unavailable; click and drag the scene to look around, or use WASD to move."); return; } try { const request = canvas.requestPointerLock(); if (request instanceof Promise) void request.catch(() => setNotice("Pointer lock was blocked; click and drag the scene to look around, or use WASD to move.")); } catch { setNotice("Pointer lock was blocked; click and drag the scene to look around, or use WASD to move."); } }} className="rounded-full border border-white/30 bg-[#07110f]/85 px-6 py-4 text-sm font-semibold text-white shadow-2xl backdrop-blur-xl hover:bg-[#193029]">Start walking <span className="ml-2 text-[#b8efcf]">▶</span></button></div>}
              <div className="pointer-events-none absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-xl border border-white/20 bg-[#07110f]/80 px-4 py-3 text-center text-xs text-white shadow-xl backdrop-blur sm:bottom-6"><b>{placing ? (surface === "ground" ? "Click the turf to lay down your artwork" : "Click where your artwork should appear") : locked ? "Look around with your mouse; move with WASD" : activeTab === "ground" ? "A sample projection is previewing on the lawn" : "Press Start walking, or drag the scene"}</b><span className="mt-1 block text-[10px] text-white/70">W A S D / arrows move · drag or mouse-look · Shift to move faster · Esc releases mouse</span></div>
              <div className="absolute bottom-4 right-4 z-10 grid grid-cols-3 gap-1 sm:hidden" aria-label="Touch movement controls">
              <span /><button onClick={() => setResetToken(value => value + 1)} className="size-10 rounded-lg border border-white/20 bg-[#07110f]/75" aria-label="Reset view">⌂</button><span />
              {(["a", "w", "d"] as const).map((key, index) => <button key={key} onPointerDown={event => { event.preventDefault(); window.dispatchEvent(new KeyboardEvent("keydown", { key })); window.setTimeout(() => window.dispatchEvent(new KeyboardEvent("keyup", { key })), 180); }} className="size-10 rounded-lg border border-white/20 bg-[#07110f]/75" aria-label={index === 0 ? "Move left" : index === 1 ? "Move forward" : "Move right"}>{index === 0 ? "←" : index === 1 ? "↑" : "→"}</button>)}
              </div>
            </>}
          </section>

          <aside className="rounded-[22px] border border-white/10 bg-[#11191a] p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between"><div><p className="text-[10px] tracking-[.16em] text-[#9bdfc2]">ARTWORK</p><h2 className="mt-1 text-xl font-medium">Add art to the square</h2></div><span className="rounded-full border border-white/15 px-2.5 py-1 text-[10px] text-[#b8efcf]">{artworks.length} placed</span></div>
            {!googleMapView && <div className="mb-3 flex gap-2" aria-label="Artwork surface"><button onClick={() => { setSurface("display"); if (selectedLivePlacement && selectedArtworkId) updateLiveArtwork(selectedArtworkId, { ...selectedLivePlacement, surface: "display" }); }} aria-pressed={surface === "display"} className={`flex-1 rounded-lg border px-2 py-2 text-xs ${surface === "display" ? "border-[#9ee2c4]/50 bg-[#17302a] text-[#d8ffeb]" : "border-white/10 text-white/65"}`}>{liveView ? "Art overlay" : "Gallery stand"}</button><button onClick={() => { setSurface("ground"); if (!liveView) setActiveTab("ground"); if (selectedLivePlacement && selectedArtworkId) updateLiveArtwork(selectedArtworkId, { ...selectedLivePlacement, surface: "ground" }); }} aria-pressed={surface === "ground"} className={`flex-1 rounded-lg border px-2 py-2 text-xs ${surface === "ground" ? "border-[#9ee2c4]/50 bg-[#17302a] text-[#d8ffeb]" : "border-white/10 text-white/65"}`}>Ground projection</button></div>}
            {liveView && <div className="mb-3 rounded-xl border border-[#9ee2c4]/20 bg-[#b8efcf]/5 p-3"><p className="text-xs font-medium text-[#d9f7e6]">Preview artwork on the live view</p><p className="mt-1 text-[11px] leading-relaxed text-[#a9bbb3]">Your artwork is composited in this browser only; the City camera stream is unchanged.</p></div>}
            {liveView && placing && <button onClick={() => setPlacing(false)} className="mb-3 min-h-10 w-full rounded-lg border border-white/15 px-3 text-xs text-white/80 hover:bg-white/10">Cancel placement</button>}
            {liveView && selectedLivePlacement && selectedArtwork && <div className="mb-3 rounded-xl border border-white/10 bg-black/20 p-3">
              <p className="mb-3 truncate text-xs font-medium text-white">Adjusting: {selectedArtwork.title}</p>
              <label className="block text-[11px] text-[#b9c7c2]">Size <span className="float-right">{Math.round(selectedLivePlacement.width)}%</span><input type="range" min="8" max="60" value={selectedLivePlacement.width} onChange={event => updateLiveArtwork(selectedArtwork.id, { ...selectedLivePlacement, width: Number(event.target.value) })} className="mt-2 w-full accent-[#9bdfc2]" /></label>
              <label className="mt-3 block text-[11px] text-[#b9c7c2]">Opacity <span className="float-right">{Math.round(selectedLivePlacement.opacity * 100)}%</span><input type="range" min="20" max="100" value={Math.round(selectedLivePlacement.opacity * 100)} onChange={event => updateLiveArtwork(selectedArtwork.id, { ...selectedLivePlacement, opacity: Number(event.target.value) / 100 })} className="mt-2 w-full accent-[#9bdfc2]" /></label>
              <button onClick={() => removeArtwork(selectedArtwork.id)} className="mt-3 min-h-9 w-full rounded-lg border border-red-300/20 px-3 text-xs text-red-100/80 hover:bg-red-400/10">Remove artwork</button>
            </div>}
            {liveView && selectedArtwork?.livePlacement && !selectedLivePlacement && <p className="mb-3 rounded-lg border border-white/10 bg-black/20 p-3 text-[11px] text-white/70">This artwork is on the {selectedArtwork.livePlacement.camera} camera. Switch camera to edit it.</p>}
            {activeTab === "ground" && <div className="mb-3 rounded-xl border border-[#9ee2c4]/20 bg-[#b8efcf]/5 p-3"><p className="text-xs font-medium text-[#d9f7e6]">Aurora bloom · sample installation</p><p className="mt-1 text-[11px] leading-relaxed text-[#a9bbb3]">A glowing ground projection is shown on the lawn as a demo. Upload your own art to replace it with your image.</p></div>}
            <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={event => { void chooseFile(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} />
            <button onClick={() => inputRef.current?.click()} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#9bdfc2]/55 bg-[#17302a] px-3 text-sm text-[#e1fff0] hover:bg-[#1c3b33]">＋ Upload your artwork</button>
            {pending && <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3"><img src={pending.image} alt="Selected artwork preview" className="mb-3 h-36 w-full rounded-lg object-contain bg-black/20" /><label className="block text-xs text-[#b9c7c2]">Artwork title<input value={titleInput} onChange={event => { setTitleInput(event.target.value); setPending(value => value ? { ...value, title: event.target.value } : value); }} className="mt-1 min-h-10 w-full rounded-lg border border-white/10 bg-[#0b1111] px-3 text-sm text-white" /></label><button onClick={() => { setPlacing(true); setNotice(liveView ? "Click on the camera image to place your artwork, then drag it to refine the position." : googleMapView ? "Click a location anywhere in Mississauga to anchor your work." : surface === "ground" ? "Click the field to project your art onto the turf." : "Click an open spot in the plaza to place your work."); }} className={`mt-3 min-h-11 w-full rounded-xl px-3 text-sm font-semibold ${placing ? "bg-[#90dfbc] text-[#06110b]" : "bg-gradient-to-r from-[#b8efcf] to-[#b4d1ef] text-[#06110b]"}`}>{placing ? (liveView ? "Click the live view" : googleMapView ? "Click a map location" : surface === "ground" ? "Click the turf to project" : "Click in the square to place") : (liveView ? "Place artwork on live view" : googleMapView ? "Place artwork on the Mississauga map" : surface === "ground" ? "Place as ground projection" : "Place artwork in the square")}</button></div>}
            {notice && <p role="status" className="mt-3 rounded-lg border border-[#a6e1c1]/15 bg-[#b9efcf]/5 p-2.5 text-xs leading-relaxed text-[#c5ddd0]">{notice}</p>}

            {!googleMapView && !liveView && <div className="mt-5 border-t border-white/10 pt-4"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Seasonal scene</h3><button aria-pressed={winter} onClick={() => setWinter(value => !value)} className="min-h-10 rounded-full border border-white/15 px-3 text-xs hover:bg-white/10">{winter ? "❄ Winter rink" : "☀ Summer fountain"}</button></div><p className="mt-2 text-xs leading-relaxed text-[#95a5a2]">Switch the iconic splash pad between its summer fountain and winter skating-rink look.</p></div>}

            <div className="mt-5 border-t border-white/10 pt-4"><div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-semibold">Works in this square</h3><span className="text-[10px] text-[#8d9c99]">This browser</span></div>{artworks.length === 0 ? <div className="rounded-xl border border-dashed border-white/10 p-4 text-xs leading-relaxed text-[#8d9c99]">Your uploaded pieces appear here after placement. The demo saves them on this device.</div> : <ul className="grid max-h-64 gap-2 overflow-auto">{artworks.map(art => <li key={art.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[.025] p-2"><img src={art.image} alt="" className="size-12 rounded-lg object-cover" /><span className="min-w-0 flex-1"><b className="block truncate text-xs">{art.title}</b><small className="text-[10px] text-[#92a09d]">{art.livePlacement ? `Live ${art.livePlacement.camera} preview` : "Saved in this browser"}</small></span>{liveView && <button onClick={() => { setPending({ image: art.image, title: art.title }); setPendingArtworkId(art.id); setSelectedArtworkId(art.id); setSurface(art.livePlacement?.surface ?? art.surface ?? "display"); setTitleInput(art.title); setPlacing(true); setNotice(`Click the ${activeLiveCamera} camera view to place this artwork.`); }} className="shrink-0 rounded-lg border border-[#9ee2c4]/30 px-2 py-1.5 text-[10px] text-[#d8ffeb] hover:bg-[#17302a]">{art.livePlacement?.camera === activeLiveCamera ? "Reposition" : "Place here"}</button>}</li>)}</ul>}</div>
          </aside>
        </div>
        <p className="mt-4 text-[11px] text-[#788783]">The live camera is provided by the City of Mississauga. The separate 3D concept is an approximation, not a photorealistic model. Uploaded artwork is saved only in this browser.</p>
      </main>
    </div>
  );
}
