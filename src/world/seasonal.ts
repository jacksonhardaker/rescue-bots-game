// Seasonal December Winter Wonderland: Outdoor Ice Skating Rink, Giant Town Christmas Tree & Building Holiday Decor
import * as THREE from 'three';
import type { ColliderItem } from '../types/game.js';
import { toonGrad3, toonGrad4, applyCartoonInkOutlines } from '../rendering/materials.js';
import { mergeStaticMeshesInGroup } from '../rendering/meshOptimizer.js';
import { getTerrainHeight } from './terrain.js';
import { player, worldColliders, worldState, registerCullableObject } from '../state/gameState.js';
import { isWinterSeasonActive } from '../settings/settings.js';
import { createHumanNPCMesh } from './npcModels.js';

type HumanNPCRig = ReturnType<typeof createHumanNPCMesh>;

export const ICE_RINK_POS = { x: -64, z: 116, rx: 14.5, rz: 11.5 };
export const XMAS_TREE_POS = { x: -26, z: 114 };

export let seasonalRootGroup: THREE.Group | null = null;

interface TwinkleBulbEntry {
    mesh: THREE.Mesh;
    baseScale: number;
    phase: number;
}

interface IceSkaterEntry {
    rig: HumanNPCRig;
    phase: number;
    speed: number;
    rx: number;
    rz: number;
    dir: number;
}

const _holidayDecorGroups: THREE.Group[] = [];
const _seasonalColliders: ColliderItem[] = [];
const _twinkleBulbs: TwinkleBulbEntry[] = [];
const _iceSkaters: IceSkaterEntry[] = [];
let _treeStarPivot: THREE.Group | null = null;

const BULB_PALETTE = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xe879f9];
const BULB_MATS = BULB_PALETTE.map(c => new THREE.MeshBasicMaterial({ color: c }));
const sharedBulbGeo = new THREE.SphereGeometry(0.24, 7, 6);
const sharedSnowTrimMat = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: toonGrad3 });
const sharedWreathMat = new THREE.MeshToonMaterial({ color: 0x15803d, gradientMap: toonGrad4 });
const sharedRibbonMat = new THREE.MeshToonMaterial({ color: 0xdc2626, gradientMap: toonGrad3 });

/**
 * Returns true if world coordinates (x, z) are on the frozen ice sheet of the Town Plaza Ice Skating Rink
 * while the Winter / December season is active.
 */
export function isPointOnIceRink(x: number, z: number): boolean {
    if (!isWinterSeasonActive()) return false;
    const nx = (x - ICE_RINK_POS.x) / (ICE_RINK_POS.rx - 0.6);
    const nz = (z - ICE_RINK_POS.z) / (ICE_RINK_POS.rz - 0.6);
    return (nx * nx + nz * nz) <= 1.0;
}

/**
 * Attaches snowy roof-eave trim, colorful roofline fairy lights, and a front holiday wreath + red bow
 * to any Griffin Rock building. Returns the child group so callers using mergeStaticMeshesInGroup can
 * pass it in the exclude list, allowing live toggling between Winter and Summer in Settings!
 */
