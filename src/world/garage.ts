// Griffin Rock Physical 3D Rescue Bot Garage & Live 3D Turntable Custom Bot Builder
// Exclusively accessible by physically visiting the 3D Rescue Bot Garage on Central Civic Plaza (x = 42, z = -86)!
import * as THREE from 'three';
import type {
    BotRig, CustomBotConfig, CustomVehicleArchetype, CustomDinoArchetype, CustomBoatArchetype
} from '../types/game.js';
import {
    toonGrad3, toonGrad4, matDarkSteel, matChrome, applyCartoonInkOutlines
} from '../rendering/materials.js';
import { mergeStaticMeshesInGroup } from '../rendering/meshOptimizer.js';
import { scene as mainScene, camera } from '../rendering/scene.js';
import { getTerrainHeight } from './terrain.js';
import { attachBuildingHolidayDecor } from './seasonal.js';
import { player, buddyBot, botRigs, worldColliders, worldState, registerCullableObject } from '../state/gameState.js';
import { progression, saveProgression, MAX_CUSTOM_BOTS } from '../progression/progression.js';
import { sfx } from '../audio/soundFX.js';
import { showToast } from '../ui/dialogs.js';
import { spawnBurstParticles, spawnSparkleGlints } from './emergencies.js';
import { SVG_ICONS, generateCustomBotVehicleSVG, generateCustomBotDinoSVG, generateCustomBotBoatSVG } from '../ui/icons.js';
import { bindButton } from '../ui/hud.js';
import { applyBotRigMorph, buildRescueBotModel } from '../bots/botRigs.js';
import {
    CUSTOM_BOT_FIRST_WORDS,
    CUSTOM_BOT_SECOND_WORDS,
    CUSTOM_BOT_COLOR_SWATCHES,
    CUSTOM_VEHICLE_SPECS,
    CUSTOM_DINO_SPECS,
    CUSTOM_BOAT_SPECS,
    formatCustomBotDisplayName,
    registerOrUpdateCustomBot,
    removeCustomBotFromRuntime
} from '../bots/customBot.js';
import {
    BOT_CATCHPHRASES,
    switchRescueBot,
    setBuddyBot,
    updateBotRosterUI,
    syncHUDToActiveBot
} from '../physics/player.js';

export const GARAGE_POS = { x: 42, z: -98 };
export const GARAGE_PAD_POS = { x: 42, z: -78, r: 12.0 };

export let garageGroup: THREE.Group | null = null;
let _roofGearPivot: THREE.Group | null = null;
let _turntableDisc: THREE.Group | null = null;
let _bayPadRing: THREE.Mesh | null = null;
let _weldArmL: THREE.Group | null = null;
let _weldArmR: THREE.Group | null = null;
let _garageBaseY = 4.68;

let _garageOpen = false;
let _previewRig: BotRig | null = null;
let _previewMode: 'BOT' | 'VEHICLE' | 'DINO' | 'BOAT' = 'BOT';
let _previewYaw = 0.45;
let _previewMorph = 0;
let _previewDinoMorph = 0;
let _previewBoatMorph = 0;

let _editingBotId: string | null = null;
let _draft: CustomBotConfig = {
    id: 'CUSTOM_1',
    firstName: 'QUICK',
    secondName: 'SHADOW',
    vehicleType: 'EXCAVATOR',
    dinoType: 'CARNOTAURUS',
    boatType: 'PONTOON_BARGE',
    primaryColor: '#ef4444',
    secondaryColor: '#facc15',
    createdAt: Date.now()
};

let _promptEl: HTMLElement | null = null;
let _uiBound = false;
const _garageCamPos = new THREE.Vector3();

function setPlayerAndBuddyHiddenForGarage(hide: boolean) {
    const pRig = botRigs?.[player.botType];
    if (pRig?.root) pRig.root.visible = !hide;
    const bRig = botRigs?.[buddyBot.botType];
    if (bRig?.root) bRig.root.visible = !hide;
}

export function isBotGarageOpen(): boolean {
    return _garageOpen;
}

export function isPlayerAtBotGaragePad(): boolean {
    if (worldState.activeArea !== 'SURFACE') return false;
    const dPad = Math.hypot(player.pos.x - GARAGE_PAD_POS.x, player.pos.z - GARAGE_PAD_POS.z);
    const dBay = Math.hypot(player.pos.x - GARAGE_POS.x, player.pos.z - (GARAGE_POS.z + 6));
    return dPad <= GARAGE_PAD_POS.r || dBay <= 14.5;
}

