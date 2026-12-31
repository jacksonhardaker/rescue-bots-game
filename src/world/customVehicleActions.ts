// Real-World Interactive Actions for All 6 Custom Garage Vehicle Modes:
// 1. TWIN_PROP_PLANE  -> Amphibious Water Landing on Pontoons + Aerial Water-Bomber Drop
// 2. CEMENT_MIXER     -> Pour Persistent 3D Concrete Slabs / Road Patches
// 3. EXCAVATOR        -> Dig Persistent 3D Trench Pits & Dirt Berms + Rock Excavation
// 4. TOW_WRECKER      -> Real 3D Steel Tow Cable Latching & Hauling NPC Vehicles / Trash Cans
// 5. SNOWPLOW         -> Directional Snow-Plume V-Plow + Persistent Cleared Plowed Road Strips
// 6. DUNE_BUGGY       -> Deploy Real Driveable 3D Stunt Jump Ramps (registered in ramps[]) + Nitro
import * as THREE from 'three';
import type { CustomBotConfig, RampItem } from '../types/game.js';
import { scene as mainScene } from '../rendering/scene.js';
import { toonGrad3, matDarkSteel, applyCartoonInkOutlines } from '../rendering/materials.js';
import { getSurfaceHeight, isPointInWater } from './terrain.js';
import { player, ramps, vehicleNPCs, worldState } from '../state/gameState.js';
import { sfx } from '../audio/soundFX.js';
import { showToast } from '../ui/dialogs.js';
import {
    beacons, clearHazardNode, spawnBurstParticles, spawnSparkleGlints,
    spawnWaterWakeParticles, spawnWaterCannonStream
} from './emergencies.js';
import { checkBoulderScoopAttack } from './vegetation.js';
import { activeTrashCans } from './dumpsters.js';
import { CUSTOM_VEHICLE_SPECS, isCustomBot, getCustomBotConfig } from '../bots/customBot.js';

const MAX_CONCRETE_SLABS = 24;
const MAX_EXCAVATOR_PITS = 20;
const MAX_PLOW_STRIPS = 32;
const MAX_PORTABLE_RAMPS = 8;

const _concreteSlabs: THREE.Group[] = [];
const _excavatorPits: THREE.Group[] = [];
const _plowStrips: THREE.Mesh[] = [];
const _portableRamps: Array<{ mesh: THREE.Group; ramp: RampItem }> = [];

// Seaplane Water-Bomber Tank (0..100, auto-refills while skimming ocean water!)
let _seaplaneWaterTank = 100;
let _lastSeaplaneSprayTime = 0;

// Tow Wrecker Active 3D Cable & Latched Target
interface TowableTarget {
    kind: 'VEHICLE' | 'TRASH_CAN';
    label: string;
    ref: {
        x?: number;
        z?: number;
        heading?: number;
        root?: THREE.Object3D;
        mesh?: THREE.Object3D;
        pos?: THREE.Vector3;
    };
}
let _towedTarget: TowableTarget | null = null;
let _towCableMesh: THREE.Mesh | null = null;
let _towHookMesh: THREE.Mesh | null = null;
const _tmpTowStart = new THREE.Vector3();
const _tmpTowEnd = new THREE.Vector3();

function getActiveScene(): THREE.Scene | null {
    return mainScene || (typeof window !== 'undefined' ? window.scene : null);
}

export function isCustomSeaplane(botType: string): boolean {
    if (!isCustomBot(botType)) return false;
    const cfg = getCustomBotConfig(botType);
    return cfg?.vehicleType === 'TWIN_PROP_PLANE';
}

export function isCustomSnowplow(botType: string): boolean {
    if (!isCustomBot(botType)) return false;
    const cfg = getCustomBotConfig(botType);
    return cfg?.vehicleType === 'SNOWPLOW';
}

