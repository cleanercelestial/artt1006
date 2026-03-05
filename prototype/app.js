/**
 * Main Application — wires together Three.js scene, hand tracking,
 * gesture recognition, and the companion character.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

import { CompanionCharacter } from './character.js';
import { HandTracker } from './hand-tracker.js';
import { GestureEngine } from './gesture-engine.js';

/* ── DOM refs ─────────────────────────────────── */
const canvas3d    = document.getElementById('canvas3d');
const videoEl     = document.getElementById('webcam');
const overlayEl   = document.getElementById('hand-overlay');
const gestureLabel = document.getElementById('gesture-name');
const handStatus   = document.getElementById('hand-status');
const infoPanel    = document.getElementById('info');

/* ── Three.js scene ───────────────────────────── */
const renderer = new THREE.WebGLRenderer({ canvas: canvas3d, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d0d1a);
scene.fog = new THREE.Fog(0x0d0d1a, 4, 12);

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 50);
camera.position.set(0, 0.2, 3.2);
camera.lookAt(0, 0, 0);

// Lighting
const ambient = new THREE.AmbientLight(0x404060, 0.6);
scene.add(ambient);

const keyLight = new THREE.DirectionalLight(0xffeedd, 0.9);
keyLight.position.set(2, 3, 4);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xaabbff, 0.4);
fillLight.position.set(-2, 1, 2);
scene.add(fillLight);

const rimLight = new THREE.PointLight(0x8080ff, 0.6, 8);
rimLight.position.set(0, 1, -3);
scene.add(rimLight);

// Floor grid (subtle)
const gridHelper = new THREE.GridHelper(10, 20, 0x222244, 0x151530);
gridHelper.position.y = -1.5;
scene.add(gridHelper);

// Background stars
const starGeo = new THREE.BufferGeometry();
const starPositions = new Float32Array(300 * 3);
for (let i = 0; i < 300; i++) {
  starPositions[i * 3]     = (Math.random() - 0.5) * 20;
  starPositions[i * 3 + 1] = (Math.random() - 0.5) * 12;
  starPositions[i * 3 + 2] = -5 - Math.random() * 10;
}
starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
const starMat = new THREE.PointsMaterial({ color: 0x6666aa, size: 0.03, transparent: true, opacity: 0.5 });
scene.add(new THREE.Points(starGeo, starMat));

// Post-processing
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const bloom = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight), 0.6, 0.4, 0.85
);
composer.addPass(bloom);

/* ── Character ────────────────────────────────── */
const character = new CompanionCharacter();
scene.add(character.group);

/* ── Hand tracking + gesture ──────────────────── */
const tracker = new HandTracker(videoEl, overlayEl);
const gestureEngine = new GestureEngine();

const GESTURE_LABELS = {
  none: '未偵測到手 ✋',
  idle: '待機 💤',
  wave: '揮手！👋',
  happy: '開心 😊',
  shy: '害羞 😳',
  reach: '伸手 🤚',
  surprised: '驚訝 😮',
  angry: '生氣 😠',
  love: '愛心 💕',
};

/* ── Keyboard fallback ────────────────────────── */
const KEY_MAP = {
  '1': 'idle', '2': 'wave', '3': 'happy', '4': 'shy',
  '5': 'reach', '6': 'surprised', '7': 'angry', '8': 'love',
};
let keyGesture = null;
let mouseNorm = { x: 0.5, y: 0.5 };

window.addEventListener('keydown', (e) => {
  if (KEY_MAP[e.key]) {
    keyGesture = KEY_MAP[e.key];
    character.setGesture(keyGesture);
    gestureLabel.textContent = GESTURE_LABELS[keyGesture] || keyGesture;
  }
});
window.addEventListener('keyup', () => { keyGesture = null; });

window.addEventListener('mousemove', (e) => {
  mouseNorm.x = e.clientX / window.innerWidth;
  mouseNorm.y = e.clientY / window.innerHeight;
});

/* ── Resize ───────────────────────────────────── */
window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloom.resolution.set(w, h);
});

/* ── Init ─────────────────────────────────────── */
async function init() {
  infoPanel.textContent = '正在啟動攝影機與手部追蹤...';

  const ok = await tracker.init();
  if (ok) {
    infoPanel.textContent = '手部追蹤已啟動！伸出手試試看 🖐️';
  } else {
    infoPanel.textContent = '無法啟動攝影機。使用鍵盤 1-8 切換手勢，滑鼠控制視線。';
  }
  setTimeout(() => { infoPanel.style.opacity = '0'; }, 4000);

  loop();
}

/* ── Main loop ────────────────────────────────── */
let prevTime = performance.now();

function loop() {
  requestAnimationFrame(loop);
  const now = performance.now();
  const dt = Math.min((now - prevTime) / 1000, 0.1);
  prevTime = now;

  // Process hand tracking
  if (tracker.landmarks && !keyGesture) {
    const result = gestureEngine.update(tracker.landmarks);
    character.setGesture(result.gesture);
    gestureLabel.textContent = GESTURE_LABELS[result.gesture] || result.gesture;
    handStatus.textContent = '🟢 偵測到手';
    handStatus.className = 'active';

    if (result.palm) {
      character.setLookTarget(result.palm.x, result.palm.y);
    }
  } else if (!keyGesture) {
    const result = gestureEngine.update(null);
    if (result.gesture === 'none') {
      character.setGesture('idle');
      gestureLabel.textContent = GESTURE_LABELS.none;
      handStatus.textContent = '⚪ 等待偵測';
      handStatus.className = '';
    }
    character.setLookTarget(mouseNorm.x, mouseNorm.y);
  } else {
    character.setLookTarget(mouseNorm.x, mouseNorm.y);
  }

  // Subtle camera breathing
  camera.position.y = 0.2 + Math.sin(now * 0.0008) * 0.03;
  camera.position.x = Math.sin(now * 0.0005) * 0.02;

  character.update(dt);
  composer.render();
}

init();
