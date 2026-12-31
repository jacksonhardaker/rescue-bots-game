// 3D Cel-Shaded Model & Morph Builder for STRATOSPHERE (Jumbo Rescue Jet Transformer)
// Modes: Bot Mode | 4-Engine Jumbo Rescue Jet (Vehicle, 3D flight + runway landings) | Amphibious Sea-Clipper (Boat) | Giant Sky-Condor (Dino, 3D flight)
import * as THREE from 'three';
import {
    toonGrad3, toonGrad4, matDarkSteel, matChrome, matTire, matVisorCyan
} from '../rendering/materials.js';
import { texWindshieldCyan } from '../rendering/textures.js';
import { buildStratosphereBoat } from './botBoats.js';
import type { BotRig } from '../types/game.js';

export function buildStratosphere(parts: BotRig) {
    // Classic Stratosphere Aviator Palette: Arctic White, Sky Blue, Rescue Crimson, Chrome, Cyan Optics
    const matWhite = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: toonGrad4 });
    const matSky = new THREE.MeshToonMaterial({ color: 0x0284c7, gradientMap: toonGrad4 });
    const matRed = new THREE.MeshToonMaterial({ color: 0xdc2626, gradientMap: toonGrad4 });
    const matSlate = new THREE.MeshToonMaterial({ color: 0x334155, gradientMap: toonGrad3 });
    const matFace = new THREE.MeshToonMaterial({ color: 0xe2e8f0, gradientMap: toonGrad3 });
    const matGlass = new THREE.MeshBasicMaterial({ map: texWindshieldCyan });
    const matCyanGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const matAmberGlow = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    // =========================================================================
    // 1. HEROIC AVIATOR TORSO (White Fuselage Chest + Swept Wing-Pack)
    // =========================================================================
    const chest = new THREE.Mesh(new THREE.BoxGeometry(2.65, 2.45, 2.02), matWhite);
    chest.castShadow = true;
    const chestNose = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.92, 0.42), matSky);
    chestNose.position.set(0, 0.56, 0.98);
    const cockpitChest = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.56, 0.22), matGlass);
    cockpitChest.position.set(0, 0.62, 1.15);
    cockpitChest.userData.noOutline = true;
    const chestBadge = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.36, 0.22), matRed);
    chestBadge.position.set(0, -0.32, 1.02);
    const waist = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.52, 1.48), matSky);
    waist.position.set(0, -1.16, 0);
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.68, 1.56), matDarkSteel);
    pelvis.position.set(0, -1.52, 0);
    parts.torso.add(chest, chestNose, cockpitChest, chestBadge, waist, pelvis);

    // Swept Aviator Wing-Pack on Back
    const packCore = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.65, 0.85), matSlate);
    packCore.position.set(0, 0.32, -1.18);
    parts.torso.add(packCore);
    ([-1, 1] as const).forEach(s => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.15, 0.22), matWhite);
        wing.position.set(s * 2.15, 0.72, -1.28);
        wing.rotation.z = s * -0.26;
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.28, 0.28), matRed);
        stripe.position.set(s * 2.15, 0.95, -1.28);
        stripe.rotation.z = s * -0.26;
        parts.torso.add(wing, stripe);
    });

    // =========================================================================
    // 2. AVIATOR HELMET & VISOR
    // =========================================================================
    const helm = new THREE.Mesh(new THREE.BoxGeometry(1.34, 1.26, 1.32), matSky);
    helm.castShadow = true;
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.56, 1.24), matRed);
    crest.position.set(0, 0.76, 0.04);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.86, 0.22), matFace);
    face.position.set(0, -0.06, 0.58);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.30, 0.20), matVisorCyan);
    visor.position.set(0, 0.16, 0.68);
    visor.userData.noOutline = true;
    parts.head.add(helm, crest, face, visor);

    // =========================================================================
    // 3. 6-JOINT ARTICULATED ARMS (Shoulder -> Elbow -> Wrist)
    // =========================================================================
    const buildArm = (armG: THREE.Group, foreG: THREE.Group, handG: THREE.Group, side: number) => {
        const pauldron = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.18, 1.32), matWhite);
        pauldron.position.set(side * 0.12, 0.18, 0);
        pauldron.castShadow = true;
        const trim = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.28, 1.36), matRed);
        trim.position.set(side * 0.12, 0.62, 0);
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.08, 0.84), matDarkSteel);
        upper.position.set(0, -0.78, 0);
        armG.add(pauldron, trim, upper);

        foreG.position.set(0, -1.26, 0);
        armG.add(foreG);
        const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.94, 1.48, 0.98), matWhite);
        forearm.position.set(0, -0.68, 0.04);
        const cuff = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.38, 1.04), matSky);
        cuff.position.set(0, -1.16, 0.06);
        foreG.add(forearm, cuff);

        handG.position.set(0, -1.38, 0.04);
        foreG.add(handG);
        const fist = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.68), matDarkSteel);
        fist.position.set(0, -0.22, 0);
        handG.add(fist);
    };
    buildArm(parts.leftArm, parts.leftForearm, parts.leftHand, -1);
    buildArm(parts.rightArm, parts.rightForearm, parts.rightHand, 1);

    // =========================================================================
    // 4. 6-JOINT ARTICULATED LEGS (Hip -> Knee -> Ankle)
    // =========================================================================
    const buildLeg = (legG: THREE.Group, lowG: THREE.Group, footG: THREE.Group, side: number) => {
        const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.94, 1.28, 0.98), matSlate);
        thigh.position.set(0, -0.58, 0);
        legG.add(thigh);

        lowG.position.set(0, -1.18, 0);
        legG.add(lowG);
        const knee = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.54, 0.48), matRed);
        knee.position.set(0, 0, 0.46);
        const shin = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.66, 1.28), matWhite);
        shin.position.set(0, -0.69, 0.05);
        shin.castShadow = true;
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.32, 1.32), matSky);
        stripe.position.set(0, -0.95, 0.05);
        const gearWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12).rotateZ(Math.PI / 2), matTire);
        gearWheel.position.set(side * 0.66, -1.14, -0.06);
        lowG.add(knee, shin, stripe, gearWheel);

        footG.position.set(0, -1.48, 0);
        lowG.add(footG);
        const boot = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.54, 1.82), matSky);
        boot.position.set(0, -0.18, 0.28);
        footG.add(boot);
    };
    buildLeg(parts.leftLeg, parts.leftLowerLeg, parts.leftFoot, -1);
    buildLeg(parts.rightLeg, parts.rightLowerLeg, parts.rightFoot, 1);

    // =========================================================================
    // 5. VEHICLE MODE: 4-ENGINE WIDE-BODY JUMBO RESCUE JET
    // =========================================================================
    const jetShell = new THREE.Group();
    jetShell.visible = false;
    parts.stratosphereJetShell = jetShell;
    parts.chassis.add(jetShell);

    // Wide cylindrical fuselage + tapered nosecone & tailcone
    const fuselage = new THREE.Mesh(
        new THREE.CylinderGeometry(1.48, 1.48, 7.6, 16).rotateX(Math.PI / 2),
        matWhite
    );
    fuselage.position.set(0, 1.95, 0.0);
    fuselage.castShadow = true;
    const cheatline = new THREE.Mesh(
        new THREE.BoxGeometry(3.04, 0.42, 7.2),
        matSky
    );
    cheatline.position.set(0, 1.98, 0.0);
    const redStripe = new THREE.Mesh(
        new THREE.BoxGeometry(3.08, 0.18, 7.0),
        matRed
    );
    redStripe.position.set(0, 1.72, 0.0);

    const noseCone = new THREE.Mesh(
        new THREE.ConeGeometry(1.48, 2.75, 16).rotateX(Math.PI / 2),
        matWhite
    );
    noseCone.position.set(0, 1.95, 5.15);
    const radome = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), matRed);
    radome.position.set(0, 1.95, 6.32);

    const tailCone = new THREE.Mesh(
        new THREE.ConeGeometry(1.48, 3.2, 16).rotateX(-Math.PI / 2),
        matWhite
    );
    tailCone.position.set(0, 2.02, -5.35);

    // Iconic 747-style Elevated Upper-Deck Cockpit Hump
    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.95, 3.4), matWhite);
    upperDeck.position.set(0, 3.12, 2.45);
    const deckWin = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.42, 0.25), matGlass);
    deckWin.position.set(0, 3.18, 4.12);
    deckWin.rotation.x = -0.35;
    deckWin.userData.noOutline = true;

    // Wide Swept Wings (~10.8m span) + Winglets
    const turbines: THREE.Object3D[] = [];
    ([-1, 1] as const).forEach(s => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.26, 2.45), matWhite);
        wing.position.set(s * 3.15, 1.55, -0.35);
        wing.rotation.y = s * -0.28;
        wing.rotation.z = s * 0.05;
        wing.castShadow = true;

        const wingTrim = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.30, 0.46), matRed);
        wingTrim.position.set(s * 3.15, 1.55, 0.55);
        wingTrim.rotation.y = s * -0.28;

        const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.35, 0.95), matSky);
        winglet.position.set(s * 5.52, 2.28, -1.05);
        winglet.rotation.z = s * -0.18;

        // Horizontal tail stabilizer
        const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.18, 1.25), matWhite);
        hStab.position.set(s * 1.9, 2.15, -5.2);
        hStab.rotation.y = s * -0.25;

        jetShell.add(wing, wingTrim, winglet, hStab);

        // 2 Under-Wing Turbofan Engine Pods per side (4 engines total!)
        [2.35, 4.15].forEach((ex, ei) => {
            const pod = new THREE.Group();
            pod.position.set(s * ex, 1.05, ei === 0 ? 0.52 : -0.15);
            const cowl = new THREE.Mesh(
                new THREE.CylinderGeometry(0.46, 0.42, 1.75, 12).rotateX(Math.PI / 2),
                matSlate
            );
            const lip = new THREE.Mesh(
                new THREE.TorusGeometry(0.44, 0.08, 6, 12),
                matChrome
            );
            lip.position.z = 0.88;
            const fanPivot = new THREE.Group();
            fanPivot.position.z = 0.82;
            const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 0.08), matChrome);
            const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.76, 0.08), matChrome);
            fanPivot.add(b1, b2);
            turbines.push(fanPivot);

            const exhaust = new THREE.Mesh(new THREE.CircleGeometry(0.36, 10), matCyanGlow);
            exhaust.position.z = -0.89;
            exhaust.rotation.y = Math.PI;
            exhaust.userData.noOutline = true;

            pod.add(cowl, lip, fanPivot, exhaust);
            jetShell.add(pod);
        });
    });
    parts.stratosphereTurbines = turbines;

    // Towering Crimson Vertical Tail Fin
    const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.2, 2.25), matRed);
    vFin.position.set(0, 3.95, -5.05);
    vFin.rotation.x = -0.28;
    const finStripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.55, 1.95), matAmberGlow);
    finStripe.position.set(0, 4.35, -5.18);
    finStripe.rotation.x = -0.28;
    finStripe.userData.noOutline = true;

    // Tricycle Landing Gear Wheels (so runway landings & taxiing sit solidly on asphalt!)
    const gearPos: Array<[number, number, number]> = [
        [0, 0.42, 3.85],
        [-1.35, 0.42, -0.85],
        [1.35, 0.42, -0.85]
    ];
    gearPos.forEach(([gx, gy, gz]) => {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.0, 6), matChrome);
        strut.position.set(gx, gy + 0.5, gz);
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.34, 10).rotateZ(Math.PI / 2), matTire);
        w.position.set(gx, gy, gz);
        jetShell.add(strut, w);
        parts.wheels.push(w);
    });

    jetShell.add(fuselage, cheatline, redStripe, noseCone, radome, tailCone, upperDeck, deckWin, vFin, finStripe);

    // =========================================================================
    // 6. DINO MODE: GIANT SKY-CONDOR (ORNITHOCHEIRUS) — 3D FLIGHT!
    // =========================================================================
    const dinoBody = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.45, 3.4), matWhite);
    dinoBody.position.set(0, 2.2, 0);
    const dinoChest = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 2.9), matSky);
    dinoChest.position.set(0, 1.72, 0.2);
    parts.dinoGroup.add(dinoBody, dinoChest);

    parts.dinoHead.position.set(0, 2.75, 1.75);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.45, 0.92), matWhite);
    neck.position.set(0, 0.35, 0.32);
    neck.rotation.x = 0.52;
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.76, 1.32), matSky);
    skull.position.set(0, 0.85, 0.95);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.2, 6).rotateX(Math.PI / 2), matAmberGlow);
    beak.position.set(0, 0.78, 2.3);
    const crestFin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, 1.45), matRed);
    crestFin.position.set(0, 1.28, 1.05);
    parts.dinoHead.add(neck, skull, beak, crestFin);

    ([-1, 1] as const).forEach(s => {
        const wRoot = s < 0 ? parts.dinoLeftWing : parts.dinoRightWing;
        const wTip = s < 0 ? parts.dinoLeftWingTip : parts.dinoRightWingTip;
        wRoot.position.set(s * 1.15, 2.52, 0.12);
        const inner = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 2.05), matWhite);
        inner.position.set(s * 1.6, 0, -0.1);
        const spar = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.26, 0.32), matRed);
        spar.position.set(s * 1.6, 0.04, 0.82);
        wRoot.add(inner, spar);

        wTip.position.set(s * 3.15, 0, 0);
        const outer = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.16, 1.55), matSky);
        outer.position.set(s * 1.45, 0, -0.2);
        wTip.add(outer);
    });

    const tailMesh = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.48, 2.2), matRed);
    tailMesh.position.set(0, 0, -1.0);
    parts.dinoTail.position.set(0, 2.15, -1.65);
    parts.dinoTail.add(tailMesh);

    [-0.45, 0.45].forEach(ex => {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.28), matCyanGlow);
        eye.position.set(ex, 0.92, 1.18);
        eye.userData.noOutline = true;
        parts.dinoHead.add(eye);
    });

    buildStratosphereBoat(parts);
}
