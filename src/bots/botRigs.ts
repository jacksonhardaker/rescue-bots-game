// Bot Rigs Model Builder & Universal Morph Articulation System
import * as THREE from "three";
import { BOT_GROUND_OFFSETS, HQ_PARKING_SLOTS } from "./botMeta.js";
import { applyCartoonInkOutlines } from "../rendering/materials.js";
import { player, buddyBot } from "../state/gameState.js";
import { isBotDocked } from "../progression/progression.js";

import { buildBoulder } from "./boulder.js";
import { buildHeatwave } from "./heatwave.js";
import { buildChase } from "./chase.js";
import { buildBlades } from "./blades.js";
import { buildOptimus } from "./optimus.js";
import { buildBumblebee } from "./bumblebee.js";
import { buildBlurr } from "./blurr.js";
import { buildSalvage } from "./salvage.js";
import { buildHighTide } from "./hightide.js";
import { buildQuickshadow } from "./quickshadow.js";
import { buildStarspeed } from "./starspeed.js";
import { buildRatchet } from "./ratchet.js";
import { buildToreinbotto } from "./toreinbotto.js";
import { buildStratosphere } from "./stratosphere.js";
import { buildMegatron } from "./megatron.js";
import { buildRollback } from "./rollback.js";
import { isCustomBot, getCustomBotConfig, buildCustomBotRigParts } from "./customBot.js";
import { animateBotBoatMorph } from "./botBoats.js";
import type { BotRig, LightbarAssembly } from "../types/game.js";

interface DetailedBotRig extends BotRig {
    lightbar: (LightbarAssembly & { redPod?: THREE.Object3D; bluePod?: THREE.Object3D }) | null;
    megaCranes?: THREE.Object3D[];
    trailerHitch?: THREE.Object3D;
    trailerArticAngle?: number;
    megaTrailer?: THREE.Object3D;
    megaDumpBucket?: THREE.Object3D;
    megaBomberShell?: THREE.Object3D;
    megaMonsterShell?: THREE.Object3D;
    megaDumpster?: THREE.Object3D;
    megaCargoPod?: THREE.Object3D;
    megaAxe?: THREE.Object3D;
    megaShield?: THREE.Object3D;
    megaBotShields?: THREE.Object3D | THREE.Object3D[];
    megaBackPack?: THREE.Object3D;
    megaDinoArmor?: THREE.Object3D;
    megaDinoTail?: THREE.Object3D;
    megaDinoScutes?: THREE.Object3D;
    leftSponson?: THREE.Object3D;
    rightSponson?: THREE.Object3D;
    leftBoatCannon?: THREE.Object3D;
    rightBoatCannon?: THREE.Object3D;
    bridgeDeck?: THREE.Object3D;
    bowDeflector?: THREE.Object3D;
    lifeBuoys?: THREE.Object3D[];
    gantryArch?: THREE.Object3D;
    botDrillAssembly?: THREE.Object3D;
    botDrillBit?: THREE.Object3D;
    vehDrillAssembly?: THREE.Object3D;
    vehDrillBit?: THREE.Object3D;
    starspeedBikeShell?: THREE.Object3D;
    starspeedFrontWheelPivot?: THREE.Group;
    starspeedRearWheelPivot?: THREE.Group;
    starspeedJetThrustRings?: THREE.Mesh[];
    starspeedJetFlames?: THREE.Mesh[];
    ratchetAmbulanceShell?: THREE.Object3D;
    toreinbottoTrainShell?: THREE.Object3D;
    toreinbottoTrainCars?: Array<{ group: THREE.Group; offset: number }>;
    stratosphereJetShell?: THREE.Group;
    stratosphereTurbines?: THREE.Object3D[];
    megatronTankShell?: THREE.Group;
    megatronTurret?: THREE.Object3D | null;
    rollbackTruckShell?: THREE.Group;
    rollbackStrobes?: THREE.Object3D[];
}

export const BOT_SCALES: Record<string, number> = {
    BOULDER: 1.0,
    BOULDER_MEGA: 1.65,
    HEATWAVE: 1.0,
    HEATWAVE_MEGA: 1.65,
    CHASE: 1.0,
    CHASE_MEGA: 1.65,
    BLADES: 1.0,
    BLADES_MEGA: 1.65,
    OPTIMUS: 1.25,
    OPTIMUS_MEGA: 1.65,
    BUMBLEBEE: 1.0,
    BUMBLEBEE_MEGA: 1.65,
    BLURR: 1.0,
    BLURR_MEGA: 1.65,
    SALVAGE: 1.0,
    SALVAGE_MEGA: 1.65,
    HIGHTIDE: 1.30,
    HIGHTIDE_MEGA: 3.85,
    QUICKSHADOW: 1.0,
    QUICKSHADOW_MEGA: 1.65,
    STARSPEED: 1.0,
    RATCHET: 1.0,
    TOREINBOTTO: 1.0,
    STRATOSPHERE: 1.08,
    MEGATRON: 1.06,
    ROLLBACK: 1.0
};

export function getBotScale(botType: string): number {
    if (botType === "HIGHTIDE" && typeof window !== "undefined" && window.progression && window.progression.highTideDocked) {
        return 3.85;
    }
    const isDocked = (typeof window !== "undefined" && window.progression && isBotDocked(botType));
    if (isDocked) {
        const isVeh = (typeof player !== 'undefined' && player && player.botType === botType && (player.mode === 'VEHICLE' || player.morph > 0.5));
        const base = (botType === 'OPTIMUS' ? 1.25 : 1.0);
        return isVeh ? base : 1.65;
    }
    return BOT_SCALES[botType] || 1.0;
}

export function setOptimusRigMega(rig: BotRig, isMega: boolean): void {
    if (!rig || rig.botType !== 'OPTIMUS') return;
    rig.isMega = Boolean(isMega);
    const scale = rig.isMega ? 1.65 : 1.25;
    rig.root.scale.setScalar(scale);
    rig.root.traverse((child: THREE.Object3D) => {
        if (child.userData && child.userData.isStandardPart !== undefined) {
            child.visible = !rig.isMega;
        }
        if (child.userData && child.userData.isMegaPart !== undefined) {
            child.visible = Boolean(rig.isMega);
        }
    });
}

export function setHighTideRigMega(rig: BotRig, isMega: boolean): void {
    if (!rig || rig.botType !== 'HIGHTIDE') return;
    rig.isMega = Boolean(isMega);
    const scale = rig.isMega ? 3.85 : 1.30;
    rig.root.scale.setScalar(scale);
    rig.root.traverse((child: THREE.Object3D) => {
        if (child.userData && child.userData.isStandardPart !== undefined) {
            child.visible = !rig.isMega;
        }
        if (child.userData && child.userData.isMegaPart !== undefined) {
            child.visible = Boolean(rig.isMega);
        }
    });
}

export function setBotRigMega(rig: BotRig, isMega: boolean): void {
    if (!rig) return;
    if (rig.botType === 'HIGHTIDE') {
        setHighTideRigMega(rig, isMega);
        return;
    }
    if (rig.botType === 'OPTIMUS') {
        setOptimusRigMega(rig, isMega);
        return;
    }
    rig.isMega = Boolean(isMega);
    const base = BOT_SCALES[rig.botType] || 1.0;
    const scale = rig.isMega ? 1.65 : base;
    rig.root.scale.setScalar(scale);
    rig.root.traverse((child: THREE.Object3D) => {
        if (child.userData && child.userData.isStandardPart !== undefined) {
            child.visible = !rig.isMega;
        }
        if (child.userData && child.userData.isMegaPart !== undefined) {
            child.visible = Boolean(rig.isMega);
        }
    });
}

export function buildRescueBotModel(botType: string): BotRig {
    const root = new THREE.Group();
            const bScale = (typeof BOT_SCALES !== 'undefined' && BOT_SCALES[botType]) || 1.0;
            root.scale.setScalar(bScale);
            const chassis = new THREE.Group();
            root.add(chassis);

            const parts: BotRig = {
                botType,
                root,
                chassis,
                torso: new THREE.Group(),
                head: new THREE.Group(),
                frontAttachment: new THREE.Group(), // Engine nose / Bumper / Cockpit nose
                backAttachment: new THREE.Group(),  // Fire ladder & water cannon / Helicopter rotors / Exhaust
                leftArm: new THREE.Group(),
                rightArm: new THREE.Group(),
                leftForearm: new THREE.Group(),
                rightForearm: new THREE.Group(),
                leftHand: new THREE.Group(),
                rightHand: new THREE.Group(),
                leftLeg: new THREE.Group(),
                rightLeg: new THREE.Group(),
                leftLowerLeg: new THREE.Group(),
                rightLowerLeg: new THREE.Group(),
                leftFoot: new THREE.Group(),
                rightFoot: new THREE.Group(),
                leftLegWheelMount: new THREE.Group(),
                rightLegWheelMount: new THREE.Group(),
                leftArmWheelMount: new THREE.Group(),
                rightArmWheelMount: new THREE.Group(),
                leftDoorWing: new THREE.Group(),
                rightDoorWing: new THREE.Group(),
                leftSkidMount: new THREE.Group(),
                rightSkidMount: new THREE.Group(),
                leftCockpitShell: new THREE.Group(),
                rightCockpitShell: new THREE.Group(),
                dozerCabMount: new THREE.Group(),
                exhaustStacks: new THREE.Group(),
                dinoGroup: new THREE.Group(),
                dinoHead: new THREE.Group(),
                dinoTail: new THREE.Group(),
                dinoLeftWing: new THREE.Group(),
                dinoRightWing: new THREE.Group(),
                dinoLeftWingTip: new THREE.Group(),
                dinoRightWingTip: new THREE.Group(),
                dinoLeftArm: new THREE.Group(),
                dinoRightArm: new THREE.Group(),
                dinoLeftForearm: new THREE.Group(),
                dinoRightForearm: new THREE.Group(),
                dinoLeftHand: new THREE.Group(),
                dinoRightHand: new THREE.Group(),
                dinoLowerJaw: null,
                wheels: [],
                rotors: null,
                tailRotor: null,
                lightbar: null,
                nozzleTip: new THREE.Object3D(),
                dinoNozzleTip: new THREE.Object3D()
            };

            chassis.add(parts.torso);
            chassis.add(parts.head);
            chassis.add(parts.frontAttachment);
            chassis.add(parts.backAttachment);
            chassis.add(parts.leftArm);
            chassis.add(parts.rightArm);
            chassis.add(parts.leftLeg);
            chassis.add(parts.rightLeg);
            chassis.add(parts.dinoGroup);
            parts.dinoGroup.add(parts.dinoHead);
            parts.dinoGroup.add(parts.dinoTail);
            parts.dinoGroup.add(parts.dinoLeftWing);
            parts.dinoGroup.add(parts.dinoRightWing);
            parts.dinoLeftWing.add(parts.dinoLeftWingTip);
            parts.dinoRightWing.add(parts.dinoRightWingTip);
            parts.dinoGroup.add(parts.dinoLeftArm);
            parts.dinoGroup.add(parts.dinoRightArm);
            parts.dinoLeftArm.add(parts.dinoLeftForearm);
            parts.dinoLeftForearm.add(parts.dinoLeftHand);
            parts.dinoRightArm.add(parts.dinoRightForearm);
            parts.dinoRightForearm.add(parts.dinoRightHand);

    if (botType === "BOULDER") buildBoulder(parts);
    else if (botType === "HEATWAVE") buildHeatwave(parts);
    else if (botType === "CHASE") buildChase(parts);
    else if (botType === "BLADES") buildBlades(parts);
    else if (botType === "OPTIMUS") buildOptimus(parts);
    else if (botType === "BUMBLEBEE") buildBumblebee(parts);
    else if (botType === "BLURR") buildBlurr(parts);
    else if (botType === "SALVAGE") buildSalvage(parts);
    else if (botType === "HIGHTIDE") buildHighTide(parts);
    else if (botType === "QUICKSHADOW") buildQuickshadow(parts);
    else if (botType === "STARSPEED") buildStarspeed(parts);
    else if (botType === "RATCHET") buildRatchet(parts);
    else if (botType === "TOREINBOTTO") buildToreinbotto(parts);
    else if (botType === "STRATOSPHERE") buildStratosphere(parts);
    else if (botType === "MEGATRON") buildMegatron(parts);
    else if (botType === "ROLLBACK") buildRollback(parts);
    else if (isCustomBot(botType)) {
        const customCfg = getCustomBotConfig(botType);
        if (customCfg) buildCustomBotRigParts(parts, customCfg);
    }

    applyCartoonInkOutlines(root, 1.06, true);
    return parts;
}

