// Modular Custom Rescue Bot Builder, 3D Rig Generator & Runtime Registry
// Powers the Griffin Rock Rescue Bot Garage: 6 Non-Overlapping Vehicle Modes x 6 Non-Overlapping Dino Modes,
// Primary & Secondary Cel-Shaded Paint, Two-Word Combinatorial Hero Naming, and Persistent Roster Integration!
import * as THREE from 'three';
import type {
    BotRig, CustomBotConfig, CustomVehicleArchetype, CustomDinoArchetype, CustomBoatArchetype
} from '../types/game.js';
import {
    toonGrad3, toonGrad4, matDarkSteel, matChrome, matTire, matVisorCyan, applyCartoonInkOutlines
} from '../rendering/materials.js';
import { texWindshieldCyan } from '../rendering/textures.js';
import { BOT_METADATA, BOT_GROUND_OFFSETS } from './botMeta.js';
import { BOT_SCALES, buildRescueBotModel, botRigs } from './botRigs.js';
import { SVG_ICONS, generateCustomBotVehicleSVG } from '../ui/icons.js';
import { SPEAKER_AVATARS } from '../ui/dialogs.js';
import { botPhraseCounters, player, buddyBot, worldState } from '../state/gameState.js';
import { progression } from '../progression/progression.js';

export const CUSTOM_BOT_FIRST_WORDS: readonly string[] = [
    'QUICK', 'THUNDER', 'FROST', 'BLAZE', 'TURBO', 'CYBER',
    'IRON', 'SOLAR', 'STORM', 'NOVA', 'MEGA', 'STEEL',
    'TERRA', 'HYPER', 'APEX', 'STAR', 'HEAT', 'HIGH'
];

export const CUSTOM_BOT_SECOND_WORDS: readonly string[] = [
    'SHADOW', 'CLAW', 'WING', 'STRIKE', 'CRUSHER', 'SURGE',
    'GUARD', 'SPARK', 'BLADE', 'ROAR', 'SHIELD', 'RUNNER',
    'WAVE', 'SPEED', 'TIDE', 'CHASE', 'BOULDER', 'PRIME'
];

export interface ColorSwatchDef {
    name: string;
    hex: string;
}

export const CUSTOM_BOT_COLOR_SWATCHES: readonly ColorSwatchDef[] = [
    { name: 'Rescue Red', hex: '#ef4444' },
    { name: 'Cobalt Blue', hex: '#2563eb' },
    { name: 'Emerald Green', hex: '#16a34a' },
    { name: 'Cyber Yellow', hex: '#facc15' },
    { name: 'Blaze Orange', hex: '#f97316' },
    { name: 'Hyper Violet', hex: '#9333ea' },
    { name: 'Cosmic Teal', hex: '#06b6d4' },
    { name: 'Neon Lime', hex: '#84cc16' },
    { name: 'Arctic White', hex: '#f8fafc' },
    { name: 'Stealth Slate', hex: '#334155' },
    { name: 'Nova Magenta', hex: '#ec4899' },
    { name: 'Solar Gold', hex: '#eab308' }
];

export interface CustomVehicleSpec {
    id: CustomVehicleArchetype;
    name: string;
    shortTag: string;
    role: string;
    actionIcon: string;
    actionLabel: string;
    roadSpeed: number;
    offRoadSpeed: number;
    boostSpeed: number;
    canFly: boolean;
}

export const CUSTOM_VEHICLE_SPECS: Record<CustomVehicleArchetype, CustomVehicleSpec> = {
    EXCAVATOR: {
        id: 'EXCAVATOR',
        name: 'TRACKED EXCAVATOR',
        shortTag: 'Tracked • Trench Arm',
        role: 'Heavy Excavation Rescue Specialist',
        actionIcon: 'BUCKET_SMASH',
        actionLabel: 'DIG TRENCH & SCOOP',
        roadSpeed: 46,
        offRoadSpeed: 44,
        boostSpeed: 64,
        canFly: false
    },
    TOW_WRECKER: {
        id: 'TOW_WRECKER',
        name: 'HEAVY TOW WRECKER',
        shortTag: '6x6 Recovery • Winch',
        role: 'Heavy Recovery & Tow Responder',
        actionIcon: 'WRECKER_HOOK',
        actionLabel: 'TOW WINCH HOOK',
        roadSpeed: 54,
        offRoadSpeed: 42,
        boostSpeed: 72,
        canFly: false
    },
    DUNE_BUGGY: {
        id: 'DUNE_BUGGY',
        name: 'DUNE BUGGY',
        shortTag: 'All-Terrain • Fast',
        role: 'All-Terrain Rally Scout',
        actionIcon: 'BUGGY_BOOST',
        actionLabel: 'DROP STUNT RAMP',
        roadSpeed: 62,
        offRoadSpeed: 58,
        boostSpeed: 82,
        canFly: false
    },
    SNOWPLOW: {
        id: 'SNOWPLOW',
        name: 'ARCTIC V-PLOW RIG',
        shortTag: 'V-Blade • Blizzard Grip',
        role: 'Arctic Blizzard Clearance Hero',
        actionIcon: 'SNOWPLOW_RAM',
        actionLabel: 'BLIZZARD PLOW CHARGE',
        roadSpeed: 50,
        offRoadSpeed: 48,
        boostSpeed: 68,
        canFly: false
    },
    CEMENT_MIXER: {
        id: 'CEMENT_MIXER',
        name: 'ROTARY MIXER',
        shortTag: 'Spinning Drum • Heavy',
        role: 'Industrial Foundry & Mixer Titan',
        actionIcon: 'MIXER_SLAM',
        actionLabel: 'POUR CONCRETE SLAB',
        roadSpeed: 48,
        offRoadSpeed: 40,
        boostSpeed: 66,
        canFly: false
    },
    TWIN_PROP_PLANE: {
        id: 'TWIN_PROP_PLANE',
        name: 'TWIN-PROP SEAPLANE',
        shortTag: '3D Flight • Twin Props',
        role: 'Sea-Sky Aerial Rescue Aviator',
        actionIcon: 'PROP_GALE',
        actionLabel: 'AERIAL WATER DROP',
        roadSpeed: 66,
        offRoadSpeed: 66,
        boostSpeed: 86,
        canFly: true
    }
};

export interface CustomDinoSpec {
    id: CustomDinoArchetype;
    name: string;
    shortTag: string;
    actionIcon: string;
    actionLabel: string;
    speed: number;
    boostSpeed: number;
    canFly: boolean;
    quadruped: boolean;
}

