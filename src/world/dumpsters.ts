// Griffin Rock Interactive Commercial Recycling Dumpsters, Curbside Trash Cans & Salvage Hopper Mechanic
import * as THREE from 'three';
import type { ColliderItem, PlayerState } from '../types/game.js';
import { getSurfaceHeight, getTerrainHeight, getWaterSurfaceY, isPointOnRoad, isPointInWater } from './terrain.js';
import { isPointNearAnyRailway } from './railway.js';
import { toonGrad3, toonGrad4, matDarkSteel, matChrome, matInkOutline } from '../rendering/materials.js';
import { player, botRigs, worldColliders, registerCullableObject, worldState } from '../state/gameState.js';
import { sfx } from '../audio/soundFX.js';
import { showToast, triggerNPCSpeech, type SpeechTarget } from '../ui/dialogs.js';
import { progression, saveProgression } from '../progression/progression.js';
import { spawnBurstParticles, spawnSparkleGlints, spawnWaterWakeParticles } from './emergencies.js';
import { createDumpsterMesh, createTrashCanMesh, createFloatingGarbageMesh } from './propModels.js';

export { createDumpsterMesh, createTrashCanMesh, createFloatingGarbageMesh };

export const MAX_SALVAGE_HOPPER_LOAD = 8;

export interface DumpsterInstance {
    id: number;
    name: string;
    x: number;
    y: number;
    z: number;
    rotY: number;
    mesh: THREE.Group;
    bodyMesh: THREE.Mesh;
    lidGroup: THREE.Group;
    trashGroup: THREE.Group;
    collider: ColliderItem | null;
    isBeingDumped: boolean;
    emptied: boolean;
    refillTimer: number;
    origPos: THREE.Vector3;
    origRotY: number;
    isTrashCan?: boolean;
    tipped?: boolean;
    tipAngle?: number;
}

export interface FloatingGarbageInstance {
    id: number;
    name: string;
    x: number;
    z: number;
    origX: number;
    origZ: number;
    phase: number;
    rotSpeed: number;
    mesh: THREE.Group;
    bobGroup: THREE.Group;
    rippleRing: THREE.Mesh;
    collected: boolean;
    collecting: boolean;
    collectTimer: number;
    respawnTimer: number;
}

export const activeDumpsters: DumpsterInstance[] = [];
export const activeTrashCans: DumpsterInstance[] = [];
export const activeFloatingGarbage: FloatingGarbageInstance[] = [];

// Curated Floating Ocean Garbage Clusters around Griffin Rock & Wayward Channel
export const FLOATING_GARBAGE_CANDIDATES = [
    // South Harbor Bay Inlet (right off the South Harbor docks!)
    { name: "South Harbor Bay Flotsam", x: -42, z: 1248 },
    { name: "South Harbor Pier Drift", x: 36, z: 1254 },
    { name: "Harbor Channel Debris", x: -86, z: 1298 },
    { name: "Harbor East Buoy Litter", x: 92, z: 1306 },
    { name: "Ferry Lane Floating Trash", x: -16, z: 1345 },
    { name: "Outer Harbor Breakwater Drift", x: 64, z: 1388 },
    { name: "High Tide Approach Flotsam", x: -95, z: 1412 },
    { name: "South Bay Open Water Patch", x: 18, z: 1442 },
    // Wayward Channel (between Griffin Rock & Wayward Island)
    { name: "Wayward North Channel Drift", x: 1585, z: 430 },
    { name: "Wayward Causeway North Flotsam", x: 1645, z: 468 },
    { name: "Wayward Causeway South Flotsam", x: 1610, z: 615 },
    { name: "Wayward South Channel Debris", x: 1550, z: 685 },
    { name: "Wayward Pier Cove Litter", x: 1745, z: 335 },
    // Sunny Sands & SW Coastline
    { name: "Sunny Sands Offshore Flotsam", x: -1160, z: 1240 },
    { name: "Airport Coastline Drift", x: -920, z: 1480 },
    { name: "South-West Reef Debris", x: -1360, z: 1020 },
    // East Lighthouse & NE Coastline
    { name: "Lighthouse Point Flotsam", x: 1660, z: 95 },
    { name: "East Reef Floating Trash", x: 1690, z: -180 },
    { name: "North-East Cove Drift", x: 1490, z: -960 },
    // North & West Coastline
    { name: "North Observatory Bay Debris", x: 120, z: -1780 },
    { name: "North-West Cliff Flotsam", x: -820, z: -1580 },
    { name: "West Tech Cove Drift", x: -1760, z: 110 },
    { name: "West Bay Floating Litter", x: -1690, z: -380 },
    { name: "South-East Harbor Outer Drift", x: 420, z: 1680 }
];

