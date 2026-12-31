// Griffin Rock International Airport & Hidden Dark-Basalt Energon Alcove (Megatron's Secret Site)
// Airport: (-680, 1180) — 161m+ clear of all roads, 580m+ clear of rails, 117m+ from Boardwalk, 334m inland
// Secret Basalt Alcove: (1140, -760) — 339m outside Outer Loop on NE cliffside (unmarked on Tactical Map!)
import * as THREE from 'three';
import { toonGrad3, toonGrad4, matDarkSteel, matChrome, applyCartoonInkOutlines } from '../rendering/materials.js';
import { mergeStaticMeshesInGroup } from '../rendering/meshOptimizer.js';
import { scene as mainScene } from '../rendering/scene.js';
import { getTerrainHeight } from './terrain.js';
import { attachBuildingHolidayDecor } from './seasonal.js';
import { worldColliders, worldState, registerCullableObject } from '../state/gameState.js';

export const AIRPORT_POS = { x: -680, z: 1180 };
export const AIRPORT_RUNWAY_PAD = { x: -680, z: 1180 };
export const MEGATRON_HIDEOUT_POS = { x: 1140, z: -760 };

export let airportGroup: THREE.Group | null = null;
export let megatronAlcoveGroup: THREE.Group | null = null;

let _atcRadarPivot: THREE.Group | null = null;
const _runwayLights: THREE.Mesh[] = [];
const _alcoveCrystals: THREE.Mesh[] = [];

