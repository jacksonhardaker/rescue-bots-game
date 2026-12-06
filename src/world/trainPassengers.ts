// Griffin Rock Commuter Rail Passenger System (Toreinbotto Shinkansen Station-Side Boarding & Disembarking)
// Spawns waiting commuters on all 5 aligned surface railway station platforms (plus Mainland Terminal support).
// When Toreinbotto pulls onto a station's +6.55m platform siding and stops, platform-facing Shinkansen doors
// & gap-bridge step-plates slide open, disembarking passengers step out of the doorways onto the platform,
// waiting commuters walk through the open doorways into the coaches, and seated passengers appear in the windows!
import * as THREE from 'three';
import { createHumanNPCMesh } from './npcModels.js';
import { RAIL_STATIONS, STATION_SIDING_OFFSET, type RailStationDef } from './railway.js';
import { getTerrainHeight } from './terrain.js';
import { player, botRigs, worldState } from '../state/gameState.js';
import { progression, saveProgression, syncProgressionHUD } from '../progression/progression.js';
import { sfx } from '../audio/soundFX.js';
import { showToast, triggerNPCSpeech, type SpeechTarget } from '../ui/dialogs.js';
import { spawnBurstParticles, spawnSparkleGlints } from './emergencies.js';
import { SVG_ICONS } from '../ui/icons.js';

export const MAX_TRAIN_PASSENGERS = 8;

interface StationCommuter {
    id: string;
    stationId: string;
    name: string;
    shirtColor: number;
    hairColor: number;
    state: 'WAITING' | 'BOARDING' | 'COOLDOWN';
    animTimer: number;
    respawnTimer: number;
    slotZ: number;
    localX: number;
    startX: number;
    startY: number;
    startZ: number;
    targetDoorX: number;
    targetDoorY: number;
    targetDoorZ: number;
    worldX: number;
    worldY: number;
    worldZ: number;
    phase: number;
    pendingBoarded: boolean;
    rig: ReturnType<typeof createHumanNPCMesh>;
}

interface DisembarkWalker {
    active: boolean;
    timer: number;
    duration: number;
    startX: number;
    startY: number;
    startZ: number;
    endX: number;
    endY: number;
    endZ: number;
    heading: number;
    phase: number;
    rig: ReturnType<typeof createHumanNPCMesh>;
}

export interface CarriedTrainPassenger {
    id: string;
    name: string;
    shirtColor: number;
    hairColor: number;
    originStationId: string;
    originStationName: string;
}

const COMMUTER_NAMES = [
    'Liam', 'Emma', 'Kenji', 'Hana', 'Oliver', 'Mia', 'Lucas', 'Aria',
    'Ethan', 'Zoe', 'Sora', 'Yuki', 'Leo', 'Ruby', 'Max', 'Lily'
];
const SKIN_TONES = [0xfde68a, 0xfdba74, 0xd97706, 0xfef08a, 0xfecdd3];
const COAT_COLORS = [0x2563eb, 0xdc2626, 0x16a34a, 0x9333ea, 0xf97316, 0x0ea5e9, 0xec4899, 0xeab308];
const HAIR_COLORS = [0x1e293b, 0x78350f, 0xb45309, 0x451a03, 0x0f172a];

const COMPASS_DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

const _stationCommuters: StationCommuter[] = [];
const _disembarkWalkers: DisembarkWalker[] = [];
const _carriedPassengers: CarriedTrainPassenger[] = [];

let _dwellStationId: string | null = null;
let _dwellTimer = 0;
let _stationExchangeCooldown = 0;

let _activeDoorSide: 'LEFT' | 'RIGHT' = 'RIGHT';
let _doorOpenAmount = 0;
let _doorStayOpenTimer = 0;

let _trainHudEl: HTMLElement | null = null;
let _trainHudIconEl: HTMLElement | null = null;
let _trainHudCountEl: HTMLElement | null = null;
let _trainHudSubEl: HTMLElement | null = null;
let _trainHudNavEl: HTMLElement | null = null;
let _trainHudBound = false;

const _tmpCarWorldPos = new THREE.Vector3();
const _tmpCarQuat = new THREE.Quaternion();
const _tmpDoorOffset = new THREE.Vector3();