export function isSafeWaterGarbageSpot(x: number, z: number): boolean {
    if (!isPointInWater(x, z)) return false;
    if (getTerrainHeight(x, z) > -1.2) return false;
    for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2;
        const sx = x + Math.cos(ang) * 5.0;
        const sz = z + Math.sin(ang) * 5.0;
        if (!isPointInWater(sx, sz) || getTerrainHeight(sx, sz) > -0.9) return false;
    }
    for (let i = 0; i < worldColliders.length; i++) {
        const c = worldColliders[i];
        const minClear = (c.r || 2.0) + 5.5;
        if (Math.hypot(x - c.x, z - c.z) < minClear) return false;
    }
    return true;
}

function resolveSafeWaterSpot(rawX: number, rawZ: number): { x: number; z: number } | null {
    if (isSafeWaterGarbageSpot(rawX, rawZ)) return { x: rawX, z: rawZ };
    const radii = [10, 22, 38, 56, 80, 110];
    for (let ri = 0; ri < radii.length; ri++) {
        const rad = radii[ri];
        for (let ai = 0; ai < 12; ai++) {
            const ang = (ai / 12) * Math.PI * 2;
            const cx = rawX + Math.cos(ang) * rad;
            const cz = rawZ + Math.sin(ang) * rad;
            if (isSafeWaterGarbageSpot(cx, cz)) {
                return { x: Math.round(cx), z: Math.round(cz) };
            }
        }
    }
    return null;
}

// ---------------------------------------------------------------------
// Dumpster Locations across Griffin Rock
// ---------------------------------------------------------------------
export const DUMPSTER_LOCATIONS = [
    { name: "Griffin Diner Kitchen Alley", x: -84.0, z: 27.0, rotY: 0.15 },
    { name: "Rescue Bots HQ Service Yard", x: -36.0, z: -26.0, rotY: 1.25 },
    { name: "South Harbor Marina Docks", x: 48.0, z: 1152.0, rotY: -0.42 },
    { name: "Harbor Warehouse & Crane Pier", x: -142.0, z: 1138.0, rotY: 1.57 },
    { name: "West Tech Center Doc Greene Alley", x: -1138.0, z: -45.0, rotY: 0.72 },
    { name: "Testing Yard Proving Grounds Depot", x: -1275.0, z: -82.0, rotY: -1.18 },
    { name: "Sunny Sands Boardwalk Arcade", x: 768.0, z: -718.0, rotY: 0.52 },
    { name: "Dino Ridge Sanctuary Trailhead", x: 758.0, z: 715.0, rotY: -0.85 },
    { name: "Town Hall Municipal Service Bay", x: 38.0, z: 125.0, rotY: 1.57 },
    { name: "Central Railway Freight Depot", x: 742.0, z: -98.0, rotY: -0.25 },
    { name: "Wayward Causeway Coastal Turnout", x: 1425.0, z: 515.0, rotY: 0.95 },
    { name: "East Lighthouse Lookout Shed", x: 1175.0, z: -78.0, rotY: -1.35 },
    { name: "Refuse Center North Sorting Bay", x: 462.0, z: 274.0, rotY: 0.35 },
    { name: "Refuse Center South Compactor Bay", x: 508.0, z: 274.0, rotY: -0.35 }
];