function buildAirportMesh() {
    const root = new THREE.Group();

    const matAsphalt = new THREE.MeshToonMaterial({ color: 0x334155, gradientMap: toonGrad3 });
    const matApron = new THREE.MeshToonMaterial({ color: 0x475569, gradientMap: toonGrad3 });
    const matWhite = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: toonGrad3 });
    const matSkyBlue = new THREE.MeshToonMaterial({ color: 0x0284c7, gradientMap: toonGrad4 });
    const matCrimson = new THREE.MeshToonMaterial({ color: 0xdc2626, gradientMap: toonGrad4 });
    const matAmber = new THREE.MeshToonMaterial({ color: 0xf59e0b, gradientMap: toonGrad3 });
    const matGlass = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const matStripe = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const matYellowLine = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const matBeaconAmber = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const matBeaconBlue = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // 1. 200m x 26m East-West Asphalt Runway
    const runway = new THREE.Mesh(new THREE.BoxGeometry(200, 0.28, 26), matAsphalt);
    runway.position.set(0, 0.14, 0);
    runway.receiveShadow = true;
    root.add(runway);

    // Painted White Centerline Dashes
    for (let rx = -78; rx <= 78; rx += 16) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.06, 0.9), matStripe);
        dash.position.set(rx, 0.30, 0);
        dash.userData.noOutline = true;
        root.add(dash);
    }

    // Threshold Piano-Key Bars at Both Ends (09 / 27)
    [-92, 92].forEach(ex => {
        for (let kz = -9; kz <= 9; kz += 3.6) {
            const keyBar = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.06, 1.8), matStripe);
            keyBar.position.set(ex, 0.30, kz);
            keyBar.userData.noOutline = true;
            root.add(keyBar);
        }
    });

    // Edge Blinking Runway Lights (kept dynamic for sequential chase blink!)
    _runwayLights.length = 0;
    for (let lx = -90; lx <= 90; lx += 30) {
        ([-13.8, 13.8] as const).forEach((lz, sideIdx) => {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.9, 6), matDarkSteel);
            post.position.set(lx, 0.45, lz);
            const lamp = new THREE.Mesh(
                new THREE.SphereGeometry(0.42, 8, 6),
                Math.abs(lx) >= 90 ? matBeaconAmber : (sideIdx === 0 ? matBeaconBlue : matBeaconAmber)
            );
            lamp.position.set(lx, 1.05, lz);
            lamp.userData.noOutline = true;
            root.add(post, lamp);
            _runwayLights.push(lamp);
        });
    }

    // 2. North Taxiway Apron (z = -13..-52)
    const apron = new THREE.Mesh(new THREE.BoxGeometry(168, 0.24, 38), matApron);
    apron.position.set(0, 0.12, -32);
    apron.receiveShadow = true;
    root.add(apron);

    // Taxiway yellow guidance stripe from Hangar (-38, -28) down to Runway
    const taxiLine = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 22), matYellowLine);
    taxiLine.position.set(-38, 0.26, -15);
    taxiLine.userData.noOutline = true;
    root.add(taxiLine);

    // 3. Tall Vaulted Open-Front Jumbo Jet Hangar (local x = -38, z = -34, facing South)
    const hangarG = new THREE.Group();
    hangarG.position.set(-38, 0.24, -34);
    const backW = new THREE.Mesh(new THREE.BoxGeometry(30, 15.5, 1.4), matDarkSteel);
    backW.position.set(0, 7.75, -13.3);
    const sideWL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 15.5, 28), matWhite);
    sideWL.position.set(-14.3, 7.75, 0);
    const sideWR = sideWL.clone();
    sideWR.position.x = 14.3;
    const roofArch = new THREE.Mesh(
        new THREE.CylinderGeometry(15.2, 15.2, 28.4, 16, 1, false, 0, Math.PI)
            .rotateZ(Math.PI / 2)
            .rotateY(Math.PI / 2),
        matSkyBlue
    );
    roofArch.position.set(0, 15.0, 0);
    roofArch.scale.set(1.0, 0.42, 1.0);
    roofArch.castShadow = true;
    const hangarStripe = new THREE.Mesh(new THREE.BoxGeometry(30.4, 1.4, 1.6), matCrimson);
    hangarStripe.position.set(0, 14.8, 13.6);
    const beaconBar = new THREE.Mesh(new THREE.BoxGeometry(24, 0.45, 0.45), matGlass);
    beaconBar.position.set(0, 13.8, 14.4);
    beaconBar.userData.noOutline = true;
    hangarG.add(backW, sideWL, sideWR, roofArch, hangarStripe, beaconBar);
    root.add(hangarG);

    // 4. Modern Glass Passenger Terminal (local x = +34, z = -36)
    const termG = new THREE.Group();
    termG.position.set(34, 0.24, -36);
    const termBody = new THREE.Mesh(new THREE.BoxGeometry(34, 9.2, 16), matWhite);
    termBody.position.set(0, 4.6, 0);
    termBody.castShadow = true;
    const termGlass = new THREE.Mesh(new THREE.BoxGeometry(30, 5.2, 16.3), matGlass);
    termGlass.position.set(0, 4.4, 0);
    termGlass.userData.noOutline = true;
    const termRoof = new THREE.Mesh(new THREE.BoxGeometry(37.5, 1.2, 20.0), matSkyBlue);
    termRoof.position.set(0, 9.6, 0.8);
    const termStripe = new THREE.Mesh(new THREE.BoxGeometry(38.0, 0.55, 20.5), matAmber);
    termStripe.position.set(0, 8.8, 0.8);
    // Boarding Jetway Bridge protruding south toward apron (detailed windows, bellows & twin wheeled legs)
    const jetway = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.8, 10.5), matWhite);
    jetway.position.set(-8, 3.6, 12.2);
    const jetwayStripe = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.42, 10.4), matSkyBlue);
    jetwayStripe.position.set(-8, 4.55, 12.2);
    const jetwayWin = new THREE.Mesh(new THREE.BoxGeometry(3.36, 0.95, 7.6), matGlass);
    jetwayWin.position.set(-8, 3.75, 12.0);
    jetwayWin.userData.noOutline = true;
    const jetwayCab = new THREE.Mesh(new THREE.BoxGeometry(3.45, 3.0, 2.2), matAmber);
    jetwayCab.position.set(-8, 3.6, 16.6);
    const jetwayColL = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 2.5, 8), matDarkSteel);
    jetwayColL.position.set(-8.95, 1.25, 15.8);
    const jetwayColR = jetwayColL.clone();
    jetwayColR.position.x = -7.05;
    const jetwayAxle = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.85), matDarkSteel);
    jetwayAxle.position.set(-8, 0.25, 15.8);
    termG.add(termBody, termGlass, termRoof, termStripe, jetway, jetwayStripe, jetwayWin, jetwayCab, jetwayColL, jetwayColR, jetwayAxle);
    const termHoliday = attachBuildingHolidayDecor(termG, 36, 10.0, 18.0, 9.2);
    root.add(termG);

    // 5. Tall Air Traffic Control Tower (local x = +78, z = -32)
    const towerG = new THREE.Group();
    towerG.position.set(78, 0.24, -32);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(6.8, 19.5, 6.8), matWhite);
    shaft.position.set(0, 9.75, 0);
    shaft.castShadow = true;
    const shaftBand = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.6, 7.2), matCrimson);
    shaftBand.position.set(0, 16.5, 0);
    const cabFloor = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 4.4, 1.5, 8), matDarkSteel);
    cabFloor.position.set(0, 19.8, 0);
    const cabGlass = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.2, 3.4, 8), matGlass);
    cabGlass.position.set(0, 22.1, 0);
    cabGlass.userData.noOutline = true;
    const cabRoof = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.0, 0.95, 8), matSkyBlue);
    cabRoof.position.set(0, 24.2, 0);
    // Spinning Rooftop ATC Radar Dish
    const radarPivot = new THREE.Group();
    radarPivot.position.set(0, 26.2, 0);
    const radarStem = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 2.2, 8), matChrome);
    radarStem.position.y = -0.8;
    const radarBar = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.72, 0.55), matAmber);
    radarBar.position.y = 0.5;
    const radarGlow = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), matBeaconBlue);
    radarGlow.position.y = 1.25;
    radarGlow.userData.noOutline = true;
    radarPivot.add(radarStem, radarBar, radarGlow);
    _atcRadarPivot = radarPivot;
    towerG.add(shaft, shaftBand, cabFloor, cabGlass, cabRoof, radarPivot);
    root.add(towerG);

    applyCartoonInkOutlines(root, 1.03, true);
    return { root, radarPivot, termHoliday };
}