export function attachBuildingHolidayDecor(
    buildingGroup: THREE.Group,
    w: number,
    h: number,
    d: number,
    wreathYOffset?: number
): THREE.Group {
    const decor = new THREE.Group();
    decor.name = 'holidayDecor';

    // 1. Fluffy Snow Cap Trim along Front & Back Roof Eaves
    const snowCapGeo = new THREE.BoxGeometry(w + 1.35, 0.42, 0.95);
    const frontSnow = new THREE.Mesh(snowCapGeo, sharedSnowTrimMat);
    frontSnow.position.set(0, h + 0.25, d * 0.5 + 0.35);
    frontSnow.userData.noOutline = true;
    const backSnow = new THREE.Mesh(snowCapGeo, sharedSnowTrimMat);
    backSnow.position.set(0, h + 0.25, -d * 0.5 - 0.35);
    backSnow.userData.noOutline = true;
    decor.add(frontSnow, backSnow);

    // 2. Colorful Glowing Holiday String-Light Bulbs along Front & Side Roof Eaves
    const frontBulbCount = Math.max(5, Math.floor(w / 2.2));
    for (let i = 0; i <= frontBulbCount; i++) {
        const bx = -w * 0.5 + (i / frontBulbCount) * w;
        const sag = Math.sin((i / frontBulbCount) * Math.PI) * 0.18;
        const bulbF = new THREE.Mesh(sharedBulbGeo, BULB_MATS[i % BULB_MATS.length]);
        bulbF.position.set(bx, h - 0.12 - sag, d * 0.5 + 0.52);
        bulbF.userData.noOutline = true;
        decor.add(bulbF);

        const bulbB = new THREE.Mesh(sharedBulbGeo, BULB_MATS[(i + 2) % BULB_MATS.length]);
        bulbB.position.set(bx, h - 0.12 - sag, -d * 0.5 - 0.52);
        bulbB.userData.noOutline = true;
        decor.add(bulbB);
    }

    const sideBulbCount = Math.max(4, Math.floor(d / 2.6));
    for (let j = 1; j < sideBulbCount; j++) {
        const bz = -d * 0.5 + (j / sideBulbCount) * d;
        const bulbL = new THREE.Mesh(sharedBulbGeo, BULB_MATS[(j + 1) % BULB_MATS.length]);
        bulbL.position.set(-w * 0.5 - 0.48, h - 0.15, bz);
        bulbL.userData.noOutline = true;
        const bulbR = new THREE.Mesh(sharedBulbGeo, BULB_MATS[(j + 3) % BULB_MATS.length]);
        bulbR.position.set(w * 0.5 + 0.48, h - 0.15, bz);
        bulbR.userData.noOutline = true;
        decor.add(bulbL, bulbR);
    }

    // 3. Evergreen Holiday Wreath & Bright Red Bow on the Front Facade
    const wy = wreathYOffset ?? Math.min(h - 2.2, 5.4);
    const wreathGroup = new THREE.Group();
    wreathGroup.position.set(0, wy, d * 0.5 + 0.34);

    const wreathRing = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.34, 8, 16), sharedWreathMat);
    wreathGroup.add(wreathRing);

    const bowCenter = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 0.36), sharedRibbonMat);
    bowCenter.position.set(0, -0.98, 0.18);
    const bowTailL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.85, 0.22), sharedRibbonMat);
    bowTailL.position.set(-0.24, -1.42, 0.16);
    bowTailL.rotation.z = 0.28;
    const bowTailR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.85, 0.22), sharedRibbonMat);
    bowTailR.position.set(0.24, -1.42, 0.16);
    bowTailR.rotation.z = -0.28;
    wreathGroup.add(bowCenter, bowTailL, bowTailR);

    // 4 tiny golden berries on the wreath
    for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + 0.6;
        const berry = new THREE.Mesh(sharedBulbGeo, BULB_MATS[1]);
        berry.scale.setScalar(0.75);
        berry.position.set(Math.cos(ang) * 1.05, Math.sin(ang) * 1.05, 0.26);
        berry.userData.noOutline = true;
        wreathGroup.add(berry);
    }
    decor.add(wreathGroup);

    decor.visible = isWinterSeasonActive();
    buildingGroup.add(decor);
    _holidayDecorGroups.push(decor);
    return decor;
}