// Curated Curbside & Plaza Trash Cans across Griffin Rock (validated strictly off all roads & railway tracks!)
export const TRASH_CAN_CANDIDATES = [
    { name: "HQ Forecourt Sidewalk Bin", x: -24.0, z: -38.0, isRecycle: true },
    { name: "Griffin Diner Patio Bin", x: 62.0, z: -22.0, isRecycle: false },
    { name: "Griffin Diner East Recycle Bin", x: 94.0, z: -18.0, isRecycle: true },
    { name: "Hospital ER Walkway Bin", x: 118.0, z: -62.0, isRecycle: true },
    { name: "Town Plaza North-West Bin", x: -34.0, z: 58.0, isRecycle: false },
    { name: "Town Plaza North-East Recycle", x: 34.0, z: 58.0, isRecycle: true },
    { name: "Town Plaza Park South-West Bin", x: -78.0, z: 96.0, isRecycle: false },
    { name: "Town Plaza Park South-East Bin", x: 32.0, z: 108.0, isRecycle: true },
    { name: "Robo-Wash Waiting Pad Bin", x: -108.0, z: -18.0, isRecycle: false },
    { name: "Catapult Overlook Bin", x: 52.0, z: -42.0, isRecycle: true },
    { name: "South Harbor West Quay Bin", x: -42.0, z: 1096.0, isRecycle: false },
    { name: "South Harbor East Quay Recycle", x: 42.0, z: 1096.0, isRecycle: true },
    { name: "Harbor Crane Overlook Bin", x: -84.0, z: 1136.0, isRecycle: false },
    { name: "Harbor Container Office Recycle", x: 84.0, z: 1136.0, isRecycle: true },
    { name: "Sunny Sands Entrance Bin", x: -795.0, z: 785.0, isRecycle: false },
    { name: "Sunny Sands Ferris Promenade Recycle", x: -848.0, z: 805.0, isRecycle: true },
    { name: "West Tech Dome Courtyard Bin", x: -1145.0, z: 52.0, isRecycle: true },
    { name: "West Tech Village North Bin", x: -1140.0, z: -52.0, isRecycle: false },
    { name: "Testing Yard Spectator Bin", x: -1205.0, z: 48.0, isRecycle: true },
    { name: "North Observatory Steps Bin", x: -28.0, z: -1142.0, isRecycle: false },
    { name: "North Observatory East Recycle", x: 28.0, z: -1142.0, isRecycle: true },
    { name: "Dino Ridge Visitor Plaza Bin", x: -724.0, z: -720.0, isRecycle: false },
    { name: "Dino Ridge Overlook Recycle", x: -776.0, z: -718.0, isRecycle: true },
    { name: "East Lighthouse Terrace Bin", x: 1296.0, z: 82.0, isRecycle: true },
    { name: "Sky Array Trailhead Bin", x: 745.0, z: -762.0, isRecycle: false },
    { name: "Wayward Ruins Plaza Recycle", x: 1934.0, z: 566.0, isRecycle: true },
    { name: "Refuse Center Gatehouse Bin", x: 452.0, z: 326.0, isRecycle: false },
    { name: "Refuse Center Office Recycle", x: 518.0, z: 326.0, isRecycle: true }
];

export function isSafeTrashCanSpot(x: number, z: number): boolean {
    if (isPointInWater(x, z)) return false;
    if (getTerrainHeight(x, z) < 1.6) return false;
    if (isPointOnRoad(x, z)) return false;
    if (isPointNearAnyRailway(x, z, 15.5)) return false;
    // Check 8 perimeter points at 4.6m radius so the bin sits well back from asphalt curbs & rail ballast
    for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2;
        const sx = x + Math.cos(ang) * 4.6;
        const sz = z + Math.sin(ang) * 4.6;
        if (isPointOnRoad(sx, sz) || isPointInWater(sx, sz)) return false;
    }
    for (let i = 0; i < worldColliders.length; i++) {
        const c = worldColliders[i];
        const minClear = (c.r || 2.0) + 2.2;
        if (Math.hypot(x - c.x, z - c.z) < minClear) return false;
    }
    return true;
}

export function resolveSafeCurbsideSpot(rawX: number, rawZ: number): { x: number; z: number } | null {
    if (isSafeTrashCanSpot(rawX, rawZ)) return { x: rawX, z: rawZ };
    const radii = [4, 8, 12, 16, 22, 28, 36];
    for (let ri = 0; ri < radii.length; ri++) {
        const rad = radii[ri];
        for (let ai = 0; ai < 16; ai++) {
            const ang = (ai / 16) * Math.PI * 2;
            const cx = rawX + Math.cos(ang) * rad;
            const cz = rawZ + Math.sin(ang) * rad;
            if (isSafeTrashCanSpot(cx, cz)) {
                return { x: Math.round(cx * 10) / 10, z: Math.round(cz * 10) / 10 };
            }
        }
    }
    return null;
}

