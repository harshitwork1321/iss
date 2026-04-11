// js/main.js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { loadTLE, getPositionData, getOrbitPath } from './iss.js';
import { updateTelemetry, hideLoading, setupUI } from './ui.js';

const SCALE = 1 / 1000;
const EARTH_RADIUS = 6371 * SCALE; 
let cameraMode = 'follow'; // 'free', 'follow', 'pov', 'location'
let targetLocationPos = new THREE.Vector3();
let targetLocationLatLon = {lat: 0, lon: 0};
let timeOffsetMins = 0;

// Dive Flight State
const flightParams = {
    active: false,
    progress: 1.0,
    startCamera: new THREE.Vector3(),
    startTarget: new THREE.Vector3()
};

// --- ECI to Three Coordinates ---
// ECI X -> Three X
// ECI Y -> Three -Z
// ECI Z -> Three Y
function eciToThree(eci) {
    return new THREE.Vector3(eci.x * SCALE, eci.z * SCALE, -eci.y * SCALE);
}

// Convert Geo coordinates to Three.js coordinates mapped to default SphereGeometry
function latLonToVector3(lat, lon, r) {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lon + 180) * (Math.PI / 180);
    return new THREE.Vector3(
        -(r * Math.sin(phi) * Math.cos(theta)),
        r * Math.cos(phi),
        r * Math.sin(phi) * Math.sin(theta)
    );
}

// --- Scene Setup ---
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
// Initial camera position
camera.position.set(EARTH_RADIUS * 2, EARTH_RADIUS, EARTH_RADIUS * 2);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
container.appendChild(renderer.domElement);

// CSS2D Renderer for HTML Map Labels
const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
labelRenderer.domElement.style.position = 'absolute';
labelRenderer.domElement.style.top = '0px';
labelRenderer.domElement.style.pointerEvents = 'none'; // Don't block interactions
container.appendChild(labelRenderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.minDistance = EARTH_RADIUS * 1.1;
controls.maxDistance = EARTH_RADIUS * 10;

// Idle Orbit Tracker
let lastInteractionTime = Date.now();
controls.addEventListener('start', () => { lastInteractionTime = Date.now(); });
controls.addEventListener('change', () => { lastInteractionTime = Date.now(); });

// Post-Processing Cinematic Bloom
const renderScene = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.5, 0.4, 0.85);
bloomPass.threshold = 0.15; // Elements brighter than 0.15 will glow
bloomPass.strength = 1.0;   // Intensity of the cinematic glow
bloomPass.radius = 0.6;     // Spread radius

const composer = new EffectComposer(renderer);
composer.addPass(renderScene);
composer.addPass(bloomPass);

// --- Lighting ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.2);
scene.add(ambientLight);

// Sun (Directional Light)
const sunLight = new THREE.DirectionalLight(0xffffff, 2);
sunLight.position.set(50, 20, 30); // Simple fixed sun position for nice shading
scene.add(sunLight);

// --- Earth Model ---
const textureLoader = new THREE.TextureLoader();
const earthGroup = new THREE.Group();
scene.add(earthGroup);

const dayTexture = textureLoader.load('https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg');
const nightTexture = textureLoader.load('https://unpkg.com/three-globe/example/img/earth-night.jpg');
const normalTexture = textureLoader.load('https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/earth_normal_2048.jpg');
const specularTexture = textureLoader.load('https://unpkg.com/three-globe/example/img/earth-water.png');

const cloudsTexture = textureLoader.load('https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/earth_clouds_1024.png');

// 1. Terrain Core (High-fidelity PBR)
const earthMat = new THREE.MeshPhongMaterial({
    map: dayTexture,
    normalMap: normalTexture,
    normalScale: new THREE.Vector2(2.5, 2.5),
    specularMap: specularTexture,
    specular: new THREE.Color(0x333333),
    shininess: 25
});
const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS, 64, 64), earthMat);
earthGroup.add(earthMesh);

