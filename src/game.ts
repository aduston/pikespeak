import * as THREE from 'three';
import { CSG } from 'three-csg-ts';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const RAMP_THICKNESS = 30;
const RAMP_WIDTH = 250;
const RAMP_HEIGHT = 40;
const RAMP_WIDTH_SHRINKAGE_RATIO = 0.5;
const NUM_RAMPS = 8;
const RAMP_SLOPE = 10;
const BACKWARD_SLOPE = 5;
const WALL_HEIGHT = 80; // Height of the side walls above the ramp surface
const WALL_THICKNESS = 8; // Thickness of the wall material
const WALL_COLOR = 0xF5F5DC; // Light beige color for walls (like the vintage game)
/**
 * Width difference between front and rear of each ramp divided by 2 - represents how much narrower
 * the rear is compared to the front, split evenly on both left and right sides
 */
const X_MARGIN = RAMP_WIDTH * (1 - RAMP_WIDTH_SHRINKAGE_RATIO) / (NUM_RAMPS - 1) / 2;

enum RampType {
    LIGHT_BLUE = 0x87CEEB,
    MINT_GREEN = 0x98FB98
}



function createRampGeometry(frontWidth: number, rearWidth: number, frontLeftHeight: number, frontRightHeight: number, rearLeftHeight: number, rearRightHeight: number, depth: number): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    
    const halfFrontWidth = frontWidth / 2;
    const halfRearWidth = rearWidth / 2;
    
    // Define vertices for the sloped trapezoid shape with front-to-back slope
    const vertices = new Float32Array([
        // Front face (wider)
        -halfFrontWidth, 0, 0,   // 0: front bottom left
         halfFrontWidth, 0, 0,  // 1: front bottom right
         halfFrontWidth,  frontRightHeight, 0,  // 2: front top right
        -halfFrontWidth,  frontLeftHeight, 0,   // 3: front top left
        
        // Rear face (narrower)
        -halfRearWidth, 0, -depth,    // 4: rear bottom left
         halfRearWidth, 0, -depth,   // 5: rear bottom right
         halfRearWidth,  rearRightHeight, -depth,   // 6: rear top right
        -halfRearWidth,  rearLeftHeight, -depth,    // 7: rear top left
    ]);
    
    // Define faces using indices
    const indices = new Uint16Array([
        // Front face
        0, 1, 2,  0, 2, 3,
        // Rear face
        4, 6, 5,  4, 7, 6,
        // Left side
        4, 0, 3,  4, 3, 7,
        // Right side
        1, 5, 6,  1, 6, 2,
        // Bottom face
        4, 5, 1,  4, 1, 0,
        // Top face
        3, 2, 6,  3, 6, 7
    ]);
    
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    
    return geometry;
}

function createRamp(ramp_index: number): THREE.Group {
    const group = new THREE.Group();
    
    const color = ramp_index % 2 === 0 ? RampType.LIGHT_BLUE : RampType.MINT_GREEN;
    
    // Calculate front and rear widths based on formula
    const frontWidthRatio = 1 - (ramp_index / (NUM_RAMPS - 1)) * (1 - RAMP_WIDTH_SHRINKAGE_RATIO);
    const rearWidthRatio = 1 - ((ramp_index + 1) / (NUM_RAMPS - 1)) * (1 - RAMP_WIDTH_SHRINKAGE_RATIO);
    
    const frontWidth = RAMP_WIDTH * frontWidthRatio;
    const rearWidth = RAMP_WIDTH * rearWidthRatio;

    // Calculate front left and right heights based on ramp type and slope
    let frontLeftHeight: number, frontRightHeight: number;
    if (color === RampType.LIGHT_BLUE) {
        frontLeftHeight = RAMP_HEIGHT + ramp_index * RAMP_SLOPE;
        frontRightHeight = RAMP_HEIGHT + (ramp_index + 1) * RAMP_SLOPE;
    } else { // MINT_GREEN
        frontLeftHeight = RAMP_HEIGHT + (ramp_index + 1) * RAMP_SLOPE;
        frontRightHeight = RAMP_HEIGHT + ramp_index * RAMP_SLOPE;
    }

    // rampSlope is the increase in ramp height per unit of width, going left to right.
    const rampSlope = (frontRightHeight - frontLeftHeight) / frontWidth;

    const frontLeftHeightAtXMargin = frontLeftHeight + rampSlope * X_MARGIN;
    const frontRightHeightAtXMargin = frontRightHeight - rampSlope * X_MARGIN;

    // Calculate rear heights to ensure top surface is planar
    const rearLeftHeight = frontLeftHeightAtXMargin - BACKWARD_SLOPE;
    const rearRightHeight = frontRightHeightAtXMargin - BACKWARD_SLOPE;

    const geometry = createRampGeometry(frontWidth, rearWidth, frontLeftHeight, frontRightHeight, rearLeftHeight, rearRightHeight, RAMP_THICKNESS);
    const material = new THREE.MeshLambertMaterial({ 
        color: color,
        flatShading: true
    });
    const solid = new THREE.Mesh(geometry, material);
    
    const edges = new THREE.EdgesGeometry(geometry);
    const edgeMaterial = new THREE.LineBasicMaterial({ color: 0x333333, linewidth: 2 });
    const wireframe = new THREE.LineSegments(edges, edgeMaterial);
    
    group.add(solid);
    group.add(wireframe);
    
    // Position ramp based on index
    group.position.z = -ramp_index * RAMP_THICKNESS;
    
    return group;
}

function createWalls(): THREE.Group {
    const wallGroup = new THREE.Group();
    
    // Step 1: Create wall geometries
    const wallZDepth = NUM_RAMPS * RAMP_THICKNESS * 2;
    const wallYHeight = RAMP_HEIGHT + (RAMP_SLOPE * (NUM_RAMPS - 1)) + WALL_HEIGHT;
    
    // Left wall geometry (negative x dimension)
    const leftWallGeometry = new THREE.BoxGeometry(-WALL_THICKNESS, wallYHeight, wallZDepth);
    const leftWallMesh = new THREE.Mesh(leftWallGeometry);
    
    // Right wall geometry (positive x dimension)
    const rightWallGeometry = new THREE.BoxGeometry(WALL_THICKNESS, wallYHeight, wallZDepth);
    const rightWallMesh = new THREE.Mesh(rightWallGeometry);
    
    // Step 2: Rotate walls around Y axis
    const rotationAngle = Math.atan((RAMP_WIDTH * (1 - RAMP_WIDTH_SHRINKAGE_RATIO) / 2) / (NUM_RAMPS * RAMP_THICKNESS));
    
    // leftWallMesh.rotation.y = rotationAngle;
    // rightWallMesh.rotation.y = -rotationAngle;
    
    // Step 3: Move walls to outer surfaces
    leftWallMesh.position.x = -RAMP_WIDTH;
    rightWallMesh.position.x = RAMP_WIDTH;
    
    // Add walls to group
    wallGroup.add(leftWallMesh);
    wallGroup.add(rightWallMesh);
    
    return wallGroup;
}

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

    // Add wall system
    // const wallSystem = createWallSystemCSG();
    // wallSystem.position.setX(0);
    // wallSystem.position.setY(-25);
    // scene.add(wallSystem);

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