export const CUSTOM_DINO_SPECS: Record<CustomDinoArchetype, CustomDinoSpec> = {
    PACHYCEPHALOSAURUS: {
        id: 'PACHYCEPHALOSAURUS',
        name: 'PACHYCEPHALOSAURUS',
        shortTag: 'Bipedal • Dome Ram',
        actionIcon: 'DOME_RAM',
        actionLabel: 'DOME-HEAD RAM',
        speed: 58,
        boostSpeed: 78,
        canFly: false,
        quadruped: false
    },
    CARNOTAURUS: {
        id: 'CARNOTAURUS',
        name: 'CARNOTAURUS',
        shortTag: 'Bipedal • Bull Horns',
        actionIcon: 'BULL_CHARGE',
        actionLabel: 'BULL-HORNED CHARGE',
        speed: 62,
        boostSpeed: 82,
        canFly: false,
        quadruped: false
    },
    THERIZINOSAURUS: {
        id: 'THERIZINOSAURUS',
        name: 'THERIZINOSAURUS',
        shortTag: 'Bipedal • Scythe Claws',
        actionIcon: 'SCYTHE_CLAW',
        actionLabel: 'CYBER-CLAW SLASH',
        speed: 54,
        boostSpeed: 74,
        canFly: false,
        quadruped: false
    },
    STYRACOSAURUS: {
        id: 'STYRACOSAURUS',
        name: 'STYRACOSAURUS',
        shortTag: 'Quadruped • 6-Spike Shield',
        actionIcon: 'FRILL_CROWN',
        actionLabel: 'SUNBURST STAMPEDE',
        speed: 52,
        boostSpeed: 72,
        canFly: false,
        quadruped: true
    },
    DIMETRODON: {
        id: 'DIMETRODON',
        name: 'DIMETRODON',
        shortTag: 'Quadruped • Neural Sail',
        actionIcon: 'SAIL_PULSE',
        actionLabel: 'SOLAR SAIL PULSE',
        speed: 55,
        boostSpeed: 75,
        canFly: false,
        quadruped: true
    },
    QUETZALCOATLUS: {
        id: 'QUETZALCOATLUS',
        name: 'QUETZALCOATLUS',
        shortTag: '3D Flight • Sky-Titan',
        actionIcon: 'SKY_TITAN_DIVE',
        actionLabel: 'SKY-TITAN SONIC DIVE',
        speed: 66,
        boostSpeed: 86,
        canFly: true,
        quadruped: false
    }
};

const _customConfigMap = new Map<string, CustomBotConfig>();

export function isCustomBot(botType: string): boolean {
    return typeof botType === 'string' && botType.startsWith('CUSTOM_');
}

export function getCustomBotConfig(botType: string): CustomBotConfig | undefined {
    return _customConfigMap.get(botType) || progression.customBots?.find(c => c.id === botType);
}

export function isCustomBotFlyingVehicle(botType: string): boolean {
    if (!isCustomBot(botType)) return false;
    const cfg = getCustomBotConfig(botType);
    return cfg ? CUSTOM_VEHICLE_SPECS[cfg.vehicleType].canFly : false;
}

export function isCustomBotFlyingDino(botType: string): boolean {
    if (!isCustomBot(botType)) return false;
    const cfg = getCustomBotConfig(botType);
    return cfg ? CUSTOM_DINO_SPECS[cfg.dinoType].canFly : false;
}

export function formatCustomBotDisplayName(cfg: Pick<CustomBotConfig, 'firstName' | 'secondName'>): string {
    return `${cfg.firstName.toUpperCase()} ${cfg.secondName.toUpperCase()}`;
}

function makeRoadWheel(radius: number, width: number, hubMat: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 14).rotateZ(Math.PI / 2), matTire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.04, 10).rotateZ(Math.PI / 2), hubMat);
    g.add(tire, rim);
    return g;
}

export interface CustomBoatSpec {
    id: CustomBoatArchetype;
    name: string;
    shortTag: string;
    actionLabel: string;
    speed: number;
    boostSpeed: number;
}

export const CUSTOM_BOAT_SPECS: Record<CustomBoatArchetype, CustomBoatSpec> = {
    TUGBOAT: {
        id: 'TUGBOAT',
        name: 'HARBOR TUGBOAT',
        shortTag: 'Heavy Push • Horn Blast',
        actionLabel: 'TUGBOAT WAVE SURGE',
        speed: 44,
        boostSpeed: 68
    },
    AIRBOAT: {
        id: 'AIRBOAT',
        name: 'SWAMP AIRBOAT',
        shortTag: 'Caged Fan • Ultra-Nimble',
        actionLabel: 'AIRBOAT FAN BLAST',
        speed: 58,
        boostSpeed: 84
    },
    PADDLE_STEAMER: {
        id: 'PADDLE_STEAMER',
        name: 'RIVER PADDLE-STEAMER',
        shortTag: 'Stern Wheel • Twin Stacks',
        actionLabel: 'STEAM PADDLE OVERDRIVE',
        speed: 46,
        boostSpeed: 72
    },
    SAILING_CATAMARAN: {
        id: 'SAILING_CATAMARAN',
        name: 'RACING SAILBOAT',
        shortTag: 'Tall Mast • Twin Sails',
        actionLabel: 'GALE WIND TACK BOOST',
        speed: 56,
        boostSpeed: 82
    },
    PONTOON_BARGE: {
        id: 'PONTOON_BARGE',
        name: 'RESCUE PONTOON',
        shortTag: 'Wide Deck • Beacon Mast',
        actionLabel: 'PONTOON HYDRO SURGE',
        speed: 50,
        boostSpeed: 76
    },
    ICEBREAKER: {
        id: 'ICEBREAKER',
        name: 'ARCTIC ICEBREAKER',
        shortTag: 'Wedge Bow • Radar Bridge',
        actionLabel: 'ICEBREAKER BOW CHARGE',
        speed: 48,
        boostSpeed: 74
    }
};