// 2. City Lights Shell (Only visible in shadows)
const nightMat = new THREE.ShaderMaterial({
    uniforms: {
        nightTex: { value: nightTexture },
        sunDirection: { value: sunLight.position.clone().normalize() }
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        void main() {
            vUv = uv;
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D nightTex;
        uniform vec3 sunDirection;
        varying vec2 vUv;
        varying vec3 vNormal;
        void main() {
            vec3 nightColor = texture2D(nightTex, vUv).rgb;
            float intensity = dot(vNormal, sunDirection);
            float alpha = smoothstep(0.1, -0.2, intensity);
            gl_FragColor = vec4(nightColor, alpha);
        }
    `
});
const nightMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS * 1.002, 64, 64), nightMat);
earthGroup.add(nightMesh);

// 3. Clouds Shell
const cloudsMat = new THREE.MeshLambertMaterial({
    map: cloudsTexture,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false
});
const cloudsMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS * 1.006, 64, 64), cloudsMat);
earthGroup.add(cloudsMesh);

// 4. Custom Atmospheric Scattering Shader (V3 Upgrade)
const atmosphereMat = new THREE.ShaderMaterial({
    uniforms: {
        sunDirection: { value: sunLight.position.clone().normalize() }
    },
    vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDirection;
        void main() {
            vNormal = normalize(normalMatrix * normal);
            vec4 worldPosition = modelViewMatrix * vec4(position, 1.0);
            vViewDirection = normalize(-worldPosition.xyz);
            gl_Position = projectionMatrix * worldPosition;
        }
    `,
    fragmentShader: `
        uniform vec3 sunDirection;
        varying vec3 vNormal;
        varying vec3 vViewDirection;
        void main() {
            float intensity = pow(0.7 - dot(vNormal, vViewDirection), 3.0);
            float sunFacing = dot(vNormal, sunDirection);
            vec3 atmosphereColor = vec3(0.3, 0.6, 1.0); // Azure Blue
            
            // Brighten atmosphere on sun-facing side
            float sunGlow = smoothstep(-0.2, 0.5, sunFacing);
            gl_FragColor = vec4(atmosphereColor, intensity * sunGlow * 0.8);
        }
    `,
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending
});
const atmosphereMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS * 1.1, 64, 64), atmosphereMat);
scene.add(atmosphereMesh);

// --- Starfield (V3 High-Res Texture) ---
const starTexture = textureLoader.load('https://unpkg.com/three-globe/example/img/night-sky.png');
const starSphere = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_RADIUS * 20, 64, 64),
    new THREE.MeshBasicMaterial({ map: starTexture, side: THREE.BackSide })
);
scene.add(starSphere);

// --- Sun Flare (V3) ---
const flareTexture = textureLoader.load('https://threejs.org/examples/textures/lensflare/lensflare0.png');
const flareMat = new THREE.SpriteMaterial({ map: flareTexture, color: 0xffffff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending });
const sunFlare = new THREE.Sprite(flareMat);
sunFlare.position.copy(sunLight.position.clone().normalize().multiplyScalar(EARTH_RADIUS * 15));
sunFlare.scale.set(EARTH_RADIUS * 2, EARTH_RADIUS * 2, 1);
scene.add(sunFlare);


// --- ISS Marker (Programmatic 3D Model) ---
const issGroup = new THREE.Group();
scene.add(issGroup);

const moduleMat = new THREE.MeshPhongMaterial({ color: 0xeeeeee, specular: 0xffffff, shininess: 50 });
const solarMat = new THREE.MeshPhongMaterial({ color: 0x112266, specular: 0x6699ff, shininess: 80, side: THREE.DoubleSide });

// Central Modules
const mainBodyGeom = new THREE.CylinderGeometry(EARTH_RADIUS * 0.005, EARTH_RADIUS * 0.005, EARTH_RADIUS * 0.04, 16);
const mainBody = new THREE.Mesh(mainBodyGeom, moduleMat);
mainBody.rotation.z = Math.PI / 2;
issGroup.add(mainBody);