function buildIceSkatingRinkGroup(baseY: number): THREE.Group {
    const rinkGroup = new THREE.Group();
    rinkGroup.position.set(ICE_RINK_POS.x, baseY, ICE_RINK_POS.z);

    const rx = ICE_RINK_POS.rx;
    const rz = ICE_RINK_POS.rz;
    const zRatio = rz / rx;

    const matSnowBank = new THREE.MeshToonMaterial({ color: 0xf1f5f9, gradientMap: toonGrad3 });
    const matCedarBoard = new THREE.MeshToonMaterial({ color: 0xb45309, gradientMap: toonGrad3 });
    const matBoardCap = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: toonGrad3 });
    const matIceSurface = new THREE.MeshToonMaterial({ color: 0xbae6fd, gradientMap: toonGrad4 });
    const matCandyRed = new THREE.MeshToonMaterial({ color: 0xdc2626, gradientMap: toonGrad3 });
    const matCocoaWood = new THREE.MeshToonMaterial({ color: 0x78350f, gradientMap: toonGrad3 });
    const matWarmWindow = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    // 1. Outer Fluffy Snow Berm Base
    const snowBase = new THREE.Mesh(new THREE.CylinderGeometry(rx + 1.5, rx + 2.2, 0.26, 36), matSnowBank);
    snowBase.scale.set(1.0, 1.0, zRatio);
    snowBase.position.y = 0.13;
    rinkGroup.add(snowBase);

    // 2. Mirror-Smooth Frozen Cyan-White Ice Sheet + Red Center Face-Off Markings
    const iceDisc = new THREE.Mesh(new THREE.CylinderGeometry(rx, rx, 0.32, 36), matIceSurface);
    iceDisc.scale.set(1.0, 1.0, zRatio);
    iceDisc.position.y = 0.18;
    iceDisc.receiveShadow = true;
    rinkGroup.add(iceDisc);

    const centerRing = new THREE.Mesh(
        new THREE.RingGeometry(2.6, 3.05, 28).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
    );
    centerRing.position.y = 0.35;
    centerRing.userData.noOutline = true;
    const outerGlideRing = new THREE.Mesh(
        new THREE.RingGeometry(7.8, 8.15, 36).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe, side: THREE.DoubleSide })
    );
    outerGlideRing.scale.set(1.0, 1.0, zRatio);
    outerGlideRing.position.y = 0.35;
    outerGlideRing.userData.noOutline = true;
    rinkGroup.add(centerRing, outerGlideRing);

    // 3.Segmented Cedar Dasher Boards (Leaving East Entrance at angle ~0 wide open so Bots can skate right in!)
    const segCount = 24;
    for (let i = 0; i < segCount; i++) {
        const a0 = (i / segCount) * Math.PI * 2;
        const a1 = ((i + 1) / segCount) * Math.PI * 2;
        const aMid = (a0 + a1) * 0.5;
        // Leave East entrance open (aMid near 0 / 2π, facing the Christmas Tree at x = -26!)
        if (Math.cos(aMid) > 0.84) continue;

        const x0 = Math.cos(a0) * (rx + 0.35);
        const z0 = Math.sin(a0) * (rz + 0.35);
        const x1 = Math.cos(a1) * (rx + 0.35);
        const z1 = Math.sin(a1) * (rz + 0.35);
        const segLen = Math.hypot(x1 - x0, z1 - z0) + 0.25;
        const mx = (x0 + x1) * 0.5;
        const mz = (z0 + z1) * 0.5;
        const yaw = Math.atan2(x1 - x0, z1 - z0);

        const board = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.15, segLen), matCedarBoard);
        board.position.set(mx, 0.72, mz);
        board.rotation.y = yaw;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, segLen + 0.05), matBoardCap);
        cap.position.set(mx, 1.35, mz);
        cap.rotation.y = yaw;
        rinkGroup.add(board, cap);
    }

    // 4. Candy-Cane Light Posts & Overhead Twinkling Festoon Lights around the Rink
    const postAngles = [0.42, 1.15, 1.95, 2.75, 3.55, 4.35, 5.15, 5.86];
    const postTops: THREE.Vector3[] = [];
    postAngles.forEach((ang, idx) => {
        const px = Math.cos(ang) * (rx + 1.15);
        const pz = Math.sin(ang) * (rz + 1.15);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.8, 8), idx % 2 === 0 ? matCandyRed : matBoardCap);
        pole.position.set(px, 2.4, pz);
        rinkGroup.add(pole);

        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.9, 8), idx % 2 === 0 ? matBoardCap : matCandyRed);
        stripe.position.set(px, 3.2, pz);
        rinkGroup.add(stripe);

        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), matWarmWindow);
        lantern.position.set(px, 5.0, pz);
        lantern.userData.noOutline = true;
        rinkGroup.add(lantern);
        postTops.push(new THREE.Vector3(px, 4.85, pz));
    });

    // Overhead bulb festoons connecting adjacent rink posts
    for (let p = 0; p < postTops.length; p++) {
        const nextP = (p + 1) % postTops.length;
        // Skip string across East entrance if desired? Actually 4.85m high overhead arch looks super festive and bots fit easily!
        const A = postTops[p];
        const B = postTops[nextP];
        for (let b = 1; b <= 4; b++) {
            const t = b / 5;
            const sag = Math.sin(t * Math.PI) * 0.45;
            const bulb = new THREE.Mesh(sharedBulbGeo, BULB_MATS[(p + b) % BULB_MATS.length]);
            bulb.position.set(
                THREE.MathUtils.lerp(A.x, B.x, t),
                THREE.MathUtils.lerp(A.y, B.y, t) - sag,
                THREE.MathUtils.lerp(A.z, B.z, t)
            );
            bulb.userData.noOutline = true;
            rinkGroup.add(bulb);
        }
    }

    // 5. Cozy Hot Cocoa & Skate Rental Chalet on the West Apron (local x = -18.5, z = 0)
    const chalet = new THREE.Group();
    chalet.position.set(-18.5, 0, 0);
    const cabinBody = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.2, 7.2), matCocoaWood);
    cabinBody.position.y = 2.1;
    const cabinRoof = new THREE.Mesh(new THREE.ConeGeometry(5.4, 2.6, 4), matCandyRed);
    cabinRoof.position.y = 5.4;
    cabinRoof.rotation.y = Math.PI * 0.25;
    const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.35, 7.8), matSnowBank);
    roofSnow.position.y = 4.25;
    const counterShelf = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.28, 4.6), matBoardCap);
    counterShelf.position.set(2.95, 2.0, 0);
    const warmWin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.5, 4.0), matWarmWindow);
    warmWin.position.set(2.82, 2.75, 0);
    warmWin.userData.noOutline = true;
    chalet.add(cabinBody, cabinRoof, roofSnow, counterShelf, warmWin);
    rinkGroup.add(chalet);

    applyCartoonInkOutlines(rinkGroup, 1.03, true);
    mergeStaticMeshesInGroup(rinkGroup);

    // 6. Spawn 5 Animated Ice-Skating Citizens Gliding in Smooth Figure-8 Loops!
    _iceSkaters.length = 0;
    const sweaterColors = [0xdc2626, 0x16a34a, 0x2563eb, 0x9333ea, 0xea580c];
    const hatColors = [0xf8fafc, 0xdc2626, 0xfacc15, 0x38bdf8, 0x22c55e];
    const skinTones = [0xfcd34d, 0xfbbf24, 0xd97706, 0xfde68a, 0xb45309];
    const hairColors = [0x451a03, 0x1e293b, 0x92400e, 0xca8a04, 0x0f172a];

    for (let s = 0; s < 5; s++) {
        const rig = createHumanNPCMesh({
            shirtColor: sweaterColors[s],
            skinColor: skinTones[s],
            hairColor: hairColors[s]
        });
        rig.radioGem.visible = false;
        // Add cozy winter knit beanie + pom-pom + chrome skate blades!
        const beanie = new THREE.Mesh(
            new THREE.SphereGeometry(0.62, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
            new THREE.MeshToonMaterial({ color: hatColors[s], gradientMap: toonGrad3 })
        );
        beanie.position.y = 0.42;
        const pom = new THREE.Mesh(new THREE.SphereGeometry(0.20, 8, 8), matBoardCap);
        pom.position.y = 1.05;
        rig.head.add(beanie, pom);

        const bladeGeo = new THREE.BoxGeometry(0.12, 0.14, 0.72);
        const bladeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
        const bladeL = new THREE.Mesh(bladeGeo, bladeMat);
        bladeL.position.set(0, -1.42, 0.08);
        const bladeR = new THREE.Mesh(bladeGeo, bladeMat);
        bladeR.position.set(0, -1.42, 0.08);
        rig.leftLegPivot.add(bladeL);
        rig.rightLegPivot.add(bladeR);

        rig.root.scale.setScalar(0.88);
        rinkGroup.add(rig.root);

        _iceSkaters.push({
            rig,
            phase: (s / 5) * Math.PI * 2,
            speed: 0.72 + (s % 3) * 0.14,
            rx: 6.2 + (s % 2) * 3.8,
            rz: 4.8 + ((s + 1) % 2) * 3.0,
            dir: s % 2 === 0 ? 1 : -1
        });
    }

    const chaletCol: ColliderItem = {
        x: ICE_RINK_POS.x - 18.5,
        z: ICE_RINK_POS.z,
        r: 4.4,
        type: 'BUILDING',
        destroyed: !isWinterSeasonActive()
    };
    worldColliders.push(chaletCol);
    _seasonalColliders.push(chaletCol);

    return rinkGroup;
}