function buildCustomBoat(parts: BotRig, cfg: CustomBotConfig, matPrim: THREE.MeshToonMaterial, matSec: THREE.MeshToonMaterial) {
    const boatType: CustomBoatArchetype = cfg.boatType || 'PONTOON_BARGE';
    parts.customBoatType = boatType;
    parts.customPaddleWheel = null;
    parts.customAirboatFan = null;
    parts.customSailPivot = null;
    parts.customIceRadar = null;

    const boatGroup = new THREE.Group();
    boatGroup.userData.isBoatPart = true;
    boatGroup.visible = false;
    parts.boatGroup = boatGroup;
    parts.chassis.add(boatGroup);

    const matGlass = new THREE.MeshBasicMaterial({ map: texWindshieldCyan });
    const matGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const matWhite = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: toonGrad3 });

    const hulls = new THREE.Group();
    const cabin = new THREE.Group();

    switch (boatType) {
        case 'TUGBOAT': {
            // Chunky Harbor Tugboat with Rubber Bow Fenders, Tall Pilothouse & Twin Smokestacks
            const mainHull = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.15, 5.6), matPrim);
            mainHull.position.set(0, 0.42, -0.1);
            const bow = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.45, 1.15, 12), matPrim);
            bow.position.set(0, 0.42, 2.7);
            const fenderRing = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.24, 8, 16).rotateX(Math.PI / 2), matTire);
            fenderRing.position.set(0, 0.56, 2.75);
            const rubRail = new THREE.Mesh(new THREE.BoxGeometry(3.72, 0.26, 5.4), matTire);
            rubRail.position.set(0, 0.58, -0.1);
            hulls.add(mainHull, bow, fenderRing, rubRail);

            cabin.position.set(0, 1.0, 0.45);
            const deckHouse = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.3, 2.8), matWhite);
            deckHouse.position.y = 0.65;
            const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.95, 2.0), matSec);
            bridge.position.set(0, 1.72, 0.15);
            const win = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.46, 0.16), matGlass);
            win.position.set(0, 1.82, 1.18);
            win.userData.noOutline = true;
            const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 1.45, 10), matDarkSteel);
            stack.position.set(0, 2.42, -0.75);
            const stackBand = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.34, 10), matSec);
            stackBand.position.set(0, 2.68, -0.75);
            cabin.add(deckHouse, bridge, win, stack, stackBand);
            break;
        }
        case 'AIRBOAT': {
            // Flat-Bottom Swamp Airboat with Giant Rear Caged Fan & Elevated Pilot Seat!
            const flatHull = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.62, 5.8), matPrim);
            flatHull.position.set(0, 0.26, 0.1);
            const upturnedBow = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.42, 1.5), matSec);
            upturnedBow.position.set(0, 0.46, 3.45);
            upturnedBow.rotation.x = -0.32;
            const sideRailL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.46, 5.6), matSec);
            sideRailL.position.set(-1.58, 0.72, 0.1);
            const sideRailR = sideRailL.clone();
            sideRailR.position.x = 1.58;
            hulls.add(flatHull, upturnedBow, sideRailL, sideRailR);

            cabin.position.set(0, 0.65, 0);
            const seatBase = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 1.25), matDarkSteel);
            seatBase.position.set(0, 0.55, 0.85);
            const seatTop = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.9, 0.32), matSec);
            seatTop.position.set(0, 1.38, 0.38);
            const cageRing = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.14, 8, 18), matChrome);
            cageRing.position.set(0, 1.62, -1.95);
            const fanPivot = new THREE.Group();
            fanPivot.position.set(0, 1.62, -1.95);
            const blade1 = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.26, 0.1), matSec);
            const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.55, 0.1), matSec);
            const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.35, 10).rotateX(Math.PI / 2), matDarkSteel);
            fanPivot.add(blade1, blade2, hub);
            parts.customAirboatFan = fanPivot;
            cabin.add(seatBase, seatTop, cageRing, fanPivot);
            break;
        }
        case 'PADDLE_STEAMER': {
            // Ornate Two-Deck Riverboat Paddle-Steamer with Spinning Stern Paddlewheel!
            const hull = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.95, 6.2), matPrim);
            hull.position.set(0, 0.38, 0.2);
            const bow = new THREE.Mesh(new THREE.ConeGeometry(1.85, 2.1, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2), matSec);
            bow.scale.set(1.25, 0.45, 1.0);
            bow.position.set(0, 0.42, 4.15);
            hulls.add(hull, bow);

            cabin.position.set(0, 0.9, 0.25);
            const lowerDeck = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.05, 4.4), matWhite);
            lowerDeck.position.y = 0.55;
            const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 3.2), matWhite);
            upperDeck.position.set(0, 1.52, 0.15);
            const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 3.4), matSec);
            roof.position.set(0, 2.08, 0.15);
            [-0.75, 0.75].forEach(fx => {
                const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.85, 10), matDarkSteel);
                funnel.position.set(fx, 2.85, 0.65);
                const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 0.26, 10), matSec);
                crown.position.set(fx, 3.78, 0.65);
                cabin.add(funnel, crown);
            });

            // Spinning Stern Paddlewheel
            const paddlePivot = new THREE.Group();
            paddlePivot.position.set(0, 0.32, -3.25);
            const wheelDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.35, 10).rotateZ(Math.PI / 2), matSec);
            paddlePivot.add(wheelDrum);
            for (let i = 0; i < 6; i++) {
                const ang = (i / 6) * Math.PI * 2;
                const slat = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.22, 0.34), matPrim);
                slat.position.set(0, Math.cos(ang) * 1.05, Math.sin(ang) * 1.05);
                slat.rotation.x = ang;
                paddlePivot.add(slat);
            }
            parts.customPaddleWheel = paddlePivot;
            cabin.add(lowerDeck, upperDeck, roof, paddlePivot);
            break;
        }
        case 'SAILING_CATAMARAN': {
            // Sleek Racing Sailboat Catamaran with Tall Mast & Billowing Twin Sails!
            [-1.35, 1.35].forEach(hx => {
                const hull = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.72, 6.4), matPrim);
                hull.position.set(hx, 0.26, 0);
                const tip = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.1, 8).rotateX(Math.PI / 2), matSec);
                tip.position.set(hx, 0.28, 4.1);
                hulls.add(hull, tip);
            });
            const tramp = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.18, 4.4), matDarkSteel);
            tramp.position.set(0, 0.62, -0.1);
            hulls.add(tramp);

            cabin.position.set(0, 0.72, 0);
            const sailPivot = new THREE.Group();
            const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.6, 8), matChrome);
            mast.position.set(0, 2.8, 0.3);
            const boom = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 3.2), matChrome);
            boom.position.set(0, 0.95, -1.25);
            const mainSail = new THREE.Mesh(new THREE.ConeGeometry(1.65, 4.6, 3), matSec);
            mainSail.scale.set(0.08, 1.0, 1.15);
            mainSail.position.set(0, 3.05, -1.05);
            const jibSail = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.6, 3), matWhite);
            jibSail.scale.set(0.08, 1.0, 0.95);
            jibSail.position.set(0, 2.45, 1.55);
            sailPivot.add(mast, boom, mainSail, jibSail);
            parts.customSailPivot = sailPivot;
            cabin.add(sailPivot);
            break;
        }
        case 'ICEBREAKER': {
            // Arctic Icebreaker Ship with Reinforced Wedge Bow, Elevated Bridge & Spinning Radar!
            const hull = new THREE.Mesh(new THREE.BoxGeometry(3.45, 1.25, 5.4), matPrim);
            hull.position.set(0, 0.45, -0.2);
            const iceBow = new THREE.Mesh(new THREE.ConeGeometry(2.42, 2.85, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2), matSec);
            iceBow.scale.set(1.0, 0.56, 1.0);
            iceBow.position.set(0, 0.42, 3.75);
            const iceStripe = new THREE.Mesh(new THREE.BoxGeometry(3.56, 0.28, 5.45), matWhite);
            iceStripe.position.set(0, 0.85, -0.2);
            hulls.add(hull, iceBow, iceStripe);

            cabin.position.set(0, 1.1, -0.25);
            const superStr = new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.35, 3.3), matWhite);
            superStr.position.y = 0.68;
            const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.82, 1.65), matPrim);
            bridge.position.set(0, 1.72, 0.45);
            const win = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.42, 0.16), matGlass);
            win.position.set(0, 1.78, 1.3);
            win.userData.noOutline = true;
            const radarPivot = new THREE.Group();
            radarPivot.position.set(0, 2.48, 0.35);
            const radarBar = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.18, 0.26), matSec);
            const radarMast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.55, 8), matDarkSteel);
            radarMast.position.y = -0.22;
            radarPivot.add(radarBar, radarMast);
            parts.customIceRadar = radarPivot;
            cabin.add(superStr, bridge, win, radarPivot);
            break;
        }
        case 'PONTOON_BARGE':
        default: {
            // Wide Dual-Pontoon Rescue Deck with Perimeter Safety Railings & Flashing Beacon Mast!
            [-1.48, 1.48].forEach(hx => {
                const pontoon = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 6.2, 12).rotateX(Math.PI / 2), matPrim);
                pontoon.position.set(hx, 0.32, 0);
                const nose = new THREE.Mesh(new THREE.ConeGeometry(0.54, 1.45, 12).rotateX(Math.PI / 2), matSec);
                nose.position.set(hx, 0.32, 3.8);
                hulls.add(pontoon, nose);
            });
            const deck = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.28, 5.8), matDarkSteel);
            deck.position.set(0, 0.78, -0.05);
            const railF = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.48, 0.14), matSec);
            railF.position.set(0, 1.15, 2.75);
            const railL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 5.5), matSec);
            railL.position.set(-1.62, 1.15, -0.05);
            const railR = railL.clone();
            railR.position.x = 1.62;
            hulls.add(deck, railF, railL, railR);

            cabin.position.set(0, 0.96, -0.15);
            const helm = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.15, 2.45), matPrim);
            helm.position.y = 0.58;
            const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 2.7), matWhite);
            canopy.position.y = 1.65;
            const win = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.52, 0.16), matGlass);
            win.position.set(0, 0.92, 1.24);
            win.userData.noOutline = true;
            const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), matGlow);
            beacon.position.set(0, 1.98, 0);
            beacon.userData.noOutline = true;
            cabin.add(helm, canopy, win, beacon);
            break;
        }
    }

    boatGroup.add(hulls, cabin);
    parts.customBoatHulls = hulls;
    parts.customBoatCabin = cabin;
}