export function initDumpsters(scene?: THREE.Scene | null) {
    const s = scene || (typeof window !== 'undefined' ? window.scene : null);
    if (!s) return;

    activeDumpsters.length = 0;
    activeTrashCans.length = 0;
    activeFloatingGarbage.length = 0;

    DUMPSTER_LOCATIONS.forEach((loc, idx) => {
        const { root, bodyMesh, lidGroup, trashGroup } = createDumpsterMesh();
        const gy = getSurfaceHeight(loc.x, loc.z);
        root.position.set(loc.x, gy, loc.z);
        root.rotation.y = loc.rotY;

        s.add(root);
        registerCullableObject(root, loc.x, gy + 1, loc.z, 7.5);

        const dumpsterObj: DumpsterInstance = {
            id: idx,
            name: loc.name,
            x: loc.x,
            y: gy,
            z: loc.z,
            rotY: loc.rotY,
            mesh: root,
            bodyMesh,
            lidGroup,
            trashGroup,
            collider: null,
            isBeingDumped: false,
            emptied: false,
            refillTimer: 0,
            origPos: new THREE.Vector3(loc.x, gy, loc.z),
            origRotY: loc.rotY,
            isTrashCan: false
        };

        // Solid physical obstacle: bots collide with dumpsters and cannot drive through them!
        const collider = {
            x: loc.x,
            z: loc.z,
            r: 1.85,
            type: 'DUMPSTER',
            target: dumpsterObj,
            destroyed: false
        };
        dumpsterObj.collider = collider;
        worldColliders.push(collider);

        activeDumpsters.push(dumpsterObj);
    });

    // Spawn validated off-road, off-track Trash Cans across Griffin Rock!
    TRASH_CAN_CANDIDATES.forEach((cand, idx) => {
        const safe = resolveSafeCurbsideSpot(cand.x, cand.z);
        if (!safe) return;
        const { root, bodyMesh, lidGroup, trashGroup } = createTrashCanMesh(cand.isRecycle);
        const gy = getSurfaceHeight(safe.x, safe.z);
        const rotY = (idx * 1.17) % (Math.PI * 2);
        root.position.set(safe.x, gy, safe.z);
        root.rotation.y = rotY;

        s.add(root);
        registerCullableObject(root, safe.x, gy + 0.8, safe.z, 6.0);

        const canObj: DumpsterInstance = {
            id: 1000 + idx,
            name: cand.name,
            x: safe.x,
            y: gy,
            z: safe.z,
            rotY,
            mesh: root,
            bodyMesh,
            lidGroup,
            trashGroup,
            collider: null,
            isBeingDumped: false,
            emptied: false,
            refillTimer: 0,
            origPos: new THREE.Vector3(safe.x, gy, safe.z),
            origRotY: rotY,
            isTrashCan: true,
            tipped: false,
            tipAngle: 0
        };
        activeTrashCans.push(canObj);
    });

    // Spawn validated Floating Ocean Garbage Clusters in open water around Griffin Rock!
    const waterY = getWaterSurfaceY();
    FLOATING_GARBAGE_CANDIDATES.forEach((cand, idx) => {
        const safe = resolveSafeWaterSpot(cand.x, cand.z);
        if (!safe) return;
        const { root, bobGroup, rippleRing } = createFloatingGarbageMesh(idx);
        root.position.set(safe.x, waterY, safe.z);
        root.rotation.y = (idx * 1.37) % (Math.PI * 2);

        s.add(root);
        registerCullableObject(root, safe.x, waterY + 0.5, safe.z, 12.0);

        activeFloatingGarbage.push({
            id: 2000 + idx,
            name: cand.name,
            x: safe.x,
            z: safe.z,
            origX: safe.x,
            origZ: safe.z,
            phase: idx * 0.93,
            rotSpeed: (idx % 2 === 0 ? 1 : -1) * (0.14 + (idx % 3) * 0.05),
            mesh: root,
            bobGroup,
            rippleRing,
            collected: false,
            collecting: false,
            collectTimer: 0,
            respawnTimer: 0
        });
    });

    if (typeof window !== 'undefined') {
        window.activeDumpsters = activeDumpsters;
        window.activeFloatingGarbage = activeFloatingGarbage;
        window.getNearestDumpster = getNearestDumpster;
        window.triggerDumpsterHopperDump = triggerDumpsterHopperDump;
    }
}

// ---------------------------------------------------------------------
// Salvage Dumpster & Trash Can Detection & Hopper Dump Interaction
// ---------------------------------------------------------------------

export function getNearestDumpster(playerRef: PlayerState | null, maxDist = 8.5): DumpsterInstance | null {
    if (!playerRef || !playerRef.pos) return null;
    let closest: DumpsterInstance | null = null;
    let closestScore = Infinity;

    for (let i = 0; i < activeDumpsters.length; i++) {
        const d = activeDumpsters[i];
        if (d.isBeingDumped) continue;
        const dist = Math.hypot(playerRef.pos.x - d.x, playerRef.pos.z - d.z);
        if (dist < maxDist) {
            const score = dist + (d.emptied ? 4.0 : 0);
            if (score < closestScore) {
                closestScore = score;
                closest = d;
            }
        }
    }

    const canMaxDist = Math.min(maxDist, 7.2);
    for (let i = 0; i < activeTrashCans.length; i++) {
        const c = activeTrashCans[i];
        if (c.isBeingDumped) continue;
        const dist = Math.hypot(playerRef.pos.x - c.x, playerRef.pos.z - c.z);
        if (dist < canMaxDist) {
            const score = dist + (c.emptied ? 4.0 : 0);
            if (score < closestScore) {
                closestScore = score;
                closest = c;
            }
        }
    }
    return closest;
}