export function getCarriedTrainPassengerCount(): number {
    return _carriedPassengers.length;
}

function stationLocalToWorld(st: RailStationDef, lx: number, lz: number): { x: number; y: number; z: number } {
    const rightX = Math.cos(st.heading);
    const rightZ = -Math.sin(st.heading);
    const fwdX = Math.sin(st.heading);
    const fwdZ = Math.cos(st.heading);
    return {
        x: st.x + rightX * lx + fwdX * lz,
        y: st.platformDeckY,
        z: st.z + rightZ * lx + fwdZ * lz
    };
}

function syncTrainWindowSeats() {
    const rig = botRigs?.TOREINBOTTO;
    if (!rig?.trainWindowSeats) return;
    const showInTrain = player.botType === 'TOREINBOTTO' && player.mode === 'VEHICLE';
    for (let i = 0; i < rig.trainWindowSeats.length; i++) {
        const seat = rig.trainWindowSeats[i];
        const p = _carriedPassengers[i];
        if (p && showInTrain) {
            seat.group.visible = true;
            seat.torsoMat.color.setHex(p.shirtColor);
            seat.hairMat.color.setHex(p.hairColor);
        } else {
            seat.group.visible = false;
        }
    }
}

function animateShinkansenDoors(dt: number) {
    const rig = botRigs?.TOREINBOTTO;
    if (!rig?.trainDoorSets) return;

    if (_doorStayOpenTimer > 0) {
        _doorStayOpenTimer = Math.max(0, _doorStayOpenTimer - dt);
    }
    const inTrainMode = player.botType === 'TOREINBOTTO' && player.mode === 'VEHICLE' && Boolean(player.onRailwayTrack);
    const targetOpen = (_doorStayOpenTimer > 0 && inTrainMode) ? 1.0 : 0.0;
    const prevOpen = _doorOpenAmount;
    _doorOpenAmount = THREE.MathUtils.lerp(_doorOpenAmount, targetOpen, Math.min(1, dt * 7.5));
    if (Math.abs(_doorOpenAmount - targetOpen) < 0.01) _doorOpenAmount = targetOpen;

    if (prevOpen > 0.25 && targetOpen === 0 && _doorOpenAmount <= 0.25) {
        sfx.playWaypointTap();
    }

    for (let i = 0; i < rig.trainDoorSets.length; i++) {
        const ds = rig.trainDoorSets[i];
        const openAmt = ds.side === _activeDoorSide ? _doorOpenAmount : 0.0;
        const sNum = ds.side === 'RIGHT' ? 1 : -1;
        const slideZ = openAmt * 0.66;
        const popOutX = sNum * (1.77 + Math.min(1, openAmt * 3.0) * 0.06);

        ds.doorLeafFwd.position.x = popOutX;
        ds.doorLeafAft.position.x = popOutX;
        ds.doorLeafFwd.position.z = ds.baseFwdZ + slideZ;
        ds.doorLeafAft.position.z = ds.baseAftZ - slideZ;

        // Extend the yellow-and-cyan gap-bridge step plate across to the platform curb!
        ds.stepPlate.position.x = THREE.MathUtils.lerp(ds.baseStepX, sNum * 2.02, openAmt);
        ds.stepPlate.visible = openAmt > 0.04;
    }
}

/**
 * Computes the 3 world-space coach doorway positions (Lead Car, Middle Coach, Tail Coach)
 * facing the station platform so commuters walk directly into/out of the open Shinkansen doors!
 */