function buildColossalChristmasTreeGroup(baseY: number): THREE.Group {
    const treeGroup = new THREE.Group();
    treeGroup.position.set(XMAS_TREE_POS.x, baseY, XMAS_TREE_POS.z);

    const matPine = new THREE.MeshToonMaterial({ color: 0x14532d, gradientMap: toonGrad4 });
    const matPineBright = new THREE.MeshToonMaterial({ color: 0x15803d, gradientMap: toonGrad4 });
    const matTrunk = new THREE.MeshToonMaterial({ color: 0x78350f, gradientMap: toonGrad3 });
    const matSnowRim = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: toonGrad3 });
    const matStoneRing = new THREE.MeshToonMaterial({ color: 0x475569, gradientMap: toonGrad3 });
    const matGoldStar = new THREE.MeshBasicMaterial({ color: 0xfde047 });

    // 1. Snow-Filled Planter Ring & Sturdy Pine Trunk
    const curbRing = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.0, 0.75, 24), matStoneRing);
    curbRing.position.y = 0.38;
    const snowSkirt = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.4, 0.88, 24), matSnowRim);
    snowSkirt.position.y = 0.44;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.55, 4.6, 12), matTrunk);
    trunk.position.y = 2.3;
    trunk.castShadow = true;
    treeGroup.add(curbRing, snowSkirt, trunk);

    // 2. 10 Colorful Wrapped Holiday Present Boxes around the Tree Skirt!
    const giftColors = [0xef4444, 0x2563eb, 0x9333ea, 0xf59e0b, 0x10b981];
    const ribbonColors = [0xfde047, 0xf8fafc, 0xfde047, 0xdc2626, 0xf8fafc];
    for (let g = 0; g < 10; g++) {
        const ang = (g / 10) * Math.PI * 2 + 0.25;
        const dist = 3.25 + (g % 2) * 1.15;
        const gw = 1.15 + (g % 3) * 0.28;
        const gh = 0.95 + (g % 2) * 0.42;
        const gift = new THREE.Group();
        gift.position.set(Math.cos(ang) * dist, 0.85 + gh * 0.5, Math.sin(ang) * dist);
        gift.rotation.y = ang * 1.7;

        const box = new THREE.Mesh(
            new THREE.BoxGeometry(gw, gh, gw),
            new THREE.MeshToonMaterial({ color: giftColors[g % giftColors.length], gradientMap: toonGrad3 })
        );
        const ribMat = new THREE.MeshToonMaterial({ color: ribbonColors[g % ribbonColors.length], gradientMap: toonGrad3 });
        const ribA = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.08, gh + 0.08, 0.24), ribMat);
        const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.24, gh + 0.08, gw + 0.08), ribMat);
        gift.add(box, ribA, ribB);
        treeGroup.add(gift);
    }

    // 3. 5 Tiered Evergreen Cones Rising to 21.5m + Frosted Snow Rims
    const tiers = [
        { y: 5.6, r: 6.4, h: 5.6, mat: matPine },
        { y: 9.4, r: 5.3, h: 5.2, mat: matPineBright },
        { y: 13.0, r: 4.2, h: 4.8, mat: matPine },
        { y: 16.3, r: 3.1, h: 4.3, mat: matPineBright },
        { y: 19.3, r: 2.0, h: 3.8, mat: matPine }
    ];
    tiers.forEach(t => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 14), t.mat);
        cone.position.y = t.y;
        cone.castShadow = true;
        cone.receiveShadow = true;
        treeGroup.add(cone);

        const frostRim = new THREE.Mesh(new THREE.TorusGeometry(t.r * 0.92, 0.34, 7, 18).rotateX(Math.PI / 2), matSnowRim);
        frostRim.position.y = t.y - t.h * 0.44;
        frostRim.userData.noOutline = true;
        treeGroup.add(frostRim);
    });

    // 4. Shiny Metallic Ornaments around the Boughs
    const ornamentGeo = new THREE.SphereGeometry(0.42, 10, 8);
    const ornamentColors = [0xdc2626, 0xfacc15, 0x38bdf8, 0xe879f9, 0xf8fafc];
    for (let o = 0; o < 26; o++) {
        const frac = o / 26;
        const oy = 3.6 + frac * 15.6;
        const maxR = THREE.MathUtils.lerp(5.8, 1.35, frac);
        const ang = o * 2.39996; // Golden angle spiral
        const bauble = new THREE.Mesh(
            ornamentGeo,
            new THREE.MeshToonMaterial({ color: ornamentColors[o % ornamentColors.length], gradientMap: toonGrad4 })
        );
        bauble.position.set(Math.cos(ang) * maxR, oy, Math.sin(ang) * maxR);
        treeGroup.add(bauble);
    }

    applyCartoonInkOutlines(treeGroup, 1.03, true);

    // 5. 48 Spiraling Animated Twinkling Fairy-Light Bulbs + Blazing 3D Star Topper (excluded from static merge!)
    _twinkleBulbs.length = 0;
    const dynamicExcludes: THREE.Object3D[] = [];
    const fairyBulbGeo = new THREE.SphereGeometry(0.32, 8, 8);
    for (let b = 0; b < 48; b++) {
        const frac = b / 48;
        const by = 3.3 + frac * 17.2;
        const br = THREE.MathUtils.lerp(6.05, 0.95, frac);
        const ang = frac * Math.PI * 10.5;
        const bulb = new THREE.Mesh(fairyBulbGeo, BULB_MATS[b % BULB_MATS.length]);
        bulb.position.set(Math.cos(ang) * br, by, Math.sin(ang) * br);
        bulb.userData.noOutline = true;
        treeGroup.add(bulb);
        dynamicExcludes.push(bulb);
        _twinkleBulbs.push({ mesh: bulb, baseScale: 1.0, phase: b * 0.55 });
    }

    const starPivot = new THREE.Group();
    starPivot.position.set(0, 22.1, 0);
    const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(1.35, 0), matGoldStar);
    starCore.scale.set(1.0, 1.25, 0.48);
    starCore.userData.noOutline = true;
    const starCross = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), matGoldStar);
    starCross.rotation.z = Math.PI * 0.25;
    starCross.scale.set(1.0, 1.0, 0.42);
    starCross.userData.noOutline = true;
    const starHalo = new THREE.Mesh(
        new THREE.RingGeometry(1.45, 2.25, 24),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
    );
    starHalo.userData.noOutline = true;
    starPivot.add(starCore, starCross, starHalo);
    applyCartoonInkOutlines(starCore, 1.06, true);
    treeGroup.add(starPivot);
    _treeStarPivot = starPivot;
    dynamicExcludes.push(starPivot);

    mergeStaticMeshesInGroup(treeGroup, dynamicExcludes);

    const treeCol: ColliderItem = {
        x: XMAS_TREE_POS.x,
        z: XMAS_TREE_POS.z,
        r: 4.8,
        type: 'BUILDING',
        destroyed: !isWinterSeasonActive()
    };
    worldColliders.push(treeCol);
    _seasonalColliders.push(treeCol);

    return treeGroup;
}