export function isDumpsterNearPlayer(playerRef: PlayerState | null, threshold = 8.5): boolean {
    if (worldState.activeArea !== 'SURFACE') return false;
    return getNearestDumpster(playerRef, threshold) !== null;
}

export function triggerDumpsterHopperDump(playerRef: PlayerState | null): boolean {
    if (!playerRef || playerRef.botType !== 'SALVAGE') return false;
    if (playerRef.dumpsterTimer > 0 || (playerRef.refuseDumpTimer || 0) > 0) return false;

    const targetDumpster = getNearestDumpster(playerRef, 8.5);
    if (!targetDumpster || targetDumpster.isBeingDumped) return false;

    targetDumpster.isBeingDumped = true;
    targetDumpster.tipped = false;
    targetDumpster.tipAngle = 0;
    const isCan = Boolean(targetDumpster.isTrashCan);
    playerRef.dumpsterTimer = isCan ? 1.55 : 2.4;
    playerRef.activeDumpster = targetDumpster;
    playerRef.speed = 0; // Lock vehicle during lifting

    // Sound: Hydraulic arm lift whirr & motor engage
    sfx.playTransform(false);

    showToast(
        isCan ? "GRIPPING TRASH CAN" : "GRIPPING DUMPSTER",
        isCan ? "Salvage tipping curbside trash can into hopper!" : "Salvage lifting dumpster into compactor hopper!"
    );
    return true;
}

export function isFloatingGarbageNearPlayer(playerRef: PlayerState | null, threshold = 18.0): boolean {
    if (worldState.activeArea !== 'SURFACE' || !playerRef || !playerRef.pos) return false;
    for (let i = 0; i < activeFloatingGarbage.length; i++) {
        const fg = activeFloatingGarbage[i];
        if (fg.collected || fg.collecting) continue;
        if (Math.hypot(playerRef.pos.x - fg.x, playerRef.pos.z - fg.z) < threshold) {
            return true;
        }
    }
    return false;
}

export function collectFloatingGarbageNearSalvage(playerRef: PlayerState | null, radius = 18.0): number {
    if (worldState.activeArea !== 'SURFACE' || !playerRef || playerRef.botType !== 'SALVAGE' || !playerRef.pos) {
        return 0;
    }
    let started = 0;
    for (let i = 0; i < activeFloatingGarbage.length; i++) {
        const fg = activeFloatingGarbage[i];
        if (fg.collected || fg.collecting) continue;
        if (Math.hypot(playerRef.pos.x - fg.x, playerRef.pos.z - fg.z) <= radius) {
            fg.collecting = true;
            fg.collectTimer = 0.45;
            started++;
        }
    }
    if (started > 0) {
        sfx.playWaterSpray();
        sfx.playMagnetZap();
    }
    return started;
}

