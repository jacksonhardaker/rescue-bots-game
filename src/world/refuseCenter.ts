// Griffin Rock Refuse & Recycling Center ("Trash-to-Energon" Industrial Complex)
// Features: Entrance Weighbridge Arch, Twin Counter-Rotating Crusher Drums, Overhead Scrap Magnet Crane,
// Animated Scrap Conveyor Belt, Doc Greene's Energon Converter Tower, & Salvage Mega Tipping Bay!
import * as THREE from 'three';
import { getTerrainHeight } from './terrain.js';
import { toonGrad3, toonGrad4, matDarkSteel, matChrome, applyCartoonInkOutlines } from '../rendering/materials.js';
import { mergeStaticMeshesInGroup } from '../rendering/meshOptimizer.js';
import { player, botRigs, worldColliders, registerCullableObject, worldState } from '../state/gameState.js';
import { progression, saveProgression, syncProgressionHUD } from '../progression/progression.js';
import { sfx } from '../audio/soundFX.js';
import { showToast, triggerNPCSpeech, type SpeechTarget } from '../ui/dialogs.js';
import { spawnBurstParticles, spawnSparkleGlints, spawnMagnetSparkParticles } from './emergencies.js';
import { MAX_SALVAGE_HOPPER_LOAD } from './dumpsters.js';
import { SVG_ICONS } from '../ui/icons.js';

export const REFUSE_CENTER_POS = { x: 485, z: 295 };
export const REFUSE_TIPPING_PAD = { x: 490, z: 295, r: 15.5 };
export const REFUSE_JUNCTION_POS = { x: 347.8, z: 211.5 };
export const REFUSE_GATE_POS = { x: 448.0, z: 295.0 };

export let refuseCenterGroup: THREE.Group | null = null;
let _recycleEmblemPivot: THREE.Group | null = null;
let _crusherDrumA: THREE.Group | null = null;
let _crusherDrumB: THREE.Group | null = null;
let _tippingPadRing: THREE.Mesh | null = null;
let _scrapCraneBoom: THREE.Group | null = null;
let _scrapMagnetGroup: THREE.Group | null = null;
const _conveyorBales: Array<{ mesh: THREE.Mesh; progress: number }> = [];
const _furnaceRings: THREE.Mesh[] = [];
const _tippingChevrons: THREE.Mesh[] = [];

let _hopperHudEl: HTMLElement | null = null;
let _hopperCountEl: HTMLElement | null = null;
let _hopperSubEl: HTMLElement | null = null;
let _hopperNavEl: HTMLElement | null = null;
let _hopperIconEl: HTMLElement | null = null;
let _hopperHudBound = false;
let _autoStopCooldown = 0;