function getOpenCoachDoorWorldPositions(st: RailStationDef, doorSide: 'LEFT' | 'RIGHT'): Array<{ x: number; y: number; z: number }> {
    const rig = botRigs?.TOREINBOTTO;
    const sNum = doorSide === 'RIGHT' ? 1 : -1;
    const out: Array<{ x: number; y: number; z: number }> = [];

    if (rig?.toreinbottoTrainShell) {
        rig.toreinbottoTrainShell.updateMatrixWorld(true);

        // 1. Lead Car doorway (local z = -2.15)
        rig.toreinbottoTrainShell.getWorldPosition(_tmpCarWorldPos);
        rig.toreinbottoTrainShell.getWorldQuaternion(_tmpCarQuat);
        _tmpDoorOffset.set(sNum * 1.35, 0.92, -2.15).applyQuaternion(_tmpCarQuat);
        out.push({
            x: _tmpCarWorldPos.x + _tmpDoorOffset.x,
            y: st.platformDeckY,
            z: _tmpCarWorldPos.z + _tmpDoorOffset.z
        });

        // 2 & 3. Trailing Coach 1 (z = -0.45) & Tail Coach 2 (z = +0.75)
        if (rig.toreinbottoTrainCars) {
            rig.toreinbottoTrainCars.forEach((tc, idx) => {
                tc.group.getWorldPosition(_tmpCarWorldPos);
                tc.group.getWorldQuaternion(_tmpCarQuat);
                _tmpDoorOffset.set(sNum * 1.35, 0.92, idx === 0 ? -0.45 : 0.75).applyQuaternion(_tmpCarQuat);
                out.push({
                    x: _tmpCarWorldPos.x + _tmpDoorOffset.x,
                    y: st.platformDeckY,
                    z: _tmpCarWorldPos.z + _tmpDoorOffset.z
                });
            });
        }
    }

    if (out.length === 0) {
        [-8, 0, 8].forEach(sz => {
            out.push(stationLocalToWorld(st, STATION_SIDING_OFFSET + 0.35, sz));
        });
    }
    return out;
}

export function initTrainPassengers(scene?: THREE.Scene | null) {
    const s = scene || (typeof window !== 'undefined' ? window.scene : null);
    if (!s) return;

    _stationCommuters.forEach(c => s.remove(c.rig.root));
    _stationCommuters.length = 0;
    _disembarkWalkers.forEach(w => s.remove(w.rig.root));
    _disembarkWalkers.length = 0;

    const slotOffsets = [-10.5, 0.0, 10.5];

    RAIL_STATIONS.forEach((st, stIdx) => {
        slotOffsets.forEach((slotZ, cIdx) => {
            const seed = stIdx * 3 + cIdx;
            const shirtColor = COAT_COLORS[(seed * 3) % COAT_COLORS.length];
            const hairColor = HAIR_COLORS[(seed * 5) % HAIR_COLORS.length];
            const rig = createHumanNPCMesh({
                skinColor: SKIN_TONES[seed % SKIN_TONES.length],
                shirtColor,
                pantsColor: 0x1e293b,
                hairColor,
                indicatorColor: 0x38bdf8,
                hasVisorHat: seed % 3 === 0
            });
            rig.root.scale.setScalar(0.95);

            const localX = 11.2 + (cIdx % 2) * 0.65;
            const wp = stationLocalToWorld(st, localX, slotZ);
            rig.root.position.set(wp.x, wp.y, wp.z);
            rig.root.rotation.y = st.heading - Math.PI / 2;
            s.add(rig.root);

            _stationCommuters.push({
                id: `${st.id}_p${cIdx}`,
                stationId: st.id,
                name: COMMUTER_NAMES[seed % COMMUTER_NAMES.length],
                shirtColor,
                hairColor,
                state: 'WAITING',
                animTimer: 0,
                respawnTimer: 0,
                slotZ,
                localX,
                startX: wp.x,
                startY: wp.y,
                startZ: wp.z,
                targetDoorX: wp.x,
                targetDoorY: wp.y,
                targetDoorZ: wp.z,
                worldX: wp.x,
                worldY: wp.y,
                worldZ: wp.z,
                phase: seed * 1.15,
                pendingBoarded: false,
                rig
            });
        });
    });

    // Pool of 6 reusable disembarking passenger walkers so passengers ALWAYS visibly step out of the coach doors!
    for (let d = 0; d < 6; d++) {
        const wRig = createHumanNPCMesh({
            skinColor: SKIN_TONES[d % SKIN_TONES.length],
            shirtColor: COAT_COLORS[d % COAT_COLORS.length],
            pantsColor: 0x1e293b,
            hairColor: HAIR_COLORS[d % HAIR_COLORS.length]
        });
        wRig.radioGem.visible = false;
        wRig.root.scale.setScalar(0.95);
        wRig.root.visible = false;
        s.add(wRig.root);
        _disembarkWalkers.push({
            active: false,
            timer: 0,
            duration: 1.75,
            startX: 0,
            startY: 0,
            startZ: 0,
            endX: 0,
            endY: 0,
            endZ: 0,
            heading: 0,
            phase: d * 1.1,
            rig: wRig
        });
    }
}

