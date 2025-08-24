import * as THREE from 'three';
import { NUM_RAMPS } from './constants';
import { createRamp } from './ramps';
import { createWalls } from './walls';


export function createGameScene(containerId: string): { scene: THREE.Scene, camera: THREE.PerspectiveCamera, renderer: THREE.WebGLRenderer, animate: () => void } {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf0f0f0);

    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 2000);
    camera.position.set(0, 180, 55);
    camera.lookAt(0, 50, -100);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(800, 600);
    
    const container = document.getElementById(containerId);
    if (container) {
        container.appendChild(renderer.domElement);
    }

    const ramps: THREE.Group[] = [];
    for (let i = 0; i < NUM_RAMPS; i++) {
        const ramp = createRamp(i);
        ramps.push(ramp);
        scene.add(ramp);
    }

    // Add walls
    const walls = createWalls();
    scene.add(walls);

    const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
    scene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(100, 100, 50);
    scene.add(directionalLight);

    function animate(): void {
        requestAnimationFrame(animate);
        renderer.render(scene, camera);
    }

    return { scene, camera, renderer, animate };
}


document.addEventListener('DOMContentLoaded', () => {
    const { animate } = createGameScene('game-board');
    animate();
});