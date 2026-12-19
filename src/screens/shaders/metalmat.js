import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(600, 250);
renderer.toneMapping = THREE.NeutralToneMapping;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#fbf8f2');
const camera = new THREE.PerspectiveCamera(30, 600 / 250, 0.1, 50);
camera.position.set(0, -0.15, 5.6);

// Metals reflect their surroundings: a prefiltered RoomEnvironment gives them something to reflect
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

const geometry = new THREE.SphereGeometry(0.34, 48, 24);
const roughnesses = [0, 0.2, 0.4, 0.6, 0.8, 1];
[1, 0].forEach((metalness, row) => {
    roughnesses.forEach((roughness, col) => {
        const sphere = new THREE.Mesh(geometry,
            new THREE.MeshStandardMaterial({ color: '#e09a10', metalness, roughness }));
        sphere.position.set((col - 2.5) * 0.85, row === 0 ? 0.45 : -0.45, 0);
        scene.add(sphere);
    });
});

// Roughness labels drawn onto a canvas texture strip
const canvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 48 });
const g = canvas.getContext('2d');
g.font = '28px sans-serif';  g.textAlign = 'center';  g.fillStyle = '#263238';

roughnesses.forEach((r, i) => g.fillText(`r = ${r}`, 512 + (i - 2.5) * 145, 34));

const labels = new THREE.CanvasTexture(canvas);
labels.colorSpace = THREE.SRGBColorSpace;

const strip = new THREE.Mesh(new THREE.PlaneGeometry(5.12, 0.24), new THREE.MeshBasicMaterial({ map: labels, transparent: true, toneMapped: false }));
strip.position.y = -0.95;
scene.add(strip);

renderer.render(scene, camera);