function buildCustomVehicleShell(parts: BotRig, cfg: CustomBotConfig, matPrim: THREE.MeshToonMaterial, matSec: THREE.MeshToonMaterial) {
    const shell = new THREE.Group();
    shell.visible = false;
    parts.chassis.add(shell);
    parts.customVehicleShell = shell;
    parts.customVehicleType = cfg.vehicleType;
    parts.customMixerDrum = null;
    parts.customExcavatorArm = null;

    const matGlass = new THREE.MeshBasicMaterial({ map: texWindshieldCyan });
    const matHeadlight = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const matWhite = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: toonGrad3 });

    switch (cfg.vehicleType) {
        case 'EXCAVATOR': {
            // Dual Armored Caterpillar Tracks
            [-1.52, 1.52].forEach(tx => {
                const trackBeam = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.92, 5.2), matTire);
                trackBeam.position.set(tx, 0.48, -0.1);
                const trackGuard = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.32, 4.4), matSec);
                trackGuard.position.set(tx, 0.52, -0.1);
                shell.add(trackBeam, trackGuard);
                [-1.7, 0, 1.7].forEach(wz => {
                    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.84, 10).rotateZ(Math.PI / 2), matChrome);
                    roller.position.set(tx, 0.42, wz - 0.1);
                    shell.add(roller);
                    parts.wheels.push(roller);
                });
            });
            // Rotating Turret Deck & Offset Operator Cab
            const turntable = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 0.42, 14), matDarkSteel);
            turntable.position.set(0, 1.08, -0.2);
            const upperBody = new THREE.Mesh(new THREE.BoxGeometry(2.85, 1.35, 3.85), matPrim);
            upperBody.position.set(0, 1.88, -0.45);
            upperBody.castShadow = true;
            const counterweight = new THREE.Mesh(new THREE.BoxGeometry(2.92, 1.15, 0.95), matSec);
            counterweight.position.set(0, 1.82, -2.25);
            const cab = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.55, 2.05), matPrim);
            cab.position.set(-0.72, 2.85, 0.25);
            const cabWin = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.95, 0.16), matGlass);
            cabWin.position.set(-0.72, 2.95, 1.29);
            cabWin.userData.noOutline = true;
            shell.add(turntable, upperBody, counterweight, cab, cabWin);

            // Articulated Two-Stage Hydraulic Excavator Boom & Toothed Bucket!
            const boomPivot = new THREE.Group();
            boomPivot.position.set(0.55, 2.15, 0.85);
            const boom1 = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.68, 3.25), matSec);
            boom1.position.set(0, 0.95, 1.25);
            boom1.rotation.x = -0.52;
            const stick = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.35, 0.56), matSec);
            stick.position.set(0, 0.65, 2.75);
            stick.rotation.x = 0.28;
            const bucket = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.88, 1.15), matPrim);
            bucket.position.set(0, -0.45, 3.05);
            [-0.42, 0, 0.42].forEach(bx => {
                const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.46), matChrome);
                tooth.position.set(bx, -0.78, 3.68);
                boomPivot.add(tooth);
            });
            boomPivot.add(boom1, stick, bucket);
            shell.add(boomPivot);
            parts.customExcavatorArm = boomPivot;
            break;
        }
        case 'TOW_WRECKER': {
            const chassisBed = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.72, 6.2), matDarkSteel);
            chassisBed.position.set(0, 0.92, 0);
            const cab = new THREE.Mesh(new THREE.BoxGeometry(2.95, 1.95, 2.45), matPrim);
            cab.position.set(0, 2.05, 1.45);
            cab.castShadow = true;
            const hood = new THREE.Mesh(new THREE.BoxGeometry(2.75, 1.22, 1.65), matPrim);
            hood.position.set(0, 1.62, 3.25);
            const grille = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.85, 0.18), matChrome);
            grille.position.set(0, 1.58, 4.10);
            const win = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.68, 0.16), matGlass);
            win.position.set(0, 2.38, 2.69);
            win.userData.noOutline = true;
            const strobeBar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.28, 0.48), matSec);
            strobeBar.position.set(0, 3.16, 1.55);
            const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.95, 3.2), matSec);
            rearDeck.position.set(0, 1.52, -1.55);
            shell.add(chassisBed, cab, hood, grille, win, strobeBar, rearDeck);

            // Twin Chrome Exhaust Stacks + Rear A-Frame Recovery Boom & Hook
            [-1.52, 1.52].forEach(sx => {
                const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 2.6, 8), matChrome);
                stack.position.set(sx, 2.45, 0.15);
                shell.add(stack);
            });
            const boomL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 3.6), matSec);
            boomL.position.set(-0.62, 2.75, -2.15);
            boomL.rotation.set(0.52, -0.16, 0);
            const boomR = boomL.clone();
            boomR.position.x = 0.62;
            boomR.rotation.y = 0.16;
            const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.45, 6), matDarkSteel);
            cable.position.set(0, 2.75, -3.65);
            const hook = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.11, 8, 14, Math.PI * 1.4), matChrome);
            hook.position.set(0, 1.92, -3.65);
            shell.add(boomL, boomR, cable, hook);

            [[-1.62, 2.95], [1.62, 2.95], [-1.62, -0.85], [1.62, -0.85], [-1.62, -2.25], [1.62, -2.25]].forEach(([wx, wz]) => {
                const w = makeRoadWheel(0.76, 0.56, matSec);
                w.position.set(wx, 0.76, wz);
                shell.add(w);
                parts.wheels.push(w);
            });
            break;
        }
        case 'DUNE_BUGGY': {
            const tub = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.85, 4.85), matPrim);
            tub.position.set(0, 1.18, 0.15);
            tub.castShadow = true;
            const noseWedge = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.58, 1.45), matSec);
            noseWedge.position.set(0, 1.15, 2.85);
            noseWedge.rotation.x = 0.24;
            const rearSpoiler = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.18, 0.78), matSec);
            rearSpoiler.position.set(0, 2.55, -2.15);
            rearSpoiler.rotation.x = 0.22;
            const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.85, 1.25), matChrome);
            engineBlock.position.set(0, 1.65, -1.75);
            shell.add(tub, noseWedge, rearSpoiler, engineBlock);

            // Tubular Roll-Cage & Roof Rally Light Pod Bar
            [-1.08, 1.08].forEach(cx => {
                const aPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.45, 8), matSec);
                aPillar.position.set(cx, 1.98, 1.15);
                aPillar.rotation.x = -0.45;
                const bPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.35, 8), matSec);
                bPillar.position.set(cx, 2.02, -0.95);
                bPillar.rotation.x = 0.28;
                const roofRail = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.05, 8).rotateX(Math.PI / 2), matSec);
                roofRail.position.set(cx, 2.58, 0.05);
                shell.add(aPillar, bPillar, roofRail);
            });
            const lightBar = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.26, 0.34), matDarkSteel);
            lightBar.position.set(0, 2.72, 0.92);
            shell.add(lightBar);
            [-0.75, -0.25, 0.25, 0.75].forEach(lx => {
                const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.18, 10).rotateX(Math.PI / 2), matHeadlight);
                pod.position.set(lx, 2.72, 1.12);
                pod.userData.noOutline = true;
                shell.add(pod);
            });

            // Oversized Off-Road Knobby Tires
            [[-1.68, 2.05, 0.88], [1.68, 2.05, 0.88], [-1.78, -1.65, 1.02], [1.78, -1.65, 1.02]].forEach(([wx, wz, wr]) => {
                const w = makeRoadWheel(wr, 0.72, matSec);
                w.position.set(wx, wr, wz);
                shell.add(w);
                parts.wheels.push(w);
            });
            break;
        }
        case 'SNOWPLOW': {
            const frame = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.78, 5.65), matDarkSteel);
            frame.position.set(0, 0.95, -0.35);
            const cab = new THREE.Mesh(new THREE.BoxGeometry(2.95, 2.05, 2.35), matPrim);
            cab.position.set(0, 2.18, 1.15);
            cab.castShadow = true;
            const win = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.74, 0.16), matGlass);
            win.position.set(0, 2.52, 2.34);
            win.userData.noOutline = true;
            const saltHopper = new THREE.Mesh(new THREE.BoxGeometry(2.88, 1.65, 3.05), matWhite);
            saltHopper.position.set(0, 2.08, -1.72);
            const hopperStripe = new THREE.Mesh(new THREE.BoxGeometry(2.94, 0.42, 3.10), matPrim);
            hopperStripe.position.set(0, 2.08, -1.72);
            shell.add(frame, cab, win, saltHopper, hopperStripe);

            // Giant Angled V-Blade Front Snowplow!
            const plowGroup = new THREE.Group();
            plowGroup.position.set(0, 0.98, 3.35);
            const bladeL = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.52, 0.34), matSec);
            bladeL.position.set(-0.92, 0, -0.25);
            bladeL.rotation.y = 0.38;
            const bladeR = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.52, 0.34), matSec);
            bladeR.position.set(0.92, 0, -0.25);
            bladeR.rotation.y = -0.38;
            const noseRidge = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.58, 0.48), matPrim);
            noseRidge.position.set(0, 0.02, 0.16);
            plowGroup.add(bladeL, bladeR, noseRidge);
            shell.add(plowGroup);

            [[-1.62, 1.45], [1.62, 1.45], [-1.62, -1.85], [1.62, -1.85]].forEach(([wx, wz]) => {
                const w = makeRoadWheel(0.84, 0.62, matSec);
                w.position.set(wx, 0.84, wz);
                shell.add(w);
                parts.wheels.push(w);
            });
            break;
        }
        case 'CEMENT_MIXER': {
            const frame = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.72, 6.0), matDarkSteel);
            frame.position.set(0, 0.90, 0);
            const cab = new THREE.Mesh(new THREE.BoxGeometry(2.88, 2.12, 2.05), matPrim);
            cab.position.set(0, 2.12, 2.02);
            cab.castShadow = true;
            const win = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.76, 0.16), matGlass);
            win.position.set(0, 2.48, 3.06);
            win.userData.noOutline = true;
            const chute = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 1.65), matChrome);
            chute.position.set(0, 1.85, -3.15);
            chute.rotation.x = 0.38;
            shell.add(frame, cab, win, chute);

            // Tilted Rotating Cement Mixer Barrel!
            const drumMount = new THREE.Group();
            drumMount.position.set(0, 2.42, -0.95);
            drumMount.rotation.x = -0.24;
            const drumSpin = new THREE.Group();
            const drumMid = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.38, 2.15, 14).rotateX(Math.PI / 2), matSec);
            const drumFore = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.38, 1.05, 14).rotateX(Math.PI / 2), matPrim);
            drumFore.position.z = 1.6;
            const drumAft = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 0.82, 1.15, 14).rotateX(Math.PI / 2), matPrim);
            drumAft.position.z = -1.65;
            const spiralFin = new THREE.Mesh(new THREE.TorusGeometry(1.40, 0.11, 8, 18), matWhite);
            spiralFin.rotation.y = 0.45;
            drumSpin.add(drumMid, drumFore, drumAft, spiralFin);
            drumMount.add(drumSpin);
            shell.add(drumMount);
            parts.customMixerDrum = drumSpin;

            [[-1.58, 2.05], [1.58, 2.05], [-1.58, -1.25], [1.58, -1.25], [-1.58, -2.55], [1.58, -2.55]].forEach(([wx, wz]) => {
                const w = makeRoadWheel(0.76, 0.56, matSec);
                w.position.set(wx, 0.76, wz);
                shell.add(w);
                parts.wheels.push(w);
            });
            break;
        }
        case 'TWIN_PROP_PLANE':
        default: {
            // High-Wing Amphibious Rescue Bush-Plane with Twin Spinning Propellers!
            const fuselage = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.85, 5.85), matPrim);
            fuselage.position.set(0, 1.85, 0.15);
            fuselage.castShadow = true;
            const noseCone = new THREE.Mesh(new THREE.ConeGeometry(1.18, 1.85, 12).rotateX(Math.PI / 2), matSec);
            noseCone.position.set(0, 1.82, 3.95);
            const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.75, 1.45), matGlass);
            cockpit.position.set(0, 2.42, 1.85);
            cockpit.rotation.x = 0.28;
            cockpit.userData.noOutline = true;
            const mainWing = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.26, 1.85), matSec);
            mainWing.position.set(0, 2.86, 0.55);
            const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.05, 2.65), matPrim);
            tailBoom.position.set(0, 2.05, -3.65);
            const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.15, 1.65), matSec);
            vTail.position.set(0, 3.35, -4.25);
            const hTail = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.22, 1.15), matSec);
            hTail.position.set(0, 2.55, -4.35);
            shell.add(fuselage, noseCone, cockpit, mainWing, tailBoom, vTail, hTail);

            // Amphibious Landing Pontoons
            [-1.35, 1.35].forEach(fx => {
                const strut = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 0.24), matDarkSteel);
                strut.position.set(fx, 0.95, 0.35);
                const floatHull = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 4.45), matWhite);
                floatHull.position.set(fx, 0.38, 0.45);
                const floatStripe = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.18, 4.50), matPrim);
                floatStripe.position.set(fx, 0.42, 0.45);
                shell.add(strut, floatHull, floatStripe);
            });

            // Twin Wing-Mounted Engine Nacelles & Spinning Propellers
            const propContainer = new THREE.Group();
            [-2.45, 2.45].forEach(px => {
                const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.42, 1.65, 12).rotateX(Math.PI / 2), matPrim);
                nacelle.position.set(px, 2.68, 1.15);
                shell.add(nacelle);

                const propHub = new THREE.Group();
                propHub.position.set(px, 2.68, 2.05);
                const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.45, 10).rotateX(Math.PI / 2), matChrome);
                const bladeA = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.20, 0.06), matWhite);
                const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.20, 1.75, 0.06), matWhite);
                propHub.add(spinner, bladeA, bladeB);
                shell.add(propHub);
                parts.wheels.push(propHub);
            });
            shell.add(propContainer);
            break;
        }
    }
}

