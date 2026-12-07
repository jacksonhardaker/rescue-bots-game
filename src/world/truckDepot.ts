// Griffin Rock Truck Depot & Articulated Semi-Truck Trailer Swapper
// Allows Semi-Truck Rescue Bots (OPTIMUS, CHASE, HEATWAVE) to swap articulated trailers
// (Signature, Flatbed, Car Carrier, Energon Tanker, Log Hauler, Mobile Crane) at the Truck Depot!
import * as THREE from 'three';
import type { BotRig, SemiTrailerType } from '../types/game.js';
import {
    toonGrad3, toonGrad4, matDarkSteel, matChrome, matTire, applyCartoonInkOutlines
} from '../rendering/materials.js';
import { mergeStaticMeshesInGroup } from '../rendering/meshOptimizer.js';
import { scene as mainScene } from '../rendering/scene.js';
import { getTerrainHeight } from './terrain.js';
import { attachBuildingHolidayDecor } from './seasonal.js';
import {
    player, botRigs, worldColliders, worldState, registerCullableObject
} from '../state/gameState.js';
import {
    progression, saveProgression, isBotDocked, setBotDocked, SEMI_TRAILER_BOTS
} from '../progression/progression.js';
import { sfx } from '../audio/soundFX.js';
import { showToast } from '../ui/dialogs.js';
import { spawnBurstParticles, spawnSparkleGlints } from './emergencies.js';
import { SVG_ICONS } from '../ui/icons.js';
import { bindButton } from '../ui/hud.js';
import { setPlayerMode, syncHUDToActiveBot } from '../physics/player.js';
import { isBotGarageOpen } from './garage.js';

export const TRUCK_DEPOT_POS = { x: -165, z: 225 };
export const TRUCK_DEPOT_PAD_POS = { x: -165, z: 225, r: 16.5 };

export interface SemiTrailerCatalogEntry {
    id: SemiTrailerType;
    name: string;
    subtitle: string;
    iconKey: string;
}

export const SEMI_TRAILER_CATALOG: readonly SemiTrailerCatalogEntry[] = [
    {
        id: 'SIGNATURE',
        name: 'SIGNATURE RESCUE TRAILER',
        subtitle: 'Original Hero Mega Trailer',
        iconKey: 'TRAILER_SIGNATURE'
    },
    {
        id: 'FLATBED',
        name: 'HEAVY STEEL FLATBED',
        subtitle: 'Low-Boy Deck • Energon Crates',
        iconKey: 'TRAILER_FLATBED'
    },
    {
        id: 'CAR_CARRIER',
        name: 'DOUBLE-DECK CAR CARRIER',
        subtitle: '2-Tier Hauler • 3 Rescue Cars',
        iconKey: 'TRAILER_CAR_CARRIER'
    },
    {
        id: 'ENERGON_TANKER',
        name: 'CHROME ENERGON TANKER',
        subtitle: 'Pressurized Fuel Cylinder',
        iconKey: 'TRAILER_ENERGON_TANKER'
    },
    {
        id: 'LOG_HAULER',
        name: 'TIMBER & BEAM HAULER',
        subtitle: 'Redwood Logs • Steel I-Beams',
        iconKey: 'TRAILER_LOG_HAULER'
    },
    {
        id: 'MOBILE_CRANE',
        name: 'ARTICULATED CRANE RIG',
        subtitle: 'Slewing Turret • Rescue Hook',
        iconKey: 'TRAILER_MOBILE_CRANE'
    }
];

export let truckDepotGroup: THREE.Group | null = null;
let _depotGantrySign: THREE.Object3D | null = null;
let _depotPadRing: THREE.Mesh | null = null;
let _depotOpen = false;
let _depotPromptEl: HTMLElement | null = null;
let _depotUiBound = false;

export function isTruckDepotOpen(): boolean {
    return _depotOpen;
}

export function isSemiTrailerBot(botType: string): boolean {
    return SEMI_TRAILER_BOTS.includes(botType);
}

export function isPlayerAtTruckDepotPad(): boolean {
    if (worldState.activeArea !== 'SURFACE') return false;
    return Math.hypot(player.pos.x - TRUCK_DEPOT_PAD_POS.x, player.pos.z - TRUCK_DEPOT_PAD_POS.z) <= TRUCK_DEPOT_PAD_POS.r;
}