function getNearestStoppedStation(): RailStationDef | null {
    if (player.botType !== 'TOREINBOTTO' || player.mode !== 'VEHICLE' || !player.onRailwayTrack) return null;
    if (Math.abs(player.speed) > 2.2) return null;
    // Require Toreinbotto to have pulled onto the platform-side siding (> 80% blended) so doors line up right at the curb!
    if ((player.stationSidingBlend || 0) < 0.80) return null;

    let best: RailStationDef | null = null;
    let bestDist = 30.0;

    const rig = botRigs?.TOREINBOTTO;
    for (let i = 0; i < RAIL_STATIONS.length; i++) {
        const st = RAIL_STATIONS[i];
        let d = Math.hypot(player.pos.x - st.platformWorldX, player.pos.z - st.platformWorldZ);
        if (rig?.toreinbottoTrainCars) {
            for (let ci = 0; ci < rig.toreinbottoTrainCars.length; ci++) {
                rig.toreinbottoTrainCars[ci].group.getWorldPosition(_tmpCarWorldPos);
                const cd = Math.hypot(_tmpCarWorldPos.x - st.platformWorldX, _tmpCarWorldPos.z - st.platformWorldZ);
                if (cd < d) d = cd;
            }
        }
        if (d < bestDist) {
            bestDist = d;
            best = st;
        }
    }
    return best;
}

function getNextDestinationStation(): { st: RailStationDef; dist: number } | null {
    if (RAIL_STATIONS.length === 0) return null;
    const forbiddenOrigin = _carriedPassengers.length > 0 ? _carriedPassengers[0].originStationId : '';
    let best: RailStationDef | null = null;
    let bestDist = Infinity;

    for (let i = 0; i < RAIL_STATIONS.length; i++) {
        const st = RAIL_STATIONS[i];
        if (forbiddenOrigin && st.id === forbiddenOrigin) continue;
        if (_carriedPassengers.length === 0) {
            const hasWaiting = _stationCommuters.some(c => c.stationId === st.id && c.state === 'WAITING');
            if (!hasWaiting) continue;
        }
        const d = Math.hypot(st.x - player.pos.x, st.z - player.pos.z);
        if (d < bestDist) {
            bestDist = d;
            best = st;
        }
    }
    if (!best) {
        best = RAIL_STATIONS[0];
        bestDist = Math.hypot(best.x - player.pos.x, best.z - player.pos.z);
    }
    return { st: best, dist: bestDist };
}

function syncTrainPassengerHUD() {
    if (!_trainHudEl) _trainHudEl = document.getElementById('train-passenger-hud');
    if (!_trainHudEl) return;

    if (!_trainHudBound) {
        _trainHudBound = true;
        _trainHudEl.addEventListener('click', (e) => {
            e.stopPropagation();
            const next = getNextDestinationStation();
            if (!next) return;
            const wy = getTerrainHeight(next.st.x, next.st.z) + 0.6;
            player.waypoint.set(next.st.x, wy, next.st.z);
            player.hasWaypoint = true;
            if (window.waypointGroup) {
                window.waypointGroup.position.set(next.st.x, wy, next.st.z);
                window.waypointGroup.visible = true;
            }
            sfx.playWaypointTap();
            showToast("STATION WAYPOINT SET", `Guided target set to ${next.st.name}!`);
        });
    }

    const inTrainMode = player.botType === 'TOREINBOTTO' && player.mode === 'VEHICLE';
    const shouldShow = worldState.activeArea === 'SURFACE' && player.botType === 'TOREINBOTTO' && (_carriedPassengers.length > 0 || inTrainMode);

    if (!shouldShow) {
        _trainHudEl.classList.add('hidden');
        return;
    }
    _trainHudEl.classList.remove('hidden');

    if (!_trainHudIconEl) _trainHudIconEl = document.getElementById('train-hud-icon');
    if (!_trainHudCountEl) _trainHudCountEl = document.getElementById('train-hud-count');
    if (!_trainHudSubEl) _trainHudSubEl = document.getElementById('train-hud-sub');
    if (!_trainHudNavEl) _trainHudNavEl = document.getElementById('train-hud-nav');

    if (_trainHudIconEl && !_trainHudIconEl.innerHTML) {
        _trainHudIconEl.innerHTML = SVG_ICONS.TRAIN_PASSENGER || '';
    }
    if (_trainHudCountEl) {
        _trainHudCountEl.textContent = `SHINKANSEN ONBOARD: ${_carriedPassengers.length}/${MAX_TRAIN_PASSENGERS}`;
    }

    const next = getNextDestinationStation();
    if (_trainHudSubEl) {
        if (_doorStayOpenTimer > 0) {
            _trainHudSubEl.textContent = `Doors Open — Passengers stepping aboard!`;
        } else {
            _trainHudSubEl.textContent = _carriedPassengers.length > 0
                ? `Stop at another station siding to disembark!`
                : `Pull alongside any station platform to board commuters!`;
        }
    }
    if (_trainHudNavEl && next) {
        const dx = next.st.x - player.pos.x;
        const dz = next.st.z - player.pos.z;
        const ang = Math.atan2(dx, -dz);
        const dirIdx = ((Math.round((ang * 8) / (Math.PI * 2)) % 8) + 8) % 8;
        const shortName = next.st.name.replace('Griffin ', '').replace(' Station', '').toUpperCase();
        _trainHudNavEl.textContent = `${shortName} • ${Math.round(next.dist)}m ${COMPASS_DIRS[dirIdx]}`;
    }
}