const crossBodyGeom = new THREE.CylinderGeometry(EARTH_RADIUS * 0.002, EARTH_RADIUS * 0.002, EARTH_RADIUS * 0.06, 8);
const crossBody = new THREE.Mesh(crossBodyGeom, moduleMat);
crossBody.rotation.x = Math.PI / 2;
issGroup.add(crossBody);

// Solar Arrays
const panelGeom = new THREE.BoxGeometry(EARTH_RADIUS * 0.02, EARTH_RADIUS * 0.001, EARTH_RADIUS * 0.08);

const leftArray = new THREE.Mesh(panelGeom, solarMat);
leftArray.position.set(-EARTH_RADIUS * 0.015, 0, 0);
issGroup.add(leftArray);

const rightArray = new THREE.Mesh(panelGeom, solarMat);
rightArray.position.set(EARTH_RADIUS * 0.015, 0, 0);
issGroup.add(rightArray);

// Make the panels face the sun
function updateSolarPanels() {
    const sunDir = sunLight.position.clone().normalize();
    leftArray.lookAt(leftArray.position.clone().add(sunDir));
    rightArray.lookAt(rightArray.position.clone().add(sunDir));
}

// --- Ground Stations (Near Space Network) ---
const groundStations = [
    { name: "White Sands", lat: 32.4135, lon: -106.3468 },
    { name: "Madrid", lat: 40.4278, lon: -4.2536 },
    { name: "Canberra", lat: -35.4014, lon: 148.9818 }
];
const gsMarkers = new THREE.Group();
earthGroup.add(gsMarkers);

const gsPoints = [];
const gsMat = new THREE.MeshBasicMaterial({ color: 0x00ff00 });

groundStations.forEach(gs => {
    // Map Lat/Lon to unified sphere system
    const localPos = latLonToVector3(gs.lat, gs.lon, EARTH_RADIUS);
    const marker = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS * 0.008, 8, 8), gsMat);
    marker.position.copy(localPos);
    gsMarkers.add(marker);
    gsPoints.push({ mesh: marker, lat: gs.lat, lon: gs.lon, localPos: localPos });
});

// Ground Station Uplink Beams Group
const activeBeams = new THREE.Group();
scene.add(activeBeams);
const beamMat = new THREE.LineBasicMaterial({ color: 0x00ff00, transparent: true, opacity: 0.8 });

// Orbit Path Line
let orbitLine;
const lineMat = new THREE.LineBasicMaterial({ color: 0xff9d00, transparent: true, opacity: 0.5 });

function updateOrbitLine(baseDate) {
    if(orbitLine) scene.remove(orbitLine);
    const { past, future } = getOrbitPath(baseDate, 45, 45, 2);
    const points = [...past, ...future].map(p => eciToThree(p));
    
    const geom = new THREE.BufferGeometry().setFromPoints(points);
    orbitLine = new THREE.Line(geom, lineMat);
    scene.add(orbitLine);
}

// --- Tracking Loop ---