export function getCustomWorldActionCounts() {
    return {
        concreteSlabs: _concreteSlabs.length,
        excavatorPits: _excavatorPits.length,
        plowStrips: _plowStrips.length,
        portableRamps: _portableRamps.length,
        towingLabel: _towedTarget?.label || null,
        seaplaneWaterTank: Math.round(_seaplaneWaterTank)
    };
}

function ensureTowCableMeshes(s: THREE.Scene): void {
    if (!_towCableMesh) {
        const geo = new THREE.CylinderGeometry(0.11, 0.11, 1.0, 8);
        geo.rotateX(Math.PI / 2);
        geo.translate(0, 0, 0.5);
        _towCableMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
        _towCableMesh.visible = false;
        s.add(_towCableMesh);
    }
    if (!_towHookMesh) {
        _towHookMesh = new THREE.Mesh(
            new THREE.SphereGeometry(0.45, 10, 8),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        _towHookMesh.visible = false;
        s.add(_towHookMesh);
    }
}

export function releaseTowTarget(silent = false): void {
    if (!_towedTarget) return;
    const label = _towedTarget.label;
    _towedTarget = null;
    if (_towCableMesh) _towCableMesh.visible = false;
    if (_towHookMesh) _towHookMesh.visible = false;
    if (!silent) {
        sfx.playWaypointTap();
        showToast('TOW CABLE RELEASED', `Uncoupled ${label} safely!`);
    }
}

function spawnConcreteSlabBehindPlayer(s: THREE.Scene): void {
    const backX = player.pos.x - Math.sin(player.heading) * 5.2;
    const backZ = player.pos.z - Math.cos(player.heading) * 5.2;
    const gy = getSurfaceHeight(backX, backZ);

    const g = new THREE.Group();
    const slab = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 0.30, 5.2),
        new THREE.MeshToonMaterial({ color: 0x94a3b8, gradientMap: toonGrad3 })
    );
    slab.position.y = 0.14;
    slab.receiveShadow = true;
    const wetCore = new THREE.Mesh(
        new THREE.BoxGeometry(3.9, 0.34, 4.5),
        new THREE.MeshToonMaterial({ color: 0xcbd5e1, gradientMap: toonGrad3 })
    );
    wetCore.position.y = 0.15;
    g.add(slab, wetCore);
    applyCartoonInkOutlines(g, 1.02, true);
    g.position.set(backX, gy, backZ);
    g.rotation.y = player.heading;
    s.add(g);

    _concreteSlabs.push(g);
    if (_concreteSlabs.length > MAX_CONCRETE_SLABS) {
        const old = _concreteSlabs.shift();
        if (old && old.parent) old.parent.remove(old);
    }
    spawnBurstParticles(backX, gy + 0.55, backZ, 0xcbd5e1, 20, 1.3);
    spawnBurstParticles(backX, gy + 0.45, backZ, 0x64748b, 14, 1.1);
}

function spawnExcavatorTrenchAhead(s: THREE.Scene): void {
    const fwdX = player.pos.x + Math.sin(player.heading) * 5.6;
    const fwdZ = player.pos.z + Math.cos(player.heading) * 5.6;
    const gy = getSurfaceHeight(fwdX, fwdZ);

    const g = new THREE.Group();
    const pitHole = new THREE.Mesh(
        new THREE.CylinderGeometry(2.35, 1.85, 0.24, 12),
        new THREE.MeshToonMaterial({ color: 0x451a03, gradientMap: toonGrad3 })
    );
    pitHole.position.y = 0.08;
    const dirtBerm = new THREE.Mesh(
        new THREE.TorusGeometry(2.45, 0.52, 8, 14).rotateX(Math.PI / 2),
        new THREE.MeshToonMaterial({ color: 0x92400e, gradientMap: toonGrad3 })
    );
    dirtBerm.position.y = 0.36;
    g.add(pitHole, dirtBerm);
    applyCartoonInkOutlines(g, 1.02, true);
    g.position.set(fwdX, gy, fwdZ);
    s.add(g);

    _excavatorPits.push(g);
    if (_excavatorPits.length > MAX_EXCAVATOR_PITS) {
        const old = _excavatorPits.shift();
        if (old && old.parent) old.parent.remove(old);
    }

    spawnBurstParticles(fwdX, gy + 0.8, fwdZ, 0x92400e, 24, 1.8);
    spawnSparkleGlints(fwdX, gy + 1.2, fwdZ, 12);
}