export function handleMainlandTerminalPassengerExchange() {
    let disembarked = 0;
    for (let i = _carriedPassengers.length - 1; i >= 0; i--) {
        if (_carriedPassengers[i].originStationId !== 'mainland_terminal') {
            _carriedPassengers.splice(i, 1);
            disembarked++;
        }
    }

    let boarded = 0;
    const room = Math.min(4, MAX_TRAIN_PASSENGERS - _carriedPassengers.length);
    for (let b = 0; b < room; b++) {
        _carriedPassengers.push({
            id: `mainland_${Date.now()}_${b}`,
            name: COMMUTER_NAMES[(b + 4) % COMMUTER_NAMES.length],
            shirtColor: COAT_COLORS[(b + 2) % COAT_COLORS.length],
            hairColor: HAIR_COLORS[(b + 1) % HAIR_COLORS.length],
            originStationId: 'mainland_terminal',
            originStationName: 'Mainland Terminal'
        });
        boarded++;
    }
    syncTrainWindowSeats();

    if (disembarked > 0) {
        const cubes = disembarked * 2;
        const pts = disembarked * 7 + cubes * 2;
        progression.totalEnergonCubes = (Number(progression.totalEnergonCubes) || 0) + cubes;
        progression.totalPassengersDelivered = (Number(progression.totalPassengersDelivered) || 0) + disembarked;
        progression.totalCitizensRescued = (Number(progression.totalCitizensRescued) || 0) + disembarked;
        saveProgression();
        syncProgressionHUD();
        showToast(
            "MAINLAND EXPRESS DISEMBARK!",
            `${disembarked} Passenger${disembarked > 1 ? 's' : ''} arrived (+${pts} Hero Pts • +${cubes} Energon) • ${boarded} boarded for Griffin Rock!`
        );
    } else if (boarded > 0) {
        showToast(
            "MAINLAND COMMUTERS BOARDED!",
            `${boarded} Mainland passenger${boarded > 1 ? 's' : ''} boarded for Griffin Rock stations!`
        );
    }
}