function animate() {
    requestAnimationFrame(animate);
    
    // Determine effective time
    const liveDate = new Date();
    const effectiveDate = new Date(liveDate.getTime() + timeOffsetMins * 60000);
    
    const posData = getPositionData(effectiveDate);
    
    if (posData) {
        // Map ISS ECI position to Three.js space
        const issPos3D = eciToThree(posData.eci);
        issGroup.position.copy(issPos3D);
        
        // Orient ISS to face its velocity vector
        const vel3D = eciToThree({
            x: posData.eci.x + posData.velocity.x,
            y: posData.eci.y + posData.velocity.y,
            z: posData.eci.z + posData.velocity.z
        });
        issGroup.lookAt(vel3D);
        updateSolarPanels();
        
        // Rotate Earth based on GMST (Aligned so Prime Meridian tracks correctly)
        earthGroup.rotation.y = posData.gmst;
        
        // Rotate Clouds slightly faster for dynamic weather effect
        cloudsMesh.rotation.y += 0.0003;
        
        // Update Ground Station Uplink Beams
        activeBeams.clear();
        gsPoints.forEach(gs => {
            const gsWorldPos = new THREE.Vector3();
            gs.mesh.getWorldPosition(gsWorldPos);
            
            if (gsWorldPos.distanceTo(issPos3D) < 2500 * SCALE) {
                const beamGeom = new THREE.BufferGeometry().setFromPoints([gsWorldPos, issPos3D]);
                const beamLine = new THREE.Line(beamGeom, beamMat);
                activeBeams.add(beamLine);
            }
        });
        
        updateTelemetry(posData);
        
        if (cameraMode === 'follow') {
            controls.target.lerp(issPos3D, 0.1);
        } else if (cameraMode === 'pov') {
            const povPos = issPos3D.clone().multiplyScalar(1.02);
            camera.position.copy(povPos);
            camera.lookAt(0, 0, 0);
        } else if (cameraMode === 'trackiss') {
            // Cinematic orbit: camera slowly circles the ISS at close range
            controls.target.lerp(issPos3D, 0.08);
            
            // Orbit camera around ISS smoothly
            const trackAngle = Date.now() * 0.0003;
            const orbitRadius = EARTH_RADIUS * 0.35; // Close orbit around ISS
            const basePos = issPos3D.clone().normalize().multiplyScalar(issPos3D.length() + orbitRadius);
            
            // Rotate orbit offset around ISS velocity axis
            const orbitOffset = new THREE.Vector3(
                Math.cos(trackAngle) * orbitRadius,
                orbitRadius * 0.3,
                Math.sin(trackAngle) * orbitRadius
            );
            const targetCamPos = issPos3D.clone().add(orbitOffset);
            camera.position.lerp(targetCamPos, 0.02);
            
        } else if (cameraMode === 'location') {
            // Map lat/lon to current exact Earth rotation
            const localPos = latLonToVector3(targetLocationLatLon.lat, targetLocationLatLon.lon, EARTH_RADIUS);
            earthGroup.updateMatrixWorld(true);
            const worldPos = localPos.applyMatrix4(earthGroup.matrixWorld);
            targetLocationPos.copy(worldPos);
            
            const endCameraPos = worldPos.clone().normalize().multiplyScalar(EARTH_RADIUS * 1.5);
            
            if (flightParams.active) {
                // Dive Speed
                flightParams.progress += 0.015;
                if (flightParams.progress >= 1.0) {
                    flightParams.progress = 1.0;
                    flightParams.active = false;
                    camera.fov = 45;
                    camera.updateProjectionMatrix();
                }
                
                // Ease out (Sine)
                const t = Math.sin((flightParams.progress * Math.PI) / 2);
                
                // Parabolic Arc Translation
                const midPos = flightParams.startCamera.clone().lerp(endCameraPos, t);
                const arcHeight = Math.sin(Math.PI * flightParams.progress) * EARTH_RADIUS * 1.8;
                midPos.setLength(midPos.length() + arcHeight);
                camera.position.copy(midPos);
                
                controls.target.lerpVectors(flightParams.startTarget, worldPos, t);
                
                // Fisheye Lens Warp Animation
                camera.fov = 45 + Math.sin(Math.PI * flightParams.progress) * 25;
                camera.updateProjectionMatrix();
                
            } else {
                controls.target.lerp(worldPos, 0.03);
                camera.position.lerp(endCameraPos, 0.03);
            }
        }
    }
    
    // Idle Camera Pan (only in follow/location mode when idle)
    if (Date.now() - lastInteractionTime > 5000 && (cameraMode === 'follow' || cameraMode === 'location')) {
         const speed = 0.0007;
         const x = camera.position.x;
         const z = camera.position.z;
         camera.position.x = x * Math.cos(speed) + z * Math.sin(speed);
         camera.position.z = z * Math.cos(speed) - x * Math.sin(speed);
    }
    
    // Disable orbit controls during programmatic camera modes
    if (cameraMode !== 'pov' && cameraMode !== 'trackiss') {
        controls.update();
    }
    composer.render();
    labelRenderer.render(scene, camera);
}