function spawnSnowplowClearedStrip(s: THREE.Scene): void {
    const midX = player.pos.x + Math.sin(player.heading) * 2.5;
    const midZ = player.pos.z + Math.cos(player.heading) * 2.5;
    const gy = getSurfaceHeight(midX, midZ);

    const strip = new THREE.Mesh(
        new THREE.PlaneGeometry(4.8, 7.2).rotateX(-Math.PI / 2),
        new THREE.MeshToonMaterial({ color: 0x334155, gradientMap: toonGrad3 })
    );
    strip.position.set(midX, gy + 0.09, midZ);
    strip.rotation.y = player.heading;
    strip.receiveShadow = true;
    s.add(strip);

    _plowStrips.push(strip);
    if (_plowStrips.length > MAX_PLOW_STRIPS) {
        const old = _plowStrips.shift();
        if (old && old.parent) old.parent.remove(old);
    }

    // Twin directional left & right snow plumes off the angled V-blade!
    const rightX = Math.cos(player.heading);
    const rightZ = -Math.sin(player.heading);
    const bladeX = player.pos.x + Math.sin(player.heading) * 3.8;
    const bladeZ = player.pos.z + Math.cos(player.heading) * 3.8;
    spawnBurstParticles(bladeX + rightX * 2.4, gy + 0.9, bladeZ + rightZ * 2.4, 0xf8fafc, 16, 1.9);
    spawnBurstParticles(bladeX - rightX * 2.4, gy + 0.9, bladeZ - rightZ * 2.4, 0xe0f2fe, 16, 1.9);
}

function spawnPortableDuneBuggyRamp(s: THREE.Scene, accentHex: number): void {
    // Drop a real driveable 3D stunt jump ramp right ahead of the Dune Buggy!
    const dist = 10.5;
    const rx = player.pos.x + Math.sin(player.heading) * dist;
    const rz = player.pos.z + Math.cos(player.heading) * dist;
    const gy = getSurfaceHeight(rx, rz);

    const rampW = 5.4;
    const rampL = 8.4;
    const rampH = 3.2;

    const g = new THREE.Group();
    const matBody = new THREE.MeshToonMaterial({ color: accentHex, gradientMap: toonGrad3 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(rampW, 0.35, Math.hypot(rampL, rampH)), matBody);
    deck.position.set(0, rampH * 0.5, 0);
    deck.rotation.x = -Math.atan2(rampH, rampL);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.35, rampH * 0.65, rampL * 0.6), matDarkSteel);
    sideL.position.set(-rampW * 0.46, rampH * 0.32, rampL * 0.16);
    const sideR = sideL.clone();
    sideR.position.x = rampW * 0.46;
    const chevron = new THREE.Mesh(
        new THREE.BoxGeometry(rampW * 0.72, 0.42, 0.55),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    chevron.position.set(0, rampH * 0.54, 0.2);
    chevron.rotation.x = -Math.atan2(rampH, rampL);
    chevron.userData.noOutline = true;
    g.add(deck, sideL, sideR, chevron);
    applyCartoonInkOutlines(g, 1.03, true);
    g.position.set(rx, gy, rz);
    g.rotation.y = player.heading;
    s.add(g);

    const rampEntry: RampItem = {
        x: rx,
        z: rz,
        w: rampW,
        l: rampL,
        height: rampH,
        r: Math.hypot(rampW, rampL) * 0.65,
        cosY: Math.cos(-player.heading),
        sinY: Math.sin(-player.heading)
    };
    ramps.push(rampEntry);
    _portableRamps.push({ mesh: g, ramp: rampEntry });

    if (_portableRamps.length > MAX_PORTABLE_RAMPS) {
        const old = _portableRamps.shift();
        if (old) {
            if (old.mesh.parent) old.mesh.parent.remove(old.mesh);
            const idx = ramps.indexOf(old.ramp);
            if (idx >= 0) ramps.splice(idx, 1);
        }
    }

    spawnBurstParticles(rx, gy + 1.0, rz, 0xfacc15, 18, 1.6);
}