function buildCustomDinoParts(parts: BotRig, cfg: CustomBotConfig, matPrim: THREE.MeshToonMaterial, matSec: THREE.MeshToonMaterial) {
    parts.customDinoType = cfg.dinoType;
    const matCyanEye = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const matIvory = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: toonGrad3 });

    // Shared Core Dinosaur Body & Tail
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.92, 3.45), matPrim);
    body.position.set(0, 2.15, -0.05);
    body.castShadow = true;
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.58, 2.75), matSec);
    saddle.position.set(0, 2.52, -0.05);
    parts.dinoGroup.add(body, saddle);

    parts.dinoTail.position.set(0, 2.15, -1.82);
    const tail1 = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.12, 1.78), matPrim);
    tail1.position.set(0, -0.08, -0.82);
    const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.76, 1.75), matSec);
    tail2.position.set(0, -0.18, -2.35);
    const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.25, 8).rotateX(-Math.PI / 2), matPrim);
    tailTip.position.set(0, -0.22, -3.65);
    parts.dinoTail.add(tail1, tail2, tailTip);

    // Articulated Forearms (used by bipedal & quadruped modes; Quetzalcoatlus uses soaring wings!)
    if (cfg.dinoType !== 'QUETZALCOATLUS') {
        [-1, 1].forEach(side => {
            const dArm = side < 0 ? parts.dinoLeftArm : parts.dinoRightArm;
            const dFore = side < 0 ? parts.dinoLeftForearm : parts.dinoRightForearm;
            const dHand = side < 0 ? parts.dinoLeftHand : parts.dinoRightHand;
            dArm.position.set(side * 1.26, 1.98, 1.12);
            const upper = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.58), matSec);
            upper.position.set(0, -0.28, 0.06);
            dArm.add(upper);

            dFore.position.set(0, -0.56, 0.14);
            const lower = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.58, 0.48), matPrim);
            lower.position.set(0, -0.24, 0.08);
            dFore.add(lower);

            dHand.position.set(0, -0.50, 0.18);
            if (cfg.dinoType === 'THERIZINOSAURUS') {
                // Iconic Three Giant 1.55m Gleaming Scythe Claws per Hand!
                [-0.20, 0, 0.20].forEach((cx, ci) => {
                    const scythe = new THREE.Mesh(new THREE.ConeGeometry(0.11, ci === 1 ? 1.65 : 1.38, 6).rotateX(Math.PI * 0.42), matSec);
                    scythe.position.set(cx, -0.15, 0.68);
                    dHand.add(scythe);
                });
            } else {
                const claw = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.28, 0.58), matDarkSteel);
                claw.position.set(0, -0.04, 0.08);
                dHand.add(claw);
            }
        });
    }

    parts.dinoHead.position.set(0, 2.85, 1.75);
    switch (cfg.dinoType) {
        case 'PACHYCEPHALOSAURUS': {
            const skull = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.96, 1.52), matPrim);
            skull.position.set(0, 0.28, 0.55);
            const dome = new THREE.Mesh(new THREE.SphereGeometry(0.76, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), matSec);
            dome.position.set(0, 0.68, 0.38);
            // Ring of bony cranial spikes around dome!
            [-0.68, -0.36, 0, 0.36, 0.68].forEach(sx => {
                const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 6).rotateX(-0.55), matIvory);
                spike.position.set(sx, 0.62, -0.28);
                parts.dinoHead.add(spike);
            });
            parts.dinoHead.add(skull, dome);
            break;
        }
        case 'CARNOTAURUS': {
            const skull = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.12, 1.55), matPrim);
            skull.position.set(0, 0.38, 0.52);
            const jaw = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.34, 1.28), matDarkSteel);
            jaw.position.set(0, -0.18, 0.56);
            parts.dinoLowerJaw = jaw;
            // Twin Fierce Bull Brow-Horns!
            [-0.68, 0.68].forEach(hx => {
                const horn = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.96, 8), matSec);
                horn.position.set(hx, 1.08, 0.25);
                horn.rotation.z = hx < 0 ? 0.58 : -0.58;
                parts.dinoHead.add(horn);
            });
            // Dorsal Osteoderm Scutes along back
            [-1.1, -0.2, 0.7].forEach(sz => {
                const scute = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 6), matSec);
                scute.position.set(0, 3.18, sz);
                parts.dinoGroup.add(scute);
            });
            parts.dinoHead.add(skull, jaw);
            break;
        }
        case 'THERIZINOSAURUS': {
            const longNeck = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.85, 0.96), matPrim);
            longNeck.position.set(0, 0.52, 0.12);
            longNeck.rotation.x = 0.28;
            const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.78, 1.38), matPrim);
            head.position.set(0, 1.38, 0.68);
            const featherCrest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 1.25), matSec);
            featherCrest.position.set(0, 1.78, 0.42);
            parts.dinoHead.add(longNeck, head, featherCrest);
            break;
        }
        case 'STYRACOSAURUS': {
            parts.dinoHead.position.set(0, 2.35, 1.65);
            const skull = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.98, 1.68), matPrim);
            skull.position.set(0, 0.12, 0.65);
            const frill = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.15, 0.28), matSec);
            frill.position.set(0, 0.88, -0.05);
            frill.rotation.x = -0.32;
            // 6 Radiating Sunburst Frill Spikes + Giant Nasal Horn!
            [-1.05, -0.65, -0.22, 0.22, 0.65, 1.05].forEach((fx, fi) => {
                const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.15, 7), matIvory);
                spike.position.set(fx, 1.98 - Math.abs(fx) * 0.28, -0.32);
                spike.rotation.z = -fx * 0.55;
                spike.rotation.x = -0.25 - (fi % 2) * 0.08;
                parts.dinoHead.add(spike);
            });
            const nasalHorn = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.35, 8).rotateX(Math.PI * 0.36), matIvory);
            nasalHorn.position.set(0, 0.68, 1.55);
            parts.dinoHead.add(skull, frill, nasalHorn);
            break;
        }
        case 'DIMETRODON': {
            parts.dinoHead.position.set(0, 2.25, 1.68);
            const skull = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.95, 1.72), matPrim);
            skull.position.set(0, 0.12, 0.62);
            const jaw = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.32, 1.48), matDarkSteel);
            jaw.position.set(0, -0.32, 0.62);
            parts.dinoLowerJaw = jaw;
            parts.dinoHead.add(skull, jaw);

            // Colossal Ribbed Solar-Spine Sail!
            const sailPlate = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 0.22, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), matSec);
            sailPlate.scale.set(1.0, 1.28, 0.88);
            sailPlate.position.set(0, 2.95, -0.08);
            parts.dinoGroup.add(sailPlate);
            [-1.25, -0.62, 0, 0.62, 1.25].forEach((rz, ri) => {
                const h = 2.45 - Math.abs(ri - 2) * 0.42;
                const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, h, 6), matIvory);
                spine.position.set(0, 2.85 + h * 0.45, rz);
                parts.dinoGroup.add(spine);
            });
            break;
        }
        case 'QUETZALCOATLUS':
        default: {
            // Towering Giraffe-Necked Azhdarchid Sky-Titan + Broadswept Articulated Cyber-Wings!
            const neck = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.85, 0.85), matPrim);
            neck.position.set(0, 0.48, 0.35);
            neck.rotation.x = 0.58;
            const skull = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 1.25), matPrim);
            skull.position.set(0, 1.15, 1.05);
            const spearBeak = new THREE.Mesh(new THREE.ConeGeometry(0.38, 2.35, 6).rotateX(Math.PI / 2), matSec);
            spearBeak.position.set(0, 1.08, 2.45);
            const crest = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.52, 1.15), matSec);
            crest.position.set(0, 1.52, 0.95);
            parts.dinoHead.add(neck, skull, spearBeak, crest);

            ([-1, 1] as const).forEach(s => {
                const wingRoot = s < 0 ? parts.dinoLeftWing : parts.dinoRightWing;
                const wingTip = s < 0 ? parts.dinoLeftWingTip : parts.dinoRightWingTip;
                wingRoot.position.set(s * 1.18, 2.48, 0.15);
                const innerSpan = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.18, 1.85), matPrim);
                innerSpan.position.set(s * 1.42, 0, -0.15);
                const spar = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.24, 0.28), matSec);
                spar.position.set(s * 1.42, 0.05, 0.68);
                wingRoot.add(innerSpan, spar);

                wingTip.position.set(s * 2.82, 0, 0);
                const outerSpan = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.14, 1.42), matSec);
                outerSpan.position.set(s * 1.32, 0, -0.22);
                wingTip.add(outerSpan);
            });
            break;
        }
    }

    // Glowing Cyber-Dino Eyes
    [-0.56, 0.56].forEach(ex => {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.30), matCyanEye);
        eye.position.set(ex, cfg.dinoType === 'THERIZINOSAURUS' ? 1.48 : (cfg.dinoType === 'QUETZALCOATLUS' ? 1.22 : 0.42), cfg.dinoType === 'QUETZALCOATLUS' ? 1.25 : 0.85);
        eye.userData.noOutline = true;
        parts.dinoHead.add(eye);
    });
}