// ---------------------------------------------------------------------
// Animation Loop: Lift, Tip, Spill Recyclable Scrap & Lower Back Down
// ---------------------------------------------------------------------
export function updateDumpsters(dt: number, now: number) {
    // 0. Floating Ocean Garbage Bobbing, Auto-Skimming & Respawn
    if (worldState.activeArea === 'SURFACE' && activeFloatingGarbage.length > 0) {
        const waterY = getWaterSurfaceY();
        const tSec = now * 0.001;
        const isSalvageActive = player.botType === 'SALVAGE';
        const isSalvageBoatOrWater = isSalvageActive && (
            (player.boatMorph ?? 0) > 0.35 ||
            (player.targetBoatMorph ?? 0) > 0.5 ||
            isPointInWater(player.pos.x, player.pos.z)
        );

        for (let i = 0; i < activeFloatingGarbage.length; i++) {
            const fg = activeFloatingGarbage[i];

            if (fg.collected) {
                fg.respawnTimer += dt;
                if (fg.respawnTimer > 50.0) {
                    fg.collected = false;
                    fg.collecting = false;
                    fg.collectTimer = 0;
                    fg.respawnTimer = 0;
                    fg.x = fg.origX;
                    fg.z = fg.origZ;
                    fg.mesh.position.set(fg.origX, waterY, fg.origZ);
                    fg.mesh.scale.setScalar(1);
                    fg.mesh.visible = true;
                }
                continue;
            }

            if (fg.collecting) {
                fg.collectTimer = Math.max(0, fg.collectTimer - dt);
                const p = 1.0 - fg.collectTimer / 0.45;
                const hopX = player.pos.x - Math.sin(player.heading) * 0.6;
                const hopZ = player.pos.z - Math.cos(player.heading) * 0.6;
                const arcY = THREE.MathUtils.lerp(waterY, player.pos.y + 1.8, p) + Math.sin(p * Math.PI) * 2.1;
                fg.mesh.position.set(
                    THREE.MathUtils.lerp(fg.x, hopX, p),
                    arcY,
                    THREE.MathUtils.lerp(fg.z, hopZ, p)
                );
                fg.mesh.scale.setScalar(Math.max(0.08, 1.0 - p * 0.88));
                fg.bobGroup.rotation.y += dt * 9.0;

                if (fg.collectTimer <= 0) {
                    fg.collecting = false;
                    fg.collected = true;
                    fg.respawnTimer = 0;
                    fg.mesh.visible = false;

                    const prevLoad = player.salvageHopperLoad || 0;
                    const nextLoad = Math.min(MAX_SALVAGE_HOPPER_LOAD, prevLoad + 1);
                    player.salvageHopperLoad = nextLoad;

                    const heroGain = 15;
                    const energonGain = 8;
                    progression.heroPoints = (Number(progression.heroPoints) || 0) + heroGain;
                    progression.energonCollected = (Number(progression.energonCollected) || 0) + energonGain;
                    progression.totalEnergonCubes = (Number(progression.totalEnergonCubes) || 0) + 1;
                    saveProgression();

                    sfx.playStuntChime();
                    sfx.playDockClank();
                    spawnWaterWakeParticles(fg.origX, waterY + 0.15, fg.origZ, 6);
                    spawnBurstParticles(player.pos.x, player.pos.y + 1.8, player.pos.z, 0x84cc16, 16, 1.5);
                    spawnBurstParticles(player.pos.x, player.pos.y + 1.6, player.pos.z, 0x38bdf8, 12, 1.4);
                    spawnSparkleGlints(player.pos.x, player.pos.y + 2.0, player.pos.z, 12);

                    const fullHint = nextLoad >= MAX_SALVAGE_HOPPER_LOAD
                        ? "Hopper FULL! Haul to Griffin Rock Refuse Center!"
                        : `Hopper Load: ${nextLoad}/${MAX_SALVAGE_HOPPER_LOAD} • Dump at Refuse Center for bonus!`;
                    showToast(
                        "OCEAN GARBAGE SKIMMED!",
                        `+${heroGain} Hero Pts • +${energonGain} Energon • ${fullHint}`
                    );
                }
                continue;
            }

            // Gentle ocean wave bobbing, rocking & ripple pulse
            const wave = Math.sin(tSec * 2.2 + fg.phase);
            const sway = Math.cos(tSec * 1.7 + fg.phase * 1.3);
            fg.mesh.position.set(fg.x, waterY + wave * 0.15, fg.z);
            fg.bobGroup.rotation.x = wave * 0.12;
            fg.bobGroup.rotation.z = sway * 0.14;
            fg.bobGroup.rotation.y += fg.rotSpeed * dt;
            const ringScale = 0.92 + (wave * 0.5 + 0.5) * 0.24;
            fg.rippleRing.scale.setScalar(ringScale);

            // Auto-skim when Salvage's Trash Collector Catamaran glides over floating garbage!
            if (isSalvageBoatOrWater && player.dumpsterTimer <= 0 && (player.refuseDumpTimer || 0) <= 0) {
                const dist = Math.hypot(player.pos.x - fg.x, player.pos.z - fg.z);
                if (dist < 6.4) {
                    fg.collecting = true;
                    fg.collectTimer = 0.45;
                    player.scoopTimer = Math.max(player.scoopTimer || 0, 0.75);
                    sfx.playWaterSpray();
                }
            }
        }
    }
    // 1. Refill emptied dumpsters & trash cans periodically
    for (let i = 0; i < activeDumpsters.length; i++) {
        const d = activeDumpsters[i];
        if (d.emptied && !d.isBeingDumped) {
            d.refillTimer += dt;
            if (d.refillTimer > 45.0) {
                d.emptied = false;
                d.refillTimer = 0;
                d.trashGroup.visible = true;
            }
        }
    }
    for (let i = 0; i < activeTrashCans.length; i++) {
        const c = activeTrashCans[i];
        if (c.isBeingDumped) continue;

        // Playful knock-over if clipped at speed by a bot/vehicle
        const dist = Math.hypot(player.pos.x - c.x, player.pos.z - c.z);
        if (!c.tipped && dist < 2.15 && Math.abs(player.speed) > 12.0 && player.dumpsterTimer <= 0) {
            c.tipped = true;
            c.tipAngle = 1.38;
            c.refillTimer = 0;
            c.mesh.rotation.y = player.heading;
            sfx.playConeKnock();
            spawnBurstParticles(c.x, c.y + 1.0, c.z, 0x94a3b8, 8, 1.0);
        }
        if (c.tipped) {
            c.mesh.rotation.x = THREE.MathUtils.lerp(c.mesh.rotation.x, c.tipAngle || 1.38, Math.min(1, dt * 10));
            c.lidGroup.rotation.x = -0.85;
            c.refillTimer += dt;
            if (c.refillTimer > 25.0) {
                c.tipped = false;
                c.tipAngle = 0;
                c.emptied = false;
                c.refillTimer = 0;
                c.mesh.rotation.set(0, c.origRotY, 0);
                c.lidGroup.rotation.x = 0;
                c.trashGroup.visible = true;
            }
        } else if (c.emptied) {
            c.refillTimer += dt;
            if (c.refillTimer > 35.0) {
                c.emptied = false;
                c.refillTimer = 0;
                c.trashGroup.visible = true;
            }
        }
    }

    // 2. Active Salvage Dumpster / Trash Can Hopper Dump Sequence
    if (player.dumpsterTimer > 0 && player.activeDumpster) {
        player.dumpsterTimer = Math.max(0, player.dumpsterTimer - dt);
        player.speed = 0; // Hold vehicle stationary while lifting

        const d = player.activeDumpster as DumpsterInstance;
        const isCan = Boolean(d.isTrashCan);
        const totalDuration = isCan ? 1.55 : 2.4;
        const progress = 1.0 - (player.dumpsterTimer / totalDuration); // 0.0 to 1.0

        const salvageRig = botRigs?.SALVAGE;
        const isVeh = player.mode === 'VEHICLE';

        // Orientation vectors for Salvage
        const sinH = Math.sin(player.heading);
        const cosH = Math.cos(player.heading);

        // Articulate Salvage loader arms if available
        const loaderArms = salvageRig?.salvageLoaderArms as THREE.Object3D | undefined;
        if (loaderArms) {
            if (progress < 0.40) {
                const armPhase = progress / 0.40;
                loaderArms.rotation.x = -armPhase * Math.PI * 0.72;
            } else if (progress < 0.68) {
                loaderArms.rotation.x = -Math.PI * 0.72;
            } else {
                const armPhase = (progress - 0.68) / 0.32;
                loaderArms.rotation.x = -(1.0 - armPhase) * Math.PI * 0.72;
            }
        }

        if (progress < 0.38) {
            // PHASE 1: LIFTING UP OVER CAB
            const p1 = progress / 0.38;
            const easeLift = Math.sin(p1 * Math.PI * 0.5);

            const forwardOffset = THREE.MathUtils.lerp(isCan ? 2.9 : 3.6, 0.4, easeLift);
            const liftY = THREE.MathUtils.lerp(d.origPos.y, player.pos.y + 4.8, easeLift);

            d.mesh.position.set(
                player.pos.x + sinH * forwardOffset,
                liftY,
                player.pos.z + cosH * forwardOffset
            );
            d.mesh.rotation.y = player.heading;
            d.mesh.rotation.x = easeLift * 0.52;
            d.lidGroup.rotation.x = 0;

        } else if (progress < 0.68) {
            // PHASE 2: TIPPING OVER HOPPER & DUMPING TRASH
            const p2 = (progress - 0.38) / 0.30;
            const tipAngle = 0.52 + Math.sin(p2 * Math.PI) * 1.75;

            const hopperOffset = isVeh ? -0.8 : -0.2;
            const hopperY = player.pos.y + 4.6 + Math.sin(p2 * Math.PI * 2) * 0.15;

            d.mesh.position.set(
                player.pos.x + sinH * hopperOffset,
                hopperY,
                player.pos.z + cosH * hopperOffset
            );
            d.mesh.rotation.y = player.heading;
            d.mesh.rotation.x = tipAngle;

            // Lids swing wide open!
            d.lidGroup.rotation.x = -THREE.MathUtils.lerp(0, 1.6, Math.min(1.0, p2 * 2.5));

            // Cascading trash & scrap metal waterfall into hopper!
            if (Math.random() < 0.65) {
                const hopperDropX = player.pos.x - sinH * 0.6 + (Math.random() - 0.5) * 1.2;
                const hopperDropZ = player.pos.z - cosH * 0.6 + (Math.random() - 0.5) * 1.2;
                const dropY = player.pos.y + 3.2;

                spawnBurstParticles(hopperDropX, dropY, hopperDropZ, 0x84cc16, 4, 0.9);
                spawnBurstParticles(hopperDropX, dropY, hopperDropZ, 0xfacc15, 3, 0.8);
                spawnBurstParticles(hopperDropX, dropY, hopperDropZ, 0x38bdf8, 3, 0.8);
                spawnSparkleGlints(hopperDropX, dropY + 0.4, hopperDropZ, 4);

                if (Math.random() < 0.3) {
                    sfx.playRockBreak();
                }
            }

            d.trashGroup.visible = false;

        } else {
            // PHASE 3: LOWERING CONTAINER BACK TO GROUND
            const p3 = (progress - 0.68) / 0.32;
            const easeLower = Math.cos(p3 * Math.PI * 0.5);

            const forwardOffset = THREE.MathUtils.lerp(isCan ? 2.9 : 3.6, 0.4, easeLower);
            const lowerY = THREE.MathUtils.lerp(d.origPos.y, player.pos.y + 4.8, easeLower);

            d.mesh.position.set(
                player.pos.x + sinH * forwardOffset,
                lowerY,
                player.pos.z + cosH * forwardOffset
            );
            d.mesh.rotation.y = THREE.MathUtils.lerp(d.origRotY, player.heading, easeLower);
            d.mesh.rotation.x = easeLower * 0.52;

            d.lidGroup.rotation.x = THREE.MathUtils.lerp(0, -1.6, easeLower);
        }

        // SEQUENCE FINISHED: CONTAINER RESTORED & HOPPER LOAD UPDATED!
        if (progress >= 1.0) {
            d.mesh.position.copy(d.origPos);
            d.mesh.rotation.set(0, d.origRotY, 0);
            d.lidGroup.rotation.x = 0;
            d.isBeingDumped = false;
            d.emptied = true;
            d.refillTimer = 0;

            const resetLoaderArms = salvageRig?.salvageLoaderArms as THREE.Object3D | undefined;
            if (resetLoaderArms) {
                resetLoaderArms.rotation.x = 0;
            }

            player.dumpsterTimer = 0;
            player.activeDumpster = null;

            sfx.playDockClank();
            sfx.playRankUp();

            const loadGain = isCan ? 1 : 2;
            const prevLoad = player.salvageHopperLoad || 0;
            const nextLoad = Math.min(MAX_SALVAGE_HOPPER_LOAD, prevLoad + loadGain);
            player.salvageHopperLoad = nextLoad;

            const heroGain = isCan ? 15 : 25;
            const energonGain = isCan ? 8 : 15;
            progression.heroPoints = (Number(progression.heroPoints) || 0) + heroGain;
            progression.energonCollected = (Number(progression.energonCollected) || 0) + energonGain;
            progression.totalEnergonCubes = (Number(progression.totalEnergonCubes) || 0) + 1;
            saveProgression();

            spawnBurstParticles(player.pos.x, player.pos.y + 2.5, player.pos.z, 0x84cc16, 22, 1.8);
            spawnBurstParticles(player.pos.x, player.pos.y + 2.5, player.pos.z, 0xfacc15, 16, 1.6);
            spawnSparkleGlints(player.pos.x, player.pos.y + 2.0, player.pos.z, 16);

            const fullHint = nextLoad >= MAX_SALVAGE_HOPPER_LOAD
                ? "Hopper FULL! Haul to Griffin Rock Refuse Center!"
                : `Hopper Load: ${nextLoad}/${MAX_SALVAGE_HOPPER_LOAD} • Dump at Refuse Center for bonus!`;

            showToast(
                isCan ? "TRASH CAN EMPTIED" : "HOPPER COMPACTOR DUMP",
                `+${heroGain} Hero Pts • +${energonGain} Energon • ${fullHint}`
            );

            triggerNPCSpeech(
                "SALVAGE",
                "Recycling Hero",
                nextLoad >= MAX_SALVAGE_HOPPER_LOAD
                    ? "Hopper's packed to the brim! Let's haul this load to the Griffin Rock Refuse Center!"
                    : "Clean, green, recycling machine! Every scrap counts!",
                player as unknown as SpeechTarget,
                false
            );
        }
    }
}