function tryToggleTowWreckerWinch(s: THREE.Scene): boolean {
    if (_towedTarget) {
        releaseTowTarget(false);
        return true;
    }

    ensureTowCableMeshes(s);

    // Find closest NPC vehicle or Trash Can within 28m
    let bestTarget: TowableTarget | null = null;
    let bestDist = 28.0;

    for (let i = 0; i < vehicleNPCs.length; i++) {
        const v = vehicleNPCs[i] as unknown as { x?: number; z?: number; heading?: number; root?: THREE.Object3D; name?: string; exploded?: boolean };
        if (v.exploded || typeof v.x !== 'number' || typeof v.z !== 'number') continue;
        const d = Math.hypot(v.x - player.pos.x, v.z - player.pos.z);
        if (d < bestDist) {
            bestDist = d;
            bestTarget = { kind: 'VEHICLE', label: v.name || 'Griffin Rock Vehicle', ref: v };
        }
    }

    for (let i = 0; i < activeTrashCans.length; i++) {
        const tc = activeTrashCans[i] as unknown as { x: number; z: number; mesh?: THREE.Object3D; collected?: boolean };
        if (tc.collected) continue;
        const d = Math.hypot(tc.x - player.pos.x, tc.z - player.pos.z);
        if (d < bestDist) {
            bestDist = d;
            bestTarget = { kind: 'TRASH_CAN', label: 'Street Trash Bin', ref: tc };
        }
    }

    if (!bestTarget) return false;

    _towedTarget = bestTarget;
    sfx.playStuntChime();
    spawnSparkleGlints(player.pos.x, player.pos.y + 1.6, player.pos.z, 14);
    showToast('TOW WINCH LATCHED!', `Hauling ${bestTarget.label} — tap action again to release!`);
    return true;
}

export function toggleTowWinchForBot(_botName: string, _accentHex: number): boolean {
    const s = getActiveScene();
    if (!s || worldState.activeArea !== 'SURFACE') return false;
    return tryToggleTowWreckerWinch(s);
}

/**
 * Dispatches the unique real-world interactive action for any of the 6 Custom Garage Vehicle Modes!
 */