export function buildCustomBotRigParts(parts: BotRig, cfg: CustomBotConfig) {
    const matPrim = new THREE.MeshToonMaterial({ color: cfg.primaryColor, gradientMap: toonGrad4 });
    const matSec = new THREE.MeshToonMaterial({ color: cfg.secondaryColor, gradientMap: toonGrad4 });
    const matFace = new THREE.MeshToonMaterial({ color: 0xe2e8f0, gradientMap: toonGrad3 });
    const matGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // 1. HEROIC ROBOT TORSO (Primary Armor + Secondary Signature Chest Detail)
    const chest = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.32, 1.92), matPrim);
    chest.castShadow = true;
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.92, 0.28), matSec);
    chestPlate.position.set(0, 0.42, 0.94);
    const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), matGlow);
    coreGem.position.set(0, 0.42, 1.12);
    coreGem.userData.noOutline = true;
    const waist = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.44, 1.72), matSec);
    waist.position.set(0, -1.08, 0);
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.66, 1.54), matDarkSteel);
    pelvis.position.set(0, -1.48, 0);
    const backPack = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.85, 0.86), matSec);
    backPack.position.set(0, 0.24, -1.18);
    parts.torso.add(chest, chestPlate, coreGem, waist, pelvis, backPack);

    // 2. HEROIC ROBOT HELMET & VISOR
    const helm = new THREE.Mesh(new THREE.BoxGeometry(1.28, 1.24, 1.28), matPrim);
    helm.castShadow = true;
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.52, 1.22), matSec);
    crest.position.set(0, 0.74, 0.04);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.86, 0.22), matFace);
    face.position.set(0, -0.06, 0.58);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.26, 0.18), matVisorCyan);
    visor.position.set(0, 0.14, 0.66);
    visor.userData.noOutline = true;
    parts.head.add(helm, crest, face, visor);

    // 3. 6-JOINT ARTICULATED ARMS (Shoulder -> Elbow -> Wrist)
    const buildArm = (armG: THREE.Group, foreG: THREE.Group, handG: THREE.Group, side: number) => {
        const pauldron = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.12, 1.28), matSec);
        pauldron.position.set(side * 0.12, 0.18, 0);
        pauldron.castShadow = true;
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.05, 0.82), matDarkSteel);
        upper.position.set(0, -0.78, 0);
        armG.add(pauldron, upper);

        foreG.position.set(0, -1.25, 0);
        armG.add(foreG);
        const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.46, 0.96), matPrim);
        forearm.position.set(0, -0.68, 0.04);
        forearm.castShadow = true;
        const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.36, 1.02), matSec);
        cuff.position.set(0, -1.14, 0.06);
        foreG.add(forearm, cuff);

        handG.position.set(0, -1.36, 0.04);
        foreG.add(handG);
        const fist = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.68), matDarkSteel);
        fist.position.set(0, -0.22, 0);
        handG.add(fist);
    };
    buildArm(parts.leftArm, parts.leftForearm, parts.leftHand, -1);
    buildArm(parts.rightArm, parts.rightForearm, parts.rightHand, 1);

    // 4. 6-JOINT ARTICULATED LEGS (Hip -> Knee -> Ankle)
    const buildLeg = (legG: THREE.Group, lowG: THREE.Group, footG: THREE.Group, side: number) => {
        const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.25, 0.96), matDarkSteel);
        thigh.position.set(0, -0.58, 0);
        legG.add(thigh);

        lowG.position.set(0, -1.16, 0);
        legG.add(lowG);
        const knee = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.54, 0.48), matSec);
        knee.position.set(0, 0, 0.44);
        const shin = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.64, 1.26), matPrim);
        shin.position.set(0, -0.69, 0.05);
        shin.castShadow = true;
        const ankleWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 12).rotateZ(Math.PI / 2), matTire);
        ankleWheel.position.set(side * 0.64, -1.14, -0.06);
        lowG.add(knee, shin, ankleWheel);

        footG.position.set(0, -1.48, 0);
        lowG.add(footG);
        const boot = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.52, 1.76), matSec);
        boot.position.set(0, -0.18, 0.28);
        footG.add(boot);
    };
    buildLeg(parts.leftLeg, parts.leftLowerLeg, parts.leftFoot, -1);
    buildLeg(parts.rightLeg, parts.rightLowerLeg, parts.rightFoot, 1);

    // 5. VEHICLE SHELL, DINO ANATOMY & CUSTOM SELECTABLE BOAT
    buildCustomVehicleShell(parts, cfg, matPrim, matSec);
    buildCustomDinoParts(parts, cfg, matPrim, matSec);
    buildCustomBoat(parts, cfg, matPrim, matSec);

    applyCartoonInkOutlines(parts.root, 1.045, true);
}