export function applyBotRigMorph(rigInput: BotRig, m: number, d: number, walkCycle: number, speed: number, smashTimer: number, now: number, scoopTimer = 0, boatMorph = 0, drillAmount = 0, hiddenMorph = 0, airBlend = 0, vy = 0, landTimer = 0) {
            const rig = rigInput as DetailedBotRig;
            // Boat Mode or Hidden Vehicle Mode: folds limbs into vehicle aerodynamic layout
            if (rig.botType !== 'HIGHTIDE' && boatMorph > 0) {
                m = Math.max(m, boatMorph);
            }
            if (hiddenMorph > 0) {
                m = Math.max(m, hiddenMorph);
            }
            // Apply mode-dependent ground elevation so the bot's ground contact surface stays flush on terrain
            const bKey = rig.isMega ? `${rig.botType}_MEGA` : rig.botType;
            const gOffsets = BOT_GROUND_OFFSETS[bKey] || BOT_GROUND_OFFSETS[rig.botType] || { bot: 0, veh: 0, dino: 0, boat: 0 };
            const boatOffset = gOffsets.boat !== undefined ? gOffsets.boat : gOffsets.veh;
            const hiddenOffset = gOffsets.hiddenVeh !== undefined ? gOffsets.hiddenVeh : gOffsets.veh;
            const baseGroundLiftY = (gOffsets.bot * (1 - m - d) + gOffsets.veh * m + gOffsets.dino * d) * (1 - boatMorph) + boatOffset * boatMorph;
            const groundLiftY = THREE.MathUtils.lerp(baseGroundLiftY, hiddenOffset, hiddenMorph);
            if (rig.chassis) {
                rig.chassis.position.y = groundLiftY;
            }

            // Dynamic scale: normal vehicle scale in vehicle mode (+ attachment); Mega scale (1.65) in bot and dino modes (+32%, well under 50% limit)
            if (rig.botType !== 'HIGHTIDE') {
                const baseScale = (rig.botType === 'OPTIMUS' ? 1.25 : 1.0);
                if (rig.isMega) {
                    const targetScale = THREE.MathUtils.lerp(1.65, baseScale, m);
                    rig.root.scale.setScalar(targetScale);
                } else {
                    rig.root.scale.setScalar(baseScale);
                }
            }

            const walkSin = Math.sin(walkCycle);
            const isMoving = Math.abs(speed) > 0.5;
            const speedRatio = isMoving ? Math.min(1.0, Math.abs(speed) / 26) : 0;
            const breath = Math.sin(now * 0.0032);
            const botWeight = Math.max(0, 1 - m - d) * (1 - boatMorph);
            const dinoWeight = Math.max(0, d) * (1 - boatMorph);
            const jumpAir = Math.max(0, Math.min(1, airBlend));
            const jumpPhase = THREE.MathUtils.clamp(vy / 16, -1, 1);
            const jumpRise = Math.max(0, jumpPhase);
            const jumpFall = Math.max(0, -jumpPhase);
            const jumpApex = 1 - Math.abs(jumpPhase);
            const landSquash = landTimer > 0 ? Math.sin(Math.min(1, landTimer / 0.24) * Math.PI) : 0;
            const smashOffset = smashTimer > 0 ? Math.sin((smashTimer / 0.45) * Math.PI) : 0;
            // Bulldozer Scoop Wave: dips blade low in first 30%, then lifts hydraulic arms & curls blade high!
            const scoopProgress = scoopTimer > 0 ? (1.0 - scoopTimer / 0.85) : 0;
            const scoopLift = scoopTimer > 0 ? Math.sin(scoopProgress * Math.PI) : 0;
            const scoopCurl = scoopTimer > 0 ? Math.sin((scoopProgress - 0.18) * Math.PI * 1.2) : 0;
            const isPtero = rig.botType === 'BLADES' || rig.botType === 'STRATOSPHERE' || rig.customDinoType === 'QUETZALCOATLUS';
            const isQuadrupedDino = (
                rig.botType === 'BOULDER' ||
                rig.botType === 'HEATWAVE' ||
                rig.botType === 'CHASE' ||
                rig.botType === 'SALVAGE' ||
                rig.botType === 'RATCHET' ||
                rig.customDinoType === 'STYRACOSAURUS' ||
                rig.customDinoType === 'DIMETRODON'
            );

            // 1. Torso (Upright in Bot, Low Chassis in Vehicle, Horizontal Dinosaur Core in Dinobot)
            const botTorsoY = 3.65 + (isMoving ? Math.abs(walkSin) * 0.22 * (1 - jumpAir) : breath * 0.045) - smashOffset * 0.5 - landSquash * 0.42;
            const dinoTorsoY = (rig.botType === 'HEATWAVE' || rig.botType === 'BUMBLEBEE' || rig.botType === 'OPTIMUS' || rig.botType === 'SALVAGE' || rig.botType === 'HIGHTIDE' ? 2.45 : 2.15) + (isMoving && !isPtero ? Math.abs(walkSin) * 0.18 * (1 - jumpAir) : breath * 0.035) - landSquash * 0.34;
            const vehTorsoY = (rig.botType === 'BOULDER') ? 1.56
                : (rig.botType === 'HEATWAVE' || rig.botType === 'OPTIMUS' || rig.botType === 'SALVAGE') ? 1.78
                : (rig.botType === 'BLURR' || rig.botType === 'QUICKSHADOW' || rig.botType === 'BUMBLEBEE') ? 1.35
                : (rig.botType === 'CHASE') ? 1.42
                : (rig.botType === 'HIGHTIDE') ? 1.58 : 1.72;
            const vehTorsoZ = (rig.botType === 'BOULDER') ? -0.18
                : (rig.botType === 'HEATWAVE') ? (1.15 * (1 - boatMorph) - 0.15 * boatMorph)
                : (rig.botType === 'OPTIMUS' || rig.botType === 'SALVAGE') ? 1.15
                : (rig.botType === 'BLURR' || rig.botType === 'QUICKSHADOW' || rig.botType === 'BUMBLEBEE') ? 0.35
                : (rig.botType === 'CHASE') ? -0.42
                : (rig.botType === 'HIGHTIDE') ? 0.35 : 0.95;
            rig.torso.position.set(
                0,
                botTorsoY * (1 - m - d) + vehTorsoY * m + dinoTorsoY * d,
                vehTorsoZ * m + (rig.botType === 'OPTIMUS' ? 0.22 : 0.05) * d
            );
            const vehTorsoRotX = (rig.botType === 'CHASE' || rig.botType === 'BLADES') ? (Math.PI / 2) * m : 0;
            const dinoTorsoRotX = (rig.botType === 'OPTIMUS' || rig.botType === 'BLURR' || rig.botType === 'QUICKSHADOW' || rig.botType === 'STARSPEED') ? (Math.PI * 0.22) : (Math.PI * 0.48);
            const botJumpTorsoX = jumpAir * (0.14 * jumpRise + 0.08 * jumpApex - 0.06 * jumpFall) + landSquash * 0.22;
            const dinoJumpTorsoX = isPtero ? 0 : (jumpAir * (-0.24 * jumpRise + 0.16 * jumpFall) + landSquash * 0.14);
            rig.torso.rotation.x = (smashOffset * 0.4 + botJumpTorsoX) * (1 - m - d) + vehTorsoRotX + (dinoTorsoRotX + dinoJumpTorsoX) * d;
            const walkTwistY = isMoving ? -walkSin * 0.11 * speedRatio : 0;
            rig.torso.rotation.y = THREE.MathUtils.lerp(walkTwistY, -0.14 * jumpRise, jumpAir) * botWeight;

            // Generic Hidden Vehicle Shell unfold (works for any bot that defines a hiddenVehicleShell)
            if (rig.hiddenVehicleShell) {
                const showHidden = hiddenMorph > 0.05;
                rig.hiddenVehicleShell.visible = showHidden;
                if (showHidden) {
                    const hs = THREE.MathUtils.lerp(0.18, 1.0, THREE.MathUtils.smoothstep(hiddenMorph, 0.05, 0.85));
                    rig.hiddenVehicleShell.scale.setScalar(hs);
                }
            }

            // Starspeed Dirt Bike & VTOL Hover Fighter Jet: wheels rotate out horizontally into the wing lift-fan bays!
            if (rig.botType === 'STARSPEED' && rig.starspeedBikeShell) {
                const bikeAlpha = Math.max(0, m - boatMorph - hiddenMorph);
                const showBike = bikeAlpha > 0.06;
                rig.starspeedBikeShell.visible = showBike;
                if (showBike) {
                    const s = THREE.MathUtils.lerp(0.15, 1.0, THREE.MathUtils.smoothstep(bikeAlpha, 0.05, 0.85));
                    rig.starspeedBikeShell.scale.setScalar(s);
                }

                // Articulated Wheel-to-VTOL-Lift-Fan pivots (visible in both Dirt Bike and Hover Jet modes!)
                const wheelAlpha = Math.max(bikeAlpha, hiddenMorph);
                const showWheels = wheelAlpha > 0.06 && boatMorph < 0.75;
                const tFan = THREE.MathUtils.smoothstep(hiddenMorph, 0.05, 0.92);
                const wScale = THREE.MathUtils.lerp(0.15, 1.0, THREE.MathUtils.smoothstep(wheelAlpha, 0.05, 0.85)) * THREE.MathUtils.lerp(1.0, 1.06, tFan);

                if (rig.starspeedFrontWheelPivot) {
                    rig.starspeedFrontWheelPivot.visible = showWheels;
                    if (showWheels) {
                        // Arc outward from front bike fork (0, -0.58, 2.02) into Left Wing VTOL Bay (-2.05, 0.36, -0.18)
                        rig.starspeedFrontWheelPivot.position.set(
                            THREE.MathUtils.lerp(0, -2.05, tFan),
                            THREE.MathUtils.lerp(-0.58, 0.36, tFan) + Math.sin(tFan * Math.PI) * 0.38,
                            THREE.MathUtils.lerp(2.02, -0.18, tFan)
                        );
                        rig.starspeedFrontWheelPivot.rotation.set(0, 0, THREE.MathUtils.lerp(0, Math.PI / 2, tFan));
                        rig.starspeedFrontWheelPivot.scale.setScalar(wScale);
                    }
                }
                if (rig.starspeedRearWheelPivot) {
                    rig.starspeedRearWheelPivot.visible = showWheels;
                    if (showWheels) {
                        // Arc outward from rear swingarm (0, -0.58, -1.78) into Right Wing VTOL Bay (+2.05, 0.36, -0.18)
                        rig.starspeedRearWheelPivot.position.set(
                            THREE.MathUtils.lerp(0, 2.05, tFan),
                            THREE.MathUtils.lerp(-0.58, 0.36, tFan) + Math.sin(tFan * Math.PI) * 0.38,
                            THREE.MathUtils.lerp(-1.78, -0.18, tFan)
                        );
                        rig.starspeedRearWheelPivot.rotation.set(0, 0, THREE.MathUtils.lerp(0, -Math.PI / 2, tFan));
                        rig.starspeedRearWheelPivot.scale.setScalar(wScale);
                    }
                }

                // High-RPM VTOL Lift Fan spin + pulsing downward thrust rings & twin dorsal afterburners!
                if (hiddenMorph > 0.25 && rig.wheels && rig.wheels.length >= 2) {
                    const fanSpin = now * 0.036;
                    rig.wheels[0].rotation.x = fanSpin;
                    rig.wheels[1].rotation.x = -fanSpin; // Counter-rotating VTOL torque balance!
                }
                if (rig.starspeedJetThrustRings) {
                    const pulse = 0.88 + Math.sin(now * 0.018) * 0.14;
                    rig.starspeedJetThrustRings.forEach((tr) => {
                        tr.scale.setScalar(pulse * Math.min(1, hiddenMorph * 1.4));
                    });
                }
                if (rig.starspeedJetFlames) {
                    const speedRatio = Math.min(1.6, 0.55 + Math.abs(speed) / 60);
                    const flicker = 0.86 + Math.sin(now * 0.032) * 0.18;
                    rig.starspeedJetFlames.forEach((fl) => {
                        fl.scale.set(0.95, 0.95, speedRatio * flicker * hiddenMorph);
                    });
                }

                const hideLimbs = (m > 0.55 || boatMorph > 0.35 || hiddenMorph > 0.25);
                rig.torso.visible = !hideLimbs;
                rig.head.visible = !hideLimbs && d < 0.45;
                rig.leftArm.visible = !hideLimbs && d < 0.45;
                rig.rightArm.visible = !hideLimbs && d < 0.45;
                rig.leftLeg.visible = !hideLimbs;
                rig.rightLeg.visible = !hideLimbs;
            }

            // Ratchet Emergency Ambulance shell unfold (cleanly replaces bot limbs in Ambulance & Boat modes, keeps quadruped limbs in Medic Triceratops Dino mode!)
            if (rig.botType === 'RATCHET' && rig.ratchetAmbulanceShell) {
                const ambAlpha = Math.max(0, m - boatMorph);
                const showAmb = ambAlpha > 0.06;
                rig.ratchetAmbulanceShell.visible = showAmb;
                if (showAmb) {
                    const s = THREE.MathUtils.lerp(0.18, 1.0, THREE.MathUtils.smoothstep(ambAlpha, 0.05, 0.85));
                    rig.ratchetAmbulanceShell.scale.setScalar(s);
                }
                const hideLimbs = (m > 0.52 || boatMorph > 0.35);
                rig.torso.visible = !hideLimbs;
                rig.head.visible = !hideLimbs && d < 0.45;
                rig.leftArm.visible = !hideLimbs;
                rig.rightArm.visible = !hideLimbs;
                rig.leftLeg.visible = !hideLimbs;
                rig.rightLeg.visible = !hideLimbs;
            }

            // Toreinbotto Shinkansen Bullet Train shell unfold (replaces bot limbs in Train & Boat modes, keeps strong bipedal dino legs in Parasaurolophus Dino mode!)
            if (rig.botType === 'TOREINBOTTO' && rig.toreinbottoTrainShell) {
                const trainAlpha = Math.max(0, m - boatMorph);
                const showTrain = trainAlpha > 0.06;
                rig.toreinbottoTrainShell.visible = showTrain;
                if (showTrain) {
                    const s = THREE.MathUtils.lerp(0.18, 1.0, THREE.MathUtils.smoothstep(trainAlpha, 0.05, 0.85));
                    rig.toreinbottoTrainShell.scale.setScalar(s);
                }
                const hideLimbs = (m > 0.52 || boatMorph > 0.35);
                rig.torso.visible = !hideLimbs && d < 0.45;
                rig.head.visible = !hideLimbs && d < 0.45;
                rig.leftArm.visible = !hideLimbs && d < 0.45;
                rig.rightArm.visible = !hideLimbs && d < 0.45;
                rig.leftLeg.visible = !hideLimbs;
                rig.rightLeg.visible = !hideLimbs;
            }

            // Stratosphere Jumbo Rescue Jet shell unfold + spinning 4-engine turbofans
            if (rig.botType === 'STRATOSPHERE' && rig.stratosphereJetShell) {
                const jetAlpha = Math.max(0, m - boatMorph);
                const showJet = jetAlpha > 0.06;
                rig.stratosphereJetShell.visible = showJet;
                if (showJet) {
                    const s = THREE.MathUtils.lerp(0.18, 1.0, THREE.MathUtils.smoothstep(jetAlpha, 0.05, 0.85));
                    rig.stratosphereJetShell.scale.setScalar(s);
                    if (rig.stratosphereTurbines) {
                        const spinRate = 0.015 + Math.min(1, Math.abs(speed) / 40) * 0.03;
                        for (let ti = 0; ti < rig.stratosphereTurbines.length; ti++) {
                            rig.stratosphereTurbines[ti].rotation.z += spinRate * 8;
                        }
                    }
                }
                const hideLimbs = (m > 0.52 || boatMorph > 0.35);
                rig.torso.visible = !hideLimbs && d < 0.45;
                rig.head.visible = !hideLimbs && d < 0.45;
                rig.leftArm.visible = !hideLimbs && d < 0.45;
                rig.rightArm.visible = !hideLimbs && d < 0.45;
                rig.leftLeg.visible = !hideLimbs;
                rig.rightLeg.visible = !hideLimbs;
            }

            // Megatron Cybertronian Battle Tank shell unfold + subtle turret slew
            if (rig.botType === 'MEGATRON' && rig.megatronTankShell) {
                const tankAlpha = Math.max(0, m - boatMorph);
                const showTank = tankAlpha > 0.06;
                rig.megatronTankShell.visible = showTank;
                if (showTank) {
                    const s = THREE.MathUtils.lerp(0.18, 1.0, THREE.MathUtils.smoothstep(tankAlpha, 0.05, 0.85));
                    rig.megatronTankShell.scale.setScalar(s);
                    if (rig.megatronTurret) {
                        rig.megatronTurret.rotation.y = Math.sin(now * 0.0009) * 0.14;
                    }
                }
                const hideLimbs = (m > 0.52 || boatMorph > 0.35);
                rig.torso.visible = !hideLimbs && d < 0.45;
                rig.head.visible = !hideLimbs && d < 0.45;
                rig.leftArm.visible = !hideLimbs && d < 0.45;
                rig.rightArm.visible = !hideLimbs && d < 0.45;
                rig.leftLeg.visible = !hideLimbs;
                rig.rightLeg.visible = !hideLimbs;
            }

            // Rollback Flatbed Tow Truck shell unfold + flashing amber strobes
            if (rig.botType === 'ROLLBACK' && rig.rollbackTruckShell) {
                const towAlpha = Math.max(0, m - boatMorph);
                const showTow = towAlpha > 0.06;
                rig.rollbackTruckShell.visible = showTow;
                if (showTow) {
                    const s = THREE.MathUtils.lerp(0.18, 1.0, THREE.MathUtils.smoothstep(towAlpha, 0.05, 0.85));
                    rig.rollbackTruckShell.scale.setScalar(s);
                    if (rig.rollbackStrobes) {
                        const flash = Math.floor(now / 220) % 2 === 0;
                        rig.rollbackStrobes.forEach((st, idx) => {
                            st.scale.setScalar((idx % 2 === 0 ? flash : !flash) ? 1.25 : 0.72);
                        });
                    }
                }
                const hideLimbs = (m > 0.52 || boatMorph > 0.35);
                rig.torso.visible = !hideLimbs && d < 0.45;
                rig.head.visible = !hideLimbs && d < 0.45;
                rig.leftArm.visible = !hideLimbs && d < 0.45;
                rig.rightArm.visible = !hideLimbs && d < 0.45;
                rig.leftLeg.visible = !hideLimbs;
                rig.rightLeg.visible = !hideLimbs;
            }

            // Custom Garage Rescue Bot shell unfold (cleanly unfolds selected Vehicle Shell, spins Mixer Drum, and scoops Excavator Arm!)
            if (isCustomBot(rig.botType) && rig.customVehicleShell) {
                const vehAlpha = Math.max(0, m - boatMorph);
                const showVeh = vehAlpha > 0.06;
                rig.customVehicleShell.visible = showVeh;
                if (showVeh) {
                    const s = THREE.MathUtils.lerp(0.18, 1.0, THREE.MathUtils.smoothstep(vehAlpha, 0.05, 0.85));
                    rig.customVehicleShell.scale.setScalar(s);
                    if (rig.customMixerDrum) {
                        rig.customMixerDrum.rotation.z = (now * (smashOffset > 0.01 ? 0.022 : 0.004)) % (Math.PI * 2);
                    }
                    if (rig.customExcavatorArm) {
                        rig.customExcavatorArm.rotation.x = -scoopLift * 0.55 - smashOffset * 0.45;
                    }
                    if (rig.customVehicleType === 'TWIN_PROP_PLANE' && rig.wheels.length >= 2) {
                        const propSpin = (now * 0.028) % (Math.PI * 2);
                        rig.wheels[0].rotation.z = propSpin;
                        rig.wheels[1].rotation.z = -propSpin;
                    }
                }
                const hideBotUpper = (m > 0.52 || boatMorph > 0.35);
                const hideForBipedalOrFlyDino = d > 0.45;
                rig.torso.visible = !hideBotUpper && !hideForBipedalOrFlyDino;
                rig.head.visible = !hideBotUpper && !hideForBipedalOrFlyDino;
                rig.leftArm.visible = !hideBotUpper && (isQuadrupedDino || !hideForBipedalOrFlyDino);
                rig.rightArm.visible = !hideBotUpper && (isQuadrupedDino || !hideForBipedalOrFlyDino);
                rig.leftLeg.visible = !hideBotUpper;
                rig.rightLeg.visible = !hideBotUpper;
            }

            // For Chase, his police lightbar sits immediately behind his head in Bot mode, then shifts onto the cruiser roof in Vehicle mode!
            if (rig.botType === 'CHASE' && rig.lightbar) {
                rig.lightbar.group.position.set(
                    0,
                    1.32 * (1 - m) + 0.18 * m,
                    -0.38 * (1 - m) + 1.05 * m
                );
                rig.lightbar.group.rotation.x = -(Math.PI / 2) * m;
            }

            // 2. Head & Cab Assemblies:
            // - Boulder: Head retracts straight down into his chest while his ROPS Bulldozer Operator Cab (`dozerCabMount`) slides up & forward from his collar!
            // - Heatwave / Optimus / Salvage / High Tide: Retracts straight down into Full Cab Chest!
            // - Chase / Blurr: Tucks down inside Cabin Roof Chest!
            // - Bumblebee: Retracts into sports hood in Vehicle mode, and tucks away in Dinobot mode (raptor head deploys)
            if (rig.botType === 'BOULDER') {
                rig.head.position.set(
                    0,
                    (5.45 - smashOffset * 0.35) * (1 - m - d) + 1.52 * m + 1.95 * d,
                    0.08 * (1 - m - d) - 0.18 * m + 0.15 * d
                );
                rig.head.rotation.x = 0;
                const boulderHeadScale = 1.0 * (1 - m - d) + 0.25 * m + 0.22 * d;
                rig.head.scale.setScalar(boulderHeadScale);

                // Slide Boulder's ROPS Bulldozer Operator Cab from behind his collar up onto the Bulldozer deck!
                if (rig.dozerCabMount) {
                    rig.dozerCabMount.position.set(
                        0,
                        0.55 * (1 - m - d) + 1.55 * m + 0.25 * d,
                        -0.92 * (1 - m - d) - 0.08 * m - 0.35 * d
                    );
                    rig.dozerCabMount.rotation.x = -0.28 * (1 - m);
                    const cabScale = 0.72 * (1 - m - d) + 1.0 * m + 0.22 * d;
                    rig.dozerCabMount.scale.setScalar(Math.max(0.01, cabScale));
                }
            } else if (rig.botType === 'HEATWAVE' || rig.botType === 'OPTIMUS' || rig.botType === 'SALVAGE' || rig.botType === 'HIGHTIDE') {
                rig.head.position.set(
                    0,
                    (5.45 - smashOffset * 0.35) * (1 - m - d) + 1.68 * m + 1.95 * d,
                    0.06 * (1 - m - d) + 1.15 * m + 0.15 * d
                );
                rig.head.rotation.x = 0;
                const hwHeadScale = (rig.botType === 'OPTIMUS' || rig.botType === 'SALVAGE' || rig.botType === 'HIGHTIDE')
                    ? (1.0 * (1 - m) + 0.25 * m) * (1.0 - d)
                    : (1.0 * (1 - m - d) + 0.25 * m + 0.22 * d);
                rig.head.scale.setScalar(Math.max(0.001, hwHeadScale));
            } else if (rig.botType === 'CHASE') {
                rig.head.position.set(
                    0,
                    (5.45 - smashOffset * 0.35) * (1 - m - d) + 1.38 * m + 1.95 * d,
                    0.06 * (1 - m - d) - 0.42 * m + 0.15 * d
                );
                rig.head.rotation.x = 0;
                const chaseHeadScale = 1.0 * (1 - m - d) + 0.25 * m + 0.22 * d;
                rig.head.scale.setScalar(chaseHeadScale);
            } else if (rig.botType === 'BLURR' || rig.botType === 'QUICKSHADOW') {
                rig.head.position.set(
                    0,
                    (5.45 - smashOffset * 0.35) * (1 - m - d) + 1.25 * m + 1.95 * d,
                    0.06 * (1 - m - d) + 0.35 * m + 0.15 * d
                );
                rig.head.rotation.x = 0;
                const quickHeadScale = (1.0 * (1 - m) + 0.12 * m) * (1.0 - d);
                rig.head.scale.setScalar(Math.max(0.001, quickHeadScale));
            } else if (rig.botType === 'BUMBLEBEE') {
                rig.head.position.set(
                    0,
                    (5.45 - smashOffset * 0.35) * (1 - m - d) + 1.15 * m + 1.95 * d,
                    0.06 * (1 - m - d) + 0.25 * m + 0.15 * d
                );
                rig.head.rotation.x = 0;
                const beeHeadScale = (1.0 * (1 - m) + 0.05 * m) * (1.0 - d);
                rig.head.scale.setScalar(Math.max(0.001, beeHeadScale));
            } else {
                // BLADES: Head sits between the retracted collar cockpit halves in Bot mode, then tucks into the expanding Helicopter Cockpit Nose in Vehicle mode!
                rig.head.position.set(
                    0,
                    (5.45 - smashOffset * 0.35) * (1 - m - d) + 1.72 * m + 1.95 * d,
                    0.06 * (1 - m - d) + 1.55 * m + 0.15 * d
                );
                rig.head.rotation.x = (Math.PI * 0.38) * m;
                const bladesHeadScale = 1.0 * (1 - m - d) + 0.42 * m + 0.22 * d;
                rig.head.scale.setScalar(bladesHeadScale);

                // Expand / Retract the Split Helicopter Cockpit Shells around Blades' Head!
                if (rig.leftCockpitShell && rig.rightCockpitShell) {
                    const shellX = 1.05 * (1 - m) + 0.44 * m;
                    const shellY = 0.85 * (1 - m) + 1.32 * m;
                    const shellZ = -0.35 * (1 - m) + 0.02 * m;
                    const shellScale = 0.52 * (1 - m - d) + 1.0 * m + 0.15 * d;
                    const shellRotZ = 0.42 * (1 - m);

                    rig.leftCockpitShell.position.set(-shellX, shellY, shellZ);
                    rig.rightCockpitShell.position.set(shellX, shellY, shellZ);
                    rig.leftCockpitShell.rotation.z = shellRotZ;
                    rig.rightCockpitShell.rotation.z = -shellRotZ;
                    rig.leftCockpitShell.scale.setScalar(Math.max(0.01, shellScale));
                    rig.rightCockpitShell.scale.setScalar(Math.max(0.01, shellScale));
                }
            }

            // 3. Front Attachment (Sloped Engine Nose & Louvered Radiator Grille for Boulder / Copter Nose for Blades)
            if (rig.botType === 'BOULDER') {
                rig.frontAttachment.position.set(
                    0,
                    2.85 * (1 - m - d) + 1.48 * m + 1.65 * d,
                    0.45 * (1 - m - d) + 1.28 * m + 1.15 * d
                );
                rig.frontAttachment.rotation.x = 0;
                const boulderNoseScale = 0.65 * (1 - m - d) + 1.0 * m + 0.35 * d;
                rig.frontAttachment.scale.setScalar(Math.max(0.01, boulderNoseScale));
            } else if (rig.botType === 'BLADES') {
                rig.frontAttachment.position.set(
                    0,
                    3.65 * (1 - m - d) + 1.55 * m + 1.95 * d,
                    0.85 * (1 - m - d) + 2.05 * m + 0.95 * d
                );
            } else if (rig.botType === 'BLURR' || rig.botType === 'QUICKSHADOW' || rig.botType === 'BUMBLEBEE') {
                rig.frontAttachment.position.set(
                    0,
                    2.15 * (1 - m - d) + 0.38 * m + 1.55 * d,
                    0.95 * (1 - m - d) + 2.35 * m + 1.35 * d
                );
            } else if (rig.botType === 'HIGHTIDE') {
                if (rig.isMega) {
                    // Megabot Boat Mode: Wedge Bow smoothly extends forward from torso hull
                    // In Bot Mode (m = 0) and Dino Mode (d = 1), scale to 0.001 to clear chest & mosasaur head
                    const bowScale = Math.max(0.001, m);
                    rig.frontAttachment.position.set(
                        0,
                        0.55 * (1 - m) + 1.58 * m,
                        1.2 * (1 - m) + 1.58 * m
                    );
                    rig.frontAttachment.rotation.x = 0;
                    rig.frontAttachment.scale.setScalar(bowScale);
                } else {
                    rig.frontAttachment.position.set(0, 0, 0);
                    rig.frontAttachment.scale.setScalar(0.001);
                }
            } else {
                rig.frontAttachment.position.set(
                    0,
                    2.75 * (1 - m - d) + 0.72 * m + 1.55 * d,
                    1.05 * (1 - m - d) + 2.45 * m + 1.35 * d
                );
            }

            // 4. Back Attachment (Bulldozer Rear Engine Deck & Exhaust Stacks / Fire Ladder & Water Cannon / Helicopter Rotors / Smokestacks)
            if (rig.botType === 'BOULDER') {
                rig.backAttachment.position.set(
                    0,
                    3.85 * (1 - m - d) + 1.42 * m + 2.05 * d,
                    -1.18 * (1 - m - d) - 1.65 * m - 0.65 * d
                );
                rig.backAttachment.rotation.x = -0.15 * (1 - m - d);
                const deckScale = 0.78 * (1 - m - d) + 1.0 * m + 0.35 * d;
                rig.backAttachment.scale.setScalar(Math.max(0.01, deckScale));

                // Shift Boulder's Dual Chrome Exhaust Stacks from behind his robot shoulders to beside the Bulldozer Cab hood!
                if (rig.exhaustStacks) {
                    rig.exhaustStacks.position.set(
                        0,
                        1.15 * (1 - m) + 1.08 * m,
                        0.22 * (1 - m) + 1.65 * m
                    );
                }
            } else if (rig.botType === 'HEATWAVE') {
                rig.backAttachment.position.set(
                    0,
                    4.2 * (1 - m - d) + 2.45 * m + 2.15 * d,
                    -1.25 * (1 - m - d) - 1.35 * m - 0.55 * d
                );
                rig.backAttachment.rotation.x = -0.35 * (1 - m - d);
                rig.backAttachment.scale.setScalar(THREE.MathUtils.lerp(1.0, 0.45, d));
            } else if (rig.botType === 'OPTIMUS' || rig.botType === 'SALVAGE' || rig.botType === 'CHASE') {
                rig.backAttachment.position.set(
                    0,
                    3.85 * (1 - m - d) + 1.65 * m + 2.05 * d,
                    -1.15 * (1 - m - d) - 1.25 * m - 0.45 * d
                );
                rig.backAttachment.rotation.x = 0;
            } else if (rig.botType === 'QUICKSHADOW' || rig.botType === 'BUMBLEBEE' || rig.botType === 'BLURR') {
                rig.backAttachment.position.set(
                    0,
                    3.85 * (1 - m - d) + 1.45 * m + 2.05 * d,
                    -1.15 * (1 - m - d) - 1.85 * m - 0.45 * d
                );
                rig.backAttachment.rotation.x = 0;
                rig.backAttachment.scale.setScalar(THREE.MathUtils.lerp(1.0, 0.4, d));
            } else if (rig.botType === 'HIGHTIDE') {
                rig.backAttachment.position.set(
                    0,
                    3.85 * (1 - m - d) + 1.55 * m + 2.05 * d,
                    -1.15 * (1 - m - d) - 0.85 * m - 0.45 * d
                );
            } else if (rig.botType === 'BLADES') {
                rig.backAttachment.position.set(
                    0,
                    4.4 * (1 - m - d) + 2.15 * m + 2.1 * d,
                    -1.1 * (1 - m - d) + 0.1 * m - 0.4 * d
                );
                rig.backAttachment.rotation.x = -1.25 * (1 - m);
            }

            // 5. Left & Right Arms
            const armSwingL = isMoving ? walkSin * 0.65 : 0;
            const armSwingR = isMoving ? -walkSin * 0.65 : 0;
            const dinoArmX = isPtero ? 1.15 : 1.45;
            const dinoArmY = 2.25;
            const dinoArmZ = isPtero ? 0.25 : 1.18;
            const dinoArmRotL = isPtero ? Math.PI / 2 : armSwingL * 0.75;
            const dinoArmRotR = isPtero ? Math.PI / 2 : armSwingR * 0.75;

            const vehArmX = (rig.botType === 'BOULDER') ? 1.46
                : (rig.botType === 'HEATWAVE' || rig.botType === 'OPTIMUS' || rig.botType === 'SALVAGE') ? 1.36
                : (rig.botType === 'BLURR' || rig.botType === 'QUICKSHADOW' || rig.botType === 'BUMBLEBEE') ? 1.32
                : (rig.botType === 'CHASE') ? 0.92
                : (rig.botType === 'HIGHTIDE') ? 1.25 : 1.16;
            const vehArmY = (rig.botType === 'BOULDER') ? 1.08
                : (rig.botType === 'HEATWAVE' || rig.botType === 'OPTIMUS' || rig.botType === 'SALVAGE') ? 1.14
                : (rig.botType === 'BLURR' || rig.botType === 'QUICKSHADOW' || rig.botType === 'BUMBLEBEE') ? 0.95
                : (rig.botType === 'CHASE') ? 1.02
                : (rig.botType === 'HIGHTIDE') ? 1.18 : 1.48;
            const vehArmZ = (rig.botType === 'BOULDER') ? -0.35
                : (rig.botType === 'HEATWAVE' || rig.botType === 'OPTIMUS' || rig.botType === 'SALVAGE') ? 1.42
                : (rig.botType === 'BLURR' || rig.botType === 'QUICKSHADOW' || rig.botType === 'BUMBLEBEE') ? 1.35
                : (rig.botType === 'CHASE') ? -1.18
                : (rig.botType === 'HIGHTIDE') ? 0.65 : 1.25;

            const armScaleDino = (rig.botType === 'BUMBLEBEE' || rig.botType === 'OPTIMUS' || rig.botType === 'BLURR' || rig.botType === 'QUICKSHADOW' || rig.botType === 'HIGHTIDE') ? (1.0 - d * 0.88) : 1.0;
            rig.leftArm.scale.setScalar(armScaleDino);
            rig.rightArm.scale.setScalar(armScaleDino);

            rig.leftArm.position.set(
                -1.78 * (1 - m - d) - vehArmX * m - dinoArmX * d,
                4.2 * (1 - m - d) + vehArmY * m + dinoArmY * d,
                vehArmZ * m + dinoArmZ * d
            );
            rig.rightArm.position.set(
                1.78 * (1 - m - d) + vehArmX * m + dinoArmX * d,
                4.2 * (1 - m - d) + vehArmY * m + dinoArmY * d,
                vehArmZ * m + dinoArmZ * d
            );
            const botArmL = THREE.MathUtils.lerp(armSwingL, 0.42 * jumpRise - 0.72 * jumpApex - 0.56 * jumpFall, jumpAir) + landSquash * 0.34 - smashOffset * 1.4;
            const botArmR = THREE.MathUtils.lerp(armSwingR, -1.68 * jumpRise - 0.92 * jumpApex - 0.62 * jumpFall, jumpAir) + landSquash * 0.34 - smashOffset * 1.4;
            const dinoJumpArm = isPtero ? 0 : (-0.72 * jumpRise - 0.48 * jumpApex - 0.52 * jumpFall);
            const finalDinoArmL = isPtero ? dinoArmRotL : (THREE.MathUtils.lerp(dinoArmRotL, dinoJumpArm, jumpAir) - landSquash * 0.24);
            const finalDinoArmR = isPtero ? dinoArmRotR : (THREE.MathUtils.lerp(dinoArmRotR, dinoJumpArm, jumpAir) - landSquash * 0.24);
            rig.leftArm.rotation.x = botArmL * (1 - m - d) + (Math.PI / 2) * m + finalDinoArmL * d;
            rig.rightArm.rotation.x = botArmR * (1 - m - d) + (Math.PI / 2) * m + finalDinoArmR * d;
            const armFlareZ = (jumpAir * (0.16 * jumpRise + 0.24 * jumpApex + 0.28 * jumpFall) + landSquash * 0.16) * botWeight;
            rig.leftArm.rotation.z = -armFlareZ;
            rig.rightArm.rotation.z = armFlareZ;

            if (rig.leftDoorWing && rig.rightDoorWing) {
                if (rig.botType === 'BUMBLEBEE') {
                    // Robot mode: Soaring door wings standing tall behind shoulders!
                    // Vehicle mode: Fold flush along sports car flanks (parallel to car length, zero perpendicular gaps!)
                    // Dino mode: Tuck neatly along raptor sides
                    const wingFlareX = -Math.PI / 2 + 0.18;
                    rig.leftDoorWing.position.set(
                        -1.32 * (1 - m - d) - 1.30 * m - 0.72 * d,
                        1.25 * (1 - m - d) - 0.38 * m + 0.22 * d,
                        -0.65 * (1 - m - d) - 0.10 * m - 0.45 * d
                    );
                    rig.leftDoorWing.rotation.set(
                        wingFlareX * (1 - m - d) + 0 * m - 0.25 * d,
                        0.15 * (1 - m - d) + 0 * m + 0.35 * d,
                        -0.28 * (1 - m - d) + 0 * m - 0.15 * d
                    );
                    rig.rightDoorWing.position.set(
                        1.32 * (1 - m - d) + 1.30 * m + 0.72 * d,
                        1.25 * (1 - m - d) - 0.38 * m + 0.22 * d,
                        -0.65 * (1 - m - d) - 0.10 * m - 0.45 * d
                    );
                    rig.rightDoorWing.rotation.set(
                        wingFlareX * (1 - m - d) + 0 * m - 0.25 * d,
                        -0.15 * (1 - m - d) + 0 * m - 0.35 * d,
                        0.28 * (1 - m - d) + 0 * m + 0.15 * d
                    );
                    const wingScale = THREE.MathUtils.lerp(1.0, 0.65, d);
                    rig.leftDoorWing.scale.setScalar(wingScale);
                    rig.rightDoorWing.scale.setScalar(wingScale);
                } else {
                    rig.leftDoorWing.rotation.z = 0.38 * (1 - m);
                    rig.rightDoorWing.rotation.z = -0.38 * (1 - m);
                }
            }

            if (rig.botType === 'BOULDER') {
                if (rig.leftArmWheelMount && rig.rightArmWheelMount) {
                    const treadGroundShiftZ = -0.06 * (1 - m) + 0.24 * m;
                    rig.leftArmWheelMount.position.z = treadGroundShiftZ;
                    rig.rightArmWheelMount.position.z = treadGroundShiftZ;
                }
                if (rig.leftForearm && rig.rightForearm) {
                    rig.leftForearm.rotation.z = 0.65 * m;
                    rig.rightForearm.rotation.z = -0.65 * m;
                }
            }
            if ((rig.botType === 'HEATWAVE' || rig.botType === 'BLURR' || rig.botType === 'QUICKSHADOW' || rig.botType === 'BUMBLEBEE') && rig.leftForearm && rig.rightForearm) {
                rig.leftForearm.rotation.z = (Math.PI / 2) * m;
                rig.rightForearm.rotation.z = -(Math.PI / 2) * m;
            }
            if (rig.botType === 'CHASE') {
                if (rig.leftDoorWing && rig.rightDoorWing) {
                    rig.leftDoorWing.position.y = -0.35 * (1 - m) - 0.85 * m;
                    rig.rightDoorWing.position.y = -0.35 * (1 - m) - 0.85 * m;
                }
                if (rig.leftArmWheelMount && rig.rightArmWheelMount) {
                    const armWheelZ = -0.05 * (1 - m) + 0.32 * m;
                    rig.leftArmWheelMount.position.z = armWheelZ;
                    rig.rightArmWheelMount.position.z = armWheelZ;
                }
            }

            // 5b. Articulated Elbows & Wrists (blends cleanly to 0 in Vehicle & Boat modes!)
            const walkElbowL = -0.16 - (isMoving
                ? (Math.max(0, -walkSin) * 0.64 + Math.max(0, walkSin) * 0.12) * speedRatio
                : breath * 0.04);
            const walkElbowR = -0.16 - (isMoving
                ? (Math.max(0, walkSin) * 0.64 + Math.max(0, -walkSin) * 0.12) * speedRatio
                : breath * 0.04);
            const botElbowL = THREE.MathUtils.lerp(walkElbowL, -0.88 * jumpRise - 0.62 * jumpApex - 0.34 * jumpFall, jumpAir) - landSquash * 0.48 - smashOffset * 0.55;
            const botElbowR = THREE.MathUtils.lerp(walkElbowR, -0.44 * jumpRise - 0.62 * jumpApex - 0.34 * jumpFall, jumpAir) - landSquash * 0.48 - smashOffset * 0.55;
            // Quadruped Dino front legs: knee/carpus lifts backward (+X) on forward reach & tucks tightly during leap!
            const walkQuadKneeL = isQuadrupedDino
                ? (0.06 + (isMoving ? Math.max(0, Math.sin(walkCycle + Math.PI + 0.85)) * 0.58 * speedRatio : 0))
                : 0;
            const walkQuadKneeR = isQuadrupedDino
                ? (0.06 + (isMoving ? Math.max(0, Math.sin(walkCycle + 0.85)) * 0.58 * speedRatio : 0))
                : 0;
            const jumpQuadKnee = isQuadrupedDino ? (0.95 * jumpRise + 0.72 * jumpApex + 0.22 * jumpFall) : 0;
            const quadFrontKneeL = isQuadrupedDino ? (THREE.MathUtils.lerp(walkQuadKneeL, jumpQuadKnee, jumpAir) + landSquash * 0.55) : 0;
            const quadFrontKneeR = isQuadrupedDino ? (THREE.MathUtils.lerp(walkQuadKneeR, jumpQuadKnee, jumpAir) + landSquash * 0.55) : 0;
            if (rig.leftForearm && rig.rightForearm) {
                rig.leftForearm.rotation.x = botElbowL * botWeight + quadFrontKneeL * dinoWeight;
                rig.rightForearm.rotation.x = botElbowR * botWeight + quadFrontKneeR * dinoWeight;
            }
            if (rig.leftHand && rig.rightHand) {
                const walkWristXL = -0.06 - (isMoving ? Math.max(0, -walkSin) * 0.22 * speedRatio : breath * 0.03);
                const walkWristXR = -0.06 - (isMoving ? Math.max(0, walkSin) * 0.22 * speedRatio : breath * 0.03);
                const jumpWristX = -0.28 * jumpRise - 0.18 * jumpApex - 0.08 * jumpFall;
                const botWristXL = THREE.MathUtils.lerp(walkWristXL, jumpWristX, jumpAir) - smashOffset * 0.35;
                const botWristXR = THREE.MathUtils.lerp(walkWristXR, jumpWristX, jumpAir) - smashOffset * 0.35;
                const quadPawXL = isQuadrupedDino ? (-finalDinoArmL * 0.35 - quadFrontKneeL * 0.55) : 0;
                const quadPawXR = isQuadrupedDino ? (-finalDinoArmR * 0.35 - quadFrontKneeR * 0.55) : 0;
                rig.leftHand.rotation.x = botWristXL * botWeight + quadPawXL * dinoWeight;
                rig.rightHand.rotation.x = botWristXR * botWeight + quadPawXR * dinoWeight;
                const wristCurlZ = (0.06 + smashOffset * 0.16 + jumpAir * 0.14) * botWeight;
                rig.leftHand.rotation.z = wristCurlZ;
                rig.rightHand.rotation.z = -wristCurlZ;
            }

            // 6. Left & Right Legs
            const dinoLegX = isPtero ? 0.72 : 1.18;
            const dinoLegY = isPtero ? 1.85 : 2.25;
            const dinoLegZ = isPtero ? -1.05 : -1.18;
            const botHipL = THREE.MathUtils.lerp(-armSwingL * 0.85, -0.78 * jumpRise - 0.68 * jumpApex - 0.24 * jumpFall, jumpAir) - landSquash * 0.42;
            const botHipR = THREE.MathUtils.lerp(-armSwingR * 0.85, 0.34 * jumpRise - 0.56 * jumpApex - 0.18 * jumpFall, jumpAir) - landSquash * 0.42;
            const dinoJumpLeg = isPtero ? 0
                : (isQuadrupedDino
                    ? (0.62 * jumpRise + 0.24 * jumpApex - 0.18 * jumpFall)
                    : (-0.68 * jumpRise - 0.58 * jumpApex - 0.22 * jumpFall));
            const dinoLegRotL = isPtero ? -Math.PI * 0.36 : (THREE.MathUtils.lerp(-armSwingL * 0.75, dinoJumpLeg, jumpAir) - landSquash * 0.35);
            const dinoLegRotR = isPtero ? -Math.PI * 0.36 : (THREE.MathUtils.lerp(-armSwingR * 0.75, dinoJumpLeg, jumpAir) - landSquash * 0.35);

            if (rig.botType === 'BOULDER') {
                const dozerLiftY = (smashOffset * 0.38 + scoopLift * 0.78) * m;
                rig.leftLeg.position.set(
                    -0.96 * (1 - m - d) - 0.88 * m - dinoLegX * d,
                    2.35 * (1 - m - d) + (0.94 + dozerLiftY) * m + dinoLegY * d,
                    (0.72 + scoopLift * 0.25) * m + dinoLegZ * d
                );
                rig.rightLeg.position.set(
                    0.96 * (1 - m - d) + 0.88 * m + dinoLegX * d,
                    2.35 * (1 - m - d) + (0.94 + dozerLiftY) * m + dinoLegY * d,
                    (0.72 + scoopLift * 0.25) * m + dinoLegZ * d
                );
                const legScoopPitch = (smashOffset * 0.25 + scoopLift * 0.38) * m;
                rig.leftLeg.rotation.x = (botHipL - smashOffset * 0.45) * (1 - m - d) - (Math.PI / 2 - legScoopPitch) * m + dinoLegRotL * d;
                rig.rightLeg.rotation.x = (botHipR - smashOffset * 0.45) * (1 - m - d) - (Math.PI / 2 - legScoopPitch) * m + dinoLegRotR * d;

                if (rig.leftLegWheelMount && rig.rightLegWheelMount) {
                    const linkageShiftZ = (-0.18 - scoopLift * 0.28) * m;
                    rig.leftLegWheelMount.position.set(-0.18 * m, (-0.15 - scoopLift * 0.22) * m, linkageShiftZ);
                    rig.rightLegWheelMount.position.set(0.18 * m, (-0.15 - scoopLift * 0.22) * m, linkageShiftZ);
                }

                if (rig.leftFoot && rig.rightFoot) {
                    const bucketTilt = (-0.18 + smashOffset * 0.48 + scoopCurl * 0.72) * m + (scoopCurl * 0.35) * (1 - m - d);
                    rig.leftFoot.rotation.x = bucketTilt;
                    rig.rightFoot.rotation.x = bucketTilt;
                }
            } else if (rig.botType === 'HEATWAVE' || rig.botType === 'OPTIMUS' || rig.botType === 'SALVAGE') {
                rig.leftLeg.position.set(
                    -0.88 * (1 - m - d) - 0.88 * m - dinoLegX * d,
                    2.35 * (1 - m - d) + 1.12 * m + dinoLegY * d,
                    -0.42 * m + dinoLegZ * d
                );
                rig.rightLeg.position.set(
                    0.88 * (1 - m - d) + 0.88 * m + dinoLegX * d,
                    2.35 * (1 - m - d) + 1.12 * m + dinoLegY * d,
                    -0.42 * m + dinoLegZ * d
                );
                rig.leftLeg.rotation.x = botHipL * (1 - m - d) + (Math.PI / 2) * m + dinoLegRotL * d;
                rig.rightLeg.rotation.x = botHipR * (1 - m - d) + (Math.PI / 2) * m + dinoLegRotR * d;

                if (rig.leftLegWheelMount && rig.rightLegWheelMount) {
                    const wheelGroundShiftZ = -0.05 * (1 - m) + 0.36 * m;
                    rig.leftLegWheelMount.position.z = wheelGroundShiftZ;
                    rig.rightLegWheelMount.position.z = wheelGroundShiftZ;
                }
            } else if (rig.botType === 'BLURR' || rig.botType === 'QUICKSHADOW' || rig.botType === 'BUMBLEBEE') {
                rig.leftLeg.position.set(
                    -0.88 * (1 - m - d) - 0.92 * m - dinoLegX * d,
                    2.35 * (1 - m - d) + 0.95 * m + dinoLegY * d,
                    -0.85 * m + dinoLegZ * d
                );
                rig.rightLeg.position.set(
                    0.88 * (1 - m - d) + 0.92 * m + dinoLegX * d,
                    2.35 * (1 - m - d) + 0.95 * m + dinoLegY * d,
                    -0.85 * m + dinoLegZ * d
                );
                rig.leftLeg.rotation.x = botHipL * (1 - m - d) + (Math.PI / 2) * m + dinoLegRotL * d;
                rig.rightLeg.rotation.x = botHipR * (1 - m - d) + (Math.PI / 2) * m + dinoLegRotR * d;

                if (rig.leftLegWheelMount && rig.rightLegWheelMount) {
                    const wheelGroundShiftZ = -0.05 * (1 - m) + 0.38 * m;
                    rig.leftLegWheelMount.position.z = wheelGroundShiftZ;
                    rig.rightLegWheelMount.position.z = wheelGroundShiftZ;
                }
            } else if (rig.botType === 'CHASE') {
                const legPitchVeh = -(Math.PI / 2);
                rig.leftLeg.position.set(
                    -0.82 * (1 - m - d) - 0.74 * m - dinoLegX * d,
                    2.35 * (1 - m - d) + 0.86 * m + dinoLegY * d,
                    -0.05 * m + dinoLegZ * d
                );
                rig.rightLeg.position.set(
                    0.82 * (1 - m - d) + 0.74 * m + dinoLegX * d,
                    2.35 * (1 - m - d) + 0.86 * m + dinoLegY * d,
                    -0.05 * m + dinoLegZ * d
                );
                rig.leftLeg.rotation.x = botHipL * (1 - m - d) + legPitchVeh * m + dinoLegRotL * d;
                rig.rightLeg.rotation.x = botHipR * (1 - m - d) + legPitchVeh * m + dinoLegRotR * d;

                if (rig.leftLegWheelMount && rig.rightLegWheelMount) {
                    const wheelZ = 0.05 * (1 - m) - 0.16 * m;
                    rig.leftLegWheelMount.position.z = wheelZ;
                    rig.rightLegWheelMount.position.z = wheelZ;
                }
            } else if (rig.botType === 'HIGHTIDE') {
                rig.leftLeg.position.set(
                    -0.82 * (1 - m - d) - 0.74 * m - dinoLegX * d,
                    2.35 * (1 - m - d) + 0.95 * m + dinoLegY * d,
                    -0.15 * m + dinoLegZ * d
                );
                rig.rightLeg.position.set(
                    0.82 * (1 - m - d) + 0.74 * m + dinoLegX * d,
                    2.35 * (1 - m - d) + 0.95 * m + dinoLegY * d,
                    -0.15 * m + dinoLegZ * d
                );
                rig.leftLeg.rotation.x = botHipL * (1 - m - d) + (Math.PI / 2) * m + dinoLegRotL * d;
                rig.rightLeg.rotation.x = botHipR * (1 - m - d) + (Math.PI / 2) * m + dinoLegRotR * d;
            } else {
                // BLADES: In Helicopter mode, legs fold backward (+PI/2) and press tightly together into a single unified Tail Boom!
                rig.leftLeg.position.set(
                    -0.78 * (1 - m - d) - 0.42 * m - dinoLegX * d,
                    2.35 * (1 - m - d) + 1.55 * m + dinoLegY * d,
                    -0.25 * m + dinoLegZ * d
                );
                rig.rightLeg.position.set(
                    0.78 * (1 - m - d) + 0.42 * m + dinoLegX * d,
                    2.35 * (1 - m - d) + 1.55 * m + dinoLegY * d,
                    -0.25 * m + dinoLegZ * d
                );
                rig.leftLeg.rotation.x = botHipL * (1 - m - d) + (Math.PI / 2) * m + dinoLegRotL * d;
                rig.rightLeg.rotation.x = botHipR * (1 - m - d) + (Math.PI / 2) * m + dinoLegRotR * d;

                if (rig.leftSkidMount && rig.rightSkidMount) {
                    rig.leftSkidMount.position.set(-0.56 * (1 - m) - 0.72 * m, -1.55 * (1 - m) + 0.85 * m, 0.25 * (1 - m) + 1.25 * m);
                    rig.rightSkidMount.position.set(0.56 * (1 - m) + 0.72 * m, -1.55 * (1 - m) + 0.85 * m, 0.25 * (1 - m) + 1.25 * m);
                }
            }

            // 6b. Articulated Knees & Ankles (phase-shifted stride lift, mid-air tuck, & landing cushion; resets to 0 in Vehicle/Boat Mode)
            const leftSwingLift = isMoving ? Math.max(0, Math.sin(walkCycle + 0.95)) : 0;
            const rightSwingLift = isMoving ? Math.max(0, -Math.sin(walkCycle + 0.95)) : 0;
            const leftStanceFlex = isMoving ? Math.max(0, -walkSin) * 0.14 : 0;
            const rightStanceFlex = isMoving ? Math.max(0, walkSin) * 0.14 : 0;

            const walkKneeL = 0.06 + (leftSwingLift * 0.76 + leftStanceFlex) * speedRatio + (isMoving ? 0 : breath * 0.025);
            const walkKneeR = 0.06 + (rightSwingLift * 0.76 + rightStanceFlex) * speedRatio + (isMoving ? 0 : breath * 0.025);
            const botKneeL = THREE.MathUtils.lerp(walkKneeL, 1.18 * jumpRise + 0.94 * jumpApex + 0.30 * jumpFall, jumpAir) + landSquash * 0.85 + smashOffset * 0.26;
            const botKneeR = THREE.MathUtils.lerp(walkKneeR, 0.24 * jumpRise + 0.88 * jumpApex + 0.26 * jumpFall, jumpAir) + landSquash * 0.85 + smashOffset * 0.26;

            const walkDinoKneeL = isPtero ? 0.35 : (0.14 + leftSwingLift * 0.68 * speedRatio);
            const walkDinoKneeR = isPtero ? 0.35 : (0.14 + rightSwingLift * 0.68 * speedRatio);
            const jumpDinoKnee = isPtero ? 0.35
                : (isQuadrupedDino
                    ? (0.22 * jumpRise + 0.56 * jumpApex + 0.38 * jumpFall)
                    : (1.05 * jumpRise + 0.88 * jumpApex + 0.28 * jumpFall));
            const dinoKneeL = isPtero ? 0.35 : (THREE.MathUtils.lerp(walkDinoKneeL, jumpDinoKnee, jumpAir) + landSquash * 0.72 + smashOffset * 0.2);
            const dinoKneeR = isPtero ? 0.35 : (THREE.MathUtils.lerp(walkDinoKneeR, jumpDinoKnee, jumpAir) + landSquash * 0.72 + smashOffset * 0.2);

            if (rig.leftLowerLeg && rig.rightLowerLeg) {
                rig.leftLowerLeg.rotation.x = botKneeL * botWeight + dinoKneeL * dinoWeight;
                rig.rightLowerLeg.rotation.x = botKneeR * botWeight + dinoKneeR * dinoWeight;
            }

            if (rig.leftFoot && rig.rightFoot) {
                const hipL = botHipL * botWeight + dinoLegRotL * dinoWeight;
                const hipR = botHipR * botWeight + dinoLegRotR * dinoWeight;
                const kneeL = botKneeL * botWeight + dinoKneeL * dinoWeight;
                const kneeR = botKneeR * botWeight + dinoKneeR * dinoWeight;
                // Counter-pitch ankle during stance & landing; point toes on jump launch and flex ready on descent
                const toeOffL = isMoving ? Math.max(0, -walkSin) * 0.22 * speedRatio : 0;
                const toeOffR = isMoving ? Math.max(0, walkSin) * 0.22 * speedRatio : 0;
                const walkAnkleL = -(hipL * 0.42 + kneeL * 0.48) + toeOffL;
                const walkAnkleR = -(hipR * 0.42 + kneeR * 0.48) + toeOffR;
                const jumpAnkle = 0.42 * jumpRise + 0.24 * jumpApex - 0.22 * jumpFall;
                const anklePitchL = THREE.MathUtils.lerp(walkAnkleL, jumpAnkle, jumpAir) * (botWeight + dinoWeight);
                const anklePitchR = THREE.MathUtils.lerp(walkAnkleR, jumpAnkle, jumpAir) * (botWeight + dinoWeight);

                if (rig.botType === 'BOULDER') {
                    // Preserve Boulder's bulldozer blade bucketTilt in Vehicle Mode & scoop curl!
                    rig.leftFoot.rotation.x += anklePitchL;
                    rig.rightFoot.rotation.x += anklePitchR;
                } else {
                    rig.leftFoot.rotation.x = anklePitchL;
                    rig.rightFoot.rotation.x = anklePitchR;
                }
            }

            // 7. Dinobot Anatomy Group (Triceratops, Brachiosaurus, Stegosaurus, Pterosaur, Velociraptor)
            if (rig.dinoGroup) {
                rig.dinoGroup.visible = d > 0.02;
                const dScale = Math.max(0.001, d);
                rig.dinoGroup.scale.setScalar(dScale);

                if (rig.botType === 'BOULDER' || rig.botType === 'RATCHET') {
                    rig.dinoHead.position.set(0, 2.25 - smashOffset * 0.45, 1.55 + smashOffset * 0.95);
                    rig.dinoHead.rotation.x = smashOffset * 0.38 + (isMoving ? Math.sin(walkCycle * 2) * 0.06 : 0);
                    rig.dinoTail.position.set(0, 2.25, -1.55);
                    rig.dinoTail.rotation.y = isMoving ? walkSin * 0.32 : Math.sin(now * 0.003) * 0.12;
                } else if (rig.botType === 'HEATWAVE') {
                    rig.dinoHead.position.set(0, 2.35, 1.15);
                    rig.dinoHead.rotation.x = (isMoving ? Math.sin(walkCycle) * 0.08 : Math.sin(now * 0.0025) * 0.05) + smashOffset * 0.25;
                    rig.dinoTail.position.set(0, 2.2, -1.55);
                    rig.dinoTail.rotation.y = isMoving ? walkSin * 0.35 : Math.sin(now * 0.003) * 0.14;
                } else if (rig.botType === 'CHASE') {
                    rig.dinoHead.position.set(0, 2.1, 1.55);
                    rig.dinoHead.rotation.y = isMoving ? walkSin * 0.12 : 0;
                    rig.dinoTail.position.set(0, 2.25, -1.5);
                    rig.dinoTail.rotation.y = (isMoving ? walkSin * 0.42 : Math.sin(now * 0.0035) * 0.16) + smashOffset * 0.95;
                } else if (rig.botType === 'BUMBLEBEE') {
                    rig.dinoHead.position.set(0, 2.35, 1.45);
                    rig.dinoHead.rotation.x = (isMoving ? Math.sin(walkCycle) * 0.12 : 0) + smashOffset * 0.35;
                    rig.dinoTail.position.set(0, 2.15, -1.55);
                    rig.dinoTail.rotation.y = isMoving ? walkSin * 0.38 : Math.sin(now * 0.003) * 0.15;
                    if (rig.dinoLeftArm && rig.dinoRightArm) {
                        const raptorSlash = smashOffset * 0.65;
                        rig.dinoLeftArm.rotation.x = 0.25 + (isMoving ? -walkSin * 0.28 : Math.sin(now * 0.004) * 0.08) - raptorSlash;
                        rig.dinoRightArm.rotation.x = 0.25 + (isMoving ? walkSin * 0.28 : -Math.sin(now * 0.004) * 0.08) - raptorSlash;
                    }
                    if (rig.dinoLeftForearm && rig.dinoRightForearm) {
                        rig.dinoLeftForearm.rotation.x = -0.45 - (isMoving ? Math.max(0, -walkSin) * 0.32 : 0) - smashOffset * 0.35;
                        rig.dinoRightForearm.rotation.x = -0.45 - (isMoving ? Math.max(0, walkSin) * 0.32 : 0) - smashOffset * 0.35;
                    }
                    if (rig.dinoLeftHand && rig.dinoRightHand) {
                        rig.dinoLeftHand.rotation.x = 0.32 + smashOffset * 0.45;
                        rig.dinoRightHand.rotation.x = 0.32 + smashOffset * 0.45;
                    }
                } else if (rig.botType === 'BLADES' || rig.botType === 'STRATOSPHERE') {
                    rig.dinoHead.position.set(0, 2.35, 1.35);
                    rig.dinoHead.rotation.x = isMoving ? 0.12 : 0;
                    rig.dinoTail.position.set(0, 2.25, -1.45);
                    rig.dinoLeftWing.position.set(-1.15, 2.45, 0.15);
                    rig.dinoRightWing.position.set(1.15, 2.45, 0.15);
                    const flapFreq = isMoving ? 0.015 : 0.008;
                    const flapAngle = Math.sin(now * flapFreq) * (isMoving ? 0.52 : 0.28);
                    rig.dinoLeftWing.rotation.z = flapAngle;
                    rig.dinoRightWing.rotation.z = -flapAngle;
                    if (rig.dinoLeftWingTip && rig.dinoRightWingTip) {
                        const tipLag = Math.sin(now * flapFreq - 0.85) * (isMoving ? 0.58 : 0.30);
                        rig.dinoLeftWingTip.rotation.z = tipLag;
                        rig.dinoRightWingTip.rotation.z = -tipLag;
                    }
                } else if (rig.botType === 'OPTIMUS') {
                    // Optimus Prime T-Rex: Predatory head, articulated jaw chomp, small arms, and heavy counterbalance tail
                    const chompAngle = smashOffset * 0.52;
                    rig.dinoHead.position.set(0, 3.45 + (isMoving ? Math.sin(walkCycle) * 0.12 : 0), 1.65);
                    rig.dinoHead.rotation.x = (isMoving ? Math.sin(walkCycle * 2) * 0.08 : Math.sin(now * 0.0025) * 0.04) - smashOffset * 0.25;
                    if (rig.dinoLowerJaw) {
                        rig.dinoLowerJaw.rotation.x = chompAngle + Math.sin(now * 0.004) * 0.05;
                    }
                    if (rig.dinoLeftArm && rig.dinoRightArm) {
                        const armGrasp = Math.sin(now * 0.005) * 0.15 + smashOffset * 0.6;
                        rig.dinoLeftArm.rotation.x = 0.35 + armGrasp;
                        rig.dinoRightArm.rotation.x = 0.35 - armGrasp * 0.5;
                        rig.dinoLeftArm.rotation.z = -0.15;
                        rig.dinoRightArm.rotation.z = 0.15;
                    }
                    if (rig.dinoLeftForearm && rig.dinoRightForearm) {
                        rig.dinoLeftForearm.rotation.x = -0.42 - smashOffset * 0.35;
                        rig.dinoRightForearm.rotation.x = -0.42 - smashOffset * 0.35;
                    }
                    if (rig.dinoLeftHand && rig.dinoRightHand) {
                        rig.dinoLeftHand.rotation.x = 0.28 + Math.sin(now * 0.006) * 0.12 + smashOffset * 0.4;
                        rig.dinoRightHand.rotation.x = 0.28 - Math.sin(now * 0.006) * 0.12 + smashOffset * 0.4;
                    }
                    rig.dinoTail.position.set(0, 2.15, -1.65);
                    rig.dinoTail.rotation.y = (isMoving ? walkSin * 0.38 : Math.sin(now * 0.003) * 0.14) + smashOffset * 0.15;
                    rig.dinoTail.rotation.x = -0.12 + Math.sin(now * 0.002) * 0.04;
                } else if (rig.botType === 'BLURR') {
                    // Blurr Gallimimus: Rapid running head bob, folded avian arms, and long counterbalance tail
                    rig.dinoHead.position.set(0, 2.55 + (isMoving ? Math.sin(walkCycle * 2) * 0.12 : 0), 1.45);
                    rig.dinoHead.rotation.x = (isMoving ? Math.sin(walkCycle * 2) * 0.14 : Math.sin(now * 0.003) * 0.05) - smashOffset * 0.22;
                    if (rig.dinoLeftArm && rig.dinoRightArm) {
                        rig.dinoLeftArm.rotation.x = isMoving ? -walkSin * 0.35 : 0;
                        rig.dinoRightArm.rotation.x = isMoving ? walkSin * 0.35 : 0;
                    }
                    if (rig.dinoLeftForearm && rig.dinoRightForearm) {
                        rig.dinoLeftForearm.rotation.x = -0.52 - (isMoving ? Math.max(0, -walkSin) * 0.35 : 0);
                        rig.dinoRightForearm.rotation.x = -0.52 - (isMoving ? Math.max(0, walkSin) * 0.35 : 0);
                    }
                    if (rig.dinoLeftHand && rig.dinoRightHand) {
                        rig.dinoLeftHand.rotation.x = 0.35 + (isMoving ? Math.sin(walkCycle) * 0.18 : 0);
                        rig.dinoRightHand.rotation.x = 0.35 - (isMoving ? Math.sin(walkCycle) * 0.18 : 0);
                    }
                    rig.dinoTail.position.set(0, 2.15, -1.55);
                    rig.dinoTail.rotation.y = isMoving ? walkSin * 0.42 : Math.sin(now * 0.003) * 0.12;
                } else if (rig.botType === 'SALVAGE') {
                    // Salvage Ankylosaurus: Low armored posture, heavy head, and sweeping tail club
                    rig.dinoHead.position.set(0, 1.95 - smashOffset * 0.25, 1.65);
                    rig.dinoHead.rotation.x = isMoving ? Math.sin(walkCycle) * 0.08 : 0;
                    rig.dinoTail.position.set(0, 1.95, -1.65);
                    rig.dinoTail.rotation.y = (isMoving ? walkSin * 0.35 : Math.sin(now * 0.002) * 0.1) + smashOffset * 1.35;
                } else if (rig.botType === 'HIGHTIDE') {
                    if (rig.megaDinoScutes) {
                        rig.megaDinoScutes.visible = Boolean(rig.isMega) && d > 0.02;
                        rig.megaDinoScutes.scale.setScalar(Math.max(0.001, d));
                    }
                    if (rig.isMega) {
                        // High Tide Megabot Titan Mosasaur: Low aggressive predatory stance, snapping chrome jaws, sweeping hydrofoils, and undulating crescent fluke
                        const chompAngle = smashOffset * 0.65;
                        rig.dinoHead.position.set(0, 1.85, 2.45);
                        rig.dinoHead.rotation.x = (isMoving ? Math.sin(walkCycle * 2) * 0.08 : Math.sin(now * 0.0025) * 0.04) - smashOffset * 0.25;
                        rig.dinoHead.rotation.y = (isMoving ? Math.sin(now * 0.004) * 0.12 : Math.sin(now * 0.0015) * 0.06);
                        if (rig.dinoLowerJaw) {
                            rig.dinoLowerJaw.rotation.x = chompAngle + Math.sin(now * 0.004) * 0.06;
                        }
                        if (rig.dinoLeftWing && rig.dinoRightWing) {
                            const paddleFreq = isMoving ? 0.007 : 0.003;
                            const paddleSweep = Math.sin(now * paddleFreq) * (isMoving ? 0.48 : 0.25);
                            rig.dinoLeftWing.rotation.z = paddleSweep;
                            rig.dinoRightWing.rotation.z = -paddleSweep;
                            rig.dinoLeftWing.rotation.y = -paddleSweep * 0.45;
                            rig.dinoRightWing.rotation.y = paddleSweep * 0.45;
                            if (rig.dinoLeftWingTip && rig.dinoRightWingTip) {
                                const tipWave = Math.sin(now * paddleFreq - 0.9) * (isMoving ? 0.48 : 0.24);
                                rig.dinoLeftWingTip.rotation.z = tipWave;
                                rig.dinoRightWingTip.rotation.z = -tipWave;
                            }
                        }
                        rig.dinoTail.position.set(0, 1.85, -1.65);
                        rig.dinoTail.rotation.y = (isMoving ? Math.sin(now * 0.007) * 0.48 : Math.sin(now * 0.0025) * 0.18) + smashOffset * 0.22;
                    } else {
                        // High Tide Plesiosaur: Towering periscope marine neck sway, rhythmic flipper paddle strokes, and rudder tail
                        rig.dinoHead.position.set(0, 2.75, 1.35);
                        rig.dinoHead.rotation.x = Math.sin(now * 0.002) * 0.08 + (isMoving ? 0.12 : 0);
                        rig.dinoHead.rotation.y = Math.sin(now * 0.0015) * 0.14;
                        if (rig.dinoLeftWing && rig.dinoRightWing) {
                            const paddleFreq = isMoving ? 0.008 : 0.003;
                            const paddleAngle = Math.sin(now * paddleFreq) * 0.45;
                            rig.dinoLeftWing.rotation.z = paddleAngle;
                            rig.dinoRightWing.rotation.z = -paddleAngle;
                            rig.dinoLeftWing.rotation.y = -paddleAngle * 0.5;
                            rig.dinoRightWing.rotation.y = paddleAngle * 0.5;
                            if (rig.dinoLeftWingTip && rig.dinoRightWingTip) {
                                const tipWave = Math.sin(now * paddleFreq - 0.9) * (isMoving ? 0.46 : 0.24);
                                rig.dinoLeftWingTip.rotation.z = tipWave;
                                rig.dinoRightWingTip.rotation.z = -tipWave;
                            }
                        }
                        rig.dinoTail.position.set(0, 2.15, -1.55);
                        rig.dinoTail.rotation.y = isMoving ? Math.sin(now * 0.006) * 0.35 : Math.sin(now * 0.002) * 0.12;
                    }
                } else if (rig.botType === 'QUICKSHADOW') {
                    // Quickshadow Dilophosaurus: Sleek low prowl, predatory head, articulated jaw, stealth raptor arms, and agile whip tail
                    rig.dinoHead.position.set(0, 2.45 + (isMoving ? Math.sin(walkCycle) * 0.08 : 0), 1.55);
                    rig.dinoHead.rotation.x = (isMoving ? Math.sin(walkCycle) * 0.1 : 0) - smashOffset * 0.28;
                    if (rig.dinoLeftArm && rig.dinoRightArm) {
                        rig.dinoLeftArm.rotation.x = 0.45 + smashOffset * 0.7;
                        rig.dinoRightArm.rotation.x = 0.45 + smashOffset * 0.7;
                    }
                    if (rig.dinoLeftForearm && rig.dinoRightForearm) {
                        rig.dinoLeftForearm.rotation.x = -0.45 - smashOffset * 0.35;
                        rig.dinoRightForearm.rotation.x = -0.45 - smashOffset * 0.35;
                    }
                    if (rig.dinoLeftHand && rig.dinoRightHand) {
                        rig.dinoLeftHand.rotation.x = 0.32 + smashOffset * 0.42;
                        rig.dinoRightHand.rotation.x = 0.32 + smashOffset * 0.42;
                    }
                    rig.dinoTail.position.set(0, 2.15, -1.55);
                    rig.dinoTail.rotation.y = (isMoving ? walkSin * 0.42 : Math.sin(now * 0.003) * 0.14) + smashOffset * 0.6;
                } else if (rig.botType === 'STARSPEED' || rig.botType === 'TOREINBOTTO' || rig.botType === 'MEGATRON' || rig.botType === 'ROLLBACK') {
                    // Bipedal Spinosaurus (Starspeed) & Parasaurolophus (Toreinbotto): articulated head bob, tail counterbalance, and 3-joint forearms!
                    rig.dinoHead.rotation.x = (isMoving ? Math.sin(walkCycle * 2) * 0.09 : Math.sin(now * 0.0028) * 0.04) - smashOffset * 0.25;
                    rig.dinoTail.rotation.y = (isMoving ? walkSin * 0.40 : Math.sin(now * 0.003) * 0.14) + smashOffset * 0.25;
                    if (rig.dinoLeftArm && rig.dinoRightArm) {
                        const armSwing = isMoving ? walkSin * 0.28 : Math.sin(now * 0.004) * 0.08;
                        rig.dinoLeftArm.rotation.x = 0.22 - armSwing - smashOffset * 0.55;
                        rig.dinoRightArm.rotation.x = 0.22 + armSwing - smashOffset * 0.55;
                    }
                    if (rig.dinoLeftForearm && rig.dinoRightForearm) {
                        rig.dinoLeftForearm.rotation.x = -0.42 - (isMoving ? Math.max(0, -walkSin) * 0.28 : 0) - smashOffset * 0.32;
                        rig.dinoRightForearm.rotation.x = -0.42 - (isMoving ? Math.max(0, walkSin) * 0.28 : 0) - smashOffset * 0.32;
                    }
                    if (rig.dinoLeftHand && rig.dinoRightHand) {
                        rig.dinoLeftHand.rotation.x = 0.28 + smashOffset * 0.38;
                        rig.dinoRightHand.rotation.x = 0.28 + smashOffset * 0.38;
                    }
                } else if (isCustomBot(rig.botType)) {
                    if (rig.customDinoType === 'QUETZALCOATLUS') {
                        rig.dinoHead.rotation.x = isMoving ? 0.14 : 0;
                        const flapFreq = isMoving ? 0.014 : 0.0075;
                        const flapAngle = Math.sin(now * flapFreq) * (isMoving ? 0.50 : 0.26);
                        rig.dinoLeftWing.rotation.z = flapAngle;
                        rig.dinoRightWing.rotation.z = -flapAngle;
                        if (rig.dinoLeftWingTip && rig.dinoRightWingTip) {
                            const tipLag = Math.sin(now * flapFreq - 0.85) * (isMoving ? 0.55 : 0.28);
                            rig.dinoLeftWingTip.rotation.z = tipLag;
                            rig.dinoRightWingTip.rotation.z = -tipLag;
                        }
                        rig.dinoTail.rotation.y = isMoving ? Math.sin(now * 0.006) * 0.22 : 0;
                    } else {
                        rig.dinoHead.rotation.x = (isMoving ? Math.sin(walkCycle * 2) * 0.09 : Math.sin(now * 0.0028) * 0.04) + (isQuadrupedDino ? smashOffset * 0.34 : -smashOffset * 0.28);
                        rig.dinoTail.rotation.y = (isMoving ? walkSin * 0.38 : Math.sin(now * 0.003) * 0.14) + smashOffset * 0.32;
                        if (rig.dinoLowerJaw) {
                            rig.dinoLowerJaw.rotation.x = smashOffset * 0.45;
                        }
                        if (!isQuadrupedDino && rig.dinoLeftArm && rig.dinoRightArm) {
                            const slash = smashOffset * 0.72;
                            const armSwing = isMoving ? walkSin * 0.28 : Math.sin(now * 0.004) * 0.08;
                            rig.dinoLeftArm.rotation.x = 0.24 - armSwing - slash;
                            rig.dinoRightArm.rotation.x = 0.24 + armSwing - slash;
                            rig.dinoLeftForearm.rotation.x = -0.42 - slash * 0.45;
                            rig.dinoRightForearm.rotation.x = -0.42 - slash * 0.45;
                            rig.dinoLeftHand.rotation.x = 0.28 + slash * 0.55;
                            rig.dinoRightHand.rotation.x = 0.28 + slash * 0.55;
                        }
                    }
                }

                // Universal Dino Jump & Landing Cushion Overlay (Head lift/bob, tail pitch, mid-air roar, bipedal pounce arms!)
                if (!isPtero && (jumpAir > 0.005 || landSquash > 0.005)) {
                    rig.dinoHead.rotation.x += (-0.22 * jumpRise + 0.14 * jumpFall) * jumpAir + 0.16 * landSquash;
                    rig.dinoTail.rotation.x = (0.24 * jumpRise - 0.18 * jumpFall) * jumpAir - 0.12 * landSquash;
                    if (rig.dinoLowerJaw) {
                        rig.dinoLowerJaw.rotation.x += 0.28 * jumpAir;
                    }
                    if (!isQuadrupedDino && rig.dinoLeftArm && rig.dinoRightArm) {
                        const pounceArm = (-0.52 * jumpRise - 0.35 * jumpApex - 0.18 * jumpFall) * jumpAir;
                        rig.dinoLeftArm.rotation.x += pounceArm;
                        rig.dinoRightArm.rotation.x += pounceArm;
                        if (rig.dinoLeftForearm && rig.dinoRightForearm) {
                            rig.dinoLeftForearm.rotation.x -= 0.35 * jumpAir;
                            rig.dinoRightForearm.rotation.x -= 0.35 * jumpAir;
                        }
                    }
                } else if (!isPtero && rig.botType !== 'OPTIMUS') {
                    rig.dinoTail.rotation.x = 0;
                }
            }

            // Spin Wheels & Propellers & Flash Emergency Lightbars
            if (!(rig.botType === 'STARSPEED' && hiddenMorph > 0.25)) {
                rig.wheels.forEach((w: THREE.Object3D) => {
                    w.rotation.x += speed * 0.016;
                });
            }
            if (rig.rotors) {
                if (rig.botType === 'BLADES') {
                    const spinRate = m > 0.3 ? 0.032 : 0.004;
                    rig.rotors.rotation.y = now * spinRate;
                    const bladeScale = (0.48 * (1 - m) + 1.0 * m) * (1 - d * 0.75);
                    rig.rotors.scale.set(bladeScale, 1, bladeScale);
                } else if (rig.botType === 'HIGHTIDE') {
                    const propSpin = m > 0.3 ? 0.045 : 0.008;
                    rig.rotors.rotation.z = now * propSpin;
                    // Megabot articulated yellow crane arms motion!
                    if (rig.isMega && rig.megaCranes && rig.megaCranes.length > 0) {
                        const craneSmashLunge = smashOffset * 0.95;
                        const craneIdleSway = Math.sin(now * 0.0025) * 0.06;
                        rig.megaCranes.forEach((crane: THREE.Object3D, idx: number) => {
                            const sideFactor = idx === 0 ? -1 : 1;
                            if (m > 0.5) {
                                // Vehicle (Rescue Ship) mode: deck crane elevated ready for salvage
                                crane.rotation.x = -0.35 + Math.sin(now * 0.002 + idx) * 0.04;
                                crane.rotation.z = sideFactor * -0.22;
                            } else if (d > 0.5) {
                                // Dino (Leviathan) mode: crane arms reach forward as crushing side mandibles
                                crane.rotation.x = 0.55 + Math.sin(now * 0.003 + idx) * 0.08;
                                crane.rotation.z = sideFactor * 0.15;
                            } else {
                                // Bot mode: menacing over-shoulder posture with idle sway and smash lunge!
                                crane.rotation.x = craneIdleSway + craneSmashLunge;
                                crane.rotation.z = sideFactor * -0.12;
                            }
                        });
                    }
                }
            }
            if (rig.tailRotor) {
                rig.tailRotor.rotation.x = now * 0.04;
            }
            if (rig.lightbar) {
                const isSirenFlashing = (rig.botType === player.botType && (player.sirenActive || player.boostTimer > 0));
                const flash = Math.floor(now / (isSirenFlashing ? 95 : 140)) % 2 === 0;
                const highScale = isSirenFlashing ? 1.38 : 1.18;
                const lowScale = isSirenFlashing ? 0.84 : 0.92;
                if (rig.lightbar.redPod) rig.lightbar.redPod.scale.setScalar(flash ? highScale : lowScale);
                if (rig.lightbar.bluePod) rig.lightbar.bluePod.scale.setScalar(!flash ? highScale : lowScale);
            }

            // Articulated Trailer Hitch (Optimus, Chase, Heatwave)
            if (rig.trailerHitch) {
                const isPlayer = (typeof player !== 'undefined' && player && rig === (botRigs ? botRigs[player.botType] : null));
                const isBuddy = (typeof buddyBot !== 'undefined' && buddyBot && rig === (botRigs ? botRigs[buddyBot.botType] : null));
                const artic = rig.trailerArticAngle !== undefined ? rig.trailerArticAngle :
                    (isPlayer ? (player.trailerArticAngle || 0) : (isBuddy ? (buddyBot.trailerArticAngle || 0) : 0));
                rig.trailerHitch.rotation.y = artic * m;
            }

            // Universal Mega Parts Visibility Morph System
            if (rig.isMega) {
                const inVeh = m > 0.05 && (rig.botType === 'HIGHTIDE' || boatMorph < 0.5);
                const inBot = (m < 0.2 && d < 0.2);
                const inDino = d > 0.05;

                // Vehicle Attachments
                if (rig.trailerHitch) rig.trailerHitch.visible = inVeh;
                if (rig.megaTrailer) rig.megaTrailer.visible = inVeh;
                if (rig.megaDumpBucket) rig.megaDumpBucket.visible = inVeh;
                if (rig.megaBomberShell) rig.megaBomberShell.visible = inVeh;
                if (rig.megaMonsterShell) rig.megaMonsterShell.visible = inVeh;
                if (rig.megaDumpster) rig.megaDumpster.visible = inVeh;
                if (rig.megaCargoPod) rig.megaCargoPod.visible = inVeh;

                // Bot Weapons & Gear
                if (rig.megaAxe) rig.megaAxe.visible = inBot;
                if (rig.megaShield) rig.megaShield.visible = inBot;
                if (rig.megaBotShields) {
                    if (Array.isArray(rig.megaBotShields)) {
                        rig.megaBotShields.forEach((s: THREE.Object3D) => { s.visible = inBot; });
                    } else {
                        rig.megaBotShields.visible = inBot;
                    }
                }
                if (rig.megaBackPack) rig.megaBackPack.visible = (m < 0.5 && d < 0.5);

                // Dino Mode Armor
                if (rig.megaDinoArmor) rig.megaDinoArmor.visible = inDino;
                if (rig.megaDinoTail) rig.megaDinoTail.visible = inDino;
            }

            // Heatwave Boat Mode Mechanical Transformation System
            if (rig.botType === 'HEATWAVE') {
                const b = Math.max(0, Math.min(1, boatMorph));
                const inBoat = b > 0.001;

                if (rig.boatGroup) {
                    rig.boatGroup.visible = inBoat;
                }

                if (inBoat) {
                    // Hide mega trailer / hitch if transforming into boat
                    if (rig.trailerHitch) rig.trailerHitch.visible = false;
                    if (rig.megaTrailer) rig.megaTrailer.visible = false;

                    // 1. Dual Catamaran Sponsons: Slide laterally outward and forward, tilting slightly as they deploy
                    const tSponson = THREE.MathUtils.smoothstep(b, 0.0, 0.78);
                    const spScale = THREE.MathUtils.lerp(0.01, 1.0, THREE.MathUtils.smoothstep(b, 0.0, 0.55));
                    const spTilt = Math.sin(b * Math.PI) * 0.16;

                    if (rig.leftSponson) {
                        rig.leftSponson.position.set(
                            THREE.MathUtils.lerp(-0.62, -1.72, tSponson),
                            THREE.MathUtils.lerp(0.55, 0.82, tSponson),
                            THREE.MathUtils.lerp(-1.20, 0.10, tSponson)
                        );
                        rig.leftSponson.rotation.z = spTilt;
                        rig.leftSponson.scale.setScalar(spScale);
                    }
                    if (rig.rightSponson) {
                        rig.rightSponson.position.set(
                            THREE.MathUtils.lerp(0.62, 1.72, tSponson),
                            THREE.MathUtils.lerp(0.55, 0.82, tSponson),
                            THREE.MathUtils.lerp(-1.20, 0.10, tSponson)
                        );
                        rig.rightSponson.rotation.z = -spTilt;
                        rig.rightSponson.scale.setScalar(spScale);
                    }

                    // 2. Twin Deck Deluge Cannons: Unfold and elevate into forward deluge stance
                    const tCannon = THREE.MathUtils.smoothstep(b, 0.25, 0.85);
                    const cannonRotX = THREE.MathUtils.lerp(-Math.PI * 0.45, 0, tCannon);
                    const cannonScale = THREE.MathUtils.lerp(0.01, 1.0, tCannon);
                    if (rig.leftBoatCannon) {
                        rig.leftBoatCannon.rotation.x = cannonRotX;
                        rig.leftBoatCannon.scale.setScalar(cannonScale);
                    }
                    if (rig.rightBoatCannon) {
                        rig.rightBoatCannon.rotation.x = cannonRotX;
                        rig.rightBoatCannon.scale.setScalar(cannonScale);
                    }

                    // 3. Central Bridging Foredeck: Slides forward from under cab into position
                    if (rig.bridgeDeck) {
                        const tDeck = THREE.MathUtils.smoothstep(b, 0.10, 0.82);
                        rig.bridgeDeck.position.set(
                            0,
                            THREE.MathUtils.lerp(0.72, 0.95, tDeck),
                            THREE.MathUtils.lerp(-0.75, 1.00, tDeck)
                        );
                        const deckScale = THREE.MathUtils.lerp(0.01, 1.0, tDeck);
                        rig.bridgeDeck.scale.setScalar(deckScale);
                    }

                    // 4. Bow Wave Deflector: Telescopes forward to form the wave-piercing catamaran prow
                    if (rig.bowDeflector) {
                        const tBow = THREE.MathUtils.smoothstep(b, 0.20, 0.88);
                        rig.bowDeflector.position.set(
                            0,
                            THREE.MathUtils.lerp(0.48, 0.65, tBow),
                            THREE.MathUtils.lerp(1.10, 2.65, tBow)
                        );
                        const bowScale = THREE.MathUtils.lerp(0.01, 1.0, tBow);
                        rig.bowDeflector.scale.setScalar(bowScale);
                    }

                    // 5. Life Rings: Pop up onto foredeck mounts
                    if (rig.lifeBuoys && Array.isArray(rig.lifeBuoys)) {
                        const tBuoy = THREE.MathUtils.smoothstep(b, 0.35, 0.85);
                        const buoyScale = THREE.MathUtils.lerp(0.01, 1.0, tBuoy);
                        rig.lifeBuoys.forEach((lb: THREE.Object3D) => lb.scale.setScalar(buoyScale));
                    }

                    // 6. Rear Gantry Arch / Spoiler: Swings up from flat deck into aerodynamic beacon spoiler
                    if (rig.gantryArch) {
                        const tArch = THREE.MathUtils.smoothstep(b, 0.25, 0.90);
                        rig.gantryArch.position.set(
                            0,
                            THREE.MathUtils.lerp(0.70, 1.25, tArch),
                            THREE.MathUtils.lerp(-2.30, -1.80, tArch)
                        );
                        rig.gantryArch.rotation.x = THREE.MathUtils.lerp(Math.PI * 0.45, 0, tArch);
                        const archScale = THREE.MathUtils.lerp(0.01, 1.0, tArch);
                        rig.gantryArch.scale.setScalar(archScale);
                    }

                    // 7. Road Ladder Turret: Smoothly retracts and lowers into central recess
                    if (rig.backAttachment) {
                        const tLadder = THREE.MathUtils.smoothstep(b, 0.0, 0.75);
                        rig.backAttachment.position.set(
                            0,
                            THREE.MathUtils.lerp(2.45, 1.20, tLadder),
                            THREE.MathUtils.lerp(-1.35, -2.00, tLadder)
                        );
                        rig.backAttachment.rotation.x = THREE.MathUtils.lerp(0, -0.45, tLadder);
                        const ladderScale = THREE.MathUtils.lerp(1.0, 0.01, THREE.MathUtils.smoothstep(b, 0.15, 0.85));
                        rig.backAttachment.scale.setScalar(ladderScale);
                        rig.backAttachment.visible = (b < 0.88);
                    }

                    // 8. Road Wheels: Tuck inward and fold up like aircraft hydro-landing gear
                    const tWheel = THREE.MathUtils.smoothstep(b, 0.0, 0.78);
                    const wheelScale = THREE.MathUtils.lerp(1.0, 0.01, THREE.MathUtils.smoothstep(b, 0.25, 0.85));
                    const wheelVisible = (b < 0.88);

                    if (rig.leftArmWheelMount) {
                        rig.leftArmWheelMount.position.set(
                            THREE.MathUtils.lerp(-0.48, -0.22, tWheel),
                            -0.22,
                            THREE.MathUtils.lerp(0.38, -0.15, tWheel)
                        );
                        rig.leftArmWheelMount.rotation.y = (Math.PI * 0.45) * tWheel;
                        rig.leftArmWheelMount.scale.setScalar(wheelScale);
                        rig.leftArmWheelMount.visible = wheelVisible;
                    }
                    if (rig.rightArmWheelMount) {
                        rig.rightArmWheelMount.position.set(
                            THREE.MathUtils.lerp(0.48, 0.22, tWheel),
                            -0.22,
                            THREE.MathUtils.lerp(0.38, -0.15, tWheel)
                        );
                        rig.rightArmWheelMount.rotation.y = -(Math.PI * 0.45) * tWheel;
                        rig.rightArmWheelMount.scale.setScalar(wheelScale);
                        rig.rightArmWheelMount.visible = wheelVisible;
                    }
                    if (rig.leftLegWheelMount) {
                        const wheelShiftZ = -0.05 * (1 - m) + 0.36 * m;
                        rig.leftLegWheelMount.position.set(
                            THREE.MathUtils.lerp(-0.58, -0.26, tWheel),
                            0,
                            THREE.MathUtils.lerp(wheelShiftZ, wheelShiftZ - 0.65, tWheel)
                        );
                        rig.leftLegWheelMount.rotation.y = -(Math.PI * 0.42) * tWheel;
                        rig.leftLegWheelMount.scale.setScalar(wheelScale);
                        rig.leftLegWheelMount.visible = wheelVisible;
                    }
                    if (rig.rightLegWheelMount) {
                        const wheelShiftZ = -0.05 * (1 - m) + 0.36 * m;
                        rig.rightLegWheelMount.position.set(
                            THREE.MathUtils.lerp(0.58, 0.26, tWheel),
                            0,
                            THREE.MathUtils.lerp(wheelShiftZ, wheelShiftZ - 0.65, tWheel)
                        );
                        rig.rightLegWheelMount.rotation.y = (Math.PI * 0.42) * tWheel;
                        rig.rightLegWheelMount.scale.setScalar(wheelScale);
                        rig.rightLegWheelMount.visible = wheelVisible;
                    }
                    if (rig.wheels) {
                        rig.wheels.forEach((w: THREE.Object3D) => { w.visible = wheelVisible; });
                    }
                } else {
                    // Reset to standard Fire Engine / Bot mode transforms
                    if (rig.leftSponson) {
                        rig.leftSponson.position.set(-1.72, 0.82, 0.10);
                        rig.leftSponson.rotation.set(0, 0, 0);
                        rig.leftSponson.scale.set(1, 1, 1);
                    }
                    if (rig.rightSponson) {
                        rig.rightSponson.position.set(1.72, 0.82, 0.10);
                        rig.rightSponson.rotation.set(0, 0, 0);
                        rig.rightSponson.scale.set(1, 1, 1);
                    }
                    if (rig.leftBoatCannon) {
                        rig.leftBoatCannon.rotation.set(0, 0, 0);
                        rig.leftBoatCannon.scale.set(1, 1, 1);
                    }
                    if (rig.rightBoatCannon) {
                        rig.rightBoatCannon.rotation.set(0, 0, 0);
                        rig.rightBoatCannon.scale.set(1, 1, 1);
                    }
                    if (rig.bridgeDeck) {
                        rig.bridgeDeck.position.set(0, 0.95, 1.00);
                        rig.bridgeDeck.scale.set(1, 1, 1);
                    }
                    if (rig.bowDeflector) {
                        rig.bowDeflector.position.set(0, 0.65, 2.65);
                        rig.bowDeflector.scale.set(1, 1, 1);
                    }
                    if (rig.lifeBuoys && Array.isArray(rig.lifeBuoys)) {
                        rig.lifeBuoys.forEach((lb: THREE.Object3D) => lb.scale.setScalar(1));
                    }
                    if (rig.gantryArch) {
                        rig.gantryArch.position.set(0, 1.25, -1.80);
                        rig.gantryArch.rotation.set(0, 0, 0);
                        rig.gantryArch.scale.set(1, 1, 1);
                    }
                    if (rig.backAttachment) {
                        rig.backAttachment.visible = (d < 0.2);
                    }
                    if (rig.leftArmWheelMount) {
                        rig.leftArmWheelMount.position.set(-0.48, -0.22, 0.38);
                        rig.leftArmWheelMount.rotation.set(0, 0, 0);
                        rig.leftArmWheelMount.scale.set(1, 1, 1);
                        rig.leftArmWheelMount.visible = !rig.isMega;
                    }
                    if (rig.rightArmWheelMount) {
                        rig.rightArmWheelMount.position.set(0.48, -0.22, 0.38);
                        rig.rightArmWheelMount.rotation.set(0, 0, 0);
                        rig.rightArmWheelMount.scale.set(1, 1, 1);
                        rig.rightArmWheelMount.visible = !rig.isMega;
                    }
                    if (rig.leftLegWheelMount) {
                        rig.leftLegWheelMount.position.x = -0.58;
                        rig.leftLegWheelMount.rotation.set(0, 0, 0);
                        rig.leftLegWheelMount.scale.set(1, 1, 1);
                        rig.leftLegWheelMount.visible = !rig.isMega;
                    }
                    if (rig.rightLegWheelMount) {
                        rig.rightLegWheelMount.position.x = 0.58;
                        rig.rightLegWheelMount.rotation.set(0, 0, 0);
                        rig.rightLegWheelMount.scale.set(1, 1, 1);
                        rig.rightLegWheelMount.visible = !rig.isMega;
                    }
                    if (rig.wheels && !rig.isMega) {
                        rig.wheels.forEach((w: THREE.Object3D) => { w.visible = true; });
                    }
                }
            }

            if (rig.botType !== 'HEATWAVE' && rig.botType !== 'HIGHTIDE') {
                animateBotBoatMorph(rig, boatMorph, now, 0.016);
            }

            // Boulder Rotary Auger Drill Visibility & Rotation
            if (rig.botType === 'BOULDER') {
                const showBotDrill = drillAmount > 0.05 && m < 0.5 && d < 0.5 && boatMorph < 0.25;
                const showVehDrill = drillAmount > 0.05 && m >= 0.5 && d < 0.5 && boatMorph < 0.25;
                if (rig.botDrillAssembly) {
                    rig.botDrillAssembly.visible = showBotDrill;
                    if (showBotDrill) {
                        rig.botDrillAssembly.scale.setScalar(Math.min(1.0, drillAmount));
                        if (rig.botDrillBit) rig.botDrillBit.rotation.y = now * 0.032;
                        rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -0.58, Math.min(1.0, drillAmount));
                    }
                }
                if (rig.vehDrillAssembly) {
                    rig.vehDrillAssembly.visible = showVehDrill;
                    if (showVehDrill) {
                        rig.vehDrillAssembly.scale.setScalar(1.22 * Math.min(1.0, drillAmount));
                        if (rig.vehDrillBit) rig.vehDrillBit.rotation.y = now * 0.032;
                    }
                }
            }
        }