const COMPASS_DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function buildRefuseCenterMesh() {
    const root = new THREE.Group();

    const matConcrete = new THREE.MeshToonMaterial({ color: 0x64748b, gradientMap: toonGrad3 });
    const matAsphalt = new THREE.MeshToonMaterial({ color: 0x334155, gradientMap: toonGrad3 });
    const matEcoGreen = new THREE.MeshToonMaterial({ color: 0x16a34a, gradientMap: toonGrad4 });
    const matLime = new THREE.MeshToonMaterial({ color: 0x84cc16, gradientMap: toonGrad3 });
    const matRecycleBlue = new THREE.MeshToonMaterial({ color: 0x0284c7, gradientMap: toonGrad3 });
    const matCraneYellow = new THREE.MeshToonMaterial({ color: 0xeab308, gradientMap: toonGrad3 });
    const matRustOrange = new THREE.MeshToonMaterial({ color: 0xc2410c, gradientMap: toonGrad3 });
    const matWallGrey = new THREE.MeshToonMaterial({ color: 0x94a3b8, gradientMap: toonGrad3 });
    const matPitVoid = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const matGlowLime = new THREE.MeshBasicMaterial({ color: 0xa3e635 });
    const matGlowCyan = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const matGlowGold = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    // 1. Reinforced Industrial Concrete Yard Apron (74m x 66m)
    const yardSlab = new THREE.Mesh(new THREE.BoxGeometry(74, 0.36, 66), matConcrete);
    yardSlab.position.set(0, 0.18, 0);
    yardSlab.receiveShadow = true;
    root.add(yardSlab);

    // Perimeter Safety Walls (leaving West Entrance [-37, z ∈ -12..+12] wide open!)
    const wallNorth = new THREE.Mesh(new THREE.BoxGeometry(74, 3.6, 1.8), matWallGrey);
    wallNorth.position.set(0, 1.8, -32.2);
    wallNorth.castShadow = true;
    const wallSouth = wallNorth.clone();
    wallSouth.position.set(0, 1.8, 32.2);
    const wallEast = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.6, 66), matWallGrey);
    wallEast.position.set(36.2, 1.8, 0);
    wallEast.castShadow = true;
    const wallWestN = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.6, 18), matWallGrey);
    wallWestN.position.set(-36.2, 1.8, -23.0);
    const wallWestS = wallWestN.clone();
    wallWestS.position.set(-36.2, 1.8, 23.0);
    root.add(wallNorth, wallSouth, wallEast, wallWestN, wallWestS);

    // Top Lime Safety Trim along Perimeter Walls
    const trimNorth = new THREE.Mesh(new THREE.BoxGeometry(74.2, 0.45, 2.0), matEcoGreen);
    trimNorth.position.set(0, 3.7, -32.2);
    const trimSouth = trimNorth.clone();
    trimSouth.position.set(0, 3.7, 32.2);
    const trimEast = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.45, 66.2), matEcoGreen);
    trimEast.position.set(36.2, 3.7, 0);
    root.add(trimNorth, trimSouth, trimEast);

    // 2. WEST ENTRANCE WEIGHBRIDGE SCALE & GRAND PORTAL ARCHWAY (at x = -35, z = 0)
    const weighDeck = new THREE.Mesh(new THREE.BoxGeometry(14, 0.28, 13.5), matAsphalt);
    weighDeck.position.set(-29, 0.42, 0);
    root.add(weighDeck);

    [-11.5, 11.5].forEach(gz => {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(2.8, 12.5, 2.8), matEcoGreen);
        tower.position.set(-35, 6.25, gz);
        tower.castShadow = true;
        const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.6, 3.4), matCraneYellow);
        baseBlock.position.set(-35, 0.8, gz);
        root.add(tower, baseBlock);
    });

    const archBeam = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 26.5), matRecycleBlue);
    archBeam.position.set(-35, 12.8, 0);
    archBeam.castShadow = true;
    const archGlowStrip = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.48, 23.5), matGlowLime);
    archGlowStrip.position.set(-35, 11.55, 0);
    archGlowStrip.userData.noOutline = true;
    root.add(archBeam, archGlowStrip);

    // Giant Spinning 3D Recycling Tri-Arrow Crown atop Entrance Arch!
    const recyclePivot = new THREE.Group();
    recyclePivot.position.set(-35, 16.8, 0);
    for (let a = 0; a < 3; a++) {
        const ang = (a * Math.PI * 2) / 3;
        const seg = new THREE.Group();
        seg.rotation.x = ang;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.72, 2.8), matLime);
        bar.position.set(0, 1.65, 0);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.35, 4).rotateX(Math.PI / 2), matGlowLime);
        tip.position.set(0, 1.65, 1.75);
        tip.userData.noOutline = true;
        seg.add(bar, tip);
        recyclePivot.add(seg);
    }
    root.add(recyclePivot);

    // Weighhouse Operator Booth beside Gate
    const booth = new THREE.Mesh(new THREE.BoxGeometry(5.5, 4.8, 5.2), matEcoGreen);
    booth.position.set(-28, 2.5, -11.8);
    booth.castShadow = true;
    const boothGlass = new THREE.Mesh(new THREE.BoxGeometry(5.7, 1.6, 3.8), matGlowCyan);
    boothGlass.position.set(-28, 3.1, -11.8);
    boothGlass.userData.noOutline = true;
    root.add(booth, boothGlass);

    // 3. SALVAGE MEGA TIPPING BAY & TWIN TOOTHED CRUSHER PIT (Center-East: x = +5..+24, z = 0)
    const tippingApron = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.45, 18.0), matAsphalt);
    tippingApron.position.set(5, 0.42, 0);
    tippingApron.receiveShadow = true;
    root.add(tippingApron);

    // Pulsing Target Ring on Tipping Pad
    const padRing = new THREE.Mesh(
        new THREE.RingGeometry(5.4, 6.6, 28).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xa3e635, side: THREE.DoubleSide })
    );
    padRing.position.set(5, 0.68, 0);
    padRing.userData.noOutline = true;
    root.add(padRing);

    // Guide Chevrons leading onto Tipping Bay
    const chevrons: THREE.Mesh[] = [];
    [-3.5, 0, 3.5].forEach((cx) => {
        const chev = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 8.5), matGlowLime.clone());
        chev.position.set(cx + 5, 0.67, 0);
        chev.userData.noOutline = true;
        root.add(chev);
        chevrons.push(chev);
    });

    // Heavy Concrete Wheel-Stop Curb before the Shredder Pit
    const wheelStop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.05, 16.8), matCraneYellow);
    wheelStop.position.set(13.6, 0.85, 0);
    root.add(wheelStop);

    // Sunken Mega Shredder & Crusher Pit Housing (x = 20.5, z = 0)
    const pitRim = new THREE.Mesh(new THREE.BoxGeometry(11.5, 2.6, 17.5), matDarkSteel);
    pitRim.position.set(20.2, 1.3, 0);
    pitRim.castShadow = true;
    const pitMouth = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.3, 14.6), matPitVoid);
    pitMouth.position.set(20.2, 2.62, 0);
    pitMouth.userData.noOutline = true;
    root.add(pitRim, pitMouth);

    // Twin Counter-Rotating Toothed Steel Crusher Drums inside the Pit!
    const buildCrusherDrum = (dx: number): THREE.Group => {
        const drumG = new THREE.Group();
        drumG.position.set(dx, 2.45, 0);
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 13.8, 14).rotateX(Math.PI / 2), matChrome);
        drumG.add(cyl);
        for (let t = 0; t < 12; t++) {
            const ang = (t / 12) * Math.PI * 2;
            const zOff = -5.5 + (t % 6) * 2.2;
            const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.95), matCraneYellow);
            tooth.position.set(Math.cos(ang) * 1.72, Math.sin(ang) * 1.72, zOff);
            tooth.rotation.z = ang;
            drumG.add(tooth);
        }
        root.add(drumG);
        return drumG;
    };
    const drumA = buildCrusherDrum(18.2);
    const drumB = buildCrusherDrum(22.2);

    // 4. INCLINED CONVEYOR BELT & DOC GREENE'S "TRASH-TO-ENERGON" CONVERTER TOWER (North-East: x = 22, z = -20)
    const beltFrame = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.75, 16.5), matDarkSteel);
    beltFrame.position.set(22.0, 4.8, -12.5);
    beltFrame.rotation.x = 0.34;
    beltFrame.castShadow = true;
    root.add(beltFrame);

    const bales: Array<{ mesh: THREE.Mesh; progress: number }> = [];
    const baleColors = [0x84cc16, 0x38bdf8, 0xfacc15, 0xf97316, 0xa855f7];
    for (let b = 0; b < 5; b++) {
        const bale = new THREE.Mesh(
            new THREE.BoxGeometry(1.85, 1.35, 1.85),
            new THREE.MeshToonMaterial({ color: baleColors[b % baleColors.length], gradientMap: toonGrad3 })
        );
        bale.castShadow = true;
        root.add(bale);
        bales.push({ mesh: bale, progress: b / 5 });
    }

    // Doc Greene's Trash-to-Energon Converter Furnace Tower (x = 22, z = -23.5)
    const furnaceBase = new THREE.Mesh(new THREE.BoxGeometry(13.5, 11.5, 11.5), matRecycleBlue);
    furnaceBase.position.set(22.0, 5.8, -23.5);
    furnaceBase.castShadow = true;
    const furnaceCore = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 16.5, 14), matEcoGreen);
    furnaceCore.position.set(22.0, 9.5, -23.5);
    furnaceCore.castShadow = true;
    root.add(furnaceBase, furnaceCore);

    const fRings: THREE.Mesh[] = [];
    [11.5, 14.0, 16.5].forEach((ry, idx) => {
        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(4.65 - idx * 0.2, 0.36, 8, 20).rotateX(Math.PI / 2),
            idx % 2 === 0 ? matGlowCyan : matGlowLime
        );
        ring.position.set(22.0, ry, -23.5);
        ring.userData.noOutline = true;
        root.add(ring);
        fRings.push(ring);
    });

    // Twin Clean-Steam Stacks + Golden Energon Output Chute facing the yard
    [-3.2, 3.2].forEach(sx => {
        const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 6.5, 10), matChrome);
        stack.position.set(22.0 + sx, 19.5, -25.5);
        root.add(stack);
    });
    const outputChute = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.8, 4.5), matCraneYellow);
    outputChute.position.set(14.0, 2.2, -23.5);
    const chuteGlow = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.8, 0.4), matGlowGold);
    chuteGlow.position.set(11.8, 2.2, -23.5);
    chuteGlow.userData.noOutline = true;
    root.add(outputChute, chuteGlow);

    // 5. COLORFUL SCRAP MOUNTAIN & ANIMATED OVERHEAD ELECTROMAGNET CRANE (South-East: x = 4, z = 21)
    const scrapMound = new THREE.Group();
    scrapMound.position.set(8.0, 0.35, 21.5);
    const moundBase = new THREE.Mesh(new THREE.ConeGeometry(11.5, 6.8, 9), matDarkSteel);
    moundBase.position.y = 3.2;
    moundBase.scale.set(1.25, 1.0, 0.82);
    scrapMound.add(moundBase);

    const scrapHulls = [
        { x: -4.5, y: 2.2, z: -2.0, c: 0xef4444, rx: 0.3, ry: 0.6 },
        { x: 4.2, y: 2.5, z: -1.5, c: 0x3b82f6, rx: -0.25, ry: -0.5 },
        { x: 0.5, y: 4.8, z: 0.2, c: 0xeab308, rx: 0.4, ry: 1.1 },
        { x: -2.2, y: 3.8, z: 2.2, c: 0xa855f7, rx: -0.3, ry: 0.2 },
        { x: 3.4, y: 3.6, z: 2.4, c: 0xf97316, rx: 0.2, ry: -0.8 },
        { x: -6.5, y: 1.4, z: 1.5, c: 0x10b981, rx: 0.15, ry: 0.4 }
    ];
    scrapHulls.forEach(sh => {
        const carBlock = new THREE.Mesh(
            new THREE.BoxGeometry(3.8, 1.45, 2.2),
            new THREE.MeshToonMaterial({ color: sh.c, gradientMap: toonGrad3 })
        );
        carBlock.position.set(sh.x, sh.y, sh.z);
        carBlock.rotation.set(sh.rx, sh.ry, 0.18);
        carBlock.castShadow = true;
        scrapMound.add(carBlock);
    });
    // Rusted I-Beams sticking out of Scrap Mound
    [-3.0, 2.8].forEach((bx, bi) => {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.65, 6.2, 0.65), matRustOrange);
        beam.position.set(bx, 4.2, bi === 0 ? -1.2 : 1.4);
        beam.rotation.set(0.45 * (bi === 0 ? 1 : -1), 0.3, 0.52);
        scrapMound.add(beam);
    });
    root.add(scrapMound);

    // Towering Yellow Scrap-Magnet Crane Pedestal & Rotating Boom (x = -6, z = 22)
    const cranePedestal = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.1, 11.5, 12), matCraneYellow);
    cranePedestal.position.set(-6.5, 5.75, 22.0);
    cranePedestal.castShadow = true;
    root.add(cranePedestal);

    const craneBoom = new THREE.Group();
    craneBoom.position.set(-6.5, 11.5, 22.0);

    const craneCab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.6, 4.8), matCraneYellow);
    craneCab.position.set(0, 1.8, 0);
    const jibArm = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.45, 18.5), matCraneYellow);
    jibArm.position.set(0, 3.6, 7.8);
    jibArm.rotation.x = -0.18;
    craneBoom.add(craneCab, jibArm);

    const magnetGroup = new THREE.Group();
    magnetGroup.position.set(0, 4.8, 15.6);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 6.2, 8), matDarkSteel);
    cable.position.y = -3.1;
    const magnetDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.95, 16), matRecycleBlue);
    magnetDisc.position.y = -6.2;
    const magnetGlow = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.25, 16), matGlowCyan);
    magnetGlow.position.y = -6.65;
    magnetGlow.userData.noOutline = true;
    magnetGroup.add(cable, magnetDisc, magnetGlow);
    craneBoom.add(magnetGroup);
    root.add(craneBoom);

    applyCartoonInkOutlines(root, 1.035, true);

    return {
        root,
        recyclePivot,
        drumA,
        drumB,
        padRing,
        chevrons,
        bales,
        fRings,
        craneBoom,
        magnetGroup
    };
}