function getNextAvailableCustomBotId(): string {
    const existing = new Set((progression.customBots || []).map(c => c.id));
    for (let i = 1; i <= MAX_CUSTOM_BOTS + 10; i++) {
        const cand = `CUSTOM_${i}`;
        if (!existing.has(cand)) return cand;
    }
    return `CUSTOM_${Date.now()}`;
}

function buildGarageBuildingMesh() {
    const root = new THREE.Group();

    const matWallSlate = new THREE.MeshToonMaterial({ color: 0x334155, gradientMap: toonGrad3 });
    const matCobalt = new THREE.MeshToonMaterial({ color: 0x1d4ed8, gradientMap: toonGrad4 });
    const matTrimAmber = new THREE.MeshToonMaterial({ color: 0xf59e0b, gradientMap: toonGrad3 });
    const matCyanGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const matGoldGlow = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const matFloor = new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap: toonGrad3 });

    // Concrete Foundry Slab & Back/Side Walls (Open South Face for Live Turntable & Drive-In Bay!)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.52, 18.0), matFloor);
    floor.position.set(0, 0.26, 0);
    floor.receiveShadow = true;
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(24.0, 11.5, 1.4), matWallSlate);
    backWall.position.set(0, 5.75, -8.3);
    backWall.castShadow = true;
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 11.5, 17.4), matWallSlate);
    leftWall.position.set(-11.3, 5.75, 0);
    leftWall.castShadow = true;
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 11.5, 17.4), matWallSlate);
    rightWall.position.set(11.3, 5.75, 0);
    rightWall.castShadow = true;

    // Cobalt & Amber Roof Fascia & Front Portal Arch Header
    const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(25.4, 1.35, 19.4), matCobalt);
    roofDeck.position.set(0, 11.8, 0);
    roofDeck.castShadow = true;
    const fasciaAmber = new THREE.Mesh(new THREE.BoxGeometry(25.8, 0.55, 19.8), matTrimAmber);
    fasciaAmber.position.set(0, 11.0, 0);
    const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(22.4, 2.2, 1.6), matCobalt);
    frontHeader.position.set(0, 10.2, 8.4);
    const neonBar = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.32, 0.32), matCyanGlow);
    neonBar.position.set(0, 9.25, 9.25);
    neonBar.userData.noOutline = true;

    // Industrial Hazard Pillars Flanking the Open Bay Door
    [-9.8, 9.8].forEach(px => {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(1.6, 9.8, 1.8), matTrimAmber);
        pil.position.set(px, 4.9, 8.4);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.4, 1.92), matDarkSteel);
        stripe.position.set(px, 2.2, 8.4);
        root.add(pil, stripe);
    });

    // Back-Wall Cyber Blueprint Screen Glow
    const blueprintScreen = new THREE.Mesh(new THREE.BoxGeometry(13.5, 5.4, 0.24), new THREE.MeshBasicMaterial({ color: 0x0c4a6e }));
    blueprintScreen.position.set(0, 5.6, -7.45);
    blueprintScreen.userData.noOutline = true;
    const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(14.1, 6.0, 0.16), matCyanGlow);
    screenFrame.position.set(0, 5.6, -7.52);
    screenFrame.userData.noOutline = true;

    root.add(floor, backWall, leftWall, rightWall, roofDeck, fasciaAmber, frontHeader, neonBar, blueprintScreen, screenFrame);

    // Roof-Mounted Spinning Giant 3D Cyber-Gear & Wrench Emblem!
    const roofGearPivot = new THREE.Group();
    roofGearPivot.position.set(0, 15.2, 5.5);
    const gearRing = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.52, 10, 18), matTrimAmber);
    roofGearPivot.add(gearRing);
    for (let t = 0; t < 8; t++) {
        const ang = (t / 8) * Math.PI * 2;
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.95, 0.65), matTrimAmber);
        tooth.position.set(Math.cos(ang) * 2.85, Math.sin(ang) * 2.85, 0);
        tooth.rotation.z = ang;
        roofGearPivot.add(tooth);
    }
    const wrenchHandle = new THREE.Mesh(new THREE.BoxGeometry(0.68, 3.8, 0.42), matChrome);
    wrenchHandle.rotation.z = -0.65;
    const gearCore = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.72, 12).rotateX(Math.PI / 2), matCyanGlow);
    gearCore.userData.noOutline = true;
    roofGearPivot.add(wrenchHandle, gearCore);
    root.add(roofGearPivot);

    // Glowing Central Hydraulic Bot Turntable Inside the Bay (local z = 1.5)
    const turntableDisc = new THREE.Group();
    turntableDisc.position.set(0, 0.56, 1.5);
    const discBase = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.6, 0.36, 28), matDarkSteel);
    const discGlow = new THREE.Mesh(
        new THREE.RingGeometry(4.55, 5.15, 32).rotateX(-Math.PI / 2),
        matCyanGlow
    );
    discGlow.position.y = 0.21;
    discGlow.userData.noOutline = true;
    const innerRing = new THREE.Mesh(
        new THREE.RingGeometry(2.6, 2.95, 24).rotateX(-Math.PI / 2),
        matGoldGlow
    );
    innerRing.position.y = 0.21;
    innerRing.userData.noOutline = true;
    turntableDisc.add(discBase, discGlow, innerRing);
    root.add(turntableDisc);

    // Twin Animated Articulated Robotic Paint/Welding Arms Flanking the Turntable!
    const makeWeldArm = (side: number): THREE.Group => {
        const armG = new THREE.Group();
        armG.position.set(side * 8.2, 0.6, 1.2);
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 2.8, 10), matTrimAmber);
        ped.position.y = 1.4;
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 3.4), matChrome);
        beam.position.set(-side * 1.4, 3.2, 0.3);
        beam.rotation.y = side * 0.45;
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), matCyanGlow);
        tip.position.set(-side * 2.5, 3.1, 1.2);
        tip.userData.noOutline = true;
        armG.add(ped, beam, tip);
        return armG;
    };
    const weldArmL = makeWeldArm(-1);
    const weldArmR = makeWeldArm(1);
    root.add(weldArmL, weldArmR);

    // Glowing Forecourt Approach Ring at local z = +20 (world x = 42, z = -66)
    const padRing = new THREE.Mesh(
        new THREE.RingGeometry(4.8, 6.2, 32).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    padRing.position.set(0, 0.16, 20.0);
    padRing.userData.noOutline = true;
    root.add(padRing);

    const holidayDecor = attachBuildingHolidayDecor(root, 24.4, 12.2, 18.6, 10.2);

    applyCartoonInkOutlines(root, 1.035, true);

    return { root, roofGearPivot, turntableDisc, weldArmL, weldArmR, padRing, holidayDecor };
}

