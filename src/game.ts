import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { NUM_RAMPS, RAMP_SLOPE, RAMP_WIDTH, RAMP_HEIGHT, RAMP_THICKNESS, RAMP_WIDTH_SHRINKAGE_RATIO } from './constants';
import { createRamp, BACKWARD_SLOPE } from './ramps';
import { createWalls } from './walls';


// Game state for ramp controls
interface GameState {
    leftPressed: boolean;
    rightPressed: boolean;
    rampOffsets: number[]; // Y offset for each ramp
    ball: {
        mesh: THREE.Mesh | null;
        body: CANNON.Body | null;
    };
}

const RAMP_RAISE_SPEED = 50; // Units per second
const MAX_RAMP_RAISE = RAMP_SLOPE * 2 + BACKWARD_SLOPE; // Maximum height ramps can be raised
const BALL_RADIUS = 8; // Small metal ball
const BALL_MASS = 2.0; // Heavy metal ball

export function createGameScene(containerId: string): { scene: THREE.Scene, camera: THREE.PerspectiveCamera, renderer: THREE.WebGLRenderer, animate: () => void } {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf0f0f0);

    const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 2000);
    camera.position.set(0, 560, 320);
    camera.lookAt(0, 50, -140);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(800, 600);
    
    const container = document.getElementById(containerId);
    if (container) {
        container.appendChild(renderer.domElement);
    }

    // Initialize physics world
    const physicsWorld = new CANNON.World({
        gravity: new CANNON.Vec3(0, -1000, 0) // Stronger gravity for arcade feel
    });

    // Initialize game state
    const gameState: GameState = {
        leftPressed: false,
        rightPressed: false,
        rampOffsets: new Array(NUM_RAMPS).fill(0),
        ball: {
            mesh: null,
            body: null
        }
    };

    const ramps: THREE.Group[] = [];
    const rampBodies: CANNON.Body[] = [];
    
    for (let i = 0; i < NUM_RAMPS; i++) {
        const ramp = createRamp(i);
        ramps.push(ramp);
        scene.add(ramp);
        
        // Create physics body for each ramp using actual geometry
        const rampMesh = ramp.children.find(child => child instanceof THREE.Mesh) as THREE.Mesh;
        if (rampMesh && rampMesh.geometry) {
            const geometry = rampMesh.geometry as THREE.BufferGeometry;
            const vertices = Array.from(geometry.attributes.position.array);
            const indices = geometry.index ? Array.from(geometry.index.array) : [];
            
            // Create trimesh shape from actual geometry
            const rampShape = new CANNON.Trimesh(vertices, indices);
            const rampBody = new CANNON.Body({
                mass: 0, // Static body
                shape: rampShape,
                position: new CANNON.Vec3(0, 0, -i * RAMP_THICKNESS),
                material: new CANNON.Material({ friction: 0.1, restitution: 0.0 })
            });
            physicsWorld.addBody(rampBody);
            rampBodies.push(rampBody);
        }
    }

    // Add walls
    const walls = createWalls();
    scene.add(walls);
    
    // Create physics bodies for walls using reliable box shapes
    const wallBodies: CANNON.Body[] = [];
    const wallHeight = RAMP_HEIGHT + NUM_RAMPS * RAMP_SLOPE + 80; // Wall height from walls.ts
    const wallDepth = NUM_RAMPS * RAMP_THICKNESS;
    const wallThickness = 8; // From walls.ts WALL_THICKNESS
    
    // Left wall - solid collision box
    const leftWallShape = new CANNON.Box(new CANNON.Vec3(wallThickness/2, wallHeight/2, wallDepth/2));
    const leftWallBody = new CANNON.Body({
        mass: 0,
        shape: leftWallShape,
        position: new CANNON.Vec3(-RAMP_WIDTH/2 - wallThickness/2, wallHeight/2, -wallDepth/2),
        material: new CANNON.Material({ friction: 0.1, restitution: 0.1 })
    });
    physicsWorld.addBody(leftWallBody);
    wallBodies.push(leftWallBody);
    
    // Right wall - solid collision box
    const rightWallShape = new CANNON.Box(new CANNON.Vec3(wallThickness/2, wallHeight/2, wallDepth/2));
    const rightWallBody = new CANNON.Body({
        mass: 0,
        shape: rightWallShape,
        position: new CANNON.Vec3(RAMP_WIDTH/2 + wallThickness/2, wallHeight/2, -wallDepth/2),
        material: new CANNON.Material({ friction: 0.1, restitution: 0.1 })
    });
    physicsWorld.addBody(rightWallBody);
    wallBodies.push(rightWallBody);
    
    // Rear wall - solid collision box
    const rearWallShape = new CANNON.Box(new CANNON.Vec3((RAMP_WIDTH + wallThickness*2)/2, wallHeight/2, wallThickness/2));
    const rearWallBody = new CANNON.Body({
        mass: 0,
        shape: rearWallShape,
        position: new CANNON.Vec3(0, wallHeight/2, -wallDepth - wallThickness/2),
        material: new CANNON.Material({ friction: 0.1, restitution: 0.1 })
    });
    physicsWorld.addBody(rearWallBody);
    wallBodies.push(rearWallBody);

    const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
    scene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(100, 100, 50);
    scene.add(directionalLight);

    // Keyboard event listeners
    const handleKeyDown = (event: KeyboardEvent) => {
        switch (event.code) {
            case 'ArrowLeft':
                gameState.leftPressed = true;
                event.preventDefault();
                break;
            case 'ArrowRight':
                gameState.rightPressed = true;
                event.preventDefault();
                break;
        }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
        switch (event.code) {
            case 'ArrowLeft':
                gameState.leftPressed = false;
                event.preventDefault();
                break;
            case 'ArrowRight':
                gameState.rightPressed = false;
                event.preventDefault();
                break;
        }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);

    // Ball creation function
    const createBall = () => {
        // Remove existing ball if present
        if (gameState.ball.mesh) {
            scene.remove(gameState.ball.mesh);
            physicsWorld.removeBody(gameState.ball.body!);
        }

        // Create ball mesh (metallic sphere)
        const ballGeometry = new THREE.SphereGeometry(BALL_RADIUS, 16, 16);
        const ballMaterial = new THREE.MeshLambertMaterial({ 
            color: 0xC0C0C0 // Silver metallic color
        });
        const ballMesh = new THREE.Mesh(ballGeometry, ballMaterial);

        // Position ball at right edge of first ramp
        const startX = RAMP_WIDTH / 2 - BALL_RADIUS; // Right edge minus ball radius
        const startY = RAMP_HEIGHT + BALL_RADIUS + 10; // Above the ramp surface
        const startZ = -RAMP_THICKNESS / 2; // In the middle of the first ramp
        
        ballMesh.position.set(startX, startY, startZ);
        scene.add(ballMesh);

        // Create physics body
        const ballShape = new CANNON.Sphere(BALL_RADIUS);
        const ballBody = new CANNON.Body({
            mass: BALL_MASS,
            shape: ballShape,
            position: new CANNON.Vec3(startX, startY, startZ),
            material: new CANNON.Material({ friction: 0.1, restitution: 0.3 })
        });
        physicsWorld.addBody(ballBody);

        // Store references
        gameState.ball.mesh = ballMesh;
        gameState.ball.body = ballBody;
    };

    // Launch Ball button handler
    const launchButton = document.getElementById('launch-btn');
    if (launchButton) {
        launchButton.addEventListener('click', createBall);
    }

    // Animation loop with timing
    let lastTime = 0;
    function animate(currentTime: number = 0): void {
        requestAnimationFrame(animate);
        
        const deltaTime = (currentTime - lastTime) / 1000; // Convert to seconds
        lastTime = currentTime;

        // Apply extra downward force to ball for faster gameplay
        if (gameState.ball.body) {
            const extraGravityForce = new CANNON.Vec3(0, -500, 0); // Additional downward force
            gameState.ball.body.force.vadd(extraGravityForce, gameState.ball.body.force);
        }

        // Step physics simulation
        physicsWorld.fixedStep(1/60, deltaTime); // 60 FPS physics

        // Update ball position from physics
        if (gameState.ball.mesh && gameState.ball.body) {
            gameState.ball.mesh.position.copy(gameState.ball.body.position as any);
            gameState.ball.mesh.quaternion.copy(gameState.ball.body.quaternion as any);
        }

        // Update ramp positions based on key state
        // Only one set can be raised at a time
        const raisingBlue = gameState.leftPressed && !gameState.rightPressed;
        const raisingGreen = gameState.rightPressed && !gameState.leftPressed;
        
        for (let i = 0; i < NUM_RAMPS; i++) {
            const isBlueRamp = i % 2 === 0;
            const shouldRaise = (isBlueRamp && raisingBlue) || (!isBlueRamp && raisingGreen);
            
            if (shouldRaise) {
                // Raise the ramp up to maximum height
                gameState.rampOffsets[i] += RAMP_RAISE_SPEED * deltaTime;
                gameState.rampOffsets[i] = Math.min(MAX_RAMP_RAISE, gameState.rampOffsets[i]);
            } else {
                // Return to original position if not at zero
                if (gameState.rampOffsets[i] > 0) {
                    gameState.rampOffsets[i] -= RAMP_RAISE_SPEED * deltaTime;
                    // Clamp to zero to prevent overshooting
                    gameState.rampOffsets[i] = Math.max(0, gameState.rampOffsets[i]);
                }
            }
            
            // Apply the offset to the ramp position
            ramps[i].position.y = gameState.rampOffsets[i];
            
            // Update physics body position to match visual ramp (if it exists)
            if (rampBodies[i]) {
                rampBodies[i].position.y = gameState.rampOffsets[i];
            }
        }

        renderer.render(scene, camera);
    }

    return { scene, camera, renderer, animate };
}


document.addEventListener('DOMContentLoaded', () => {
    const { animate } = createGameScene('game-board');
    animate();
});