// Resizing
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    labelRenderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
});

// --- Dynamic Google Earth Labels (CSS2D) ---
const cssLabels = [];

export function addMapLabels(primaryCity, nearbyCities) {
    // Clear old labels
    cssLabels.forEach(label => earthGroup.remove(label));
    cssLabels.length = 0;
    
    const createLbl = (cityData, isPrimary) => {
        const div = document.createElement('div');
        div.className = `map-label ${isPrimary ? 'primary' : ''} visible`;
        // Add location pin to primary label
        if (isPrimary) {
            div.innerHTML = `<span style="color:var(--accent-orange); margin-right:4px;">📍</span>${cityData.name}`;
        } else {
            div.textContent = cityData.name;
        }
        
        const labelObj = new CSS2DObject(div);
        
        const localPos = latLonToVector3(cityData.lat, cityData.lon, EARTH_RADIUS * 1.01);
        labelObj.position.copy(localPos);
        earthGroup.add(labelObj);
        cssLabels.push(labelObj);
    };

    createLbl(primaryCity, true);
    nearbyCities.forEach(c => createLbl(c, false));
}

// Clear all CSS2D labels from the globe
export function clearMapLabels() {
    cssLabels.forEach(label => earthGroup.remove(label));
    cssLabels.length = 0;
}

// --- Boot ---
async function init() {
    try {
        setupUI({
            onTimeChange: (offset) => { timeOffsetMins = offset; updateOrbitLine(new Date(Date.now() + timeOffsetMins * 60000)); },
            onGoLive: () => { timeOffsetMins = 0; updateOrbitLine(new Date()); },
            onSetCameraMode: (mode) => { cameraMode = mode; },
            onResetCamera: () => { 
                cameraMode = 'free';
                controls.target.set(0, 0, 0); 
                camera.position.set(EARTH_RADIUS * 2, EARTH_RADIUS, EARTH_RADIUS * 2); 
            },
            onFlyToLocation: (lat, lon) => {
                cameraMode = 'location';
                targetLocationLatLon = { lat, lon };
                flightParams.active = true;
                flightParams.progress = 0;
                flightParams.startCamera.copy(camera.position);
                flightParams.startTarget.copy(controls.target);
            },
            onDrawLabels: (primary, nearby) => {
                addMapLabels(primary, nearby);
            },
            onClearLabels: () => {
                clearMapLabels();
            },
            onZoomIn: () => {
                // Smoothly move camera 20% closer to target
                const dir = camera.position.clone().sub(controls.target).normalize();
                const dist = camera.position.distanceTo(controls.target);
                const newDist = Math.max(dist * 0.8, EARTH_RADIUS * 1.15);
                camera.position.copy(controls.target).addScaledVector(dir, newDist);
                controls.update(); // Force update to prevent jumpiness
            },
            onZoomOut: () => {
                const dir = camera.position.clone().sub(controls.target).normalize();
                const dist = camera.position.distanceTo(controls.target);
                const newDist = Math.min(dist * 1.25, EARTH_RADIUS * 10);
                camera.position.copy(controls.target).addScaledVector(dir, newDist);
                controls.update();
            },
            onTrackISS: () => {
                // Cinematic ISS tracking — orbit camera circles the ISS
                cameraMode = 'trackiss';
            }
        });
        
        await loadTLE();
        hideLoading();
        updateOrbitLine(new Date());
        
        setInterval(() => {
            const effectiveDate = new Date(Date.now() + timeOffsetMins * 60000);
            updateOrbitLine(effectiveDate);
        }, 15000); // Updated to 15s for smoother high-velocity tracking
        
        animate();
    } catch (e) {
        console.error("Fatal Application Error:", e);
        const p = document.querySelector('.loader p');
        if (p) p.innerHTML = `<span style="color:red">Fatal Error:<br>${e.message}</span><br>Please clear your cache and hit CTRL+SHIFT+R.`;
    }
}

init();