export function initBotGarage(targetScene?: THREE.Scene | null) {
    const s = targetScene || mainScene || (typeof window !== 'undefined' ? window.scene : null);
    if (!s) return;

    if (garageGroup) s.remove(garageGroup);
    const built = buildGarageBuildingMesh();
    garageGroup = built.root;
    _roofGearPivot = built.roofGearPivot;
    _turntableDisc = built.turntableDisc;
    _weldArmL = built.weldArmL;
    _weldArmR = built.weldArmR;
    _bayPadRing = built.padRing;

    _garageBaseY = getTerrainHeight(GARAGE_POS.x, GARAGE_POS.z);
    garageGroup.position.set(GARAGE_POS.x, _garageBaseY, GARAGE_POS.z);
    mergeStaticMeshesInGroup(garageGroup, [
        built.roofGearPivot,
        built.turntableDisc,
        built.weldArmL,
        built.weldArmR,
        built.padRing,
        built.holidayDecor
    ]);
    s.add(garageGroup);
    registerCullableObject(garageGroup, GARAGE_POS.x, _garageBaseY + 7, GARAGE_POS.z, 46);

    // Solid side & back walls keeping the front South bay & forecourt pad 100% open & driveable!
    worldColliders.push({ x: GARAGE_POS.x, z: GARAGE_POS.z - 8.3, r: 12.0, halfW: 12.2, halfD: 1.2, type: 'BUILDING' });
    worldColliders.push({ x: GARAGE_POS.x - 11.3, z: GARAGE_POS.z, r: 9.0, halfW: 1.2, halfD: 9.0, type: 'BUILDING' });
    worldColliders.push({ x: GARAGE_POS.x + 11.3, z: GARAGE_POS.z, r: 9.0, halfW: 1.2, halfD: 9.0, type: 'BUILDING' });

    bindGarageUI();
}