export function triggerCustomVehicleAction(cfg: CustomBotConfig, botName: string): void {
    const s = getActiveScene();
    const vSpec = CUSTOM_VEHICLE_SPECS[cfg.vehicleType];
    const primHex = parseInt(cfg.primaryColor.slice(1), 16) || 0x38bdf8;
    const secHex = parseInt(cfg.secondaryColor.slice(1), 16) || 0xfacc15;

    player.scoopTimer = 0.85;
    player.smashTimer = 0.48;

    switch (cfg.vehicleType) {
        case 'TWIN_PROP_PLANE': {
            // Real-world Seaplane Aerial Water-Bomber Drop!
            const dropX = player.pos.x + Math.sin(player.heading) * 4.0;
            const dropZ = player.pos.z + Math.cos(player.heading) * 4.0;
            const dropY = Math.max(player.pos.y - 0.8, 1.5);
            const dropOrigin = new THREE.Vector3(dropX, dropY, dropZ);
            spawnWaterCannonStream(null, dropOrigin, player.heading);
            spawnBurstParticles(dropX, Math.max(0.4, getSurfaceHeight(dropX, dropZ) + 0.8), dropZ, 0x38bdf8, 28, 2.2);
            spawnSparkleGlints(dropX, dropY, dropZ, 18);
            player.boostTimer = 2.0;
            player.speed = Math.max(player.speed + 16, vSpec.boostSpeed * 0.88);
            _seaplaneWaterTank = Math.max(0, _seaplaneWaterTank - 25);
            sfx.playWarpWhoosh();
            sfx.playStuntChime();
            showToast('AERIAL WATER-BOMBER DROP!', `${botName} doused the zone from the sky! Skim water to refill.`);
            break;
        }
        case 'CEMENT_MIXER': {
            // Pour a persistent 3D Concrete Slab behind the Rotary Mixer!
            if (s && worldState.activeArea === 'SURFACE') {
                spawnConcreteSlabBehindPlayer(s);
            }
            sfx.playSmash();
            sfx.playStuntChime();
            showToast('CONCRETE SLAB POURED!', `${botName} poured a fresh reinforced concrete pad!`);
            break;
        }
        case 'EXCAVATOR': {
            // Dig a persistent 3D Trench Crater & Earth Berm + shatter nearby rocks/debris!
            if (s && worldState.activeArea === 'SURFACE') {
                spawnExcavatorTrenchAhead(s);
                checkBoulderScoopAttack(player.pos.x, player.pos.y, player.pos.z, player.heading, 9.5);
            }
            sfx.playSmash();
            sfx.playRockBreak();
            showToast('TRENCH EXCAVATED!', `${botName} dug a heavy excavation trench & cleared debris!`);
            break;
        }
        case 'TOW_WRECKER': {
            // Latch/release real 3D steel tow cable onto nearest NPC vehicle or trash bin!
            if (s && worldState.activeArea === 'SURFACE' && tryToggleTowWreckerWinch(s)) {
                // Handled by winch latch/release
            } else {
                player.boostTimer = 2.0;
                player.speed = Math.max(player.speed + 16, vSpec.boostSpeed * 0.82);
                sfx.playStuntChime();
                spawnBurstParticles(player.pos.x, player.pos.y + 1.5, player.pos.z, secHex, 18, 1.5);
                showToast('TOW WINCH READY!', `Drive within 26m of any vehicle or bin to hook & tow!`);
            }
            break;
        }
        case 'SNOWPLOW': {
            // Blast twin directional snow plumes & lay a persistent plowed road strip!
            if (s && worldState.activeArea === 'SURFACE') {
                spawnSnowplowClearedStrip(s);
                checkBoulderScoopAttack(player.pos.x, player.pos.y, player.pos.z, player.heading, 8.8);
            }
            player.boostTimer = 2.1;
            player.speed = Math.max(player.speed + 18, vSpec.boostSpeed * 0.86);
            sfx.playSmash();
            sfx.playStuntChime();
            showToast('V-PLOW LANE CLEARED!', `${botName} plowed a clear path through snow & debris!`);
            break;
        }
        case 'DUNE_BUGGY': {
            // Deploy a real driveable 3D Stunt Ramp + Rally Nitro Burst!
            if (s && worldState.activeArea === 'SURFACE') {
                spawnPortableDuneBuggyRamp(s, primHex);
            }
            player.boostTimer = 2.5;
            player.speed = Math.max(player.speed + 24, vSpec.boostSpeed * 0.92);
            sfx.playWarpWhoosh();
            sfx.playStuntChime();
            spawnBurstParticles(player.pos.x - Math.sin(player.heading) * 3.0, player.pos.y + 0.8, player.pos.z - Math.cos(player.heading) * 3.0, secHex, 22, 1.9);
            showToast('STUNT RAMP DEPLOYED!', `${botName} dropped a portable jump ramp & hit Rally Nitro!`);
            break;
        }
    }

    // All custom vehicle actions also clear nearby emergency hazard nodes!
    const clearRadius = cfg.vehicleType === 'TWIN_PROP_PLANE' ? 28.0 : 24.0;
    beacons.forEach(beacon => {
        beacon.nodes.forEach(n => {
            if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < clearRadius) {
                clearHazardNode(beacon, n, cfg.vehicleType === 'TWIN_PROP_PLANE' ? 'WATER' : 'HEAVY');
            }
        });
    });
}