function addStandardTrailerChassisAndWheels(group: THREE.Group, deckY = 1.15) {
    // Fifth-wheel kingpin tongue & main steel I-beam chassis
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.34, 10.6), matDarkSteel);
    frame.position.set(0, deckY - 0.16, -5.5);
    const hitchNeck = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.26, 1.5), matDarkSteel);
    hitchNeck.position.set(0, deckY - 0.12, -0.45);
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.36, 0.34), matChrome);
    rearBumper.position.set(0, 0.72, -10.85);
    group.add(frame, hitchNeck, rearBumper);

    // Tail lights
    const matTail = new THREE.MeshBasicMaterial({ color: 0xff2222 });
    [-1.02, 1.02].forEach(sx => {
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.12), matTail);
        tl.position.set(sx, 0.88, -10.98);
        tl.userData.noOutline = true;
        group.add(tl);
    });

    // Dual tandem rear axles (4 heavy semi wheels)
    const wheelGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.52, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.56, 10);
    hubGeo.rotateZ(Math.PI / 2);
    [-7.8, -9.45].forEach(wz => {
        [-1.36, 1.36].forEach(wx => {
            const w = new THREE.Mesh(wheelGeo, matTire);
            w.position.set(wx, 0.68, wz);
            const h = new THREE.Mesh(hubGeo, matChrome);
            h.position.set(wx, 0.68, wz);
            group.add(w, h);
        });
    });
}

/**
 * Builds an articulated 3D semi-truck trailer sized identically to Optimus/Chase/Heatwave's
 * megaTrailer so it mounts directly into `rig.trailerHitch` and articulates cleanly around corners.
 */