function rebuildPreviewRig() {
    const s = mainScene || (typeof window !== 'undefined' ? window.scene : null);
    if (!s) return;

    if (_previewRig && _previewRig.root.parent) {
        _previewRig.root.parent.remove(_previewRig.root);
    }

    // Temporarily register the draft under a dedicated preview key so buildRescueBotModel builds it cleanly!
    const previewCfg: CustomBotConfig = { ..._draft, id: 'CUSTOM_PREVIEW' };
    registerOrUpdateCustomBot(previewCfg, null);
    // Clean preview key out of main botRigs so it never shows up in world parking or buddy logic!
    if (typeof window !== 'undefined' && window.botRigs) {
        delete window.botRigs.CUSTOM_PREVIEW;
    }
    const rig = buildRescueBotModel('CUSTOM_PREVIEW');
    rig.root.position.set(GARAGE_POS.x, _garageBaseY + 0.78, GARAGE_POS.z + 1.5);
    rig.root.rotation.y = _previewYaw;
    rig.root.visible = true;
    s.add(rig.root);
    _previewRig = rig;
}

function renderGarageUIState() {
    const slotsEl = document.getElementById('garage-saved-slots');
    if (slotsEl) {
        const list = progression.customBots || [];
        let html = '';
        list.forEach(cb => {
            const active = _editingBotId === cb.id;
            const svg = generateCustomBotVehicleSVG(cb.vehicleType, cb.primaryColor, cb.secondaryColor);
            html += `<button type="button" data-slot-id="${cb.id}" class="garage-slot-btn px-2.5 py-1.5 rounded-xl border-2 flex items-center gap-1.5 text-left shrink-0 cursor-pointer" style="background: ${active ? 'linear-gradient(180deg, #0284c7 0%, #1e3a8a 100%)' : '#1e293b'}; border-color: ${active ? '#facc15' : '#475569'}; color: #ffffff;">
                <span class="w-5 h-5 flex items-center justify-center shrink-0">${svg}</span>
                <span class="text-[11px] font-black tracking-wide whitespace-nowrap">${formatCustomBotDisplayName(cb)}</span>
            </button>`;
        });
        if (list.length < MAX_CUSTOM_BOTS) {
            const isNew = _editingBotId === null;
            html += `<button type="button" id="btn-garage-new-slot" class="px-3 py-1.5 rounded-xl border-2 text-[11px] font-black uppercase tracking-wider shrink-0 cursor-pointer" style="background: ${isNew ? 'linear-gradient(180deg, #16a34a 0%, #14532d 100%)' : '#0f172a'}; border-color: ${isNew ? '#bef264' : '#38bdf8'}; color: #ffffff;">+ NEW BOT (${list.length}/${MAX_CUSTOM_BOTS})</button>`;
        }
        slotsEl.innerHTML = html;

        slotsEl.querySelectorAll<HTMLElement>('.garage-slot-btn').forEach(btn => {
            btn.onclick = () => {
                const id = btn.dataset.slotId;
                const found = (progression.customBots || []).find(c => c.id === id);
                if (!found) return;
                _editingBotId = found.id;
                _draft = { ...found };
                sfx.playWaypointTap();
                rebuildPreviewRig();
                renderGarageUIState();
            };
        });
        const newBtn = document.getElementById('btn-garage-new-slot');
        if (newBtn) {
            newBtn.onclick = () => {
                _editingBotId = null;
                _draft = {
                    id: getNextAvailableCustomBotId(),
                    firstName: CUSTOM_BOT_FIRST_WORDS[Math.floor(Math.random() * CUSTOM_BOT_FIRST_WORDS.length)],
                    secondName: CUSTOM_BOT_SECOND_WORDS[Math.floor(Math.random() * CUSTOM_BOT_SECOND_WORDS.length)],
                    vehicleType: 'EXCAVATOR',
                    dinoType: 'CARNOTAURUS',
                    boatType: 'PONTOON_BARGE',
                    primaryColor: '#ef4444',
                    secondaryColor: '#facc15',
                    createdAt: Date.now()
                };
                sfx.playWaypointTap();
                rebuildPreviewRig();
                renderGarageUIState();
            };
        }
    }

    // Hero Name Display + Two-Word Pickers
    const namePreview = document.getElementById('garage-bot-name-preview');
    if (namePreview) {
        namePreview.textContent = formatCustomBotDisplayName(_draft);
    }
    const w1El = document.getElementById('garage-word1-label');
    if (w1El) w1El.textContent = _draft.firstName;
    const w2El = document.getElementById('garage-word2-label');
    if (w2El) w2El.textContent = _draft.secondName;

    // Preview Mode Buttons
    document.querySelectorAll<HTMLElement>('.garage-preview-mode-btn').forEach(btn => {
        const active = btn.dataset.pmode === _previewMode;
        btn.style.background = active ? 'linear-gradient(180deg, #06b6d4 0%, #0284c7 100%)' : '#1e293b';
        btn.style.borderColor = active ? '#facc15' : '#475569';
        btn.style.color = '#ffffff';
    });

    // 6 Vehicle Mode Cards
    const vehGrid = document.getElementById('garage-vehicle-grid');
    if (vehGrid) {
        vehGrid.innerHTML = (Object.keys(CUSTOM_VEHICLE_SPECS) as CustomVehicleArchetype[]).map(vId => {
            const spec = CUSTOM_VEHICLE_SPECS[vId];
            const active = _draft.vehicleType === vId;
            const svg = generateCustomBotVehicleSVG(vId, _draft.primaryColor, _draft.secondaryColor);
            return `<button type="button" data-veh="${vId}" class="garage-veh-btn p-2 rounded-xl border-2 flex items-center gap-2 text-left cursor-pointer" style="background: ${active ? 'linear-gradient(180deg, #1d4ed8 0%, #0f172a 100%)' : '#1e293b'}; border-color: ${active ? '#facc15' : '#475569'}; color: #ffffff;">
                <span class="w-7 h-7 flex items-center justify-center shrink-0">${svg}</span>
                <div class="min-w-0 leading-tight">
                    <div class="text-[11px] font-black truncate">${spec.name}</div>
                    <div class="text-[9.5px] font-semibold text-cyan-200 truncate">${spec.shortTag}</div>
                </div>
            </button>`;
        }).join('');

        vehGrid.querySelectorAll<HTMLElement>('.garage-veh-btn').forEach(btn => {
            btn.onclick = () => {
                const v = btn.dataset.veh as CustomVehicleArchetype | undefined;
                if (!v || !CUSTOM_VEHICLE_SPECS[v]) return;
                _draft.vehicleType = v;
                _previewMode = 'VEHICLE';
                sfx.playTransform(true);
                rebuildPreviewRig();
                renderGarageUIState();
            };
        });
    }

    // 6 Dino Mode Cards
    const dinoGrid = document.getElementById('garage-dino-grid');
    if (dinoGrid) {
        dinoGrid.innerHTML = (Object.keys(CUSTOM_DINO_SPECS) as CustomDinoArchetype[]).map(dId => {
            const spec = CUSTOM_DINO_SPECS[dId];
            const active = _draft.dinoType === dId;
            const svg = generateCustomBotDinoSVG(dId, _draft.primaryColor, _draft.secondaryColor);
            return `<button type="button" data-dino="${dId}" class="garage-dino-btn p-2 rounded-xl border-2 flex items-center gap-2 text-left cursor-pointer" style="background: ${active ? 'linear-gradient(180deg, #7e22ce 0%, #0f172a 100%)' : '#1e293b'}; border-color: ${active ? '#facc15' : '#475569'}; color: #ffffff;">
                <span class="w-7 h-7 flex items-center justify-center shrink-0">${svg}</span>
                <div class="min-w-0 leading-tight">
                    <div class="text-[11px] font-black truncate">${spec.name}</div>
                    <div class="text-[9.5px] font-semibold text-amber-200 truncate">${spec.shortTag}</div>
                </div>
            </button>`;
        }).join('');

        dinoGrid.querySelectorAll<HTMLElement>('.garage-dino-btn').forEach(btn => {
            btn.onclick = () => {
                const d = btn.dataset.dino as CustomDinoArchetype | undefined;
                if (!d || !CUSTOM_DINO_SPECS[d]) return;
                _draft.dinoType = d;
                _previewMode = 'DINO';
                sfx.playDinoRoar('OPTIMUS');
                rebuildPreviewRig();
                renderGarageUIState();
            };
        });
    }

    // 6 Boat Mode Cards
    const boatGrid = document.getElementById('garage-boat-grid');
    if (boatGrid) {
        boatGrid.innerHTML = (Object.keys(CUSTOM_BOAT_SPECS) as CustomBoatArchetype[]).map(bId => {
            const spec = CUSTOM_BOAT_SPECS[bId];
            const active = (_draft.boatType || 'PONTOON_BARGE') === bId;
            const svg = generateCustomBotBoatSVG(bId, _draft.primaryColor, _draft.secondaryColor);
            return `<button type="button" data-boat="${bId}" class="garage-boat-btn p-2 rounded-xl border-2 flex items-center gap-2 text-left cursor-pointer" style="background: ${active ? 'linear-gradient(180deg, #0369a1 0%, #0f172a 100%)' : '#1e293b'}; border-color: ${active ? '#facc15' : '#475569'}; color: #ffffff;">
                <span class="w-7 h-7 flex items-center justify-center shrink-0">${svg}</span>
                <div class="min-w-0 leading-tight">
                    <div class="text-[11px] font-black truncate">${spec.name}</div>
                    <div class="text-[9.5px] font-semibold text-cyan-200 truncate">${spec.shortTag}</div>
                </div>
            </button>`;
        }).join('');

        boatGrid.querySelectorAll<HTMLElement>('.garage-boat-btn').forEach(btn => {
            btn.onclick = () => {
                const b = btn.dataset.boat as CustomBoatArchetype | undefined;
                if (!b || !CUSTOM_BOAT_SPECS[b]) return;
                _draft.boatType = b;
                _previewMode = 'BOAT';
                sfx.playTransform(true);
                rebuildPreviewRig();
                renderGarageUIState();
            };
        });
    }

    // Primary & Secondary Swatches
    const renderSwatches = (containerId: string, selectedHex: string, onPick: (hex: string) => void) => {
        const el = document.getElementById(containerId);
        if (!el) return;
        el.innerHTML = CUSTOM_BOT_COLOR_SWATCHES.map(sw => {
            const active = selectedHex.toLowerCase() === sw.hex.toLowerCase();
            return `<button type="button" data-hex="${sw.hex}" title="${sw.name}" aria-label="${sw.name}" class="rounded-full cursor-pointer shrink-0" style="width: 28px; height: 28px; background: ${sw.hex}; border: ${active ? '3px solid #ffffff' : '2px solid #0f172a'}; box-shadow: ${active ? '0 0 0 2px #facc15' : 'none'};"></button>`;
        }).join('');
        el.querySelectorAll<HTMLElement>('button').forEach(btn => {
            btn.onclick = () => {
                const hex = btn.dataset.hex;
                if (!hex) return;
                onPick(hex);
                sfx.playWaypointTap();
                rebuildPreviewRig();
                renderGarageUIState();
            };
        });
    };
    renderSwatches('garage-primary-swatches', _draft.primaryColor, (hex) => { _draft.primaryColor = hex; });
    renderSwatches('garage-secondary-swatches', _draft.secondaryColor, (hex) => { _draft.secondaryColor = hex; });

    // Show Delete Button only when editing an existing saved custom bot
    const delBtn = document.getElementById('btn-garage-delete');
    if (delBtn) {
        delBtn.classList.toggle('hidden', _editingBotId === null);
    }
}