export function initRefuseCenter(scene?: THREE.Scene | null) {
    const s = scene || (typeof window !== 'undefined' ? window.scene : null);
    if (!s) return;

    const built = buildRefuseCenterMesh();
    refuseCenterGroup = built.root;
    _recycleEmblemPivot = built.recyclePivot;
    _crusherDrumA = built.drumA;
    _crusherDrumB = built.drumB;
    _tippingPadRing = built.padRing;
    _scrapCraneBoom = built.craneBoom;
    _scrapMagnetGroup = built.magnetGroup;

    _conveyorBales.length = 0;
    _conveyorBales.push(...built.bales);
    _furnaceRings.length = 0;
    _furnaceRings.push(...built.fRings);
    _tippingChevrons.length = 0;
    _tippingChevrons.push(...built.chevrons);

    const gy = getTerrainHeight(REFUSE_CENTER_POS.x, REFUSE_CENTER_POS.z);
    refuseCenterGroup.position.set(REFUSE_CENTER_POS.x, gy, REFUSE_CENTER_POS.z);

    mergeStaticMeshesInGroup(refuseCenterGroup, [
        built.recyclePivot,
        built.drumA,
        built.drumB,
        built.padRing,
        built.craneBoom,
        ...built.bales.map(b => b.mesh),
        ...built.fRings,
        ...built.chevrons
    ]);

    s.add(refuseCenterGroup);
    registerCullableObject(refuseCenterGroup, REFUSE_CENTER_POS.x, gy + 14, REFUSE_CENTER_POS.z, 92);

    // Clean AABB & Cylinder Colliders keeping the West Gate & Central Tipping Courtyard 100% open & driveable!
    const cx = REFUSE_CENTER_POS.x;
    const cz = REFUSE_CENTER_POS.z;
    worldColliders.push({ x: cx, z: cz - 32.2, r: 37, halfW: 37, halfD: 1.2, type: 'BUILDING' }); // North wall
    worldColliders.push({ x: cx, z: cz + 32.2, r: 37, halfW: 37, halfD: 1.2, type: 'BUILDING' }); // South wall
    worldColliders.push({ x: cx + 36.2, z: cz, r: 33, halfW: 1.2, halfD: 33, type: 'BUILDING' }); // East wall
    worldColliders.push({ x: cx - 36.2, z: cz - 23.0, r: 9.0, halfW: 1.2, halfD: 9.0, type: 'BUILDING' }); // West-N wall
    worldColliders.push({ x: cx - 36.2, z: cz + 23.0, r: 9.0, halfW: 1.2, halfD: 9.0, type: 'BUILDING' }); // West-S wall
    worldColliders.push({ x: cx + 20.5, z: cz, r: 9.2, halfW: 6.2, halfD: 9.0, type: 'BUILDING' }); // Crusher pit guard
    worldColliders.push({ x: cx + 22.0, z: cz - 23.5, r: 7.5, halfW: 7.2, halfD: 6.2, type: 'BUILDING' }); // Converter furnace
    worldColliders.push({ x: cx + 8.0, z: cz + 21.5, r: 10.5, type: 'BUILDING' }); // Scrap mountain
    worldColliders.push({ x: cx - 6.5, z: cz + 22.0, r: 3.4, type: 'BUILDING' }); // Crane pedestal
    worldColliders.push({ x: cx - 28.0, z: cz - 11.8, r: 3.2, type: 'BUILDING' }); // Weighhouse booth
}