export function buildSemiTrailerMesh(
    trailerType: SemiTrailerType,
    botAccentHex = 0xf59e0b
): THREE.Group {
    const group = new THREE.Group();
    group.userData.isMegaPart = true;

    const matAmber = new THREE.MeshToonMaterial({ color: 0xf59e0b, gradientMap: toonGrad3 });
    const matAccent = new THREE.MeshToonMaterial({ color: botAccentHex, gradientMap: toonGrad4 });
    const matOak = new THREE.MeshToonMaterial({ color: 0xb45309, gradientMap: toonGrad3 });
    const matCyanGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const matWhite = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: toonGrad3 });

    addStandardTrailerChassisAndWheels(group, 1.22);

    if (trailerType === 'FLATBED') {
        // Heavy Steel & Timber Low-Boy Flatbed Deck with Yellow Safety Rails & Energon Cargo Crates!
        const deck = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.24, 10.7), matOak);
        deck.position.set(0, 1.34, -5.5);
        const headacheRack = new THREE.Mesh(new THREE.BoxGeometry(2.92, 2.35, 0.28), matDarkSteel);
        headacheRack.position.set(0, 2.55, -0.38);
        const rackBar = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.22, 0.34), matAmber);
        rackBar.position.set(0, 3.55, -0.38);
        group.add(deck, headacheRack, rackBar);

        // Side rub rails & stake pockets
        [-1.48, 1.48].forEach(sx => {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 10.6), matAmber);
            rail.position.set(sx, 1.42, -5.5);
            group.add(rail);
            for (let sz = -1.2; sz >= -9.8; sz -= 2.15) {
                const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 0.14), matDarkSteel);
                post.position.set(sx, 1.85, sz);
                group.add(post);
            }
        });

        // Stacked Rescue Cargo: Glowing Energon Crate, Industrial Generator Box & Tiedown Straps
        const crate1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.45, 2.6), new THREE.MeshToonMaterial({ color: 0x0284c7, gradientMap: toonGrad3 }));
        crate1.position.set(0, 2.18, -2.6);
        const crateGlow = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.35, 2.1), matCyanGlow);
        crateGlow.position.set(0, 2.18, -2.6);
        crateGlow.userData.noOutline = true;

        const crate2 = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.25, 2.8), new THREE.MeshToonMaterial({ color: 0x65a30d, gradientMap: toonGrad3 }));
        crate2.position.set(0, 2.08, -6.0);

        const spareWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.55, 14).rotateX(Math.PI / 2), matTire);
        spareWheel.position.set(0, 1.78, -9.1);
        const spareHub = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.6, 10).rotateX(Math.PI / 2), matAmber);
        spareHub.position.set(0, 1.78, -9.1);

        // Yellow cargo tiedown straps over crates
        [-2.0, -3.2, -5.3, -6.7].forEach(sz => {
            const strap = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.08, 0.14), matAmber);
            strap.position.set(0, 2.92, sz);
            group.add(strap);
        });
        group.add(crate1, crateGlow, crate2, spareWheel, spareHub);
    } else if (trailerType === 'CAR_CARRIER') {
        // Double-Deck Yellow-and-Steel Auto Carrier Hauling 3 Colorful Rescue Cars!
        const lowerDeck = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.22, 10.6), matDarkSteel);
        lowerDeck.position.set(0, 1.32, -5.5);
        const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.2, 9.6), matAmber);
        upperDeck.position.set(0, 3.18, -5.2);
        const rearRamp = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.75, 0.18), matAmber);
        rearRamp.position.set(0, 2.15, -10.72);
        rearRamp.rotation.x = 0.24;
        group.add(lowerDeck, upperDeck, rearRamp);

        [-1.36, 1.36].forEach(sx => {
            [-0.8, -5.2, -9.6].forEach(sz => {
                const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.05, 0.22), matAmber);
                post.position.set(sx, 2.25, sz);
                group.add(post);
            });
            const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 9.5), matAccent);
            sideRail.position.set(sx, 3.45, -5.2);
            group.add(sideRail);
        });

        const makeMiniCar = (colorHex: number, y: number, z: number) => {
            const cg = new THREE.Group();
            cg.position.set(0, y, z);
            const carMat = new THREE.MeshToonMaterial({ color: colorHex, gradientMap: toonGrad3 });
            const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.65, 3.15), carMat);
            body.position.y = 0.45;
            const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.52, 1.55), matCyanGlow);
            cabin.position.set(0, 0.96, -0.1);
            cabin.userData.noOutline = true;
            const roof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.12, 1.58), carMat);
            roof.position.set(0, 1.24, -0.1);
            cg.add(body, cabin, roof);
            return cg;
        };

        group.add(
            makeMiniCar(0xef4444, 3.3, -2.5),
            makeMiniCar(0x38bdf8, 3.3, -7.2),
            makeMiniCar(0x22c55e, 1.44, -4.8)
        );
    } else if (trailerType === 'ENERGON_TANKER') {
        // Gleaming Cylindrical Chrome Pressurized Energon Fuel Tanker!
        const tankCyl = new THREE.Mesh(
            new THREE.CylinderGeometry(1.42, 1.42, 9.6, 18).rotateX(Math.PI / 2),
            matChrome
        );
        tankCyl.position.set(0, 2.68, -5.5);
        const capF = new THREE.Mesh(new THREE.SphereGeometry(1.42, 14, 10), matChrome);
        capF.position.set(0, 2.68, -0.7);
        capF.scale.set(1, 1, 0.45);
        const capB = new THREE.Mesh(new THREE.SphereGeometry(1.42, 14, 10), matChrome);
        capB.position.set(0, 2.68, -10.3);
        capB.scale.set(1, 1, 0.45);

        // Glowing Cyan Energon Level Windows & Structural Hazard Rings
        [-1.36, 1.36].forEach(sx => {
            const sight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 6.8), matCyanGlow);
            sight.position.set(sx, 2.68, -5.5);
            sight.userData.noOutline = true;
            group.add(sight);
        });
        [-2.2, -5.5, -8.8].forEach(rz => {
            const band = new THREE.Mesh(
                new THREE.CylinderGeometry(1.48, 1.48, 0.34, 18).rotateX(Math.PI / 2),
                matAccent
            );
            band.position.set(0, 2.68, rz);
            group.add(band);
        });
        const catwalk = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.14, 8.8), matDarkSteel);
        catwalk.position.set(0, 4.18, -5.5);
        group.add(tankCyl, capF, capB, catwalk);
    } else if (trailerType === 'LOG_HAULER') {
        // Industrial Timber & Heavy Steel Beam Hauler!
        const deck = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.22, 10.6), matDarkSteel);
        deck.position.set(0, 1.32, -5.5);
        const guard = new THREE.Mesh(new THREE.BoxGeometry(2.88, 2.65, 0.28), matAmber);
        guard.position.set(0, 2.68, -0.38);
        group.add(deck, guard);

        // Stanchion bolsters
        [-1.42, 1.42].forEach(sx => {
            [-1.8, -5.5, -9.2].forEach(sz => {
                const st = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.5, 0.22), matAmber);
                st.position.set(sx, 2.55, sz);
                group.add(st);
            });
        });

        // Stacked Redwood Logs
        const logMat1 = new THREE.MeshToonMaterial({ color: 0x92400e, gradientMap: toonGrad3 });
        const logMat2 = new THREE.MeshToonMaterial({ color: 0x78350f, gradientMap: toonGrad3 });
        const logGeo = new THREE.CylinderGeometry(0.42, 0.42, 9.8, 10).rotateX(Math.PI / 2);
        const logPositions: Array<[number, number]> = [
            [-0.86, 1.84], [0, 1.84], [0.86, 1.84],
            [-0.45, 2.56], [0.45, 2.56],
            [0, 3.26]
        ];
        logPositions.forEach(([lx, ly], idx) => {
            const log = new THREE.Mesh(logGeo, idx % 2 === 0 ? logMat1 : logMat2);
            log.position.set(lx, ly, -5.5);
            group.add(log);
        });
    } else {
        // MOBILE_CRANE: Flatbed Base with Slewing Yellow Hydraulic Crane Turret, Lattice Boom & Hook!
        const deck = new THREE.Mesh(new THREE.BoxGeometry(2.94, 0.26, 10.6), matDarkSteel);
        deck.position.set(0, 1.35, -5.5);
        const outriggerF = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.36, 0.55), matAmber);
        outriggerF.position.set(0, 1.18, -1.6);
        const outriggerR = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.36, 0.55), matAmber);
        outriggerR.position.set(0, 1.18, -9.5);
        const turret = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.55, 2.5), matAmber);
        turret.position.set(0, 2.25, -7.4);
        const cabWin = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 1.1), matCyanGlow);
        cabWin.position.set(0.65, 2.48, -6.5);
        cabWin.userData.noOutline = true;
        const counterweight = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.1, 0.95), matWhite);
        counterweight.position.set(0, 2.15, -9.05);

        const boom = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.82, 8.6), matAmber);
        boom.position.set(0, 3.95, -4.2);
        boom.rotation.x = 0.26;
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6), matChrome);
        cable.position.set(0, 4.15, -0.3);
        const hook = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 6, 10, Math.PI * 1.4), matDarkSteel);
        hook.position.set(0, 3.12, -0.3);
        group.add(deck, outriggerF, outriggerR, turret, cabWin, counterweight, boom, cable, hook);
    }

    applyCartoonInkOutlines(group, 1.035, true);
    return group;
}