export function buildCustomBotCatchphrases(cfg: CustomBotConfig): Record<string, string[]> {
    const fullName = formatCustomBotDisplayName(cfg);
    const vSpec = CUSTOM_VEHICLE_SPECS[cfg.vehicleType];
    const dSpec = CUSTOM_DINO_SPECS[cfg.dinoType];
    return {
        DEPLOY: [
            `${fullName} reporting from the Griffin Rock Bot Garage! Ready to roll!`,
            `${fullName} online! Custom ${vSpec.name} systems at 100 percent!`
        ],
        TO_VEHICLE: [
            `${fullName}, transform! ${vSpec.name} mode engaged!`,
            `Rolling to the rescue in ${vSpec.name} mode!`
        ],
        TO_DINO: [
            `${fullName}, Dinobot mode! ${dSpec.name} unleash!`,
            `Transforming to ${dSpec.name}! Watch out, hazards!`
        ],
        TO_BOT: [
            `${fullName}, robot mode! Standing tall for Griffin Rock!`,
            `Back on two feet — custom armor gleaming!`
        ],
        RESCUE: [
            `Emergency cleared by ${fullName}! Custom Rescue Bots save the day!`,
            `Another Griffin Rock mission complete!`
        ],
        WASH: [
            `Fresh custom paint job shining bright!`,
            `Squeaky clean from helmet to bumper!`
        ],
        STUNT: [
            `Whoa! Custom ${fullName} catching big air!`,
            `Garage-built stunt power!`
        ]
    };
}