export function isPlayerInRefuseTippingBay(maxDist = REFUSE_TIPPING_PAD.r): boolean {
    if (worldState.activeArea !== 'SURFACE') return false;
    return Math.hypot(player.pos.x - REFUSE_TIPPING_PAD.x, player.pos.z - REFUSE_TIPPING_PAD.z) <= maxDist;
}

export function triggerSalvageRefuseDump(): boolean {
    if (player.botType !== 'SALVAGE' || worldState.activeArea !== 'SURFACE') return false;
    if ((player.refuseDumpTimer || 0) > 0 || player.dumpsterTimer > 0) return false;
    if (!isPlayerInRefuseTippingBay(17.5)) return false;

    player.refuseDumpTimer = 2.8;
    player.speed = 0;
    sfx.playTransform(false);

    const load = player.salvageHopperLoad || 0;
    showToast(
        "MEGA CRUSHER HOPPER UNLOAD!",
        load > 0
            ? `Salvage dumping ${load} Hopper Load${load > 1 ? 's' : ''} into the Trash-to-Energon Shredder!`
            : "Salvage dumping compacted scrap into the Trash-to-Energon Shredder!"
    );
    return true;
}

function syncSalvageHopperHUD() {
    if (!_hopperHudEl) _hopperHudEl = document.getElementById('salvage-hopper-hud');
    if (!_hopperHudEl) return;

    if (!_hopperHudBound) {
        _hopperHudBound = true;
        _hopperHudEl.addEventListener('click', (e) => {
            e.stopPropagation();
            const wy = getTerrainHeight(REFUSE_TIPPING_PAD.x, REFUSE_TIPPING_PAD.z) + 0.5;
            player.waypoint.set(REFUSE_TIPPING_PAD.x, wy, REFUSE_TIPPING_PAD.z);
            player.hasWaypoint = true;
            if (window.waypointGroup) {
                window.waypointGroup.position.set(REFUSE_TIPPING_PAD.x, wy, REFUSE_TIPPING_PAD.z);
                window.waypointGroup.visible = true;
            }
            sfx.playWaypointTap();
            showToast("REFUSE CENTER WAYPOINT SET", "Guided route set to Salvage's Mega Tipping Bay!");
        });
    }

    const load = player.salvageHopperLoad || 0;
    const inRefuseYard = Math.hypot(player.pos.x - REFUSE_CENTER_POS.x, player.pos.z - REFUSE_CENTER_POS.z) < 48.0;
    const shouldShow = worldState.activeArea === 'SURFACE' && player.botType === 'SALVAGE' && (load > 0 || inRefuseYard);

    if (!shouldShow) {
        _hopperHudEl.classList.add('hidden');
        return;
    }
    _hopperHudEl.classList.remove('hidden');

    if (!_hopperIconEl) _hopperIconEl = document.getElementById('salvage-hopper-icon');
    if (!_hopperCountEl) _hopperCountEl = document.getElementById('salvage-hopper-count');
    if (!_hopperSubEl) _hopperSubEl = document.getElementById('salvage-hopper-sub');
    if (!_hopperNavEl) _hopperNavEl = document.getElementById('salvage-hopper-nav');

    if (_hopperIconEl && !_hopperIconEl.innerHTML) {
        _hopperIconEl.innerHTML = SVG_ICONS.RECYCLE_CENTER || '';
    }
    if (_hopperCountEl) {
        _hopperCountEl.textContent = `SALVAGE HOPPER: ${load}/${MAX_SALVAGE_HOPPER_LOAD}`;
    }

    const dx = REFUSE_TIPPING_PAD.x - player.pos.x;
    const dz = REFUSE_TIPPING_PAD.z - player.pos.z;
    const dist = Math.hypot(dx, dz);

    if (_hopperSubEl) {
        _hopperSubEl.textContent = dist <= 17.5
            ? 'In Tipping Bay! Press Action to Dump Hopper!'
            : (load >= MAX_SALVAGE_HOPPER_LOAD ? 'Hopper FULL! Tap to navigate to Refuse Center!' : 'Collect trash cans, dumpsters & ocean garbage or dump at Refuse Center');
    }
    if (_hopperNavEl) {
        if (dist <= 17.5) {
            _hopperNavEl.textContent = 'READY TO DUMP!';
        } else {
            const ang = Math.atan2(dx, -dz);
            const dirIdx = ((Math.round((ang * 8) / (Math.PI * 2)) % 8) + 8) % 8;
            _hopperNavEl.textContent = `DUMP • ${Math.round(dist)}m ${COMPASS_DIRS[dirIdx]}`;
        }
    }
}