export function syncSeasonalWorldTheme() {
    const winterActive = isWinterSeasonActive();
    if (seasonalRootGroup) {
        seasonalRootGroup.visible = winterActive;
    }
    for (let i = 0; i < _holidayDecorGroups.length; i++) {
        _holidayDecorGroups[i].visible = winterActive;
    }
    for (let i = 0; i < _seasonalColliders.length; i++) {
        _seasonalColliders[i].destroyed = !winterActive;
    }
}

export function initSeasonalWorld(targetScene?: THREE.Scene | null) {
    const s = targetScene || (typeof window !== 'undefined' ? window.scene : null);
    if (!s) return;

    if (seasonalRootGroup) {
        s.remove(seasonalRootGroup);
    }
    _seasonalColliders.length = 0;

    seasonalRootGroup = new THREE.Group();
    seasonalRootGroup.name = 'griffinRockWinterWonderland';

    const rinkY = getTerrainHeight(ICE_RINK_POS.x, ICE_RINK_POS.z);
    const rinkGroup = buildIceSkatingRinkGroup(rinkY);
    seasonalRootGroup.add(rinkGroup);
    registerCullableObject(rinkGroup, ICE_RINK_POS.x, rinkY + 4, ICE_RINK_POS.z, 42);

    const treeY = getTerrainHeight(XMAS_TREE_POS.x, XMAS_TREE_POS.z);
    const treeGroup = buildColossalChristmasTreeGroup(treeY);
    seasonalRootGroup.add(treeGroup);
    registerCullableObject(treeGroup, XMAS_TREE_POS.x, treeY + 12, XMAS_TREE_POS.z, 42);

    s.add(seasonalRootGroup);
    syncSeasonalWorldTheme();
}

