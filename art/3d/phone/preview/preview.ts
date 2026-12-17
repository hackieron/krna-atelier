// Review harness for the img2threejs reconstruction (dev only, not part of the build).
// URL params: yaw, pitch, roll (degrees, applied to the model), az, el (camera orbit),
// light (neutral|grazing|reference), bg (hex without #), size (px square).
import * as THREE from 'three';
import {
  createNotchedSmartphoneModel,
  createNotchedSmartphoneLookDevLights,
  createNotchedSmartphoneEnvironment,
  frameNotchedSmartphoneCamera,
  configureNotchedSmartphoneRenderer,
} from '../src/createObjectModel';

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);
const size = num('size', 720);
const transparent = q.get('bg') === 'none';
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: transparent });
if (transparent) renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(1);
const cw = num('w', size), ch = num('h', size);
renderer.setSize(cw, ch);
renderer.shadowMap.enabled = true;
configureNotchedSmartphoneRenderer(renderer);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
if (!transparent) scene.background = new THREE.Color('#' + (q.get('bg') ?? 'e9a08f'));
scene.environment = createNotchedSmartphoneEnvironment(renderer);
scene.add(createNotchedSmartphoneLookDevLights((q.get('light') as 'neutral') ?? 'reference'));

const model = createNotchedSmartphoneModel();
const deg = THREE.MathUtils.degToRad;
model.rotation.set(deg(num('pitch', 0)), deg(num('yaw', 0)), deg(num('roll', 0)), 'ZYX');
scene.add(model);
if (q.get('strip') === '1') {
  // Map-stripped evidence: every material replaced by one unlit flat grey.
  const flat = new THREE.MeshBasicMaterial({ color: 0x8a8a8a });
  model.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = flat; });
}

const camera = new THREE.PerspectiveCamera(30, cw / ch, 0.01, 100);
if (q.has('dist')) {
  // Fixed camera for reference matching: the model's pose carries the fit.
  camera.position.set(0, 0, num('dist', 4.5));
  camera.lookAt(0, 0, 0);
  model.position.set(num('ox', 0), num('oy', 0), 0);
} else {
  frameNotchedSmartphoneCamera(camera, model, { margin: num('margin', 1.12), azimuthDeg: num('az', 0), elevationDeg: num('el', 0) });
}
renderer.render(scene, camera);
(window as any).__IMG2THREEJS_VIEWER__ = { scene, camera, renderer };
(window as any).__IMG2THREEJS_READY__ = true;