export function updateRefuseCenter(dt: number, now: number) {
    if (worldState.activeArea !== 'SURFACE') {
        if (_hopperHudEl) _hopperHudEl.classList.add('hidden');
        return;
    }

    const nowSec = now * 0.001;
    const isDumping = (player.refuseDumpTimer || 0) > 0;
    const speedMult = isDumping ? 3.4 : 1.0;

    if (_autoStopCooldown > 0) _autoStopCooldown = Math.max(0, _autoStopCooldown - dt);

    // 1. Animate Refuse Center Machinery when nearby (within 240m)
    const distToCenter = Math.hypot(player.pos.x - REFUSE_CENTER_POS.x, player.pos.z - REFUSE_CENTER_POS.z);
    if (distToCenter < 240) {
        if (_recycleEmblemPivot) {
            _recycleEmblemPivot.rotation.x = nowSec * 1.4;
        }
        if (_crusherDrumA && _crusherDrumB) {
            _crusherDrumA.rotation.z += dt * 3.2 * speedMult;
            _crusherDrumB.rotation.z -= dt * 3.2 * speedMult;
        }
        if (_tippingPadRing) {
            _tippingPadRing.rotation.z = nowSec * 0.9;
            _tippingPadRing.scale.setScalar(1.0 + Math.sin(nowSec * 4.2) * 0.06);
        }
        if (_tippingChevrons.length > 0) {
            const activeIdx = Math.floor(now / 220) % _tippingChevrons.length;
            _tippingChevrons.forEach((ch, idx) => {
                (ch.material as THREE.MeshBasicMaterial).color.setHex(idx === activeIdx ? 0xfacc15 : 0xa3e635);
            });
        }
        // Animate Scrap Bales riding up the inclined conveyor belt into the converter furnace!
        for (let i = 0; i < _conveyorBales.length; i++) {
            const b = _conveyorBales[i];
            b.progress = (b.progress + dt * 0.22 * speedMult) % 1.0;
            const zLocal = THREE.MathUtils.lerp(-5.0, -19.5, b.progress);
            const yLocal = THREE.MathUtils.lerp(2.6, 7.6, b.progress);
            b.mesh.position.set(22.0, yLocal, zLocal);
            b.mesh.rotation.x = 0.34;
        }
        // Pulse Converter Furnace Induction Rings
        for (let i = 0; i < _furnaceRings.length; i++) {
            const pulse = 1.0 + Math.sin(nowSec * (isDumping ? 10 : 4) + i * 1.3) * (isDumping ? 0.14 : 0.06);
            _furnaceRings[i].scale.setScalar(pulse);
        }
        // Sweep Overhead Electromagnetic Scrap Crane between Scrap Mountain & Crusher Pit
        if (_scrapCraneBoom && _scrapMagnetGroup) {
            const sweepSin = Math.sin(nowSec * 0.65);
            _scrapCraneBoom.rotation.y = 1.45 + sweepSin * 0.72;
            _scrapMagnetGroup.position.y = 4.8 + Math.cos(nowSec * 1.3) * 1.15;
            if (Math.random() < 0.06 && refuseCenterGroup) {
                spawnMagnetSparkParticles(REFUSE_CENTER_POS.x + 6, REFUSE_CENTER_POS.z ? getTerrainHeight(REFUSE_CENTER_POS.x, REFUSE_CENTER_POS.z) + 6.5 : 11, REFUSE_CENTER_POS.z + 18, 2);
            }
        }
    }

    // 2. Auto-trigger hopper dump if Salvage drives onto the Tipping Pad with a loaded hopper and stops!
    if (
        player.botType === 'SALVAGE' &&
        (player.salvageHopperLoad || 0) > 0 &&
        !isDumping &&
        player.dumpsterTimer <= 0 &&
        _autoStopCooldown <= 0 &&
        isPlayerInRefuseTippingBay(11.5) &&
        Math.abs(player.speed) < 1.8
    ) {
        triggerSalvageRefuseDump();
    }

    // 3. Active Salvage Refuse Center Hopper Unload Sequence
    if (isDumping) {
        const nextTimer = Math.max(0, (player.refuseDumpTimer || 0) - dt);
        player.refuseDumpTimer = nextTimer;
        player.speed = 0;

        const progress = 1.0 - nextTimer / 2.8;
        const salvageRig = botRigs?.SALVAGE;
        const loaderArms = salvageRig?.salvageLoaderArms as THREE.Object3D | undefined;
        if (loaderArms) {
            loaderArms.rotation.x = -Math.sin(progress * Math.PI) * Math.PI * 0.75;
        }
        if (salvageRig?.backAttachment) {
            salvageRig.backAttachment.rotation.x = -Math.sin(progress * Math.PI) * 0.48;
        }

        // Massive cascading scrap stream from Salvage into the roaring Crusher Pit!
        if (Math.random() < 0.85) {
            const pitWorldX = REFUSE_CENTER_POS.x + 19.5 + (Math.random() - 0.5) * 3.0;
            const pitWorldZ = REFUSE_CENTER_POS.z + (Math.random() - 0.5) * 6.5;
            const pitWorldY = getTerrainHeight(REFUSE_CENTER_POS.x, REFUSE_CENTER_POS.z) + 3.4;
            spawnBurstParticles(pitWorldX, pitWorldY, pitWorldZ, 0x84cc16, 4, 1.4);
            spawnBurstParticles(pitWorldX, pitWorldY, pitWorldZ, 0x38bdf8, 3, 1.3);
            spawnBurstParticles(pitWorldX, pitWorldY, pitWorldZ, 0xfacc15, 3, 1.2);
            if (Math.random() < 0.35) sfx.playRockBreak();
        }

        if (nextTimer <= 0) {
            if (loaderArms) loaderArms.rotation.x = 0;
            if (salvageRig?.backAttachment) salvageRig.backAttachment.rotation.x = 0;

            const dumpedUnits = player.salvageHopperLoad || 0;
            player.salvageHopperLoad = 0;
            _autoStopCooldown = 5.0;

            const bonusCubes = 2 + dumpedUnits;
            const heroPtsEarned = 6 + bonusCubes * 2;

            progression.totalEnergonCubes = (Number(progression.totalEnergonCubes) || 0) + bonusCubes;
            progression.totalRefuseDumps = (Number(progression.totalRefuseDumps) || 0) + 1;
            saveProgression();
            syncProgressionHUD();

            const chuteX = REFUSE_CENTER_POS.x + 11.5;
            const chuteZ = REFUSE_CENTER_POS.z - 23.5;
            const chuteY = getTerrainHeight(REFUSE_CENTER_POS.x, REFUSE_CENTER_POS.z) + 3.0;
            spawnBurstParticles(chuteX, chuteY, chuteZ, 0x22d3ee, 28, 2.1);
            spawnBurstParticles(chuteX, chuteY, chuteZ, 0xfacc15, 24, 1.9);
            spawnSparkleGlints(player.pos.x, player.pos.y + 3.0, player.pos.z, 26);

            sfx.playEnergyCharge();
            sfx.playRankUp();

            showToast(
                "TRASH-TO-ENERGON CONVERSION COMPLETE!",
                `+${heroPtsEarned} Hero Pts • +${bonusCubes} Energon Cubes Created!`
            );
            triggerNPCSpeech(
                "SALVAGE",
                "Refuse Center Master",
                dumpedUnits > 0
                    ? `Now THAT'S recycling! Converted ${dumpedUnits} hopper loads straight into pure Griffin Rock Energon!`
                    : "Hopper dumped and shredded! Doc Greene's converter turned that scrap right into clean Energon!",
                player as unknown as SpeechTarget,
                false
            );
        }
    }

    syncSalvageHopperHUD();
}