function saveCurrentDraft(): CustomBotConfig {
    if (!Array.isArray(progression.customBots)) {
        progression.customBots = [];
    }
    const id = _editingBotId || getNextAvailableCustomBotId();
    const saved: CustomBotConfig = {
        ..._draft,
        id,
        createdAt: _draft.createdAt || Date.now()
    };

    const idx = progression.customBots.findIndex(c => c.id === id);
    if (idx >= 0) {
        progression.customBots[idx] = saved;
    } else if (progression.customBots.length < MAX_CUSTOM_BOTS) {
        progression.customBots.push(saved);
    } else {
        progression.customBots[progression.customBots.length - 1] = saved;
    }

    _editingBotId = saved.id;
    _draft = { ...saved };

    registerOrUpdateCustomBot(saved, mainScene, BOT_CATCHPHRASES);
    saveProgression({ immediate: true });
    updateBotRosterUI();
    return saved;
}

export function openBotGarage() {
    if (worldState.activeArea !== 'SURFACE') return;
    _garageOpen = true;
    player.speed = 0;
    player.hasWaypoint = false;
    if (window.waypointGroup) window.waypointGroup.visible = false;

    // Load first saved custom bot or initialize a fresh draft
    const list = progression.customBots || [];
    if (list.length > 0 && !_editingBotId) {
        const activeCustom = list.find(c => c.id === player.botType);
        if (activeCustom) {
            _editingBotId = activeCustom.id;
            _draft = { ...activeCustom };
        } else {
            _editingBotId = null;
            _draft.id = getNextAvailableCustomBotId();
        }
    } else if (_editingBotId) {
        const found = list.find(c => c.id === _editingBotId);
        if (found) _draft = { ...found };
    }

    _previewMode = 'BOT';
    _previewMorph = 0;
    _previewDinoMorph = 0;
    _previewBoatMorph = 0;

    const modal = document.getElementById('bot-garage-modal');
    if (modal) modal.classList.remove('hidden');
    if (_promptEl) _promptEl.classList.add('hidden');

    sfx.playDiscoveryChime();
    setPlayerAndBuddyHiddenForGarage(true);
    if (garageGroup) garageGroup.visible = true;
    camera.position.set(GARAGE_POS.x + 3.8, _garageBaseY + 4.5, GARAGE_POS.z + 14.0);
    camera.lookAt(GARAGE_POS.x + 3.0, _garageBaseY + 2.8, GARAGE_POS.z + 1.5);
    rebuildPreviewRig();
    renderGarageUIState();
}