function buildMegatronAlcoveMesh() {
    const root = new THREE.Group();

    const matBasalt = new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap: toonGrad3 });
    const matDarkRock = new THREE.MeshToonMaterial({ color: 0x334155, gradientMap: toonGrad3 });
    const matPurpleGlow = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
    const matMagentaGlow = new THREE.MeshBasicMaterial({ color: 0xc084fc });
    const matPad = new THREE.MeshToonMaterial({ color: 0x0f172a, gradientMap: toonGrad3 });

    // Angular Metallic Crater Floor Crest Pad
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.6, 0.48, 6), matPad);
    pad.position.set(0, 0.24, 0);
    pad.receiveShadow = true;
    const rim = new THREE.Mesh(
        new THREE.RingGeometry(6.8, 7.8, 6).rotateX(-Math.PI / 2),
        matPurpleGlow
    );
    rim.position.set(0, 0.50, 0);
    rim.userData.noOutline = true;
    root.add(pad, rim);

    // Horseshoe Ring of Jagged Dark-Basalt Volcanic Spires (open South-West facing island center!)
    const openingAngle = Math.atan2(-MEGATRON_HIDEOUT_POS.x, -MEGATRON_HIDEOUT_POS.z);
    for (let i = 0; i < 11; i++) {
        const ang = (i / 11) * Math.PI * 2;
        const diff = Math.abs(Math.atan2(Math.sin(ang - openingAngle), Math.cos(ang - openingAngle)));
        if (diff < 0.72) continue; // Leave wide welcoming cave opening facing SW

        const dist = 13.5 + (i % 2) * 3.2;
        const height = 10.5 + (i % 3) * 4.8;
        const spire = new THREE.Mesh(
            new THREE.ConeGeometry(4.8 + (i % 2) * 1.4, height, 6),
            i % 2 === 0 ? matBasalt : matDarkRock
        );
        spire.position.set(Math.sin(ang) * dist, height * 0.42, Math.cos(ang) * dist);
        spire.rotation.set((i % 3 - 1) * 0.12, ang, (i % 2 === 0 ? 1 : -1) * 0.1);
        spire.castShadow = true;
        root.add(spire);
    }

    // 6 Glowing Purple Dark-Energon Crystal Clusters (kept dynamic for gentle pulse!)
    _alcoveCrystals.length = 0;
    for (let c = 0; c < 6; c++) {
        const ang = openingAngle + (c - 2.5) * 0.85;
        const dist = c % 2 === 0 ? 9.8 : 11.4;
        const crysH = 2.8 + (c % 3) * 1.2;
        const crystal = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.95, 0),
            c % 2 === 0 ? matPurpleGlow : matMagentaGlow
        );
        crystal.scale.set(0.85, crysH * 0.55, 0.85);
        crystal.position.set(Math.sin(ang) * dist, crysH * 0.5 + 0.4, Math.cos(ang) * dist);
        crystal.rotation.z = (c % 2 === 0 ? 0.18 : -0.18);
        crystal.userData.noOutline = true;
        root.add(crystal);
        _alcoveCrystals.push(crystal);
    }

    applyCartoonInkOutlines(root, 1.03, true);
    return { root };
}

