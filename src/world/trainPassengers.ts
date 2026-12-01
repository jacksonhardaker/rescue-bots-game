// Griffin Rock Commuter Rail Passenger System (Toreinbotto Shinkansen Boarding & Disembarking)
// Spawns waiting commuters on all 5 aligned surface railway station platforms (plus Mainland Terminal support).
// When Toreinbotto comes to a stop beside a station in Train Mode, onboard passengers from other stations disembark
// and waiting commuters at that station walk aboard!
import * as THREE from 'three';
import { createHumanNPCMesh } from './npcModels.js';
import { RAIL_STATIONS, type RailStationDef } from './railway.js';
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
    state: 'WAITING' | 'BOARDING' | 'ONBOARD' | 'DISEMBARKING' | 'COOLDOWN';
    animTimer: number;
    respawnTimer: number;
    slotZ: number; // -8, 0, +8 along platform
    localX: number; // 11.4 waiting -> 8.9 trackside edge
    worldX: number;
    worldY: number;
    worldZ: number;
    phase: number;
    rig: ReturnType<typeof createHumanNPCMesh>;
}

export interface CarriedTrainPassenger {
    id: string;
    name: string;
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
const _carriedPassengers: CarriedTrainPassenger[] = [];

let _dwellStationId: string | null = null;
let _dwellTimer = 0;
let _stationExchangeCooldown = 0;

let _trainHudEl: HTMLElement | null = null;
let _trainHudIconEl: HTMLElement | null = null;
let _trainHudCountEl: HTMLElement | null = null;
let _trainHudSubEl: HTMLElement | null = null;
let _trainHudNavEl: HTMLElement | null = null;
let _trainHudBound = false;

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

export function initTrainPassengers(scene?: THREE.Scene | null) {
    const s = scene || (typeof window !== 'undefined' ? window.scene : null);
    if (!s) return;

    _stationCommuters.forEach(c => s.remove(c.rig.root));
    _stationCommuters.length = 0;

    const slotOffsets = [-11.0, 0.0, 11.0];

    RAIL_STATIONS.forEach((st, stIdx) => {
        slotOffsets.forEach((slotZ, cIdx) => {
            const seed = stIdx * 3 + cIdx;
            const rig = createHumanNPCMesh({
                skinColor: SKIN_TONES[seed % SKIN_TONES.length],
                shirtColor: COAT_COLORS[(seed * 3) % COAT_COLORS.length],
                pantsColor: 0x1e293b,
                hairColor: HAIR_COLORS[(seed * 5) % HAIR_COLORS.length],
                indicatorColor: 0x38bdf8,
                hasVisorHat: seed % 3 === 0
            });
            // Scale slightly compact so 3 commuters fit comfortably on the station platform under the canopy
            rig.root.scale.setScalar(0.95);

            const localX = 11.4 + (cIdx % 2) * 0.6;
            const wp = stationLocalToWorld(st, localX, slotZ);
            rig.root.position.set(wp.x, wp.y, wp.z);
            // Face toward the tracks (-local X -> st.heading - PI/2)
            rig.root.rotation.y = st.heading - Math.PI / 2;
            s.add(rig.root);

            _stationCommuters.push({
                id: `${st.id}_p${cIdx}`,
                stationId: st.id,
                name: COMMUTER_NAMES[seed % COMMUTER_NAMES.length],
                state: 'WAITING',
                animTimer: 0,
                respawnTimer: 0,
                slotZ,
                localX,
                worldX: wp.x,
                worldY: wp.y,
                worldZ: wp.z,
                phase: seed * 1.15,
                rig
            });
        });
    });
}

function getNearestStoppedStation(): RailStationDef | null {
    if (player.botType !== 'TOREINBOTTO' || player.mode !== 'VEHICLE') return null;
    if (Math.abs(player.speed) > 2.2) return null;

    let best: RailStationDef | null = null;
    let bestDist = 30.0;

    const rig = botRigs?.TOREINBOTTO;
    for (let i = 0; i < RAIL_STATIONS.length; i++) {
        const st = RAIL_STATIONS[i];
        let d = Math.hypot(player.pos.x - st.x, player.pos.z - st.z);
        // Also check Toreinbotto's 2 trailing Shinkansen passenger coaches so stopping ANY car beside the platform works!
        if (rig?.toreinbottoTrainCars) {
            for (let ci = 0; ci < rig.toreinbottoTrainCars.length; ci++) {
                const carWorld = new THREE.Vector3();
                rig.toreinbottoTrainCars[ci].group.getWorldPosition(carWorld);
                const cd = Math.hypot(carWorld.x - st.x, carWorld.z - st.z);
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
        // If empty, prefer stations that currently have waiting commuters!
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
        _trainHudSubEl.textContent = _carriedPassengers.length > 0
            ? `Stop beside another station platform to disembark!`
            : `Stop beside any station platform to board commuters!`;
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
            originStationId: 'mainland_terminal',
            originStationName: 'Mainland Terminal'
        });
        boarded++;
    }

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

    // 1. Animate Commuters on Platforms (Waiting Wave, Boarding Walk, Disembarking Walk, Respawn)
    for (let i = 0; i < _stationCommuters.length; i++) {
        const c = _stationCommuters[i];
        const st = RAIL_STATIONS.find(s => s.id === c.stationId);
        if (!st) continue;

        const distToPlayer = Math.hypot(player.pos.x - c.worldX, player.pos.z - c.worldZ);

        if (c.state === 'WAITING') {
            c.rig.root.visible = distToPlayer < 260;
            if (c.rig.root.visible) {
                // Enthusiastic wave when Toreinbotto approaches within 65m!
                const isToreinNear = player.botType === 'TOREINBOTTO' && distToPlayer < 65;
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
            const t = Math.min(1, c.animTimer / 0.85);
            const curLX = THREE.MathUtils.lerp(11.5, 8.6, t);
            const wp = stationLocalToWorld(st, curLX, c.slotZ);
            c.rig.root.visible = true;
            c.rig.root.position.set(wp.x, wp.y, wp.z);
            c.rig.root.rotation.y = st.heading - Math.PI / 2;
            c.rig.root.scale.setScalar(0.95 * (1 - t * 0.45));
            const stride = Math.sin(nowSec * 16 + c.phase) * 0.65;
            c.rig.leftLegPivot.rotation.x = stride;
            c.rig.rightLegPivot.rotation.x = -stride;
            c.rig.leftArmPivot.rotation.x = -stride * 0.7;
            c.rig.rightArmPivot.rotation.x = stride * 0.7;
            c.rig.radioGem.visible = false;

            if (t >= 1) {
                c.state = 'COOLDOWN';
                c.respawnTimer = 42.0;
                c.rig.root.visible = false;
                c.rig.root.scale.setScalar(0.95);
            }
        } else if (c.state === 'DISEMBARKING') {
            c.animTimer += dt;
            const t = Math.min(1, c.animTimer / 1.25);
            const curLX = THREE.MathUtils.lerp(8.7, 13.2, Math.min(1, t * 1.2));
            const wp = stationLocalToWorld(st, curLX, c.slotZ);
            c.rig.root.visible = true;
            c.rig.root.position.set(wp.x, wp.y, wp.z);
            c.rig.root.rotation.y = st.heading + Math.PI / 2; // Walk from train onto platform
            c.rig.root.scale.setScalar(0.95);
            const stride = Math.sin(nowSec * 14 + c.phase) * 0.55;
            c.rig.leftLegPivot.rotation.x = stride;
            c.rig.rightLegPivot.rotation.x = -stride;
            c.rig.rightArmPivot.rotation.x = -Math.PI * 0.75;
            c.rig.rightArmPivot.rotation.z = Math.sin(nowSec * 10 + c.phase) * 0.32;
            c.rig.radioGem.visible = false;

            if (t >= 1) {
                // Convert disembarked commuter into a fresh waiting commuter after cooldown!
                c.state = 'COOLDOWN';
                c.respawnTimer = 28.0;
                c.rig.root.visible = false;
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

    // 2. Check Toreinbotto Station Stop for Disembarking & Boarding!
    const stoppedStation = getNearestStoppedStation();
    if (stoppedStation && _stationExchangeCooldown <= 0) {
        if (_dwellStationId === stoppedStation.id) {
            _dwellTimer += dt;
        } else {
            _dwellStationId = stoppedStation.id;
            _dwellTimer = dt;
        }

        if (_dwellTimer >= 0.40) {
            _dwellTimer = 0;
            _stationExchangeCooldown = 3.5;

            // Step A: Disembark any onboard passengers from OTHER stations!
            let disembarkedCount = 0;
            let lastDisembarkedName = 'Commuter';
            for (let i = _carriedPassengers.length - 1; i >= 0; i--) {
                if (_carriedPassengers[i].originStationId !== stoppedStation.id) {
                    lastDisembarkedName = _carriedPassengers[i].name;
                    _carriedPassengers.splice(i, 1);
                    disembarkedCount++;
                }
            }

            if (disembarkedCount > 0) {
                // Trigger visual disembark walk on available cooldown/waiting slots at this station
                let triggeredVisuals = 0;
                for (let k = 0; k < _stationCommuters.length && triggeredVisuals < disembarkedCount; k++) {
                    const sc = _stationCommuters[k];
                    if (sc.stationId === stoppedStation.id && sc.state === 'COOLDOWN') {
                        sc.state = 'DISEMBARKING';
                        sc.animTimer = 0;
                        triggeredVisuals++;
                    }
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
                    lastDisembarkedName,
                    `${stoppedStation.name} Passenger`,
                    `Smooth bullet-train ride to ${stoppedStation.name}! Thank you, Toreinbotto!`,
                    { x: stoppedStation.platformWorldX, y: stoppedStation.platformDeckY, z: stoppedStation.platformWorldZ } as unknown as SpeechTarget,
                    false
                );
            }

            // Step B: Board waiting commuters at this station (up to MAX_TRAIN_PASSENGERS)!
            let boardedCount = 0;
            for (let k = 0; k < _stationCommuters.length; k++) {
                if (_carriedPassengers.length >= MAX_TRAIN_PASSENGERS) break;
                const sc = _stationCommuters[k];
                if (sc.stationId === stoppedStation.id && sc.state === 'WAITING') {
                    sc.state = 'BOARDING';
                    sc.animTimer = 0;
                    _carriedPassengers.push({
                        id: sc.id,
                        name: sc.name,
                        originStationId: stoppedStation.id,
                        originStationName: stoppedStation.name
                    });
                    boardedCount++;
                }
            }

            if (boardedCount > 0) {
                sfx.playStuntChime();
                spawnSparkleGlints(stoppedStation.platformWorldX, stoppedStation.platformDeckY + 2.0, stoppedStation.platformWorldZ, 12);
            }

            if (disembarkedCount > 0 && boardedCount > 0) {
                showToast(
                    `${stoppedStation.name.toUpperCase()}`,
                    `${disembarkedCount} Disembarked (+${disembarkedCount * 20} Pts) • ${boardedCount} New Passenger${boardedCount > 1 ? 's' : ''} Boarded!`
                );
            } else if (disembarkedCount > 0) {
                showToast(
                    `${stoppedStation.name.toUpperCase()} — ARRIVAL`,
                    `${disembarkedCount} Passenger${disembarkedCount > 1 ? 's' : ''} Disembarked! +${disembarkedCount * 20} Hero Pts • +${disembarkedCount * 12} Energon!`
                );
            } else if (boardedCount > 0) {
                showToast(
                    `ALL ABOARD AT ${stoppedStation.name.toUpperCase()}!`,
                    `${boardedCount} Passenger${boardedCount > 1 ? 's' : ''} boarded! Stop at another station to drop them off!`
                );
                triggerNPCSpeech(
                    "TOREINBOTTO",
                    "Shinkansen Express",
                    `All aboard at ${stoppedStation.name}! Doors closing — next stop ahead!`,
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