/**
 * Equips the saved (or requested) semi-truck trailer on OPTIMUS, CHASE, or HEATWAVE
 * directly inside their articulated `trailerHitch`!
 */
export function applyEquippedSemiTrailer(botType: string, overrideType?: SemiTrailerType): void {
    if (!isSemiTrailerBot(botType)) return;
    const rig = botRigs?.[botType] as (BotRig & { trailerHitch?: THREE.Object3D; megaTrailer?: THREE.Object3D }) | undefined;
    if (!rig || !rig.trailerHitch) return;

    // Cache the original signature trailer on first swap so players can always switch back!
    if (!rig.signatureMegaTrailer && rig.megaTrailer) {
        rig.signatureMegaTrailer = rig.megaTrailer;
    }

    const desired: SemiTrailerType = overrideType || progression.semiTrailers?.[botType] || 'SIGNATURE';
    if (!progression.semiTrailers) {
        progression.semiTrailers = { OPTIMUS: 'SIGNATURE', CHASE: 'SIGNATURE', HEATWAVE: 'SIGNATURE' };
    }
    progression.semiTrailers[botType] = desired;

    // Remove any previously swapped custom trailer mesh
    if (rig.megaTrailer && rig.megaTrailer !== rig.signatureMegaTrailer && rig.megaTrailer.parent) {
        rig.megaTrailer.parent.remove(rig.megaTrailer);
    }

    if (desired === 'SIGNATURE') {
        if (rig.signatureMegaTrailer) {
            if (!rig.signatureMegaTrailer.parent) {
                rig.trailerHitch.add(rig.signatureMegaTrailer);
            }
            rig.megaTrailer = rig.signatureMegaTrailer;
            rig.signatureMegaTrailer.visible = Boolean(rig.isMega);
        }
    } else {
        if (rig.signatureMegaTrailer) {
            rig.signatureMegaTrailer.visible = false;
        }
        const accentHex = botType === 'OPTIMUS' ? 0xdc2626 : (botType === 'CHASE' ? 0x2563eb : 0xf97316);
        const nextTrailer = buildSemiTrailerMesh(desired, accentHex);
        nextTrailer.visible = Boolean(rig.isMega);
        rig.trailerHitch.add(nextTrailer);
        rig.megaTrailer = nextTrailer;
    }
    rig.customTrailerType = desired;
}

