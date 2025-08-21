import * as THREE from 'three';

const RAMP_THICKNESS = 30;
const RAMP_WIDTH = 250;
const RAMP_HEIGHT = 40;
const RAMP_WIDTH_SHRINKAGE_RATIO = 0.5;
const NUM_RAMPS = 8;
const RAMP_SLOPE = 20;
const BACKWARD_SLOPE = 10;
/**
 * Width difference between front and rear of each ramp divided by 2 - represents how much narrower
 * the rear is compared to the front, split evenly on both left and right sides
 */
const X_MARGIN = RAMP_WIDTH * (1 - RAMP_WIDTH_SHRINKAGE_RATIO) / (NUM_RAMPS - 1) / 2;

enum RampType {
    LIGHT_BLUE = 0x87CEEB,
    MINT_GREEN = 0x98FB98
}

let scene: THREE.Scene;
let camera: THREE.PerspectiveCamera;
let renderer: THREE.WebGLRenderer;
let ramps: THREE.Group[];

function createTrapezoidGeometry(frontWidth: number, rearWidth: number, frontLeftHeight: number, frontRightHeight: number, rearLeftHeight: number, rearRightHeight: number, depth: number): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    
    const halfFrontWidth = frontWidth / 2;
    const halfRearWidth = rearWidth / 2;
    const halfFrontLeftHeight = frontLeftHeight / 2;
    const halfFrontRightHeight = frontRightHeight / 2;
    const halfRearLeftHeight = rearLeftHeight / 2;
    const halfRearRightHeight = rearRightHeight / 2;
    const halfDepth = depth / 2;
    
    // Define vertices for the sloped trapezoid shape with front-to-back slope
    const vertices = new Float32Array([
        // Front face (wider)
        -halfFrontWidth, -halfFrontLeftHeight, halfDepth,   // 0: front bottom left
         halfFrontWidth, -halfFrontRightHeight, halfDepth,  // 1: front bottom right
         halfFrontWidth,  halfFrontRightHeight, halfDepth,  // 2: front top right
        -halfFrontWidth,  halfFrontLeftHeight, halfDepth,   // 3: front top left
        
        // Rear face (narrower)
        -halfRearWidth, -halfRearLeftHeight, -halfDepth,    // 4: rear bottom left
         halfRearWidth, -halfRearRightHeight, -halfDepth,   // 5: rear bottom right
         halfRearWidth,  halfRearRightHeight, -halfDepth,   // 6: rear top right
        -halfRearWidth,  halfRearLeftHeight, -halfDepth,    // 7: rear top left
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

    const geometry = createTrapezoidGeometry(frontWidth, rearWidth, frontLeftHeight, frontRightHeight, rearLeftHeight, rearRightHeight, RAMP_THICKNESS);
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

function initThreeJS(): void {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf0f0f0);

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 2000);
    camera.position.set(0, 140, 110);
    camera.lookAt(0, 20, -50);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(800, 600);
    
    const gameBoard = document.getElementById('game-board');
    if (gameBoard) {
        gameBoard.appendChild(renderer.domElement);
    }

    ramps = [];
    for (let i = 0; i < NUM_RAMPS; i++) {
        const ramp = createRamp(i);
        ramp.position.setX(0);
        ramp.position.setY(-25);
        ramp.rotation.x = 0;
        ramps.push(ramp);
        scene.add(ramp);
    }

    const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
    scene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(100, 100, 50);
    scene.add(directionalLight);

    animate();
}

function animate(): void {
    requestAnimationFrame(animate);
    renderer.render(scene, camera);
}

document.addEventListener('DOMContentLoaded', initThreeJS);