export let botRigs: Record<string, BotRig> | null = null;

export function initBotRigs(scene?: THREE.Scene | null): Record<string, BotRig> {
    botRigs = {
        BOULDER: buildRescueBotModel("BOULDER"),
        HEATWAVE: buildRescueBotModel("HEATWAVE"),
        CHASE: buildRescueBotModel("CHASE"),
        BLADES: buildRescueBotModel("BLADES"),
        OPTIMUS: buildRescueBotModel("OPTIMUS"),
        BUMBLEBEE: buildRescueBotModel("BUMBLEBEE"),
        BLURR: buildRescueBotModel("BLURR"),
        SALVAGE: buildRescueBotModel("SALVAGE"),
        HIGHTIDE: buildRescueBotModel("HIGHTIDE"),
        QUICKSHADOW: buildRescueBotModel("QUICKSHADOW"),
        STARSPEED: buildRescueBotModel("STARSPEED"),
        RATCHET: buildRescueBotModel("RATCHET"),
        TOREINBOTTO: buildRescueBotModel("TOREINBOTTO"),
        STRATOSPHERE: buildRescueBotModel("STRATOSPHERE"),
        MEGATRON: buildRescueBotModel("MEGATRON"),
        ROLLBACK: buildRescueBotModel("ROLLBACK")
    };

    if (scene) {
        Object.values(botRigs).forEach(r => scene.add(r.root));
    }
    window.botRigs = botRigs;
    return botRigs;
}

if (typeof window !== 'undefined') {
    Object.assign(window, {
        buildRescueBotModel,
        applyBotRigMorph,
        setHighTideRigMega,
        setOptimusRigMega,
        setBotRigMega,
        getBotScale
    });
}