export function closeBotGarage() {
    _garageOpen = false;
    const modal = document.getElementById('bot-garage-modal');
    if (modal) modal.classList.add('hidden');

    if (_previewRig && _previewRig.root.parent) {
        _previewRig.root.parent.remove(_previewRig.root);
    }
    _previewRig = null;
    setPlayerAndBuddyHiddenForGarage(false);
    syncHUDToActiveBot();
}

function bindGarageUI() {
    if (_uiBound || typeof document === 'undefined') return;
    _uiBound = true;

    const iconPrompt = document.getElementById('garage-enter-icon');
    if (iconPrompt) iconPrompt.innerHTML = SVG_ICONS.GARAGE || '';
    const iconTitle = document.getElementById('garage-modal-icon');
    if (iconTitle) iconTitle.innerHTML = SVG_ICONS.GARAGE || '';
    const iconDice = document.getElementById('garage-dice-icon');
    if (iconDice) iconDice.innerHTML = SVG_ICONS.DICE_RANDOM || '';
    const iconDel = document.getElementById('garage-delete-icon');
    if (iconDel) iconDel.innerHTML = SVG_ICONS.TRASH_DELETE || '';

    bindButton('btn-open-garage', () => openBotGarage());
    bindButton('btn-close-garage', () => closeBotGarage());

    const cycleWord = (which: 1 | 2, delta: number) => {
        const list = which === 1 ? CUSTOM_BOT_FIRST_WORDS : CUSTOM_BOT_SECOND_WORDS;
        const cur = which === 1 ? _draft.firstName : _draft.secondName;
        const idx = Math.max(0, list.indexOf(cur));
        const next = list[(idx + delta + list.length) % list.length];
        if (which === 1) _draft.firstName = next;
        else _draft.secondName = next;
        sfx.playWaypointTap();
        renderGarageUIState();
    };

    bindButton('btn-word1-prev', () => cycleWord(1, -1));
    bindButton('btn-word1-next', () => cycleWord(1, 1));
    bindButton('btn-word2-prev', () => cycleWord(2, -1));
    bindButton('btn-word2-next', () => cycleWord(2, 1));

    bindButton('btn-garage-random-name', () => {
        _draft.firstName = CUSTOM_BOT_FIRST_WORDS[Math.floor(Math.random() * CUSTOM_BOT_FIRST_WORDS.length)];
        _draft.secondName = CUSTOM_BOT_SECOND_WORDS[Math.floor(Math.random() * CUSTOM_BOT_SECOND_WORDS.length)];
        sfx.playStuntChime();
        renderGarageUIState();
    });

    document.querySelectorAll<HTMLElement>('.garage-preview-mode-btn').forEach(btn => {
        btn.onclick = () => {
            const pm = btn.dataset.pmode as 'BOT' | 'VEHICLE' | 'DINO' | 'BOAT' | undefined;
            if (!pm) return;
            _previewMode = pm;
            sfx.playTransform(pm !== 'BOT');
            renderGarageUIState();
        };
    });

    bindButton('btn-garage-save-deploy', () => {
        const saved = saveCurrentDraft();
        closeBotGarage();
        // Position deployed custom bot cleanly on the Garage forecourt pad facing South!
        player.pos.set(GARAGE_PAD_POS.x, getTerrainHeight(GARAGE_PAD_POS.x, GARAGE_PAD_POS.z) + 0.4, GARAGE_PAD_POS.z + 2.0);
        player.heading = 0;
        switchRescueBot(saved.id);
        sfx.playRankUp();
        spawnBurstParticles(player.pos.x, player.pos.y + 2.5, player.pos.z, parseInt(saved.primaryColor.slice(1), 16), 24, 1.8);
        spawnSparkleGlints(player.pos.x, player.pos.y + 2.6, player.pos.z, 20);
        showToast("CUSTOM BOT BUILT!", `${formatCustomBotDisplayName(saved)} rolled out of the Rescue Bot Garage!`);
    });

    bindButton('btn-garage-save-buddy', () => {
        const saved = saveCurrentDraft();
        if (player.botType === saved.id) {
            switchRescueBot('BOULDER');
        }
        setBuddyBot(saved.id);
        closeBotGarage();
        sfx.playRankUp();
        showToast("CUSTOM WINGMAN READY!", `${formatCustomBotDisplayName(saved)} joined as your AI Buddy Bot!`);
    });

    bindButton('btn-garage-delete', () => {
        if (!_editingBotId) return;
        const delId = _editingBotId;
        progression.customBots = (progression.customBots || []).filter(c => c.id !== delId);
        if (player.botType === delId) {
            switchRescueBot('BOULDER');
        }
        if (buddyBot.botType === delId) {
            setBuddyBot(player.botType === 'HEATWAVE' ? 'BOULDER' : 'HEATWAVE');
        }
        removeCustomBotFromRuntime(delId);
        saveProgression({ immediate: true });
        updateBotRosterUI();

        _editingBotId = null;
        _draft.id = getNextAvailableCustomBotId();
        sfx.playSpeechPop();
        showToast("CUSTOM BOT REMOVED", "Slot freed in the Griffin Rock Bot Garage.");
        rebuildPreviewRig();
        renderGarageUIState();
    });
}