export function applyAllSavedSemiTrailers(): void {
    SEMI_TRAILER_BOTS.forEach(botKey => {
        applyEquippedSemiTrailer(botKey);
    });
}

function buildTruckDepotBuildingMesh() {
    const root = new THREE.Group();

    const matConcrete = new THREE.MeshToonMaterial({ color: 0x334155, gradientMap: toonGrad3 });
    const matSlate = new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap: toonGrad3 });
    const matAmber = new THREE.MeshToonMaterial({ color: 0xf59e0b, gradientMap: toonGrad3 });
    const matCrimson = new THREE.MeshToonMaterial({ color: 0xb91c1c, gradientMap: toonGrad4 });
    const matCyanGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const matGoldGlow = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    // Wide Concrete Yard Apron (52m x 42m)
    const yardPad = new THREE.Mesh(new THREE.BoxGeometry(52, 0.36, 42), matConcrete);
    yardPad.position.set(0, 0.18, 0);
    yardPad.receiveShadow = true;
    root.add(yardPad);

    // Drive-Through Steel Gantry Hitch Bay (Center X = 0, open North & South!)
    [-11.5, 11.5].forEach(px => {
        [-11.5, 0, 11.5].forEach(pz => {
            const col = new THREE.Mesh(new THREE.BoxGeometry(1.4, 11.2, 1.4), matAmber);
            col.position.set(px, 5.6, pz);
            col.castShadow = true;
            const foot = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.2, 2.1), matDarkSteel);
            foot.position.set(px, 0.6, pz);
            root.add(col, foot);
        });
    });

    const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(25.8, 1.4, 26.2), matSlate);
    canopyRoof.position.set(0, 11.6, 0);
    canopyRoof.castShadow = true;
    const canopyStripe = new THREE.Mesh(new THREE.BoxGeometry(26.4, 0.58, 26.8), matCrimson);
    canopyStripe.position.set(0, 10.75, 0);
    root.add(canopyRoof, canopyStripe);

    // Overhead Yellow Bridge Crane Beam Inside Gantry
    const craneBeam = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.85, 1.3), matAmber);
    craneBeam.position.set(0, 9.6, 0);
    const hoistBox = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 1.6), matDarkSteel);
    hoistBox.position.set(0, 8.9, 0);
    root.add(craneBeam, hoistBox);

    // Dispatch Office Wing on the West Side (-20, 0, -6)
    const office = new THREE.Mesh(new THREE.BoxGeometry(10.5, 7.2, 16.0), matSlate);
    office.position.set(-20.2, 3.6, -4.5);
    office.castShadow = true;
    const officeRoof = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.7, 16.8), matCrimson);
    officeRoof.position.set(-20.2, 7.5, -4.5);
    const officeWin = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.6, 11.5), matCyanGlow);
    officeWin.position.set(-14.85, 4.2, -4.5);
    officeWin.userData.noOutline = true;
    root.add(office, officeRoof, officeWin);

    // Rooftop Rotating Illuminated "TRUCK DEPOT" Emblem Sign
    const signPivot = new THREE.Group();
    signPivot.position.set(0, 15.2, 0);
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(12.5, 2.8, 1.0), matCrimson);
    const signTrim = new THREE.Mesh(new THREE.BoxGeometry(13.0, 3.3, 0.75), matGoldGlow);
    signTrim.userData.noOutline = true;
    const truckSil = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.25, 1.15), matGoldGlow);
    truckSil.position.set(-1.2, 0.1, 0);
    truckSil.userData.noOutline = true;
    const cabSil = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.55, 1.15), matCyanGlow);
    cabSil.position.set(3.6, 0.22, 0);
    cabSil.userData.noOutline = true;
    signPivot.add(signBoard, signTrim, truckSil, cabSil);
    root.add(signPivot);

    // Glowing Drive-Through Hitch Pad Ring on Ground
    const padRing = new THREE.Mesh(
        new THREE.RingGeometry(5.6, 7.2, 32).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    padRing.position.set(0, 0.42, 0);
    padRing.userData.noOutline = true;
    root.add(padRing);

    // Parked Display Trailers on East Yard Stalls (+19.5) so players spot the Truck Depot from afar!
    const displayTypes: Array<{ t: SemiTrailerType; z: number }> = [
        { t: 'FLATBED', z: -6.5 },
        { t: 'ENERGON_TANKER', z: 11.5 }
    ];
    displayTypes.forEach(({ t, z }) => {
        const disp = buildSemiTrailerMesh(t, 0xf59e0b);
        disp.position.set(19.2, 0.36, z);
        disp.rotation.y = Math.PI * 0.5;
        root.add(disp);
    });

    const holidayDecor = attachBuildingHolidayDecor(root, 25.8, 12.2, 26.2, 10.6);
    applyCartoonInkOutlines(root, 1.035, true);

    return { root, signPivot, padRing, holidayDecor };
}