export function updateSeasonalWorld(dt: number, now: number) {
    if (worldState.activeArea !== 'SURFACE' || !isWinterSeasonActive()) return;

    const distToPlaza = Math.hypot(player.pos.x - (-45), player.pos.z - 115);
    if (distToPlaza > 280) return;

    const nowSec = now * 0.001;

    // 1. Spin Blazing Golden Star & Twinkle 48 Spiral Fairy Bulbs on the Christmas Tree
    if (_treeStarPivot) {
        _treeStarPivot.rotation.y += dt * 1.35;
    }
    for (let i = 0; i < _twinkleBulbs.length; i++) {
        const b = _twinkleBulbs[i];
        const pulse = b.baseScale * (0.78 + 0.42 * (0.5 + 0.5 * Math.sin(nowSec * 5.2 + b.phase)));
        b.mesh.scale.setScalar(pulse);
    }

    // 2. Glide the 5 Ice-Skating Citizens along Smooth Figure-8 Curves across the Rink!
    for (let i = 0; i < _iceSkaters.length; i++) {
        const sk = _iceSkaters[i];
        const t = (nowSec * sk.speed + sk.phase) * sk.dir;
        const lx = Math.sin(t) * sk.rx;
        const lz = Math.sin(2.0 * t) * sk.rz * 0.68;
        const vx = Math.cos(t) * sk.rx * sk.dir;
        const vz = 2.0 * Math.cos(2.0 * t) * sk.rz * 0.68 * sk.dir;

        sk.rig.root.position.set(lx, 0.36, lz);
        sk.rig.root.rotation.y = Math.atan2(vx, vz);
        // Graceful banking lean into turns + alternating ice-skating leg push!
        const bank = -Math.sin(2.0 * t) * 0.16;
        sk.rig.root.rotation.z = bank;
        const glideCycle = Math.sin(nowSec * 5.6 + sk.phase);
        sk.rig.leftLegPivot.rotation.x = glideCycle * 0.42;
        sk.rig.rightLegPivot.rotation.x = -glideCycle * 0.42;
        sk.rig.leftArmPivot.rotation.x = -glideCycle * 0.35;
        sk.rig.rightArmPivot.rotation.x = glideCycle * 0.35;
        sk.rig.leftArmPivot.rotation.z = 0.22;
        sk.rig.rightArmPivot.rotation.z = -0.22;
    }
}