export function updateBotGarage(dt: number, now: number) {
    if (worldState.activeArea !== 'SURFACE') {
        if (_promptEl) _promptEl.classList.add('hidden');
        if (_garageOpen) closeBotGarage();
        return;
    }

    const nowSec = now * 0.001;

    // 1. Animate Garage Rooftop Emblem, Turntable Glow & Robotic Paint Arms
    if (_roofGearPivot) {
        _roofGearPivot.rotation.z += dt * 1.15;
    }
    if (_turntableDisc) {
        _turntableDisc.rotation.y += dt * (_garageOpen ? 0.65 : 0.28);
    }
    if (_bayPadRing) {
        _bayPadRing.rotation.z = nowSec * 0.85;
        _bayPadRing.scale.setScalar(1.0 + Math.sin(nowSec * 3.6) * 0.06);
    }
    if (_weldArmL && _weldArmR) {
        const armWave = Math.sin(nowSec * (_garageOpen ? 3.2 : 1.4)) * 0.22;
        _weldArmL.rotation.y = armWave;
        _weldArmR.rotation.y = -armWave;
    }

    // 2. Show Physical Garage Entry Prompt ONLY when standing/driving on the physical Garage Pad!
    if (!_promptEl) _promptEl = document.getElementById('garage-enter-prompt');
    if (_promptEl) {
        const showPrompt = !_garageOpen && isPlayerAtBotGaragePad();
        _promptEl.classList.toggle('hidden', !showPrompt);
    }

    // 3. While Garage is Open: Animate Live 3D Turntable Preview Rig & Frame Turntable Camera!
    if (_garageOpen && _previewRig) {
        if (garageGroup) garageGroup.visible = true;
        setPlayerAndBuddyHiddenForGarage(true);
        _previewYaw += dt * 0.65;
        _previewRig.root.rotation.y = _previewYaw;

        const targetM = (_previewMode === 'VEHICLE' || _previewMode === 'BOAT') ? 1.0 : 0.0;
        const targetD = _previewMode === 'DINO' ? 1.0 : 0.0;
        const targetB = _previewMode === 'BOAT' ? 1.0 : 0.0;
        _previewMorph = THREE.MathUtils.lerp(_previewMorph, targetM, Math.min(1, dt * 6.5));
        _previewDinoMorph = THREE.MathUtils.lerp(_previewDinoMorph, targetD, Math.min(1, dt * 6.5));
        _previewBoatMorph = THREE.MathUtils.lerp(_previewBoatMorph, targetB, Math.min(1, dt * 6.5));

        applyBotRigMorph(_previewRig, _previewMorph, _previewDinoMorph, nowSec * 2.2, 0, 0, now, 0, _previewBoatMorph);

        // Keep camera cleanly inside the Garage Bay framing the rotating custom bot on the left half of both 16:9 desktop & 4:3 iPad!
        _garageCamPos.set(GARAGE_POS.x + 3.8, _garageBaseY + 4.5, GARAGE_POS.z + 14.0);
        camera.position.lerp(_garageCamPos, Math.min(1, dt * 8.0));
        camera.lookAt(GARAGE_POS.x + 3.0, _garageBaseY + 2.8, GARAGE_POS.z + 1.5);
    }
}