export function initTruckDepot(targetScene?: THREE.Scene | null): void {
    const s = targetScene || mainScene || (typeof window !== 'undefined' ? window.scene : null);
    if (!s) return;

    if (truckDepotGroup) s.remove(truckDepotGroup);
    const built = buildTruckDepotBuildingMesh();
    truckDepotGroup = built.root;
    _depotGantrySign = built.signPivot;
    _depotPadRing = built.padRing;

    const gy = getTerrainHeight(TRUCK_DEPOT_POS.x, TRUCK_DEPOT_POS.z);
    truckDepotGroup.position.set(TRUCK_DEPOT_POS.x, gy, TRUCK_DEPOT_POS.z);
    mergeStaticMeshesInGroup(truckDepotGroup, [
        built.signPivot,
        built.padRing,
        built.holidayDecor
    ]);
    s.add(truckDepotGroup);
    registerCullableObject(truckDepotGroup, TRUCK_DEPOT_POS.x, gy + 10, TRUCK_DEPOT_POS.z, 72);

    // Solid colliders ONLY on office wing & east display stalls — center drive-through lane stays 100% open!
    worldColliders.push({ x: TRUCK_DEPOT_POS.x - 20.2, z: TRUCK_DEPOT_POS.z - 4.5, r: 9.0, halfW: 5.8, halfD: 8.5, type: 'BUILDING' });
    worldColliders.push({ x: TRUCK_DEPOT_POS.x + 19.2, z: TRUCK_DEPOT_POS.z - 6.5, r: 5.5, halfW: 5.6, halfD: 2.2, type: 'BUILDING' });
    worldColliders.push({ x: TRUCK_DEPOT_POS.x + 19.2, z: TRUCK_DEPOT_POS.z + 11.5, r: 5.5, halfW: 5.6, halfD: 2.2, type: 'BUILDING' });

    bindTruckDepotUI();
}

function renderTruckDepotModal(): void {
    const botKey = player.botType;
    const isEligible = isSemiTrailerBot(botKey);
    const curTrailer: SemiTrailerType = (progression.semiTrailers?.[botKey] || 'SIGNATURE');

    const subtitleEl = document.getElementById('depot-modal-subtitle');
    if (subtitleEl) {
        subtitleEl.textContent = isEligible
            ? `Active Semi-Truck: ${botKey} • Pick any articulated trailer`
            : 'Switch to Optimus Prime, Chase, or Heatwave to swap semi-truck trailers!';
    }

    const gridEl = document.getElementById('depot-trailer-grid');
    if (!gridEl) return;

    gridEl.innerHTML = SEMI_TRAILER_CATALOG.map(entry => {
        const active = isEligible && curTrailer === entry.id;
        const iconSvg = SVG_ICONS[entry.iconKey] || SVG_ICONS.TRAILER_FLATBED || '';
        return `<button type="button" data-trailer="${entry.id}" ${isEligible ? '' : 'disabled'} class="depot-trailer-btn p-2.5 rounded-2xl border-2 flex items-center gap-2.5 text-left cursor-pointer" style="background: ${active ? 'linear-gradient(135deg, #b45309 0%, #1e293b 100%)' : '#1e293b'}; border-color: ${active ? '#facc15' : '#475569'}; color: #ffffff; opacity: ${isEligible ? '1' : '0.55'};">
            <span class="w-9 h-9 shrink-0 flex items-center justify-center rounded-xl p-1" style="background: #0f172a; border: 1px solid #334155;">${iconSvg}</span>
            <span class="min-w-0 flex-1">
                <span class="block text-xs font-black tracking-wide leading-tight">${entry.name}</span>
                <span class="block text-[10px] font-medium" style="color: #cbd5e1;">${entry.subtitle}</span>
            </span>
        </button>`;
    }).join('');

    if (isEligible) {
        gridEl.querySelectorAll<HTMLElement>('.depot-trailer-btn').forEach(btn => {
            btn.onclick = () => {
                const tId = btn.dataset.trailer as SemiTrailerType | undefined;
                if (!tId) return;
                equipTrailerAtDepot(botKey, tId);
            };
        });
    }
}

