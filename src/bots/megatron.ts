// 3D Cel-Shaded Model & Morph Builder for MEGATRON (Hidden Cybertronian Battle Tank Bot)
// Modes: Bot Mode (Fusion Cannon!) | Cybertronian Battle Tank (Vehicle) | Dreadnought Ironclad (Boat) | Giganotosaurus (Dino)
import * as THREE from 'three';
import {
    toonGrad3, toonGrad4, matDarkSteel, matChrome, matTire
} from '../rendering/materials.js';
import { buildMegatronBoat } from './botBoats.js';
import type { BotRig } from '../types/game.js';

export function buildMegatron(parts: BotRig) {
    // Classic Megatron Palette: Armored Silver, Gunmetal, Dark Steel, Decepticon Purple, Crimson Optics
    const matSilver = new THREE.MeshToonMaterial({ color: 0xcbd5e1, gradientMap: toonGrad4 });
    const matGunmetal = new THREE.MeshToonMaterial({ color: 0x475569, gradientMap: toonGrad4 });
    const matPurple = new THREE.MeshToonMaterial({ color: 0x9333ea, gradientMap: toonGrad4 });
    const matCrimsonGlow = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const matPurpleGlow = new THREE.MeshBasicMaterial({ color: 0xc084fc });
    const matFace = new THREE.MeshToonMaterial({ color: 0x94a3b8, gradientMap: toonGrad3 });

    // =========================================================================
    // 1. IMPOSING SILVER & PURPLE ARMORED TORSO
    // =========================================================================
    const chest = new THREE.Mesh(new THREE.BoxGeometry(2.85, 2.48, 2.1), matSilver);
    chest.castShadow = true;
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.25, 0.36), matGunmetal);
    chestPlate.position.set(0, 0.32, 0.98);
    const coreCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), matPurpleGlow);
    coreCrest.position.set(0, 0.36, 1.20);
    coreCrest.userData.noOutline = true;
    const absBlock = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 1.65), matGunmetal);
    absBlock.position.set(0, -1.16, 0);
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 1.65), matDarkSteel);
    pelvis.position.set(0, -1.56, 0);
    const backPack = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.05, 0.95), matGunmetal);
    backPack.position.set(0, 0.32, -1.24);
    const backTrim = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.35, 1.02), matPurple);
    backTrim.position.set(0, 1.05, -1.24);
    parts.torso.add(chest, chestPlate, coreCrest, absBlock, pelvis, backPack, backTrim);

    // =========================================================================
    // 2. ICONIC BUCKET HELMET & CRIMSON OPTICS
    // =========================================================================
    const helm = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.32, 1.38), matGunmetal);
    helm.castShadow = true;
    const brow = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.36, 1.44), matDarkSteel);
    brow.position.set(0, 0.56, 0.04);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.88, 0.24), matFace);
    face.position.set(0, -0.06, 0.62);
    [-0.24, 0.24].forEach(ex => {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.18), matCrimsonGlow);
        eye.position.set(ex, 0.16, 0.72);
        eye.userData.noOutline = true;
        parts.head.add(eye);
    });
    parts.head.add(helm, brow, face);

    // =========================================================================
    // 3. 6-JOINT ARTICULATED ARMS + SIGNATURE RIGHT-ARM FUSION CANNON!
    // =========================================================================
    const buildArm = (armG: THREE.Group, foreG: THREE.Group, handG: THREE.Group, side: number) => {
        const pauldron = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.24, 1.42), matSilver);
        pauldron.position.set(side * 0.16, 0.22, 0);
        pauldron.castShadow = true;
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.28, 1.46), matPurple);
        stripe.position.set(side * 0.16, 0.66, 0);
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.12, 0.9), matDarkSteel);
        upper.position.set(0, -0.82, 0);
        armG.add(pauldron, stripe, upper);

        foreG.position.set(0, -1.28, 0);
        armG.add(foreG);
        const forearm = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.54, 1.06), matSilver);
        forearm.position.set(0, -0.7, 0.04);
        const cuff = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.36, 1.12), matGunmetal);
        cuff.position.set(0, -1.18, 0.06);
        foreG.add(forearm, cuff);

        // Signature Oversized Right-Arm Fusion Cannon!
        if (side === 1) {
            const cannonBody = new THREE.Mesh(
                new THREE.CylinderGeometry(0.46, 0.56, 3.25, 12).rotateX(Math.PI / 2),
                matDarkSteel
            );
            cannonBody.position.set(0.68, -0.72, 0.55);
            const cannonRing = new THREE.Mesh(
                new THREE.CylinderGeometry(0.58, 0.58, 0.42, 12).rotateX(Math.PI / 2),
                matPurple
            );
            cannonRing.position.set(0.68, -0.72, 0.95);
            const muzzle = new THREE.Mesh(new THREE.CircleGeometry(0.36, 12), matPurpleGlow);
            muzzle.position.set(0.68, -0.72, 2.20);
            muzzle.userData.noOutline = true;
            foreG.add(cannonBody, cannonRing, muzzle);
        }

        handG.position.set(0, -1.42, 0.04);
        foreG.add(handG);
        const fist = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.62, 0.74), matDarkSteel);
        fist.position.set(0, -0.22, 0);
        handG.add(fist);
    };
    buildArm(parts.leftArm, parts.leftForearm, parts.leftHand, -1);
    buildArm(parts.rightArm, parts.rightForearm, parts.rightHand, 1);

    // =========================================================================
    // 4. 6-JOINT ARTICULATED LEGS
    // =========================================================================
    const buildLeg = (legG: THREE.Group, lowG: THREE.Group, footG: THREE.Group, side: number) => {
        const thigh = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.3, 1.04), matGunmetal);
        thigh.position.set(0, -0.6, 0);
        legG.add(thigh);

        lowG.position.set(0, -1.2, 0);
        legG.add(lowG);
        const knee = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.58, 0.5), matPurple);
        knee.position.set(0, 0, 0.48);
        const shin = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.68, 1.38), matSilver);
        shin.position.set(0, -0.69, 0.05);
        shin.castShadow = true;
        const treadBack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.56, 0.72), matTire);
        treadBack.position.set(side * 0.68, -0.78, -0.35);
        lowG.add(knee, shin, treadBack);

        footG.position.set(0, -1.5, 0);
        lowG.add(footG);
        const boot = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.56, 1.88), matGunmetal);
        boot.position.set(0, -0.18, 0.28);
        footG.add(boot);
    };
    buildLeg(parts.leftLeg, parts.leftLowerLeg, parts.leftFoot, -1);
    buildLeg(parts.rightLeg, parts.rightLowerLeg, parts.rightFoot, 1);

    // =========================================================================
    // 5. VEHICLE MODE: CYBERTRONIAN BATTLE TANK (Treads + Rotating Turret!)
    // =========================================================================
    const tankShell = new THREE.Group();
    tankShell.visible = false;
    parts.megatronTankShell = tankShell;
    parts.chassis.add(tankShell);

    // Armored Sloped Main Hull
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.25, 6.4), matSilver);
    hull.position.set(0, 1.18, 0.0);
    hull.castShadow = true;
    const glacis = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.72, 2.2), matGunmetal);
    glacis.position.set(0, 1.18, 3.35);
    glacis.rotation.x = 0.42;
    const energyTrim = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.24, 5.8), matPurple);
    energyTrim.position.set(0, 1.48, 0.0);
    const engineDeck = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.42, 1.85), matDarkSteel);
    engineDeck.position.set(0, 1.88, -2.15);

    // Twin Heavy Tank Treads & Road Wheels
    ([-1.75, 1.75] as const).forEach(tx => {
        const tread = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.28, 7.1), matTire);
        tread.position.set(tx, 0.72, 0.05);
        tread.castShadow = true;
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.56, 6.85), matGunmetal);
        skirt.position.set(tx, 1.22, 0.05);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 6.6), matPurple);
        trim.position.set(tx, 1.38, 0.05);
        tankShell.add(tread, skirt, trim);

        [-2.35, -0.8, 0.8, 2.35].forEach(wz => {
            const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.98, 10).rotateZ(Math.PI / 2), matChrome);
            w.position.set(tx, 0.46, wz);
            tankShell.add(w);
            parts.wheels.push(w);
        });
    });

    // Rotating Turret + Long Menacing Fusion Cannon Barrel!
    const turret = new THREE.Group();
    turret.position.set(0, 2.02, -0.25);
    const tHull = new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.15, 3.2), matSilver);
    tHull.position.y = 0.45;
    tHull.castShadow = true;
    const tCrown = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.34, 2.4), matGunmetal);
    tCrown.position.set(0, 1.15, -0.15);
    const tEye = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.24, 0.2), matCrimsonGlow);
    tEye.position.set(0, 0.62, 1.62);
    tEye.userData.noOutline = true;
    const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.42, 5.2, 12).rotateX(Math.PI / 2),
        matDarkSteel
    );
    barrel.position.set(0, 0.56, 3.85);
    const barrelBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.48, 0.48, 0.55, 12).rotateX(Math.PI / 2),
        matPurple
    );
    barrelBand.position.set(0, 0.56, 2.65);
    const muzzleGlow = new THREE.Mesh(new THREE.CircleGeometry(0.28, 12), matPurpleGlow);
    muzzleGlow.position.set(0, 0.56, 6.48);
    muzzleGlow.userData.noOutline = true;
    turret.add(tHull, tCrown, tEye, barrel, barrelBand, muzzleGlow);
    parts.megatronTurret = turret;

    tankShell.add(hull, glacis, energyTrim, engineDeck, turret);

    // =========================================================================
    // 6. DINO MODE: ARMORED GIGANOTOSAURUS (Apex Theropod!)
    // =========================================================================
    const dinoBody = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.95, 3.6), matSilver);
    dinoBody.position.set(0, 2.4, 0);
    const belly = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.72, 3.1), matGunmetal);
    belly.position.set(0, 1.55, 0.15);
    parts.dinoGroup.add(dinoBody, belly);

    // Dorsal purple battle spikes attached directly to parts.dinoGroup!
    [-1.2, -0.4, 0.4, 1.2].forEach(sz => {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.92, 6), matPurple);
        spike.position.set(0, 3.72, sz);
        parts.dinoGroup.add(spike);
    });

    parts.dinoHead.position.set(0, 3.05, 1.85);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.05, 2.25), matSilver);
    skull.position.set(0, 0.25, 0.85);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.46, 1.95), matGunmetal);
    jaw.position.set(0, -0.42, 0.75);
    parts.dinoLowerJaw = jaw;
    const dinoCrest = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 1.4), matPurple);
    dinoCrest.position.set(0, 0.92, 0.65);
    parts.dinoHead.add(skull, jaw, dinoCrest);

    [-0.72, 0.72].forEach(ex => {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.34), matCrimsonGlow);
        eye.position.set(ex, 0.42, 1.12);
        eye.userData.noOutline = true;
        parts.dinoHead.add(eye);
    });

    ([-1, 1] as const).forEach(s => {
        const arm = s < 0 ? parts.dinoLeftArm : parts.dinoRightArm;
        arm.position.set(s * 1.22, 2.15, 0.95);
        const u = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.15, 0.62), matGunmetal);
        u.position.set(0, -0.48, 0.15);
        const claw = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.78), matPurple);
        claw.position.set(0, -1.0, 0.45);
        arm.add(u, claw);
    });

    const tailMesh = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 3.3), matSilver);
    tailMesh.position.set(0, 0, -1.45);
    const tailTip = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.58, 1.85), matPurple);
    tailTip.position.set(0, -0.06, -3.55);
    parts.dinoTail.position.set(0, 2.25, -1.65);
    parts.dinoTail.add(tailMesh, tailTip);

    buildMegatronBoat(parts);
}
