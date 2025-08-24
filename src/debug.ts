import * as THREE from 'three';
import { createGameScene } from './game.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

console.log('Debug script loaded');

function initDebugScene(): void {
    console.log('Initializing debug scene...');
    
    // Create the game scene with debug features
    const { scene, camera, renderer } = createGameScene('debug-canvas');
    
    // Override background for debugging
    scene.background = new THREE.Color(0x1a1a1a);
    
    // Set full window size for debugging
    renderer.setSize(window.innerWidth, window.innerHeight);
    
    // Add OrbitControls for debugging
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.screenSpacePanning = false;
    controls.minDistance = 50;
    controls.maxDistance = 500;
    controls.maxPolarAngle = Math.PI / 2;
    
    // Add debugging helpers
    const axesHelper = new THREE.AxesHelper(100);
    scene.add(axesHelper);
    
    const gridHelper = new THREE.GridHelper(500, 50);
    scene.add(gridHelper);

    // Handle window resize
    window.addEventListener('resize', () => {
        // camera.aspect = window.innerWidth / window.innerHeight;
        // camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // Override animate function to include controls update
    function debugAnimate(): void {
        requestAnimationFrame(debugAnimate);
        controls.update();
        renderer.render(scene, camera);
    }

    // Start animation
    debugAnimate();
}

console.log('Setting up DOM content loaded listener...');
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM content loaded, calling initDebugScene...');
    initDebugScene();
});