export function updateTrainPassengers(dt: number, now: number) {
    if (worldState.activeArea !== 'SURFACE') {
        if (_trainHudEl) _trainHudEl.classList.add('hidden');
        return;
    }

    const nowSec = now * 0.001;
    if (_stationExchangeCooldown > 0) _stationExchangeCooldown = Math.max(0, _stationExchangeCooldown - dt);

    animateShinkansenDoors(dt);
    syncTrainWindowSeats();

    // 1. Animate Disembarking Walkers stepping directly out of Toreinbotto's open coach doorways onto the platform!
    for (let w = 0; w < _disembarkWalkers.length; w++) {
        const dw = _disembarkWalkers[w];
        if (!dw.active) continue;
        dw.timer += dt;
        const t = Math.min(1, dw.timer / dw.duration);
        const smoothT = t * (2 - t);
        const wx = THREE.MathUtils.lerp(dw.startX, dw.endX, smoothT);
        const wy = THREE.MathUtils.lerp(dw.startY, dw.endY, smoothT);
        const wz = THREE.MathUtils.lerp(dw.startZ, dw.endZ, smoothT);
        dw.rig.root.position.set(wx, wy, wz);
        dw.rig.root.rotation.y = dw.heading;

        const stride = Math.sin(nowSec * 15.0 + dw.phase) * 0.62;
        dw.rig.leftLegPivot.rotation.x = stride;
        dw.rig.rightLegPivot.rotation.x = -stride;
        dw.rig.leftArmPivot.rotation.x = -stride * 0.6;
        dw.rig.rightArmPivot.rotation.x = -Math.PI * 0.76;
        dw.rig.rightArmPivot.rotation.z = Math.sin(nowSec * 10.0 + dw.phase) * 0.32;

        if (t >= 1) {
            dw.active = false;
            dw.rig.root.visible = false;
        }
    }

    // 2. Animate Station Commuters (Waiting Wave -> Door-Threshold Boarding Walk into Coach -> Window Seat!)
    for (let i = 0; i < _stationCommuters.length; i++) {
        const c = _stationCommuters[i];
        const st = RAIL_STATIONS.find(s => s.id === c.stationId);
        if (!st) continue;

        const distToPlayer = Math.hypot(player.pos.x - c.worldX, player.pos.z - c.worldZ);

        if (c.state === 'WAITING') {
            c.rig.root.visible = distToPlayer < 260;
            if (c.rig.root.visible) {
                const isToreinNear = player.botType === 'TOREINBOTTO' && distToPlayer < 68;
                if (isToreinNear) {
                    c.rig.rightArmPivot.rotation.x = -Math.PI * 0.78;
                    c.rig.rightArmPivot.rotation.z = Math.sin(nowSec * 9.0 + c.phase) * 0.36 - 0.2;
                } else {
                    c.rig.rightArmPivot.rotation.x = Math.sin(nowSec * 2.0 + c.phase) * 0.1;
                    c.rig.rightArmPivot.rotation.z = 0;
                }
                c.rig.leftArmPivot.rotation.x = 0;
                c.rig.leftLegPivot.rotation.x = 0;
                c.rig.rightLegPivot.rotation.x = 0;
                c.rig.radioGem.visible = true;
                c.rig.radioGem.rotation.y += dt * 3.0;
                c.rig.radioGem.position.y = 4.85 + Math.sin(nowSec * 4.0 + c.phase) * 0.22;
            }
        } else if (c.state === 'BOARDING') {
            c.animTimer += dt;
            // Brief 0.22s pause while pocket doors slide apart, then brisk 1.45s walk across the step-plate right through the open coach doorway!
            const walkT = Math.max(0, Math.min(1, (c.animTimer - 0.22) / 1.45));
            const wx = THREE.MathUtils.lerp(c.startX, c.targetDoorX, walkT);
            const wy = THREE.MathUtils.lerp(c.startY, c.targetDoorY, walkT);
            const wz = THREE.MathUtils.lerp(c.startZ, c.targetDoorZ, walkT);

            c.rig.root.visible = true;
            c.rig.root.position.set(wx, wy, wz);
            c.rig.root.rotation.y = Math.atan2(c.targetDoorX - c.startX, c.targetDoorZ - c.startZ);
            // Keep full commuter size until stepping inside the vestibule (walkT > 0.82), then tuck inside cleanly!
            const doorTuckScale = walkT > 0.82 ? THREE.MathUtils.lerp(0.95, 0.35, (walkT - 0.82) / 0.18) : 0.95;
            c.rig.root.scale.setScalar(doorTuckScale);

            const stride = walkT > 0 ? Math.sin(nowSec * 16 + c.phase) * 0.68 : 0;
            c.rig.leftLegPivot.rotation.x = stride;
            c.rig.rightLegPivot.rotation.x = -stride;
            c.rig.leftArmPivot.rotation.x = -stride * 0.7;
            c.rig.rightArmPivot.rotation.x = stride * 0.7;
            c.rig.radioGem.visible = false;

            if (walkT >= 1) {
                if (c.pendingBoarded && _carriedPassengers.length < MAX_TRAIN_PASSENGERS) {
                    _carriedPassengers.push({
                        id: c.id,
                        name: c.name,
                        shirtColor: c.shirtColor,
                        hairColor: c.hairColor,
                        originStationId: st.id,
                        originStationName: st.name
                    });
                    syncTrainWindowSeats();
                    sfx.playSpeechPop();
                }
                c.pendingBoarded = false;
                c.state = 'COOLDOWN';
                c.respawnTimer = 38.0;
                c.rig.root.visible = false;
                c.rig.root.scale.setScalar(0.95);
            }
        } else if (c.state === 'COOLDOWN') {
            c.respawnTimer -= dt;
            if (c.respawnTimer <= 0) {
                c.state = 'WAITING';
                c.animTimer = 0;
                const wp = stationLocalToWorld(st, c.localX, c.slotZ);
                c.worldX = wp.x;
                c.worldY = wp.y;
                c.worldZ = wp.z;
                c.rig.root.position.set(wp.x, wp.y, wp.z);
                c.rig.root.rotation.y = st.heading - Math.PI / 2;
                c.rig.root.scale.setScalar(0.95);
                c.rig.root.visible = true;
                c.rig.radioGem.visible = true;
            }
        }
    }

    // 3. Check Toreinbotto Station Stop on Siding for Door Opening, Disembarking & Boarding!
    const stoppedStation = getNearestStoppedStation();
    if (stoppedStation && _stationExchangeCooldown <= 0) {
        if (_dwellStationId === stoppedStation.id) {
            _dwellTimer += dt;
        } else {
            _dwellStationId = stoppedStation.id;
            _dwellTimer = dt;
        }

        if (_dwellTimer >= 0.30) {
            _dwellTimer = 0;
            _stationExchangeCooldown = 4.2;

            // Determine which side of Toreinbotto faces the platform (+X right vs -X left)
            const trainRightX = Math.cos(player.heading);
            const trainRightZ = -Math.sin(player.heading);
            const sideDot = trainRightX * stoppedStation.platDirX + trainRightZ * stoppedStation.platDirZ;
            _activeDoorSide = sideDot >= 0 ? 'RIGHT' : 'LEFT';

            const doorWorldPts = getOpenCoachDoorWorldPositions(stoppedStation, _activeDoorSide);

            // Step A: Disembark any onboard passengers from OTHER stations right out of the open coach doors!
            const disembarkedList: CarriedTrainPassenger[] = [];
            for (let i = _carriedPassengers.length - 1; i >= 0; i--) {
                if (_carriedPassengers[i].originStationId !== stoppedStation.id) {
                    disembarkedList.push(_carriedPassengers[i]);
                    _carriedPassengers.splice(i, 1);
                }
            }
            const disembarkedCount = disembarkedList.length;

            if (disembarkedCount > 0) {
                syncTrainWindowSeats();
                for (let di = 0; di < disembarkedList.length; di++) {
                    const walker = _disembarkWalkers.find(w => !w.active);
                    if (!walker) break;
                    const doorPt = doorWorldPts[di % doorWorldPts.length];
                    const endSlotZ = (di - 1) * 8.5;
                    const platEnd = stationLocalToWorld(stoppedStation, 14.2, endSlotZ);
                    walker.active = true;
                    walker.timer = -0.18 * di;
                    walker.duration = 1.65;
                    walker.startX = doorPt.x;
                    walker.startY = doorPt.y;
                    walker.startZ = doorPt.z;
                    walker.endX = platEnd.x;
                    walker.endY = platEnd.y;
                    walker.endZ = platEnd.z;
                    walker.heading = Math.atan2(platEnd.x - doorPt.x, platEnd.z - doorPt.z);
                    walker.rig.root.position.set(doorPt.x, doorPt.y, doorPt.z);
                    walker.rig.root.visible = true;
                }

                const cubes = disembarkedCount;
                const pts = disembarkedCount * 9;
                progression.totalEnergonCubes = (Number(progression.totalEnergonCubes) || 0) + cubes;
                progression.totalPassengersDelivered = (Number(progression.totalPassengersDelivered) || 0) + disembarkedCount;
                progression.totalCitizensRescued = (Number(progression.totalCitizensRescued) || 0) + disembarkedCount;
                saveProgression();
                syncProgressionHUD();

                sfx.playCrossingBell();
                sfx.playRankUp();
                spawnBurstParticles(stoppedStation.platformWorldX, stoppedStation.platformDeckY + 2.2, stoppedStation.platformWorldZ, 0x38bdf8, 20, 1.6);
                spawnSparkleGlints(stoppedStation.platformWorldX, stoppedStation.platformDeckY + 2.0, stoppedStation.platformWorldZ, 18);

                triggerNPCSpeech(
                    disembarkedList[0].name,
                    `${stoppedStation.name} Passenger`,
                    `Smooth bullet-train ride to ${stoppedStation.name}! Thank you, Toreinbotto!`,
                    { x: stoppedStation.platformWorldX, y: stoppedStation.platformDeckY, z: stoppedStation.platformWorldZ } as unknown as SpeechTarget,
                    false
                );
            }

            // Step B: Walk waiting commuters across the gap-bridge step-plate directly through the open coach doors!
            let boardingStarted = 0;
            const currentPlannedTotal = () => _carriedPassengers.length + _stationCommuters.filter(sc => sc.pendingBoarded).length;
            for (let k = 0; k < _stationCommuters.length; k++) {
                if (currentPlannedTotal() >= MAX_TRAIN_PASSENGERS) break;
                const sc = _stationCommuters[k];
                if (sc.stationId === stoppedStation.id && sc.state === 'WAITING') {
                    // Pick the closest open Shinkansen coach doorway to this commuter!
                    let bestDoor = doorWorldPts[0];
                    let bestDoorDist = Infinity;
                    for (let di = 0; di < doorWorldPts.length; di++) {
                        const dd = Math.hypot(doorWorldPts[di].x - sc.worldX, doorWorldPts[di].z - sc.worldZ);
                        if (dd < bestDoorDist) {
                            bestDoorDist = dd;
                            bestDoor = doorWorldPts[di];
                        }
                    }

                    sc.state = 'BOARDING';
                    sc.animTimer = -0.15 * boardingStarted; // Staggered step-aboard queue!
                    sc.startX = sc.worldX;
                    sc.startY = sc.worldY;
                    sc.startZ = sc.worldZ;
                    sc.targetDoorX = bestDoor.x;
                    sc.targetDoorY = bestDoor.y;
                    sc.targetDoorZ = bestDoor.z;
                    sc.pendingBoarded = true;
                    boardingStarted++;
                }
            }

            if (disembarkedCount > 0 || boardingStarted > 0) {
                _doorStayOpenTimer = 2.25;
                player.trainBoardingHoldTimer = 2.15;
                sfx.playStuntChime();
                spawnSparkleGlints(stoppedStation.platformWorldX, stoppedStation.platformDeckY + 2.0, stoppedStation.platformWorldZ, 12);
            }

            if (disembarkedCount > 0 && boardingStarted > 0) {
                showToast(
                    `${stoppedStation.name.toUpperCase()}`,
                    `${disembarkedCount} Disembarked (+${disembarkedCount * 9} Pts) • ${boardingStarted} Boarding Coach Doors!`
                );
            } else if (disembarkedCount > 0) {
                showToast(
                    `${stoppedStation.name.toUpperCase()} — ARRIVAL`,
                    `${disembarkedCount} Passenger${disembarkedCount > 1 ? 's' : ''} Stepped Ashore! +${disembarkedCount * 9} Hero Pts • +${disembarkedCount} Energon!`
                );
            } else if (boardingStarted > 0) {
                showToast(
                    `DOORS OPEN AT ${stoppedStation.name.toUpperCase()}!`,
                    `${boardingStarted} Passenger${boardingStarted > 1 ? 's' : ''} stepping aboard Toreinbotto!`
                );
                triggerNPCSpeech(
                    "TOREINBOTTO",
                    "Shinkansen Express",
                    `Mind the gap! Doors open on the platform side — welcome aboard at ${stoppedStation.name}!`,
                    player as unknown as SpeechTarget,
                    false
                );
            }
        }
    } else if (!stoppedStation) {
        _dwellStationId = null;
        _dwellTimer = 0;
    }

    syncTrainPassengerHUD();
}