function getActiveBotParentScene(fallback?: THREE.Scene | null): THREE.Object3D | null {
    if (botRigs?.BOULDER?.root.parent) {
        return botRigs.BOULDER.root.parent;
    }
    return fallback || (typeof window !== 'undefined' ? window.scene : null);
}

export function registerOrUpdateCustomBot(
    cfg: CustomBotConfig,
    targetScene?: THREE.Scene | null,
    catchphrasesRegistry?: Record<string, Record<string, string[]>>
): BotRig {
    _customConfigMap.set(cfg.id, cfg);
    const vSpec = CUSTOM_VEHICLE_SPECS[cfg.vehicleType];
    const dSpec = CUSTOM_DINO_SPECS[cfg.dinoType];
    const bSpec = CUSTOM_BOAT_SPECS[cfg.boatType || 'PONTOON_BARGE'];
    const displayName = formatCustomBotDisplayName(cfg);

    const svg = generateCustomBotVehicleSVG(cfg.vehicleType, cfg.primaryColor, cfg.secondaryColor);
    SVG_ICONS[cfg.id] = svg;
    SPEAKER_AVATARS[displayName] = svg;
    SPEAKER_AVATARS[cfg.id] = svg;

    BOT_SCALES[cfg.id] = 1.0;
    BOT_GROUND_OFFSETS[cfg.id] = {
        bot: 0.74,
        veh: cfg.vehicleType === 'TWIN_PROP_PLANE' ? 0.15 : 0.02,
        dino: cfg.dinoType === 'QUETZALCOATLUS' ? 0.84 : 0.76,
        boat: 0.34
    };
    BOT_METADATA[cfg.id] = {
        name: displayName,
        role: vSpec.role,
        voicePitch: 0.98,
        vehName: vSpec.name,
        boatName: bSpec.name,
        dinoName: dSpec.name,
        colorClass: 'text-cyan-300',
        dotClass: 'bg-cyan-400',
        btnActionBg: 'from-cyan-500 via-blue-600 to-slate-900 border-cyan-300',
        botActionIcon: vSpec.actionIcon,
        botActionLabel: vSpec.actionLabel,
        vehActionIcon: vSpec.actionIcon,
        vehActionLabel: vSpec.actionLabel,
        boatActionIcon: 'CATAMARAN_JET',
        boatActionLabel: bSpec.actionLabel,
        dinoActionIcon: dSpec.actionIcon,
        dinoActionLabel: dSpec.actionLabel
    };

    if (botPhraseCounters[cfg.id] === undefined) {
        botPhraseCounters[cfg.id] = 0;
    }
    if (catchphrasesRegistry) {
        catchphrasesRegistry[cfg.id] = buildCustomBotCatchphrases(cfg);
    }

    const parentScene = getActiveBotParentScene(targetScene);
    if (botRigs && botRigs[cfg.id]) {
        const prev = botRigs[cfg.id];
        if (prev.root.parent) prev.root.parent.remove(prev.root);
    }

    const newRig = buildRescueBotModel(cfg.id);
    newRig.root.visible = (player.botType === cfg.id || buddyBot.botType === cfg.id) && worldState.activeArea !== 'SPACE';
    if (botRigs) {
        botRigs[cfg.id] = newRig;
    }
    if (parentScene) {
        parentScene.add(newRig.root);
    }

    return newRig;
}

export function removeCustomBotFromRuntime(botId: string) {
    _customConfigMap.delete(botId);
    if (botRigs && botRigs[botId]) {
        const rig = botRigs[botId];
        if (rig.root.parent) rig.root.parent.remove(rig.root);
        delete botRigs[botId];
    }
    delete BOT_METADATA[botId];
    const card = document.querySelector<HTMLElement>(`.bot-card[data-bot="${botId}"]`);
    if (card) card.remove();
}

export function syncCustomBotRosterCards(onSelectBot: (botId: string) => void) {
    if (typeof document === 'undefined') return;
    const container = document.getElementById('bot-cards-container');
    if (!container) return;

    const customList = Array.isArray(progression.customBots) ? progression.customBots : [];
    const validIds = new Set(customList.map(c => c.id));

    // Remove stale custom bot cards
    container.querySelectorAll<HTMLElement>('.custom-bot-card').forEach(el => {
        if (!validIds.has(el.dataset.bot || '')) {
            el.remove();
        }
    });

    customList.forEach(cfg => {
        const vSpec = CUSTOM_VEHICLE_SPECS[cfg.vehicleType];
        const dSpec = CUSTOM_DINO_SPECS[cfg.dinoType];
        const displayName = formatCustomBotDisplayName(cfg);
        const svg = SVG_ICONS[cfg.id] || generateCustomBotVehicleSVG(cfg.vehicleType, cfg.primaryColor, cfg.secondaryColor);

        let btn = container.querySelector<HTMLButtonElement>(`.bot-card[data-bot="${cfg.id}"]`);
        if (!btn) {
            btn = document.createElement('button');
            btn.type = 'button';
            btn.dataset.bot = cfg.id;
            btn.className = 'bot-card custom-bot-card px-2 py-1 rounded-xl border-2 flex items-center justify-between gap-1.5 text-left w-full h-8 sm:h-9 shrink-0 cursor-pointer';
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                onSelectBot(cfg.id);
            });
            container.appendChild(btn);
        }

        btn.style.background = `linear-gradient(180deg, ${cfg.primaryColor}ee 0%, #0f172af2 100%)`;
        btn.style.borderColor = cfg.secondaryColor;
        btn.classList.toggle('active-bot', player.botType === cfg.id);
        btn.classList.toggle('buddy-bot', buddyBot.botType === cfg.id && player.botType !== cfg.id);

        btn.innerHTML = `
            <div class="flex items-center gap-1.5 min-w-0">
                <span class="w-5 h-5 sm:w-6 sm:h-6 flex items-center justify-center shrink-0">${svg}</span>
                <div class="leading-none min-w-0">
                    <div class="text-[11px] sm:text-xs font-black text-white truncate">${displayName}</div>
                    <div class="text-[8px] sm:text-[9px] text-cyan-100 font-semibold truncate mt-0.5">${vSpec.name.split(' ')[0]} • ${dSpec.name.slice(0, 9)}</div>
                </div>
            </div>
        `;
    });
}
