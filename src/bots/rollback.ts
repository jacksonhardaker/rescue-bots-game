// 3D Cel-Shaded Model & Morph Builder for ROLLBACK (Flatbed Tow Truck Bot at South Harbor Docks)
// Modes: Bot Mode | Flatbed Tow Truck (Vehicle) | Harbor Salvage Barge (Boat) | Baryonyx (Dino)
import * as THREE from 'three';
import {
    toonGrad3, toonGrad4, matDarkSteel, matChrome, matTire, matVisorCyan
} from '../rendering/materials.js';
import { texWindshieldCyan } from '../rendering/textures.js';
import { buildRollbackBoat } from './botBoats.js';
import type { BotRig } from '../types/game.js';

export function buildRollback(parts: BotRig) {
    // Classic Safety-Recovery Palette: Safety Amber, Industrial Charcoal, Chrome, Hazard Yellow, Cyan Optics
    const matAmber = new THREE.MeshToonMaterial({ color: 0xf59e0b, gradientMap: toonGrad4 });
    const matCharcoal = new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap: toonGrad4 });
    const matSteel = new THREE.MeshToonMaterial({ color: 0x475569, gradientMap: toonGrad3 });
    const matYellow = new THREE.MeshToonMaterial({ color: 0xfacc15, gradientMap: toonGrad3 });
    const matFace = new THREE.MeshToonMaterial({ color: 0xe2e8f0, gradientMap: toonGrad3 });
    const matGlass = new THREE.MeshBasicMaterial({ map: texWindshieldCyan });
    const matStrobeAmber = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

    // =========================================================================
    // 1. BROAD-SHOULDERED HARBOR RECOVERY TORSO
    // =========================================================================
    const chest = new THREE.Mesh(new THREE.BoxGeometry(2.68, 2.38, 2.02), matAmber);
    chest.castShadow = true;
    const grilleChest = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.96, 0.34), matChrome);
    grilleChest.position.set(0, 0.34, 0.96);
    const winchDrum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 1.35, 10).rotateZ(Math.PI / 2),
        matCharcoal
    );
    winchDrum.position.set(0, -0.45, 1.05);
    const waist = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.48, 1.5), matCharcoal);
    waist.position.set(0, -1.16, 0);
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.68, 1.58), matDarkSteel);
    pelvis.position.set(0, -1.5, 0);
    const flatbedPack = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.25, 0.72), matSteel);
    flatbedPack.position.set(0, 0.35, -1.16);
    parts.torso.add(chest, grilleChest, winchDrum, waist, pelvis, flatbedPack);

    [-0.92, 0.92].forEach(bx => {
        const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.36, 0.38), matStrobeAmber);
        beacon.position.set(bx, 1.36, -1.05);
        beacon.userData.noOutline = true;
        parts.torso.add(beacon);
    });

    // =========================================================================
    // 2. HELMET & VISOR
    // =========================================================================
    const helm = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.24, 1.30), matCharcoal);
    helm.castShadow = true;
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 1.22), matAmber);
    crest.position.set(0, 0.72, 0.04);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.86, 0.22), matFace);
    face.position.set(0, -0.06, 0.58);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.28, 0.20), matVisorCyan);
    visor.position.set(0, 0.16, 0.68);
    visor.userData.noOutline = true;
    parts.head.add(helm, crest, face, visor);

    // =========================================================================
    // 3. 6-JOINT ARTICULATED ARMS
    // =========================================================================
    const buildArm = (armG: THREE.Group, foreG: THREE.Group, handG: THREE.Group, side: number) => {
        const pauldron = new THREE.Mesh(new THREE.BoxGeometry(1.26, 1.16, 1.32), matAmber);
        pauldron.position.set(side * 0.14, 0.2, 0);
        pauldron.castShadow = true;
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.24, 1.36), matCharcoal);
        stripe.position.set(side * 0.14, 0.62, 0);
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.06, 0.84), matDarkSteel);
        upper.position.set(0, -0.78, 0);
        armG.add(pauldron, stripe, upper);

        foreG.position.set(0, -1.26, 0);
        armG.add(foreG);
        const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.48, 1.02), matSteel);
        forearm.position.set(0, -0.68, 0.04);
        const cuff = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.38, 1.08), matAmber);
        cuff.position.set(0, -1.16, 0.06);
        foreG.add(forearm, cuff);

        handG.position.set(0, -1.38, 0.04);
        foreG.add(handG);
        const fist = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.58, 0.7), matDarkSteel);
        fist.position.set(0, -0.22, 0);
        handG.add(fist);
    };
    buildArm(parts.leftArm, parts.leftForearm, parts.leftHand, -1);
    buildArm(parts.rightArm, parts.rightForearm, parts.rightHand, 1);

    // =========================================================================
    // 4. 6-JOINT ARTICULATED LEGS
    // =========================================================================
    const buildLeg = (legG: THREE.Group, lowG: THREE.Group, footG: THREE.Group, side: number) => {
        const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.26, 0.98), matCharcoal);
        thigh.position.set(0, -0.58, 0);
        legG.add(thigh);

        lowG.position.set(0, -1.16, 0);
        legG.add(lowG);
        const knee = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.56, 0.48), matYellow);
        knee.position.set(0, 0, 0.46);
        const shin = new THREE.Mesh(new THREE.BoxGeometry(1.24, 1.66, 1.3), matAmber);
        shin.position.set(0, -0.69, 0.05);
        shin.castShadow = true;
        const ankleW = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12).rotateZ(Math.PI / 2), matTire);
        ankleW.position.set(side * 0.68, -1.12, -0.05);
        lowG.add(knee, shin, ankleW);

        footG.position.set(0, -1.48, 0);
        lowG.add(footG);
        const boot = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.54, 1.82), matCharcoal);
        boot.position.set(0, -0.18, 0.28);
        footG.add(boot);
    };
    buildLeg(parts.leftLeg, parts.leftLowerLeg, parts.leftFoot, -1);
    buildLeg(parts.rightLeg, parts.rightLowerLeg, parts.rightFoot, 1);

    // =========================================================================
    // 5. VEHICLE MODE: CAB-OVER-ENGINE FLATBED TOW TRUCK (Tilted Rollback Deck!)
    // =========================================================================
    const truckShell = new THREE.Group();
    truckShell.visible = false;
    parts.rollbackTruckShell = truckShell;
    parts.chassis.add(truckShell);

    // Main truck frame rails
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.52, 7.6), matDarkSteel);
    frame.position.set(0, 0.85, -0.2);

    // Forward Safety-Amber Cab-Over-Engine
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.82, 1.92, 2.55), matAmber);
    cab.position.set(0, 1.92, 2.35);
    cab.castShadow = true;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.78, 0.18), matGlass);
    windshield.position.set(0, 2.25, 3.64);
    windshield.rotation.x = -0.12;
    windshield.userData.noOutline = true;
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.72, 0.22), matChrome);
    grille.position.set(0, 1.38, 3.66);
    const pushBumper = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.52, 0.45), matCharcoal);
    pushBumper.position.set(0, 0.96, 3.85);

    // Headache Rack + Dual Flashing Amber Strobe Lights
    const headache = new THREE.Mesh(new THREE.BoxGeometry(2.85, 1.65, 0.24), matCharcoal);
    headache.position.set(0, 2.22, 0.92);
    const strobes: THREE.Object3D[] = [];
    ([-0.88, 0.88] as const).forEach(sx => {
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.28, 0.42), matStrobeAmber);
        pod.position.set(sx, 3.16, 0.92);
        pod.userData.noOutline = true;
        strobes.push(pod);
        headache.add(pod);
    });
    parts.rollbackStrobes = strobes;

    // Tilted Diamond-Plate Rollback Flatbed Deck + Yellow Safety Side Rails + Winch Drum!
    const bedGroup = new THREE.Group();
    bedGroup.position.set(0, 1.32, -1.65);
    bedGroup.rotation.x = 0.08; // Slight signature tilted rollback stance!
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.26, 5.25), matSteel);
    deck.castShadow = true;
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 5.25), matYellow);
    railL.position.set(-1.46, 0.34, 0);
    const railR = railL.clone();
    railR.position.x = 1.46;
    const rampLip = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.18, 0.95), matYellow);
    rampLip.position.set(0, -0.05, -2.95);
    rampLip.rotation.x = 0.24;
    const bedWinch = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 1.15, 10).rotateZ(Math.PI / 2),
        matChrome
    );
    bedWinch.position.set(0, 0.38, 2.15);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.07, 6, 10, Math.PI * 1.4), matYellow);
    hook.position.set(0, 0.28, 1.42);
    bedGroup.add(deck, railL, railR, rampLip, bedWinch, hook);

    // 4 Heavy-Duty Truck Wheels
    ([-1.46, 1.46] as const).forEach(wx => {
        [2.45, -1.95].forEach(wz => {
            const w = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.56, 14).rotateZ(Math.PI / 2), matTire);
            w.position.set(wx, 0.68, wz);
            const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.6, 10).rotateZ(Math.PI / 2), matChrome);
            hub.position.set(wx, 0.68, wz);
            truckShell.add(w, hub);
            parts.wheels.push(w);
        });
    });

    truckShell.add(frame, cab, windshield, grille, pushBumper, headache, bedGroup);

    // =========================================================================
    // 6. DINO MODE: BARYONYX (River-Hunter Theropod!)
    // =========================================================================
    const dinoBody = new THREE.Mesh(new THREE.BoxGeometry(2.08, 1.72, 3.55), matAmber);
    dinoBody.position.set(0, 2.32, 0);
    const belly = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.65, 3.05), matCharcoal);
    belly.position.set(0, 1.54, 0.12);
    parts.dinoGroup.add(dinoBody, belly);

    parts.dinoHead.position.set(0, 2.85, 1.85);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.85, 2.45), matAmber);
    skull.position.set(0, 0.22, 1.05);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.48, 1.25), matCharcoal);
    snout.position.set(0, 0.12, 2.45);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.36, 2.3), matSteel);
    jaw.position.set(0, -0.34, 1.05);
    parts.dinoLowerJaw = jaw;
    parts.dinoHead.add(skull, snout, jaw);

    [-0.56, 0.56].forEach(ex => {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.28), matStrobeAmber);
        eye.position.set(ex, 0.38, 1.25);
        eye.userData.noOutline = true;
        parts.dinoHead.add(eye);
    });

    ([-1, 1] as const).forEach(s => {
        const arm = s < 0 ? parts.dinoLeftArm : parts.dinoRightArm;
        arm.position.set(s * 1.12, 2.1, 0.92);
        const u = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.18, 0.62), matCharcoal);
        u.position.set(0, -0.48, 0.18);
        const hookClaw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.98), matChrome);
        hookClaw.position.set(0, -1.0, 0.55);
        arm.add(u, hookClaw);
    });

    const tailMesh = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.82, 3.6), matAmber);
    tailMesh.position.set(0, 0, -1.65);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.68, 2.4), matYellow);
    tailFin.position.set(0, 0.45, -2.15);
    parts.dinoTail.position.set(0, 2.22, -1.72);
    parts.dinoTail.add(tailMesh, tailFin);

    buildRollbackBoat(parts);
}