export function equipTrailerAtDepot(botKey: string, trailerType: SemiTrailerType): void {
    if (!isSemiTrailerBot(botKey)) return;

    // Auto-mount into Semi-Truck Mega mode if not already docked (confirmed user preference!)
    if (!isBotDocked(botKey)) {
        setBotDocked(botKey, true);
    }
    const rig = botRigs?.[botKey];
    if (rig) {
        rig.isMega = true;
    }

    applyEquippedSemiTrailer(botKey, trailerType);
    if (player.mode !== 'VEHICLE') {
        setPlayerMode('VEHICLE');
    }

    saveProgression({ immediate: true });
    syncHUDToActiveBot();
    sfx.playRankUp();
    spawnBurstParticles(player.pos.x, player.pos.y + 2.4, player.pos.z, 0xfacc15, 22, 1.7);
    spawnSparkleGlints(player.pos.x, player.pos.y + 2.6, player.pos.z, 18);

    const meta = SEMI_TRAILER_CATALOG.find(e => e.id === trailerType);
    showToast('SEMI-TRUCK TRAILER HITCHED!', `${botKey} mounted the ${meta?.name || trailerType}!`);
    closeTruckDepot();
}

export function openTruckDepot(): void {
    if (worldState.activeArea !== 'SURFACE') return;
    _depotOpen = true;
    player.speed = 0;
    player.hasWaypoint = false;
    if (window.waypointGroup) window.waypointGroup.visible = false;

    const modal = document.getElementById('truck-depot-modal');
    if (modal) modal.classList.remove('hidden');
    if (_depotPromptEl) _depotPromptEl.classList.add('hidden');

    sfx.playDiscoveryChime();
    renderTruckDepotModal();
}

export function closeTruckDepot(): void {
    _depotOpen = false;
    const modal = document.getElementById('truck-depot-modal');
    if (modal) modal.classList.add('hidden');
}

function bindTruckDepotUI(): void {
    if (_depotUiBound || typeof document === 'undefined') return;
    _depotUiBound = true;

    const iconPrompt = document.getElementById('depot-enter-icon');
    if (iconPrompt) iconPrompt.innerHTML = SVG_ICONS.TRUCK_DEPOT || '';
    const iconModal = document.getElementById('depot-modal-icon');
    if (iconModal) iconModal.innerHTML = SVG_ICONS.TRUCK_DEPOT || '';

    bindButton('btn-open-truck-depot', () => openTruckDepot());
    bindButton('btn-close-truck-depot', () => closeTruckDepot());
}

export function updateTruckDepot(dt: number, now: number): void {
    if (worldState.activeArea !== 'SURFACE') {
        if (_depotPromptEl) _depotPromptEl.classList.add('hidden');
        if (_depotOpen) closeTruckDepot();
        return;
    }

    const nowSec = now * 0.001;
    if (_depotGantrySign) {
        _depotGantrySign.rotation.y += dt * 0.72;
    }
    if (_depotPadRing) {
        _depotPadRing.rotation.z = nowSec * 0.75;
        _depotPadRing.scale.setScalar(1.0 + Math.sin(nowSec * 3.4) * 0.06);
    }

    if (!_depotPromptEl) _depotPromptEl = document.getElementById('truck-depot-prompt');
    if (_depotPromptEl) {
        const showPrompt = !_depotOpen && !isBotGarageOpen() && isPlayerAtTruckDepotPad() && isSemiTrailerBot(player.botType);
        _depotPromptEl.classList.toggle('hidden', !showPrompt);
    }
}
