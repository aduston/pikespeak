import * as THREE from 'three';
import { SUBTRACTION, ADDITION, Brush, Evaluator } from 'three-bvh-csg';
import { 
    RAMP_THICKNESS, 
    RAMP_WIDTH, 
    RAMP_HEIGHT, 
    RAMP_WIDTH_SHRINKAGE_RATIO, 
    NUM_RAMPS, 
    RAMP_SLOPE,
} from './constants';

const WALL_THICKNESS = 8;
const WALL_HEIGHT = 80;
const WALL_COLOR = 0xD3D3D3; // Light grey color for walls
const SLOT_HEIGHT_MARGIN = 40; // Extra height added to slots to ensure they cut through walls
const SLOT_WIDTH_MARGIN = 10; // Extra width added to slots for clearance

enum WallSide {
    LEFT = 0,
    RIGHT = 1,
}

function createSideWallGeometry(side: WallSide): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();

    const ramp_flip: number = side === WallSide.RIGHT ? 1 : -1;
    const halfWidth = RAMP_WIDTH / 2;
    const wallThickness = ramp_flip * WALL_THICKNESS;
    const frontInnerWidth = ramp_flip * halfWidth;
    const frontHeight = RAMP_HEIGHT + WALL_HEIGHT;
    const rearWidthRatio = 1 - (NUM_RAMPS / (NUM_RAMPS - 1)) * (1 - RAMP_WIDTH_SHRINKAGE_RATIO);
    const backInnerWidth = ramp_flip * halfWidth * rearWidthRatio;
    const backHeight = RAMP_HEIGHT + NUM_RAMPS * RAMP_SLOPE + WALL_HEIGHT;
    const backZ = -RAMP_THICKNESS * NUM_RAMPS;

    const vertices = new Float32Array([
        frontInnerWidth, 0, 0, // 0: front bottom inner
        frontInnerWidth + wallThickness, 0, 0, // 1: front bottom outer
        frontInnerWidth, frontHeight, 0, // 2: front top inner
        frontInnerWidth + wallThickness, frontHeight, 0, // 3: front top outer 
        backInnerWidth, 0, backZ, // 4: back bottom inner
        backInnerWidth + wallThickness, 0, backZ, // 5: back bottom outer
        backInnerWidth, backHeight, backZ, // 6: back top inner
        backInnerWidth + wallThickness, backHeight, backZ, // 7: back top outer
    ]);

    // Define base indices for right wall, then compute left wall by swapping winding order
    const rightIndices = new Uint16Array([
        // Front face
        0, 1, 3,  0, 3, 2,
        // Back face
        4, 6, 7,  4, 7, 5,
        // Inner face (facing toward center/ramps)
        0, 2, 6,  0, 6, 4,
        // Outer face (facing away from center)
        1, 5, 7,  1, 7, 3,
        // Bottom face
        4, 0, 1,  4, 1, 5,
        // Top face
        2, 3, 7,  2, 7, 6
    ]);
    
    let indices;
    if (side === WallSide.RIGHT) {
        indices = rightIndices;
    } else {
        // For left wall, reverse winding by swapping indices 3k+1 and 3k+2 for each triangle
        indices = new Uint16Array(rightIndices.length);
        for (let i = 0; i < rightIndices.length; i += 3) {
            indices[i] = rightIndices[i];         // Keep first vertex (3k)
            indices[i + 1] = rightIndices[i + 2]; // Swap second vertex (3k+1 ← 3k+2)
            indices[i + 2] = rightIndices[i + 1]; // Swap third vertex (3k+2 ← 3k+1)
        }
    }
    
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    
    return geometry;
}

function createWinningSlotGeometry(): THREE.BoxGeometry {
    // Create a winning slot sized for the rear wall
    const slotWidth = RAMP_THICKNESS;
    const slotHeight = RAMP_HEIGHT + NUM_RAMPS * RAMP_SLOPE + SLOT_HEIGHT_MARGIN;
    return new THREE.BoxGeometry(slotWidth, slotHeight, WALL_THICKNESS + 10);
}

function createRearWallWithSlot(): THREE.Mesh {
    // Create base rear wall geometry
    const baseGeometry = createRearWallGeometry();
    ensureUVAttributes(baseGeometry);
    
    // Create and position the winning slot
    const slotGeometry = createWinningSlotGeometry();
    const slotBrush = new Brush(slotGeometry);
    
    // Position slot in center of rear wall
    const backZ = -RAMP_THICKNESS * NUM_RAMPS;
    slotBrush.position.set(
        0, // Centered horizontally
        slotGeometry.parameters.height / 2, // Centered vertically 
        backZ // At the rear wall position
    );
    slotBrush.updateMatrixWorld();
    
    // Cut the slot from the wall
    const evaluator = new Evaluator();
    const wallBrush = new Brush(baseGeometry);
    const resultBrush = new Brush(baseGeometry.clone());
    evaluator.evaluate(wallBrush, slotBrush, SUBTRACTION, resultBrush);
    
    // Create final mesh
    const material = new THREE.MeshLambertMaterial({ 
        color: WALL_COLOR,
        flatShading: true
    });
    
    return new THREE.Mesh(resultBrush.geometry, material);
}

function createRearWallGeometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    
    // Calculate dimensions for rear wall
    const rearWidthRatio = 1 - (NUM_RAMPS / (NUM_RAMPS - 1)) * (1 - RAMP_WIDTH_SHRINKAGE_RATIO);
    const backInnerWidth = (RAMP_WIDTH / 2) * rearWidthRatio;
    const backHeight = RAMP_HEIGHT + NUM_RAMPS * RAMP_SLOPE + WALL_HEIGHT;
    const backZ = -RAMP_THICKNESS * NUM_RAMPS;
    
    // Rear wall spans from left outer edge to right outer edge
    const leftEdge = -backInnerWidth - WALL_THICKNESS;
    const rightEdge = backInnerWidth + WALL_THICKNESS;
    
    const vertices = new Float32Array([
        // Front face (facing forward toward viewer)
        leftEdge, 0, backZ, // 0: front bottom left
        rightEdge, 0, backZ, // 1: front bottom right
        leftEdge, backHeight, backZ, // 2: front top left
        rightEdge, backHeight, backZ, // 3: front top right
        
        // Back face (behind the wall)
        leftEdge, 0, backZ - WALL_THICKNESS, // 4: back bottom left
        rightEdge, 0, backZ - WALL_THICKNESS, // 5: back bottom right
        leftEdge, backHeight, backZ - WALL_THICKNESS, // 6: back top left
        rightEdge, backHeight, backZ - WALL_THICKNESS, // 7: back top right
    ]);
    
    const indices = new Uint16Array([
        // Front face (facing toward ramps)
        0, 1, 3,  0, 3, 2,
        // Back face (facing away from ramps)
        4, 6, 7,  4, 7, 5,
        // Left side
        0, 2, 6,  0, 6, 4,
        // Right side
        1, 5, 7,  1, 7, 3,
        // Bottom face
        4, 5, 1,  4, 1, 0,
        // Top face
        2, 3, 7,  2, 7, 6
    ]);
    
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    
    return geometry;
}

function createSlotCutoutGeometry(rampIndex: number): THREE.BoxGeometry {
    // Calculate dimensions for this specific ramp
    const frontWidthRatio = 1 - (rampIndex / (NUM_RAMPS - 1)) * (1 - RAMP_WIDTH_SHRINKAGE_RATIO);
    
    const frontWidth = RAMP_WIDTH * frontWidthRatio;
    
    // Always use rectangular BoxGeometry for slots - much simpler
    const slotWidth = frontWidth + SLOT_WIDTH_MARGIN;
    const slotHeight = RAMP_HEIGHT + (rampIndex + 1) * RAMP_SLOPE + SLOT_HEIGHT_MARGIN;
    
    return new THREE.BoxGeometry(slotWidth, slotHeight, RAMP_THICKNESS);
}

function ensureUVAttributes(geometry: THREE.BufferGeometry): void {
    if (!geometry.attributes.uv) {
        geometry.computeBoundingBox();
        const uvs: number[] = [];
        const positions = geometry.attributes.position.array;
        for (let i = 0; i < positions.length; i += 3) {
            uvs.push(0.5, 0.5); // Simple UV mapping
        }
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    }
}

function shouldCutSlotInWall(rampIndex: number, side: WallSide): boolean {
    return (rampIndex % 2 === 1 && side === WallSide.RIGHT) || 
           (rampIndex % 2 === 0 && side === WallSide.LEFT);
}

function createPositionedSlotBrush(rampIndex: number, side: WallSide): Brush {
    const slotGeometry = createSlotCutoutGeometry(rampIndex);
    const slotBrush = new Brush(slotGeometry);
    
    // Position the slot at the rear of the specific ramp
    const rampZ = -rampIndex * RAMP_THICKNESS;
    const rampSide = side === WallSide.RIGHT ? 1 : -1;
    const halfWidth = RAMP_WIDTH / 2;
    
    slotBrush.position.set(
        rampSide * halfWidth, // X position at the wall
        slotGeometry.parameters.height / 2, // Y position (center of slot height)
        rampZ - RAMP_THICKNESS / 2 // Z position at front of ramp
    );
    slotBrush.updateMatrixWorld();
    
    return slotBrush;
}

function cutSlotsInWall(baseGeometry: THREE.BufferGeometry, side: WallSide): THREE.BufferGeometry {
    const evaluator = new Evaluator();
    let currentWallGeometry = baseGeometry.clone();
    
    for (let rampIndex = 1; rampIndex < NUM_RAMPS; rampIndex++) {
        if (shouldCutSlotInWall(rampIndex, side)) {
            // Ensure geometry has UV attributes for CSG
            ensureUVAttributes(currentWallGeometry);
            
            // Create fresh brushes for each operation
            const freshWallBrush = new Brush(currentWallGeometry);
            const slotBrush = createPositionedSlotBrush(rampIndex, side);
            
            // Subtract slot from wall
            const resultBrush = new Brush(currentWallGeometry.clone());
            evaluator.evaluate(freshWallBrush, slotBrush, SUBTRACTION, resultBrush);
            
            // Update current geometry for next iteration
            currentWallGeometry = resultBrush.geometry.clone();
        }
    }
    
    return currentWallGeometry;
}

function createSideWallWithSlots(side: WallSide): THREE.Mesh {
    // Create the base wall geometry
    const baseGeometry = createSideWallGeometry(side);
    ensureUVAttributes(baseGeometry);
    
    // Cut slots in the wall
    const finalGeometry = cutSlotsInWall(baseGeometry, side);
    
    // Create and return the final mesh
    const material = new THREE.MeshLambertMaterial({ 
        color: WALL_COLOR,
        flatShading: true
    });
    
    return new THREE.Mesh(finalGeometry, material);
}

export function createWalls(): THREE.Group {
    const wallGroup = new THREE.Group();
    
    // Create left and right walls with slots cut out
    [WallSide.LEFT, WallSide.RIGHT].forEach(side => {
        const wallMesh = createSideWallWithSlots(side);
        wallGroup.add(wallMesh);
    });
    
    // Create rear wall with winning slot
    const rearWallMesh = createRearWallWithSlot();
    wallGroup.add(rearWallMesh);
    
    return wallGroup;
}