export function updateCustomVehicleActions(dt: number, now: number): void {
    if (worldState.activeArea !== 'SURFACE') {
        if (_towedTarget) releaseTowTarget(true);
        return;
    }

    // 1. Seaplane Water-Skim Pontoon Spray & Automatic Water-Bomber Tank Refill!
    if (isCustomSeaplane(player.botType) && player.mode === 'VEHICLE') {
        const overWater = isPointInWater(player.pos.x, player.pos.z);
        if (overWater && player.pos.y <= 1.25) {
            _seaplaneWaterTank = Math.min(100, _seaplaneWaterTank + dt * 35);
            if (now - _lastSeaplaneSprayTime > 120 && Math.abs(player.speed) > 4.0) {
                _lastSeaplaneSprayTime = now;
                const rightX = Math.cos(player.heading) * 1.45;
                const rightZ = -Math.sin(player.heading) * 1.45;
                spawnWaterWakeParticles(player.pos.x + rightX, -0.35, player.pos.z + rightZ, 3);
                spawnWaterWakeParticles(player.pos.x - rightX, -0.35, player.pos.z - rightZ, 3);
            }
        }
    }

    // 2. Tow Wrecker / Rollback Active 3D Cable & Smooth Hauling Physics!
    if (_towedTarget) {
        const stillWrecker = player.botType === 'ROLLBACK' || (isCustomBot(player.botType) && getCustomBotConfig(player.botType)?.vehicleType === 'TOW_WRECKER');
        if (!stillWrecker) {
            releaseTowTarget(true);
            return;
        }

        const ref = _towedTarget.ref;
        const desiredDist = 7.4;
        const targetX = player.pos.x - Math.sin(player.heading) * desiredDist;
        const targetZ = player.pos.z - Math.cos(player.heading) * desiredDist;

        const curX = typeof ref.x === 'number' ? ref.x : targetX;
        const curZ = typeof ref.z === 'number' ? ref.z : targetZ;
        const nextX = THREE.MathUtils.lerp(curX, targetX, Math.min(1, dt * 6.5));
        const nextZ = THREE.MathUtils.lerp(curZ, targetZ, Math.min(1, dt * 6.5));
        const nextY = getSurfaceHeight(nextX, nextZ);

        ref.x = nextX;
        ref.z = nextZ;
        if (typeof ref.heading === 'number') {
            ref.heading = player.heading;
        }
        const obj = ref.root || ref.mesh;
        if (obj) {
            obj.position.set(nextX, nextY + (_towedTarget.kind === 'TRASH_CAN' ? 0.1 : 0.0), nextZ);
            obj.rotation.y = player.heading;
        }

        if (_towCableMesh && _towHookMesh) {
            _tmpTowStart.set(
                player.pos.x - Math.sin(player.heading) * 2.4,
                player.pos.y + 1.85,
                player.pos.z - Math.cos(player.heading) * 2.4
            );
            _tmpTowEnd.set(nextX, nextY + 1.15, nextZ);
            const cableLen = Math.max(0.5, _tmpTowStart.distanceTo(_tmpTowEnd));
            _towCableMesh.position.copy(_tmpTowStart);
            _towCableMesh.lookAt(_tmpTowEnd);
            _towCableMesh.scale.set(1, 1, cableLen);
            _towCableMesh.visible = true;

            _towHookMesh.position.copy(_tmpTowEnd);
            _towHookMesh.visible = true;
        }
    }
}