export function initAirportAndSecretAlcove(targetScene?: THREE.Scene | null): void {
    const s = targetScene || mainScene || (typeof window !== 'undefined' ? window.scene : null);
    if (!s) return;

    // 1. Build & Position Griffin Rock International Airport (position BEFORE mergeStaticMeshesInGroup!)
    if (airportGroup) s.remove(airportGroup);
    const builtAirport = buildAirportMesh();
    airportGroup = builtAirport.root;
    const ay = getTerrainHeight(AIRPORT_POS.x, AIRPORT_POS.z);
    airportGroup.position.set(AIRPORT_POS.x, ay, AIRPORT_POS.z);
    mergeStaticMeshesInGroup(airportGroup, [
        builtAirport.radarPivot,
        builtAirport.termHoliday,
        ..._runwayLights
    ]);
    s.add(airportGroup);
    registerCullableObject(airportGroup, AIRPORT_POS.x, ay + 12, AIRPORT_POS.z, 155);

    // Colliders on Terminal, ATC Tower, and Hangar walls — runway & apron stay 100% open!
    worldColliders.push({ x: AIRPORT_POS.x + 34, z: AIRPORT_POS.z - 36, r: 17.5, halfW: 17.5, halfD: 8.5, type: 'BUILDING' });
    worldColliders.push({ x: AIRPORT_POS.x + 78, z: AIRPORT_POS.z - 32, r: 4.8, halfW: 3.8, halfD: 3.8, type: 'BUILDING' });
    worldColliders.push({ x: AIRPORT_POS.x - 38, z: AIRPORT_POS.z - 47.3, r: 15.0, halfW: 15.2, halfD: 1.2, type: 'BUILDING' });
    worldColliders.push({ x: AIRPORT_POS.x - 52.3, z: AIRPORT_POS.z - 34, r: 14.0, halfW: 1.2, halfD: 14.2, type: 'BUILDING' });
    worldColliders.push({ x: AIRPORT_POS.x - 23.7, z: AIRPORT_POS.z - 34, r: 14.0, halfW: 1.2, halfD: 14.2, type: 'BUILDING' });

    // 2. Build & Position Megatron's Secret Basalt Alcove (position BEFORE mergeStaticMeshesInGroup!)
    if (megatronAlcoveGroup) s.remove(megatronAlcoveGroup);
    const builtAlcove = buildMegatronAlcoveMesh();
    megatronAlcoveGroup = builtAlcove.root;
    const my = getTerrainHeight(MEGATRON_HIDEOUT_POS.x, MEGATRON_HIDEOUT_POS.z);
    megatronAlcoveGroup.position.set(MEGATRON_HIDEOUT_POS.x, my, MEGATRON_HIDEOUT_POS.z);
    mergeStaticMeshesInGroup(megatronAlcoveGroup, [..._alcoveCrystals]);
    s.add(megatronAlcoveGroup);
    registerCullableObject(megatronAlcoveGroup, MEGATRON_HIDEOUT_POS.x, my + 10, MEGATRON_HIDEOUT_POS.z, 55);
}

export function updateAirportAndAlcove(dt: number, now: number): void {
    if (worldState.activeArea !== 'SURFACE') return;
    const nowSec = now * 0.001;

    if (_atcRadarPivot) {
        _atcRadarPivot.rotation.y += dt * 1.1;
    }

    if (_runwayLights.length > 0) {
        const wave = Math.floor(nowSec * 3.0) % 7;
        for (let i = 0; i < _runwayLights.length; i++) {
            const pairIdx = Math.floor(i / 2) % 7;
            _runwayLights[i].scale.setScalar(pairIdx === wave ? 1.45 : 0.85);
        }
    }

    if (_alcoveCrystals.length > 0) {
        for (let i = 0; i < _alcoveCrystals.length; i++) {
            const pulse = 1.0 + Math.sin(nowSec * 2.8 + i * 1.1) * 0.14;
            _alcoveCrystals[i].scale.set(0.85 * pulse, (2.8 + (i % 3) * 1.2) * 0.55 * pulse, 0.85 * pulse);
        }
    }
}
