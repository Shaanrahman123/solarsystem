import * as THREE from "three";
import {
  FilesetResolver,
  HandLandmarker,
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0";

// --- CONFIGURATION ---
const CANVAS_WIDTH = window.innerWidth;
const CANVAS_HEIGHT = window.innerHeight;

// --- PROCEDURAL TEXTURE GENERATOR ---
// This function creates planet skins automatically so you don't need external images.
function createPlanetTexture(baseColorHex, type = "rocky") {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  // Fill Base Color
  ctx.fillStyle = baseColorHex;
  ctx.fillRect(0, 0, size, size);

  // Add Details
  if (type === "gas") {
    // Striped pattern for Jupiter/Saturn
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.random() * 0.2})`;
      ctx.fillRect(0, Math.random() * size, size, Math.random() * 50);
    }
  } else if (type === "rocky") {
    // Noise pattern for Earth/Mars
    for (let i = 0; i < 500; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = Math.random() * 20;
      ctx.fillStyle = `rgba(0, 0, 0, 0.1)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === "star") {
    // Glowing sun pattern
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2
    );
    grad.addColorStop(0, "white");
    grad.addColorStop(1, baseColorHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Create Background Stars
function createStarfield() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, 1024, 1024);

  for (let i = 0; i < 1000; i++) {
    ctx.fillStyle = "white";
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const r = Math.random() * 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Create Saturn Rings
function createRingTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const centerX = 256;
  const centerY = 256;

  ctx.clearRect(0, 0, 512, 512);

  // Draw rings
  for (let i = 50; i < 200; i += 2) {
    ctx.beginPath();
    ctx.arc(centerX, centerY, i, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(200, 180, 150, ${Math.random() * 0.5})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  return new THREE.CanvasTexture(canvas);
}

// --- PLANET DATA (Colors) ---
const PLANETS_DATA = [
  { name: "Sun", x: 0, size: 6.0, type: "star", color: "#ffaa00" },
  { name: "Mercury", x: 12, size: 1.0, type: "rocky", color: "#aaaaaa" },
  { name: "Venus", x: 18, size: 1.5, type: "rocky", color: "#eeccee" },
  { name: "Earth", x: 26, size: 1.6, type: "rocky", color: "#2233ff" },
  { name: "Mars", x: 34, size: 1.2, type: "rocky", color: "#ff3300" },
  { name: "Jupiter", x: 50, size: 4.5, type: "gas", color: "#ddaa77" },
  {
    name: "Saturn",
    x: 70,
    size: 3.8,
    type: "gas",
    color: "#eecc88",
    hasRings: true,
  },
];

// --- SCENE SETUP ---
const scene = new THREE.Scene();
scene.background = createStarfield(); // Use generated stars

const camera = new THREE.PerspectiveCamera(
  75,
  CANVAS_WIDTH / CANVAS_HEIGHT,
  0.1,
  400
);
camera.position.set(0, 5, 80);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(CANVAS_WIDTH, CANVAS_HEIGHT);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

// --- LIGHTING ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.3);
scene.add(ambientLight);

const sunLight = new THREE.PointLight(0xffffff, 2.0, 300, 0);
scene.add(sunLight);

// --- BUILD PLANETS ---
const planetMeshes = [];

PLANETS_DATA.forEach((data) => {
  const geometry = new THREE.SphereGeometry(data.size, 64, 64);

  // Generate texture on the fly
  const tex = createPlanetTexture(data.color, data.type);

  let material;
  if (data.type === "star") {
    material = new THREE.MeshBasicMaterial({ map: tex });
  } else {
    material = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.8,
      metalness: 0.2,
    });
  }

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.x = data.x;
  mesh.name = data.name;

  // Saturn Rings
  if (data.hasRings) {
    const ringGeo = new THREE.RingGeometry(
      data.size * 1.4,
      data.size * 2.4,
      64
    );
    const ringTex = createRingTexture();

    // UV Fix
    const pos = ringGeo.attributes.position;
    const v3 = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v3.fromBufferAttribute(pos, i);
      ringGeo.attributes.uv.setXY(i, v3.length() < data.size * 1.8 ? 0 : 1, 1);
    }

    const ringMat = new THREE.MeshStandardMaterial({
      map: ringTex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.8,
    });

    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.rotation.y = Math.PI / 10;
    mesh.add(ringMesh);
  }

  scene.add(mesh);
  planetMeshes.push(mesh);
});

// --- HAND TRACKING & LOGIC ---
let handLandmarker;
let video;
let lastVideoTime = -1;
let targetCamX = 0;
let targetCamZ = 80;
const MIN_ZOOM = 8;
const MAX_ZOOM = 120;

async function initHandTracker() {
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm"
  );
  handLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
      delegate: "GPU",
    },
    runningMode: "VIDEO",
    numHands: 1,
  });

  video = document.getElementById("webcam");
  if (!video) return;

  navigator.mediaDevices.getUserMedia({ video: true }).then((stream) => {
    video.srcObject = stream;
    video.addEventListener("loadeddata", () => {
      video.play();
      animate();
    });
  });
}

initHandTracker();

// --- ANIMATION LOOP ---
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();

  planetMeshes.forEach((mesh) => {
    mesh.rotation.y += 0.2 * dt;
  });

  if (handLandmarker && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    const result = handLandmarker.detectForVideo(video, performance.now());

    if (result.landmarks.length > 0) {
      const hand = result.landmarks[0];
      const thumb = hand[4];
      const index = hand[8];

      // Zoom (Pinch)
      const pinchDist = Math.hypot(thumb.x - index.x, thumb.y - index.y);
      const zoomFactor = THREE.MathUtils.clamp((pinchDist - 0.02) / 0.2, 0, 1);
      targetCamZ = THREE.MathUtils.lerp(MAX_ZOOM, MIN_ZOOM, zoomFactor);

      // Pan (Index Finger)
      const handX = 1.0 - index.x;
      const maxPlanetX = PLANETS_DATA[PLANETS_DATA.length - 1].x;
      targetCamX = THREE.MathUtils.lerp(-10, maxPlanetX + 10, handX);
    }
  }

  camera.position.x += (targetCamX - camera.position.x) * 4 * dt;
  camera.position.z += (targetCamZ - camera.position.z) * 4 * dt;
  camera.position.y = THREE.MathUtils.lerp(
    camera.position.y,
    targetCamZ / 20,
    0.05
  );

  camera.lookAt(camera.position.x, 0, 0);

  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
