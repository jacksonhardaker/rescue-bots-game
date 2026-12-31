// Active Player Controller, Bot Switching, Morph Animations & Action Triggers
import * as THREE from 'three';
import { player, buddyBot, botRigs, botPhraseCounters, worldState } from '../state/gameState.js';
import {
    syncUndergroundBotRigs, checkUndergroundBoulderStrike,
    triggerNearbyDinoReaction, updateCavernHUD
} from '../world/underground.js';
import { syncMoonBotRigs, checkMoonBoulderStrike } from '../world/moon.js';
import { BOT_METADATA, HQ_PARKING_SLOTS, getBotHiddenVehicleMode, isBotFlyingHiddenVehicle } from '../bots/botMeta.js';
import { applyBotRigMorph, getBotScale, setHighTideRigMega, setOptimusRigMega, setBotRigMega } from '../bots/botRigs.js';
import { sfx } from '../audio/soundFX.js';
import { triggerNPCSpeech, showToast } from '../ui/dialogs.js';
import { progression, saveProgression, isBotDocked, setBotDocked, ALL_PLAYABLE_BOTS } from '../progression/progression.js';
import { syncVisitingAutobotsVisibility, WORLD_MEGA_ATTACHMENTS, WORLD_MEGA_LOCATIONS } from '../world/allies.js';
export { syncVisitingAutobotsVisibility };
import { spawnWaterCannonStream, spawnBurstParticles, clearHazardNode } from '../world/emergencies.js';
import type { BotMetaEntry, PlayerState, BuddyBotState } from '../types/game.js';

type PlayerStateExt = PlayerState & { pitch?: number; roll?: number };
type BuddyStateExt = BuddyBotState & { mode?: string; pitch?: number; roll?: number };
import { checkBoulderScoopAttack, checkWaterCannonFoliage, checkMegatronCannonVegetation } from '../world/vegetation.js';
import { checkMegatronVehicleBlast } from '../world/npcs.js';
import { isDumpsterNearPlayer, triggerDumpsterHopperDump, collectFloatingGarbageNearSalvage } from '../world/dumpsters.js';
import { isPlayerInRefuseTippingBay, triggerSalvageRefuseDump } from '../world/refuseCenter.js';
import { SVG_ICONS } from '../ui/icons.js';

import { waypointGroup } from './movement.js';
import { visitingAutobots } from '../world/allies.js';
import { beacons } from '../world/emergencies.js';
import { isNearWater, isPointInWater, getSurfaceHeight, getWaterSurfaceY } from '../world/terrain.js';
import { spawnEnergonLightningParticles, spawnSparkleGlints } from '../world/emergencies.js';
import { highTideWorldShip, optimusWorldTrailer } from '../world/allies.js';
import { morbotBattle } from '../world/morbot.js';
import { camera, scene as mainScene } from '../rendering/scene.js';
import { renderMinimap } from '../ui/tacticalMap.js';
import { triggerRatchetMedScannerPickup } from '../world/patients.js';
import {
    findNearestRailwayPoint, isNearRailwayTrack, getRailwayPoseAtDist, railwayTotalDist,
    RAIL_TRACKS, getTrackPoseOnTrack, getStationSidingWorldOffset, type RailTrackId
} from '../world/railway.js';
import {
    isCustomBot, getCustomBotConfig, isCustomBotFlyingVehicle, isCustomBotFlyingDino,
    CUSTOM_VEHICLE_SPECS, CUSTOM_DINO_SPECS, CUSTOM_BOAT_SPECS,
    registerOrUpdateCustomBot, syncCustomBotRosterCards
} from '../bots/customBot.js';
import { triggerCustomVehicleAction, toggleTowWinchForBot } from '../world/customVehicleActions.js';
import { triggerRailTunnelBoost } from '../world/railTunnel.js';
        // Visible 3D Fusion Cannon Plasma Beam FX for Megatron
        let _fusionBeamGroup: THREE.Group | null = null;
        let _fusionBeamTimer = 0;

        function spawnMegatronFusionBeam(originX: number, originY: number, originZ: number, heading: number, range = 42.0) {
            const s = mainScene || (typeof window !== 'undefined' ? window.scene : null);
            if (!s) return;
            if (!_fusionBeamGroup) {
                const g = new THREE.Group();
                const coreGeo = new THREE.CylinderGeometry(0.32, 0.52, 1.0, 10);
                coreGeo.rotateX(Math.PI / 2);
                coreGeo.translate(0, 0, 0.5);
                const core = new THREE.Mesh(
                    coreGeo,
                    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 })
                );
                const auraGeo = new THREE.CylinderGeometry(0.85, 1.35, 1.0, 12);
                auraGeo.rotateX(Math.PI / 2);
                auraGeo.translate(0, 0, 0.5);
                const aura = new THREE.Mesh(
                    auraGeo,
                    new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.65 })
                );
                g.add(aura, core);
                _fusionBeamGroup = g;
                s.add(g);
            }
            const startX = originX + Math.sin(heading) * 3.8;
            const startZ = originZ + Math.cos(heading) * 3.8;
            _fusionBeamGroup.position.set(startX, originY, startZ);
            _fusionBeamGroup.rotation.set(0, heading, 0);
            _fusionBeamGroup.scale.set(1.0, 1.0, range);
            _fusionBeamGroup.visible = true;
            _fusionBeamTimer = 0.36;
        }

        export function updateMegatronFusionBeam(dt: number) {
            if (!_fusionBeamGroup || _fusionBeamTimer <= 0) return;
            _fusionBeamTimer = Math.max(0, _fusionBeamTimer - dt);
            const t = _fusionBeamTimer / 0.36;
            const width = 0.4 + Math.sin(t * Math.PI) * 1.1;
            _fusionBeamGroup.scale.x = width;
            _fusionBeamGroup.scale.y = width;
            if (_fusionBeamTimer <= 0) {
                _fusionBeamGroup.visible = false;
            }
        }

        export const BOT_CATCHPHRASES: Record<string, Record<string, string[]>> = {
            BOULDER: {
                DEPLOY: [
                    "Boulder ready to roll! No rockslide is too big for us!",
                    "Boulder here! Dozer blade and hydraulics at full power!"
                ],
                TO_VEHICLE: [
                    "Boulder, transform! Bulldozer mode, clearing the way!",
                    "Rescue Bots, roll to the rescue! Dozer blade down!"
                ],
                TO_DINO: [
                    "Boulder, Dinobot mode! Triceratops charge!",
                    "Transforming to Triceratops! Watch the horns!"
                ],
                TO_BOT: [
                    "Boulder, transform! Robot mode, ready for heavy lifting!",
                    "Back to robot mode! What a fascination!"
                ],
                RESCUE: [
                    "Obstacles cleared! Griffin Rock is safe and sound!",
                    "Another emergency scooped clean! Great work, Rescue Bots!"
                ],
                WASH: [
                    "Boulder is squeaky clean and rock solid!",
                    "Dozer blade all washed down and ready to roll!"
                ],
                STUNT: [
                    "Boulder airborne! Who says bulldozers can't fly?",
                    "Heavy metal high jump! Rock on!"
                ],
                WEATHER_SUNNY: [
                    "What a beautiful sunny day on Griffin Rock! Boulder is ready to roll!",
                    "Clear skies and bright sun! Perfect day for Rescue Bots!"
                ],
                WEATHER_RAIN: [
                    "Rain on the rocks! Bulldozer treads have all the grip we need!",
                    "A little mud never stopped a bulldozer!"
                ],
                WEATHER_VOLCANO: [
                    "The mountain is grumbling! Boulder is ready for heavy rock clearing!",
                    "Volcano heat rising! Keep your hard hats on, team!"
                ],
                WEATHER_NIGHT: [
                    "Night Ops! Starry skies make for a peaceful patrol.",
                    "Headlights on! Boulder rolling through the night!"
                ],
                CATAPULT: [
                    "Rock and roll! Boulder launching to the rescue!",
                    "Bulldozer in flight! Here we go!"
                ],
                DINER: [
                    "Veggie burger with extra crunch! Delicious!",
                    "Fuel stop complete! Back on patrol!"
                ],
                CHARGER: [
                    "Energon overdrive! Boulder is charged and rock solid!",
                    "Maximum power! Feel that ground shake!"
                ],
                GROUNDBRIDGE: [
                    "Whoa! Instant transit across Griffin Rock! Incredible!",
                    "Doc Greene's inventions never cease to amaze me!"
                ],
                FERRY: [
                    "Smooth sailing! Boulder loves the ocean breeze!",
                    "Full steam ahead, Captain Shaw!"
                ],
                CRANE: [
                    "Whoa! Heavy lifting is usually my job! That was awesome!",
                    "Up, up, and dropped right into action!"
                ],
                BOUNCE: [
                    "BOING! Who knew a bulldozer could bounce so high?",
                    "Doc Greene's trampoline rocks! Literally!"
                ]
            },
            HEATWAVE: {
                DEPLOY: [
                    "Heatwave reporting for duty! Rescue Bots, roll to the rescue!",
                    "Heatwave here! Point me at the flames!"
                ],
                TO_VEHICLE: [
                    "Heatwave, transform and hose 'em down!",
                    "Fire engine mode! Rescue Bots, roll to the rescue!"
                ],
                TO_DINO: [
                    "Heatwave, Dinobot mode! Brachiosaurus stomp!",
                    "Transforming to Brachiosaurus! Let's make a splash!"
                ],
                TO_BOT: [
                    "Heatwave, transform! Back to robot mode!",
                    "Robot mode engaged! Ready for fire rescue!"
                ],
                RESCUE: [
                    "Fire out, citizens safe! That's how Rescue Bots roll!",
                    "Emergency cleared! Another job well done, team!"
                ],
                WASH: [
                    "Washed down and fired up! Ready for rescue!",
                    "Heatwave sparkling clean and rolling out!"
                ],
                STUNT: [
                    "Blazing through the sky! Yeah!",
                    "Hot wheels in the air! Stunt cleared!"
                ],
                WEATHER_SUNNY: [
                    "Clear skies and bright sunshine! Rescue Bots, roll to the rescue!",
                    "Sunshine all over the island! Heatwave ready for action!"
                ],
                WEATHER_RAIN: [
                    "Summer storm! Fire engine wipers on, team!",
                    "Rain or shine, nothing stops the Rescue Bots!"
                ],
                WEATHER_VOLCANO: [
                    "Volcano heat active! Water Cannon at the ready!",
                    "High thermal alert! We'll cool this caldera down!"
                ],
                WEATHER_NIGHT: [
                    "Night Ops engaged! Headlights bright, let's keep Griffin Rock safe!",
                    "Emergency beacons active! Patrolling the night!"
                ],
                CATAPULT: [
                    "Blast off! Heatwave rolling to the fire!",
                    "Full throttle launch! Stand clear!"
                ],
                DINER: [
                    "High-octane fuel shake! Ready to roll!",
                    "Energon burger to go! Rescue Bots, roll to the rescue!"
                ],
                CHARGER: [
                    "Engine blazing at top capacity! Rescue Bots, roll to the rescue!",
                    "Full turbo power! Nothing can stop us now!"
                ],
                GROUNDBRIDGE: [
                    "GroundBridge traversal complete! Responding anywhere in seconds!",
                    "Rapid response teleporter! That saves travel time!"
                ],
                FERRY: [
                    "Rescue Ferry on patrol! Harbor waters are all clear!",
                    "Fire engine on deck! Ready for sea rescue!"
                ],
                CRANE: [
                    "Aerial hoist complete! Bird's eye view of the harbor!",
                    "Full throttle drop! Rescue Bots, roll to the rescue!"
                ],
                BOUNCE: [
                    "Sky-high bounce! Heatwave airborne!",
                    "Super bounce engaged! Woohoo!"
                ]
            },
            CHASE: {
                DEPLOY: [
                    "Chase on patrol! Ready to protect and serve Griffin Rock!",
                    "Officer Chase reporting! All rescue protocols active!"
                ],
                TO_VEHICLE: [
                    "Chase, transform! Police cruiser in pursuit!",
                    "Sirens ready! Rescue Bots, roll to the rescue!"
                ],
                TO_DINO: [
                    "Chase, Dinobot mode! Stegosaurus armor engaged!",
                    "Transforming to Stegosaurus! Stand back, citizens!"
                ],
                TO_BOT: [
                    "Chase, transform! Robot mode, standing by!",
                    "Back on two feet! Area secure, Chief!"
                ],
                RESCUE: [
                    "Hazard secured! Citizens of Griffin Rock, you are safe now!",
                    "By the book! Emergency resolved, team!"
                ],
                WASH: [
                    "Regulations satisfied: police cruiser cleanliness at one hundred percent!",
                    "Clean, polished, and ready for patrol!"
                ],
                STUNT: [
                    "Pursuit velocity exceeded! Outstanding aerial maneuver!",
                    "High-speed aerial jump executed!"
                ],
                WEATHER_SUNNY: [
                    "Atmospheric conditions: optimal. Visibility: one hundred percent!",
                    "Daylight patrol underway. All streets clear!"
                ],
                WEATHER_RAIN: [
                    "Advisory: wet pavement ahead. Police cruiser traction control engaged!",
                    "Storm precautions in effect. Driving with caution!"
                ],
                WEATHER_VOLCANO: [
                    "Thermal warning from Volcano Ridge. Enforcing safe perimeter!",
                    "Caldera seismic activity detected. Stand by for emergency response!"
                ],
                WEATHER_NIGHT: [
                    "Night patrol protocol initiated. All beacons illuminated.",
                    "Cruiser headlights engaged. Griffin Rock is secure under our watch."
                ],
                CATAPULT: [
                    "Emergency launch authorized! High-speed deployment!",
                    "Pursuit speed achieved from takeoff!"
                ],
                DINER: [
                    "Drive-thru order complete. Energy replenishment at 100 percent!",
                    "Nutritional fuel acquired. Back on the beat!"
                ],
                CHARGER: [
                    "Maximum overdrive engaged! Speed regulations suspended for emergency!",
                    "All electrical systems operating at peak voltage!"
                ],
                GROUNDBRIDGE: [
                    "Sub-space transit logged and approved! Area reached instantly!",
                    "Instant deployment across sector boundaries!"
                ],
                FERRY: [
                    "Maritime patrol protocol active! Harbor perimeter secure!",
                    "Shipboard stability confirmed. Excellent voyage!"
                ],
                CRANE: [
                    "High-altitude crane maneuver authorized! Outstanding aerial clearance!",
                    "Aerial deployment executed by the book!"
                ],
                BOUNCE: [
                    "Vertical trajectory optimal! Approaching peak altitude!",
                    "High-velocity vertical rebound confirmed!"
                ]
            },
            BLADES: {
                DEPLOY: [
                    "Blades ready for takeoff! Let's fly to the rescue!",
                    "Blades here! Rescue winch and rotors checked!"
                ],
                TO_VEHICLE: [
                    "Blades, transform! Rotors up, taking to the skies!",
                    "Helicopter mode! Rescue Bots, fly to the rescue!"
                ],
                TO_DINO: [
                    "Blades, Dinobot mode! Soaring like a Pterosaur!",
                    "Pterosaur wings out! Swooping in for air rescue!"
                ],
                TO_BOT: [
                    "Blades, transform! Touching down in robot mode!",
                    "Back on solid ground! Robot mode ready!"
                ],
                RESCUE: [
                    "Woohoo! Air rescue complete! Everyone is safe and sound!",
                    "We did it! High-flying Rescue Bots save the day!"
                ],
                WASH: [
                    "Woohoo! That tickles! Rotor blades all shiny and clean!",
                    "Freshly washed and ready to soar!"
                ],
                STUNT: [
                    "Woohoo! Look at me soar! That's a sky stunt!",
                    "Now that was prime flight formation!"
                ],
                WEATHER_SUNNY: [
                    "Warm sunshine and clear skies! Woohoo! Perfect day for flying!",
                    "Blue skies and sunshine! Flying high over Griffin Rock!"
                ],
                WEATHER_RAIN: [
                    "Flying through the rain! It's like a free rotor wash!",
                    "A little bumpy in the clouds, but Blades can handle it!"
                ],
                WEATHER_VOLCANO: [
                    "Ooh, look at those glowing embers! Better keep our altitude!",
                    "Warm updrafts from the volcano! Flying carefully!"
                ],
                WEATHER_NIGHT: [
                    "Look at the northern lights! The sky looks magical tonight!",
                    "Night flight! Look at all the town lights down there!"
                ],
                CATAPULT: [
                    "Hold on to your rotors! BEST LAUNCH EVER!",
                    "Woohoo! Up, up, and away!"
                ],
                DINER: [
                    "Woohoo! Curly fries and an Energon smoothie! My favorite!",
                    "Can I get extra napkins? Rotor blades get messy!"
                ],
                CHARGER: [
                    "Wooooohoooo! Look at that turbo speed! Super-copter mode!",
                    "Turbos spinning at maximum velocity!"
                ],
                GROUNDBRIDGE: [
                    "Whoa! Did everything just turn inside out? THAT WAS AWESOME!",
                    "GroundBridge travel is almost as fast as flying!"
                ],
                FERRY: [
                    "Helicopter landing on the ferry helipad! Woohoo!",
                    "Look at the dolphins jumping in the bay!"
                ],
                CRANE: [
                    "Woohoo! I'm flying without even spinning my rotors! DO IT AGAIN!",
                    "Highest drop on the island! Woohoooo!"
                ],
                BOUNCE: [
                    "Wooooohoooo! Even higher than my helicopter ceiling! Best bounce ever!",
                    "Look at me soar! That's anti-gravity!"
                ]
            },
            OPTIMUS: {
                DEPLOY: [
                    "Optimus Prime deployed. Autobots, roll to the rescue!",
                    "Freedom is the right of all sentient beings. Rescue Bots, proceed!"
                ],
                DOCK: [
                    "Autobots, roll out! Super Rig command trailer combined into Apex Mega mode!",
                    "Apex Battle Rig fully engaged! Energon systems at maximum output!"
                ],
                UNDOCK: [
                    "Trailer decoupled. Returning to agile command mode.",
                    "Disengaging Super Rig. Autobots, maintain positions!"
                ],
                TO_VEHICLE: [
                    "Optimus Prime, transform! Heavy cab truck mode!",
                    "Cab engine engaged! Leading the convoy!"
                ],
                TO_DINO: [
                    "Optimus Prime, Primal T-Rex mode! ROAR!",
                    "Primal energon power! Dinobot T-Rex online!"
                ],
                TO_BOT: [
                    "Optimus Prime, robot mode! Stand together, heroes!",
                    "Back in robot mode! Ready to protect Griffin Rock!"
                ],
                RESCUE: [
                    "Crisis resolved. Excellent teamwork, Autobots!",
                    "Griffin Rock remains secure under our watchful guard."
                ],
                WASH: [
                    "Optimus Prime: maintenance complete and chassis restored.",
                    "Clean and operational. Roll out!"
                ],
                STUNT: [
                    "Even a heavy cab can achieve great heights!",
                    "Autobots know no limits!"
                ]
            },
            BUMBLEBEE: {
                DEPLOY: [
                    "Bumblebee here, ready to buzz into action!",
                    "Hey partner, let's show Griffin Rock what we can do!"
                ],
                TO_VEHICLE: [
                    "Bumblebee, transform! Speedster mode, hitting top gear!",
                    "Yellow lightning on wheels! Roll to the rescue!"
                ],
                TO_DINO: [
                    "Bumblebee, Raptor Dinobot mode! RAWR!",
                    "Velociraptor rescan engaged! Watch the talons!"
                ],
                TO_BOT: [
                    "Bumblebee, robot mode! Ready to rescue!",
                    "Back on two feet! Let's save the day!"
                ],
                RESCUE: [
                    "Woohoo! Another rescue in the books!",
                    "That's how the Autobots get it done!"
                ],
                WASH: [
                    "Clean as a whistle! Ready to race!",
                    "Yellow paint job is shining bright!"
                ],
                STUNT: [
                    "Did you see that hangtime?! Awesome!",
                    "Stunt jump cleared! That was thrilling!"
                ]
            },
            BLURR: {
                DEPLOY: [
                    "Blurr is on the track! Fastest bot in the galaxy, let's go-go-go!",
                    "Need speed?! I'm already there before you even asked!"
                ],
                TO_VEHICLE: [
                    "Blurr, transform! Cyber-speedster hyper-drive!",
                    "Zero to three hundred, blink and you'll miss me!"
                ],
                TO_DINO: [
                    "Blurr, Gallimimus Dinobot mode! Supersonic sprint!",
                    "Fastest dinosaur in the galaxy! Try and catch a Gallimimus!"
                ],
                TO_BOT: [
                    "Blurr, robot mode! What's next, what's next, what's next?!",
                    "Back in bot mode and ready for high-speed action!"
                ],
                RESCUE: [
                    "Emergency resolved at supersonic speed!",
                    "Fastest rescue in Griffin Rock history!"
                ],
                WASH: [
                    "Quick pit-stop! Wash and wax in two point two seconds flat!",
                    "Aerodynamic polish complete! Back to top speed!"
                ],
                STUNT: [
                    "Orbital trajectory achieved! Wooooosh!",
                    "Mach five jump! Try and keep up!"
                ]
            },
            SALVAGE: {
                DEPLOY: [
                    "Salvage on duty! One bot's scrap is another bot's treasure!",
                    "Ready to clear any debris and lend a heavy hand!"
                ],
                TO_VEHICLE: [
                    "Salvage, transform! Recycling truck compactor mode!",
                    "Heavy hauler rolling out! Keeping the streets clean!"
                ],
                TO_DINO: [
                    "Salvage, Ankylosaurus Dinobot mode! Heavy armor up!",
                    "Club-tail slam! Rock-solid protection!"
                ],
                TO_BOT: [
                    "Salvage, robot mode! Ready to sort and salvage!",
                    "Strong hands and a big heart! Let's help!"
                ],
                RESCUE: [
                    "All cleared and recycled safely! Happy to help!",
                    "Everything is clean, safe, and restored!"
                ],
                WASH: [
                    "A good wash gets all the harbor grime off! Feels great!",
                    "Cleaned up and ready for heavy hauling!"
                ],
                STUNT: [
                    "Heavy trucks can fly too! Whoopee!",
                    "Big air for big machinery!"
                ]
            },
            HIGHTIDE: {
                DEPLOY: [
                    "High Tide reporting for duty! Ocean command standing by!",
                    "Attention on deck! Deep-sea rescue specialist ready!"
                ],
                DOCK: [
                    "Megabot Exo-Armor engaged! Ready to take on anything!",
                    "Neural link synchronized! Cybertronian vessel combined into Megabot mode!"
                ],
                UNDOCK: [
                    "Exo-Armor disengaged. Returning to agile reconnaissance mode.",
                    "Separating from rescue vessel. Standing by for offshore patrol."
                ],
                TO_VEHICLE: [
                    "High Tide, transform! Submarine mode engaged!",
                    "Hydro-thrusters engaged! Submerging into deep water!"
                ],
                TO_DINO: [
                    "High Tide, Plesiosaur Dinobot mode! Tidal surge!",
                    "Ocean ruler awakened! Navigating the depths!"
                ],
                TO_BOT: [
                    "High Tide, robot mode! Discipline and vigilance!",
                    "On solid ground, but my heart is with the sea!"
                ],
                RESCUE: [
                    "Mission accomplished with naval precision!",
                    "The waters and shores are secure once more!"
                ],
                WASH: [
                    "Freshwater rinse complete! Salt spray cleared from hull!",
                    "Ship-shape and Bristol fashion!"
                ],
                STUNT: [
                    "Launching over the crest! Steady as she goes!",
                    "Full speed ahead and into the skies!"
                ]
            },
            QUICKSHADOW: {
                DEPLOY: [
                    "I am where you don't think I am! Quickshadow on mission!",
                    "Covert operations active. Style, stealth, and supreme speed!"
                ],
                TO_VEHICLE: [
                    "Quickshadow, transform! Luxury sports coupe mode!",
                    "Turbo overdrive engaged! You won't even see me coming!"
                ],
                TO_DINO: [
                    "Quickshadow, Dilophosaur Dinobot mode! Silent strike!",
                    "Shadow stalker unleashed! Swift, silent, and untraceable!"
                ],
                TO_BOT: [
                    "Quickshadow, robot mode! Direct, precise, and completely effective.",
                    "Back in bot mode. Let's finish this assignment with flair!"
                ],
                RESCUE: [
                    "Mission completed flawlessly. Child's play, really!",
                    "Target secured and danger neutralized. Never in doubt!"
                ],
                WASH: [
                    "A spotless polish for a pristine agent. Splendid!",
                    "Not a speck of dust on the bodywork. Perfection!"
                ],
                STUNT: [
                    "Aerodynamic excellence at high altitude!",
                    "High-flying elegance! Catch me if you can!"
                ]
            },
            STARSPEED: {
                DEPLOY: [
                    "Starspeed reporting in! Ready to tear up the dirt, waves, and stars!",
                    "From Triton's ice to Griffin Rock — Starspeed is thawed out and ready to roll!"
                ],
                TO_VEHICLE: [
                    "Starspeed, transform! Cosmic Dirt Bike mode — let's shred!",
                    "Revving up the motocross thrusters! Hold onto your handlebars!"
                ],
                TO_DINO: [
                    "Starspeed, Spinosaurus Dinobot mode! Feel the dorsal sail power!",
                    "Prehistoric cosmic predator! Spinosaurus ready to charge!"
                ],
                TO_HIDDEN_VEHICLE: [
                    "Wheels out, lift-fans engaged! Starspeed Hover Fighter Jet online!",
                    "VTOL Hover Jet mode! Taking to the skies at starlight speed!"
                ],
                TO_BOT: [
                    "Starspeed, robot mode! Fast, fearless, and unfrozen!",
                    "Back on two feet — let's save the day at light speed!"
                ],
                RESCUE: [
                    "Mission cleared in record time! That's the Starspeed way!",
                    "Crisis cooled down and cleared out! Who's next?"
                ],
                WASH: [
                    "Squeaky clean chrome and knobby tires! Feels way warmer than Triton!",
                    "Starlight shine at 100 percent!"
                ],
                STUNT: [
                    "Catching cosmic air on two wheels!",
                    "WOOHOO! Now THAT'S a motocross launch!"
                ]
            },
            RATCHET: {
                DEPLOY: [
                    "Chief Medical Officer Ratchet reporting in! Hold still and let me scan your vitals!",
                    "Ratchet on duty! If anyone on Griffin Rock needs a doctor, point me their way!"
                ],
                TO_VEHICLE: [
                    "Ratchet, transform! Emergency Ambulance mode — sirens on, clear the road!",
                    "Ambulance mode engaged! Rolling straight to Griffin Rock General Hospital!"
                ],
                TO_DINO: [
                    "Ratchet, Dinobot mode! Medic Triceratops frill shield online!",
                    "Transforming to Triceratops! Stand clear, citizens — emergency medical charge!"
                ],
                TO_BOT: [
                    "Ratchet, robot mode! Med-Scanner calibrated and ready to help!",
                    "Back on two feet — and please don't touch my diagnostic console, I needed that!"
                ],
                RESCUE: [
                    "Area stabilized and patients safe! Excellent teamwork, Rescue Bots!",
                    "Emergency resolved — and not a single scratch on my ambulance bay!"
                ],
                WASH: [
                    "Hospital-grade sterile shine! Now that's proper medical hygiene!",
                    "Squeaky clean from bumper to lightbar!"
                ],
                STUNT: [
                    "Whoa! Careful with my medical equipment — I NEEDED THAT!",
                    "Airborne ambulance maneuver! Smooth landing!"
                ]
            },
            TOREINBOTTO: {
                DEPLOY: [
                    "Toreinbotto on the express line! All aboard for Griffin Rock rescue!",
                    "Shinkansen Express systems online! Right on schedule, Rescue Bots!"
                ],
                TO_VEHICLE: [
                    "Toreinbotto, transform! Shinkansen Bullet Train locked onto the rails!",
                    "All aboard! Express Train Mode engaged — full speed on the tracks!"
                ],
                TO_DINO: [
                    "Toreinbotto, Dinobot mode! Sonic-Crest Parasaurolophus roar!",
                    "Off the rails and into action! Parasaurolophus crest resonator active!"
                ],
                TO_BOT: [
                    "Toreinbotto, transform! Robot mode, stepping off the rails!",
                    "Back on two feet! Ready for off-track rescue!"
                ],
                RESCUE: [
                    "Emergency cleared right on schedule! Express service guaranteed!",
                    "Griffin Rock is safe! Next stop: heroic victory!"
                ],
                WASH: [
                    "Gleaming white and cobalt! Fastest, cleanest train on the island!",
                    "Shinkansen polish complete — ready for high-speed rail!"
                ],
                STUNT: [
                    "Express air-time! Whoa, look at that crest!",
                    "Right on track for an awesome stunt!"
                ]
            },
            STRATOSPHERE: {
                DEPLOY: [
                    "Stratosphere ready for heavy airlift! Skies over Griffin Rock are clear!",
                    "Four turbofans spun up — let's fly!"
                ],
                TO_VEHICLE: [
                    "Stratosphere, transform! Jumbo Rescue Jet airborne!",
                    "Cleared for takeoff on runway 09!"
                ],
                TO_DINO: [
                    "Stratosphere, Dinobot mode! Sky-Condor taking flight!",
                    "Spreading wings over Griffin Rock!"
                ],
                TO_BOT: [
                    "Stratosphere, robot mode! Landing gear locked and standing tall!",
                    "Touchdown complete — ready for ground rescue!"
                ],
                RESCUE: [
                    "Mission airlift complete! Griffin Rock is safe!",
                    "Smooth skies, heroic rescue!"
                ],
                WASH: [
                    "Polished fuselage and sparkling wings!",
                    "Ready for the next high-altitude flight!"
                ],
                STUNT: [
                    "Sonic jetstream air-time!",
                    "High-flying Rescue Bots style!"
                ]
            },
            MEGATRON: {
                DEPLOY: [
                    "Megatron stands ready. Show me the biggest hazard this island has!",
                    "Truce active — now witness true Cybertronian firepower!"
                ],
                TO_VEHICLE: [
                    "Megatron, transform! Cybertronian Battle Tank rolling out!",
                    "Heavy treads engaged — nothing stands in my way!"
                ],
                TO_DINO: [
                    "Megatron, Dinobot mode! Giganotosaurus unleashed!",
                    "Bow before the apex predator of Griffin Rock!"
                ],
                TO_BOT: [
                    "Megatron, robot mode! Fusion Cannon charged and ready!",
                    "Back on two feet — let's settle this swiftly."
                ],
                RESCUE: [
                    "Hazard obliterated. Efficient as expected.",
                    "Even a conqueror appreciates clean results!"
                ],
                WASH: [
                    "Armor gleams like Cybertronian chrome!",
                    "Acceptable polish — now back to business."
                ],
                STUNT: [
                    "Behold aerial armored supremacy!",
                    "Heavy metal achieves maximum altitude!"
                ]
            },
            ROLLBACK: {
                DEPLOY: [
                    "Rollback on duty! Got a breakdown? I'll haul it out!",
                    "Safety strobes active — flatbed deck ready to roll!"
                ],
                TO_VEHICLE: [
                    "Rollback, transform! Flatbed Tow Truck rolling out!",
                    "Winch cable spooled and amber beacons flashing!"
                ],
                TO_DINO: [
                    "Rollback, Dinobot mode! Baryonyx clamping in!",
                    "Hooked claws ready to pull anything clear!"
                ],
                TO_BOT: [
                    "Rollback, robot mode! Harbor recovery reporting in!",
                    "Back on the apron and ready for the next tow!"
                ],
                RESCUE: [
                    "Towed clear and mission complete!",
                    "Another road hazard hauled safely away!"
                ],
                WASH: [
                    "Amber paint shining bright for the docks!",
                    "Zero harbor grime left on this deck!"
                ],
                STUNT: [
                    "Whoa! Flatbed catching serious air!",
                    "Smooth landing — deck didn't even scratch!"
                ]
            }
        };

        // botPhraseCounters exported in gameState.js
const _localPhraseCounters = { BOULDER: 0, HEATWAVE: 0, CHASE: 0, BLADES: 0, OPTIMUS: 0, BUMBLEBEE: 0, BLURR: 0, SALVAGE: 0, HIGHTIDE: 0, QUICKSHADOW: 0, STARSPEED: 0, RATCHET: 0, TOREINBOTTO: 0, STRATOSPHERE: 0, MEGATRON: 0, ROLLBACK: 0 };

        export function speakBotCatchphrase(botType: string, eventKey: string) {
            const botLines = BOT_CATCHPHRASES[botType] && BOT_CATCHPHRASES[botType][eventKey];
            const meta = BOT_METADATA[botType];
            if (!botLines || !meta) return;
            const idx = (botPhraseCounters[botType]++) % botLines.length;
            const line = botLines[idx];
            triggerNPCSpeech(meta.name, meta.role, line, player as unknown as Parameters<typeof triggerNPCSpeech>[3], true);
        }


        export function syncHUDToActiveBot() {
            let meta = BOT_METADATA[player.botType];
            if (player.botType === 'HIGHTIDE' && progression.highTideDocked) {
                meta = {
                    ...meta,
                    name: 'HIGH TIDE (MEGABOT)',
                    role: 'Titan Seafaring Exo-Armor',
                    vehName: 'RESCUE SHIP',
                    dinoName: 'TITAN MOSASAUR',
                    botActionLabel: 'CRANE SMASH',
                    vehActionLabel: 'HYDRO CANNON',
                    dinoActionLabel: 'LEVIATHAN CHOMP'
                };
            } else if (isBotDocked(player.botType)) {
                meta = BOT_METADATA[`${player.botType}_MEGA`] || meta;
            }
            const hiddenCfg = getBotHiddenVehicleMode(player.botType);
            const isHiddenVeh = player.mode === 'HIDDEN_VEHICLE' && Boolean(hiddenCfg);
            const isBoat = player.botType !== 'HIGHTIDE' && player.mode === 'VEHICLE' && (player.targetBoatMorph ?? 0) > 0.5;
            const isVeh = player.mode === 'VEHICLE';
            const isDino = player.mode === 'DINO';
            const modeLabel = isHiddenVeh && hiddenCfg
                ? `${hiddenCfg.name} MODE`
                : isDino
                ? `${meta.dinoName} MODE`
                : (isBoat ? `${meta.boatName || 'BOAT'} MODE` : (isVeh ? `${meta.vehName} MODE` : `BOT MODE`));

            const modeReadoutEl = document.getElementById('mode-readout');
            if (modeReadoutEl) {
                modeReadoutEl.textContent = `${meta.name} • ${modeLabel}`;
                modeReadoutEl.className = `text-xs sm:text-sm font-bold tracking-wide uppercase ${meta.colorClass}`;
            }
            const modeDotEl = document.getElementById('mode-dot');
            if (modeDotEl) modeDotEl.className = `w-2.5 h-2.5 rounded-full ${meta.dotClass}`;

            let nextTransformLabel = 'TO ROBOT';
            if (player.botType === 'TOREINBOTTO') {
                const nearRail = isNearRailwayTrack(player.pos.x, player.pos.z, 26.0);
                const nearWater = isNearWater(player.pos.x, player.pos.z, 22.0);
                if (player.mode === 'BOT') {
                    nextTransformLabel = nearRail ? `TO ${meta.vehName}` : (nearWater ? `TO ${meta.boatName}` : `TO ${meta.dinoName}`);
                } else if (player.mode === 'VEHICLE') {
                    const inDeepWater = !player.onRailwayTrack && isPointInWater(player.pos.x, player.pos.z) && !isNearWater(player.pos.x, player.pos.z, 6.0);
                    nextTransformLabel = inDeepWater ? 'RETURN TO SHORE' : `TO ${meta.dinoName}`;
                } else {
                    nextTransformLabel = 'TO ROBOT';
                }
            } else if (player.botType !== 'HIGHTIDE') {
                if (player.mode === 'BOT') {
                    nextTransformLabel = `TO ${meta.vehName}`;
                } else if (player.mode === 'VEHICLE') {
                    const inDeepWater = isPointInWater(player.pos.x, player.pos.z) && !isNearWater(player.pos.x, player.pos.z, 6.0);
                    nextTransformLabel = inDeepWater ? 'RETURN TO SHORE' : (meta.dinoName ? `TO ${meta.dinoName}` : 'TO ROBOT');
                } else {
                    nextTransformLabel = 'TO ROBOT';
                }
            } else if (player.botType === 'HIGHTIDE') {
                const inWaterNow = worldState.activeArea === 'SURFACE' && isPointInWater(player.pos.x, player.pos.z);
                const nearWater = isNearWater(player.pos.x, player.pos.z, 24.0);
                if (player.mode === 'BOT') {
                    nextTransformLabel = nearWater ? `TO ${meta.vehName}` : `TO ${meta.dinoName}`;
                } else if (player.mode === 'VEHICLE') {
                    nextTransformLabel = `TO ${meta.dinoName}`;
                } else {
                    nextTransformLabel = inWaterNow ? `TO ${meta.vehName}` : 'TO ROBOT';
                }
            } else {
                nextTransformLabel = player.mode === 'BOT'
                    ? `TO ${meta.vehName}`
                    : (player.mode === 'VEHICLE' ? (meta.dinoName ? `TO ${meta.dinoName}` : 'TO ROBOT') : 'TO ROBOT');
            }
            const transformSubEl = document.getElementById('transform-sub');
            if (transformSubEl) transformSubEl.textContent = nextTransformLabel;
            const rosterActiveLabel = document.getElementById('roster-active-bot-label');
            if (rosterActiveLabel && meta) rosterActiveLabel.textContent = meta.name;

            let actionKey = isHiddenVeh && hiddenCfg
                ? hiddenCfg.actionIcon
                : isDino
                ? meta.dinoActionIcon
                : (isBoat ? (meta.boatActionIcon || 'TWIN_DELUGE') : (isVeh ? meta.vehActionIcon : meta.botActionIcon));
            let actionLabel = isHiddenVeh && hiddenCfg
                ? hiddenCfg.actionLabel
                : isDino
                ? meta.dinoActionLabel
                : (isBoat ? (meta.boatActionLabel || 'TWIN DELUGE CANNON') : (isVeh ? meta.vehActionLabel : meta.botActionLabel));

            if (player.botType === 'SALVAGE' && isPlayerInRefuseTippingBay(17.5)) {
                actionKey = 'RECYCLE_CENTER';
                actionLabel = 'DUMP HOPPER';
            } else if (player.botType === 'SALVAGE' && isDumpsterNearPlayer(player, 8.5)) {
                actionKey = 'DUMPSTER_LIFT';
                actionLabel = 'HOPPER DUMP';
            }

            const actionIconEl = document.getElementById('action-icon');
            if (actionIconEl) {
                actionIconEl.innerHTML = SVG_ICONS[actionKey] || '';
            }
            const actionLabelEl = document.getElementById('action-label');
            if (actionLabelEl) actionLabelEl.textContent = actionLabel;

            const btnAction = document.getElementById('btn-action');
            if (btnAction) {
                const botKey = (player.botType || 'BOULDER').toLowerCase();
                btnAction.className = `tactile-btn w-20 h-20 sm:w-24 sm:h-24 rounded-3xl border-2 flex flex-col items-center justify-center text-white select-none mb-1.5 action-btn-${botKey} bg-gradient-to-b ${meta.btnActionBg || ''}`;
                const customCfg = isCustomBot(player.botType) ? getCustomBotConfig(player.botType) : undefined;
                if (customCfg) {
                    btnAction.style.backgroundImage = `linear-gradient(180deg, ${customCfg.primaryColor} 0%, #0f172a 100%)`;
                    btnAction.style.borderColor = customCfg.secondaryColor;
                } else {
                    btnAction.style.backgroundImage = '';
                    btnAction.style.borderColor = '';
                }
            }

            // Megabot / Super Rig Undock Button
            const btnUndock = document.getElementById('btn-undock');
            if (btnUndock) {
                const isMegaActive = isBotDocked(player.botType);
                if (isMegaActive) {
                    btnUndock.classList.remove('hidden');
                } else {
                    btnUndock.classList.add('hidden');
                }
            }

            // Optional Emergency Siren Toggle Button (Shown for Heatwave, Chase & Ratchet)
            const hasSiren = (player.botType === 'HEATWAVE' || player.botType === 'CHASE' || player.botType === 'RATCHET');
            const btnSiren = document.getElementById('btn-siren');
            const sirenLabel = document.getElementById('siren-label');
            if (btnSiren) {
                if (hasSiren) {
                    btnSiren.classList.remove('hidden');
                    if (player.sirenActive) {
                        btnSiren.className = "tactile-btn siren-on w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 flex flex-col items-center justify-center text-white select-none";
                        if (sirenLabel) sirenLabel.textContent = 'SIREN ON';
                    } else {
                        btnSiren.className = "tactile-btn siren-off w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 flex flex-col items-center justify-center text-white select-none";
                        if (sirenLabel) sirenLabel.textContent = 'SIREN';
                    }
                } else {
                    btnSiren.classList.add('hidden');
                }
            }

            // Hidden Special Vehicle Mode Button (automatically shown for any bot with hiddenVehicleMode configured)
            const btnHiddenVeh = document.getElementById('btn-hidden-veh');
            const hiddenVehIcon = document.getElementById('hidden-veh-icon');
            const hiddenVehLabel = document.getElementById('hidden-veh-label');
            if (btnHiddenVeh) {
                if (hiddenCfg) {
                    btnHiddenVeh.classList.remove('hidden');
                    btnHiddenVeh.classList.toggle('hidden-veh-active', isHiddenVeh);
                    if (hiddenVehIcon) hiddenVehIcon.innerHTML = SVG_ICONS[hiddenCfg.buttonIcon] || '';
                    if (hiddenVehLabel) hiddenVehLabel.textContent = hiddenCfg.buttonLabel;
                } else {
                    btnHiddenVeh.classList.add('hidden');
                    btnHiddenVeh.classList.remove('hidden-veh-active');
                }
            }

            // Helicopter, Pterosaur, Stealth Bomber & Flying Hidden Vehicle UI vs Ground Bot UI
            const btnDrill = document.getElementById('btn-drill');
            const drillIcon = document.getElementById('drill-icon');
            const drillLabel = document.getElementById('drill-label');
            if (btnDrill) {
                if (player.botType === 'BOULDER') {
                    btnDrill.classList.remove('hidden');
                    const isUg = worldState.activeArea === 'UNDERGROUND';
                    btnDrill.classList.toggle('drill-underground', isUg);
                    if (drillIcon) drillIcon.innerHTML = isUg ? SVG_ICONS.DRILL_UP : SVG_ICONS.DRILL;
                    if (drillLabel) drillLabel.textContent = isUg ? 'DRILL UP' : 'DRILL';
                } else {
                    btnDrill.classList.add('hidden');
                }
            }
            const btnDive = document.getElementById('btn-dive');
            const diveIcon = document.getElementById('dive-icon');
            if (btnDive) {
                const canDive = worldState.activeArea === 'SURFACE' &&
                    player.botType === 'HIGHTIDE' &&
                    isPointInWater(player.pos.x, player.pos.z);
                btnDive.classList.toggle('hidden', !canDive);
                if (canDive && diveIcon && !diveIcon.innerHTML) {
                    diveIcon.innerHTML = SVG_ICONS.DIVE_DOWN;
                }
            }
            updateCavernHUD();

            const isFlyingCopter = (((player.botType === 'BLADES' || player.botType === 'STRATOSPHERE') && (isVeh || isDino)) ||
                                   (player.botType === 'QUICKSHADOW' && isVeh && isBotDocked('QUICKSHADOW')) ||
                                   (isCustomBotFlyingVehicle(player.botType) && isVeh) ||
                                   (isCustomBotFlyingDino(player.botType) && isDino) ||
                                   isBotFlyingHiddenVehicle(player.botType, player.mode)) && !isBoat;
            const btnDescend = document.getElementById('btn-descend');
            const altSep = document.getElementById('altitude-sep');
            const altReadout = document.getElementById('altitude-readout');

            const jumpIconEl = document.getElementById('jump-icon');
            const jumpLabelEl = document.getElementById('jump-label');
            if (isFlyingCopter) {
                const isStratosphereGroundedJet = player.botType === 'STRATOSPHERE' && isVeh && !isBoat && (player.flightAlt || 0) <= 0.35;
                btnDescend?.classList.toggle('hidden', isStratosphereGroundedJet);
                altSep?.classList.remove('hidden');
                altReadout?.classList.remove('hidden');
                if (jumpIconEl) jumpIconEl.innerHTML = SVG_ICONS.ASCEND;
                if (jumpLabelEl) jumpLabelEl.textContent = isStratosphereGroundedJet ? 'TAKE OFF' : 'ASCEND';
            } else {
                btnDescend?.classList.add('hidden');
                altSep?.classList.add('hidden');
                altReadout?.classList.add('hidden');
                if (jumpIconEl) jumpIconEl.innerHTML = isVeh ? SVG_ICONS.SONAR : SVG_ICONS.JUMP;
                if (jumpLabelEl) jumpLabelEl.textContent = isVeh ? 'SONAR' : 'JUMP';
            }

            // Update visibility of newly discovered ally bot selector buttons
            updateBotRosterUI();

            // Highlight active bot card in Bottom-Left Roster
            document.querySelectorAll<HTMLElement>('.bot-card').forEach(btn => {
                const bType = btn.dataset.bot;
                if (bType === player.botType) {
                    btn.classList.add('active-bot');
                    btn.classList.remove('buddy-bot');
                } else if (bType === buddyBot.botType) {
                    btn.classList.remove('active-bot');
                    btn.classList.add('buddy-bot');
                } else {
                    btn.classList.remove('active-bot');
                    btn.classList.remove('buddy-bot');
                }
            });

            const buddyMeta = BOT_METADATA[buddyBot.botType];
            const buddyReadout = document.getElementById('buddy-readout');
            if (buddyReadout && buddyMeta) {
                buddyReadout.textContent = `BUDDY: ${buddyMeta.name}`;
            }
        }

        // Returns currently playable bots (4 OG Bots + Any Discovered Visiting Allies + Any Saved Garage Custom Bots)
        export function getUnlockedPlayableBots() {
            const base = ['BOULDER', 'HEATWAVE', 'CHASE', 'BLADES'];
            const allies = Array.isArray(progression.discoveredAllies) ? progression.discoveredAllies : [];
            const validAllies = ['OPTIMUS', 'BUMBLEBEE', 'BLURR', 'SALVAGE', 'HIGHTIDE', 'QUICKSHADOW', 'STARSPEED', 'RATCHET', 'TOREINBOTTO', 'STRATOSPHERE', 'MEGATRON', 'ROLLBACK'].filter(id => allies.includes(id));
            const customIds = Array.isArray(progression.customBots) ? progression.customBots.map(cb => cb.id) : [];
            return [...base, ...validAllies, ...customIds];
        }

        // Dynamically toggle visibility of bot selector buttons based on discovery & custom bots
        export function updateBotRosterUI() {
            syncCustomBotRosterCards(switchRescueBot);
            const unlocked = getUnlockedPlayableBots();
            document.querySelectorAll<HTMLElement>('.bot-card').forEach(btn => {
                const bType = btn.dataset.bot || '';
                if (unlocked.includes(bType)) {
                    btn.classList.remove('hidden');
                } else {
                    btn.classList.add('hidden');
                }
            });
        }

        export function initSavedCustomBots(targetScene?: THREE.Scene | null) {
            if (!Array.isArray(progression.customBots)) return;
            progression.customBots.forEach(cfg => {
                registerOrUpdateCustomBot(cfg, targetScene, BOT_CATCHPHRASES);
            });
            updateBotRosterUI();
        }

        export function cycleBuddyBot() {
            if (worldState.activeArea === 'RAIL_TUNNEL') {
                showToast("TUNNEL LOCK ACTIVE", "Bot switching is locked inside the Mainland Express Tunnel!");
                return;
            }
            const allBots = getUnlockedPlayableBots();
            const candidateBots = allBots.filter(b => b !== player.botType);
            if (candidateBots.length === 0) return;
            const currentIdx = candidateBots.indexOf(buddyBot.botType);
            const nextBot = candidateBots[(currentIdx + 1) % candidateBots.length];
            setBuddyBot(nextBot);
        }

        export function unlockAndSwitchBot(botType: string) {
            if (!Array.isArray(progression.discoveredAllies)) {
                progression.discoveredAllies = [];
            }
            if (!progression.discoveredAllies.includes(botType)) {
                progression.discoveredAllies.push(botType);
                saveProgression();
                updateBotRosterUI();
            }
            switchRescueBot(botType);
        }


        export function setBuddyBot(botType: string) {
            if (botType === player.botType) return;
            buddyBot.botType = botType;
            progression.buddyBotType = botType;
            saveProgression();

            // Teleport or place buddy smoothly right behind player (or safely on shore if High Tide is in water)
            const backDist = 7.5;
            const sideDist = 4.2;
            buddyBot.heading = player.heading;
            if (worldState.activeArea === 'UNDERGROUND' || worldState.activeArea === 'MOON') {
                buddyBot.pos.set(
                    player.pos.x - Math.sin(player.heading) * 6.0,
                    player.pos.y,
                    player.pos.z - Math.cos(player.heading) * 6.0
                );
                if (worldState.activeArea === 'UNDERGROUND') syncUndergroundBotRigs();
                else syncMoonBotRigs();
            } else if (player.botType === 'HIGHTIDE' && (isPointInWater(player.pos.x, player.pos.z) || player.mode === 'VEHICLE' || player.pos.y < 0.25)) {
                // If High Tide is in water, keep or place buddy safely on land
                if (!isPointInWater(buddyBot.pos.x, buddyBot.pos.z) && buddyBot.pos.y >= 0.35) {
                    // Buddy is already on dry land, hold position
                } else {
                    buddyBot.pos.set(-85, 1.2, 1420); // Harbor pier / shore promenade
                }
            } else {
                buddyBot.pos.set(
                    player.pos.x - Math.sin(player.heading) * backDist - Math.cos(player.heading) * sideDist,
                    player.pos.y,
                    player.pos.z - Math.cos(player.heading) * backDist + Math.sin(player.heading) * sideDist
                );
            }
            buddyBot.speed = player.speed;
            buddyBot.flightAlt = (botType === 'BLADES' && (player.mode === 'VEHICLE' || player.mode === 'DINO')) ? Math.max(14, player.flightAlt) : 0;
            sfx.playWaypointTap();
            const bMeta = BOT_METADATA[botType];
            showToast("RESCUE WINGMAN", `${bMeta.name} is now your Buddy Bot!`);
            triggerNPCSpeech(bMeta.name, "Wingman Partner", `I'm right behind you, ${BOT_METADATA[player.botType].name}! Ready to rescue!`, buddyBot as unknown as Parameters<typeof triggerNPCSpeech>[3], true);
            syncVisitingAutobotsVisibility();
            syncHUDToActiveBot();
        }

        export function switchRescueBot(newBotType: string) {
            if (worldState.activeArea === 'RAIL_TUNNEL') {
                showToast("TUNNEL LOCK ACTIVE", "Bot switching is locked inside the Mainland Express Tunnel!");
                return;
            }
            if (newBotType === player.botType) {
                speakBotCatchphrase(newBotType, 'DEPLOY');
                return;
            }
            const oldBotType = player.botType;
            player.botType = newBotType;
            player.onRailwayTrack = false;
            player.hasWaypoint = false;
            player.boostTimer = 0;
            waypointGroup.visible = false;
            if (newBotType !== 'HEATWAVE' && newBotType !== 'CHASE' && newBotType !== 'RATCHET') {
                player.sirenActive = false;
            }
            sfx.playBotSwitch();

            // If player switched to current buddy bot, swap old player bot to become the buddy bot!
            if (buddyBot.botType === newBotType) {
                buddyBot.botType = oldBotType;
                progression.buddyBotType = oldBotType;
                saveProgression();
            }

            // If switching away from a bot while in HIDDEN_VEHICLE to a bot that doesn't define one, fall back to VEHICLE
            if (player.mode === 'HIDDEN_VEHICLE' && !getBotHiddenVehicleMode(newBotType)) {
                player.mode = 'VEHICLE';
                player.hiddenMorph = 0;
                player.targetHiddenMorph = 0;
                player.targetMorph = 1.0;
                player.morph = 1.0;
            }

            // If switching to Blades, docked Quickshadow, flying custom bot, or a flying hidden vehicle while already in flight mode, lift into flight
            // (Stratosphere in Vehicle Jet Mode stays grounded on his wheels unless already airborne!)
            const isNewBotFlying = ((newBotType === 'BLADES' || newBotType === 'STRATOSPHERE') && (player.mode === 'VEHICLE' || player.mode === 'DINO')) ||
                                   (newBotType === 'QUICKSHADOW' && player.mode === 'VEHICLE' && isBotDocked('QUICKSHADOW')) ||
                                   (isCustomBotFlyingVehicle(newBotType) && player.mode === 'VEHICLE') ||
                                   (isCustomBotFlyingDino(newBotType) && player.mode === 'DINO') ||
                                   isBotFlyingHiddenVehicle(newBotType, player.mode);
            if (isNewBotFlying) {
                if (newBotType === 'STRATOSPHERE' && player.mode === 'VEHICLE') {
                    if ((player.flightAlt || 0) <= 0.35) {
                        player.flightAlt = 0;
                        player.grounded = true;
                    } else {
                        player.grounded = false;
                    }
                } else {
                    player.flightAlt = Math.max(player.flightAlt, 14);
                    player.grounded = false;
                }
            } else {
                player.flightAlt = 0;
            }

            // High Tide submarine and plesiosaur modes require water; if deployed on dry land, revert to Bot mode
            if (newBotType === 'HIGHTIDE' && (player.mode === 'VEHICLE' || player.mode === 'DINO') && !isNearWater(player.pos.x, player.pos.z, 22.0)) {
                player.mode = 'BOT';
                player.targetMorph = 0.0;
                player.targetDinoMorph = 0.0;
                player.morph = 0.0;
                player.dinoMorph = 0.0;
            }

            // If player is out in deep water, automatically engage Boat Mode (or Submarine for High Tide) instead of leaving a bot stranded in Bot/Dino mode
            const inDeepWater = worldState.activeArea === 'SURFACE' && isPointInWater(player.pos.x, player.pos.z) && !isNearWater(player.pos.x, player.pos.z, 6.0);
            const isAirborneFlight = isNewBotFlying && player.pos.y > 4.0;

            // Toreinbotto Train Mode is strictly track-only: switching to him while in another bot's Vehicle Mode
            // automatically transforms him back to Robot Mode (unless floating in deep water, where Boat Mode engages).
            if (newBotType === 'TOREINBOTTO' && player.mode === 'VEHICLE') {
                if (inDeepWater) {
                    player.onRailwayTrack = false;
                    player.boatMorph = 1.0;
                    player.targetBoatMorph = 1.0;
                } else {
                    player.onRailwayTrack = false;
                    player.mode = 'BOT';
                    player.targetMorph = 0.0;
                    player.targetDinoMorph = 0.0;
                    player.targetBoatMorph = 0.0;
                    player.morph = 0.0;
                    player.dinoMorph = 0.0;
                    player.boatMorph = 0.0;
                }
            }

            if (inDeepWater && !isAirborneFlight) {
                const isAmphibiousHighTide = (newBotType === 'HIGHTIDE' && (player.mode === 'VEHICLE' || player.mode === 'DINO'));
                if (!isAmphibiousHighTide) {
                    player.mode = 'VEHICLE';
                    player.targetMorph = 1.0;
                    player.morph = 1.0;
                    player.targetDinoMorph = 0.0;
                    player.dinoMorph = 0.0;
                    player.targetHiddenMorph = 0.0;
                    player.hiddenMorph = 0.0;
                    player.onRailwayTrack = false;
                    if (newBotType === 'HIGHTIDE') {
                        player.boatMorph = 0.0;
                        player.targetBoatMorph = 0.0;
                    } else {
                        player.boatMorph = 1.0;
                        player.targetBoatMorph = 1.0;
                    }
                }
            } else if (newBotType === 'HIGHTIDE' || !inDeepWater) {
                player.boatMorph = 0.0;
                player.targetBoatMorph = 0.0;
            }

            if (worldState.activeArea === 'UNDERGROUND') {
                syncUndergroundBotRigs(oldBotType, newBotType);
            } else if (worldState.activeArea === 'MOON') {
                syncMoonBotRigs();
            } else {
                // High Tide Megabot Docking Persistence:
                if (newBotType === 'HIGHTIDE') {
                    const isMega = Boolean(progression.highTideDocked);
                    if (botRigs?.['HIGHTIDE']) setHighTideRigMega(botRigs['HIGHTIDE'], isMega);
                    if (highTideWorldShip) highTideWorldShip.visible = !isMega;
                } else if (oldBotType === 'HIGHTIDE') {
                    if (highTideWorldShip) highTideWorldShip.visible = true;
                }

                // Optimus Prime Mega Docking Persistence:
                if (newBotType === 'OPTIMUS') {
                    const isMega = Boolean(progression.optimusDocked);
                    if (botRigs?.['OPTIMUS']) setOptimusRigMega(botRigs['OPTIMUS'], isMega);
                    if (optimusWorldTrailer) optimusWorldTrailer.visible = !isMega;
                } else if (oldBotType === 'OPTIMUS') {
                    if (optimusWorldTrailer) optimusWorldTrailer.visible = true;
                }
            }

            syncVisitingAutobotsVisibility();
            syncHUDToActiveBot();
            progression.playerBotType = newBotType;
            saveProgression();
            showToast("RESCUE BOTS ROSTER", `${BOT_METADATA[newBotType].name} Deployed!`);
            speakBotCatchphrase(newBotType, 'DEPLOY');
        }

        // Centralized Environment & Transform Mode Invariant Guard
        // Guarantees no scene transition, session restore, or bot switch ever leaves a bot in an illegal mode
        // (e.g., Bot Mode stranded in deep ocean water, High Tide Submarine on dry land/planets, or unclamped Toreinbotto Train off-track).
        export function enforceEnvironmentModeRules(immediate = false) {
            const area = worldState.activeArea;
            if (area === 'RAIL_TUNNEL' || area === 'UNDERWATER' || area === 'SPACE' || area === 'SOLAR_HUB' || area === 'SATURN_RING_RACE') {
                return;
            }

            const isSurface = area === 'SURFACE';
            const inDeepWater = isSurface && isPointInWater(player.pos.x, player.pos.z) && !isNearWater(player.pos.x, player.pos.z, 6.0);
            const nearAnyWater = isSurface && (isPointInWater(player.pos.x, player.pos.z) || isNearWater(player.pos.x, player.pos.z, 10.0));
            const isAirborneFlyer = (
                ((player.botType === 'BLADES' || player.botType === 'STRATOSPHERE') && (player.mode === 'VEHICLE' || player.mode === 'DINO')) ||
                (player.botType === 'QUICKSHADOW' && player.mode === 'VEHICLE' && isBotDocked('QUICKSHADOW')) ||
                (isCustomBotFlyingVehicle(player.botType) && player.mode === 'VEHICLE') ||
                (isCustomBotFlyingDino(player.botType) && player.mode === 'DINO') ||
                isBotFlyingHiddenVehicle(player.botType, player.mode)
            ) && player.pos.y > 4.0;

            let changed = false;

            // Rule 1: Any bot positioned in deep ocean water on SURFACE (unless airborne flyer or amphibious High Tide Dino)
            // must be in Boat / Submarine VEHICLE mode — never stranded in BOT or non-amphibious DINO mode!
            if (inDeepWater && !isAirborneFlyer) {
                const isHighTideWaterSafe = (player.botType === 'HIGHTIDE' && (player.mode === 'VEHICLE' || player.mode === 'DINO'));
                const isAlreadyBoat = (player.botType !== 'HIGHTIDE' && player.mode === 'VEHICLE' && (player.targetBoatMorph ?? 0) > 0.5);
                if (!isHighTideWaterSafe && !isAlreadyBoat) {
                    player.mode = 'VEHICLE';
                    player.onRailwayTrack = false;
                    player.targetMorph = 1.0;
                    player.targetDinoMorph = 0.0;
                    player.targetHiddenMorph = 0.0;
                    player.targetBoatMorph = player.botType === 'HIGHTIDE' ? 0.0 : 1.0;
                    if (immediate) {
                        player.morph = 1.0;
                        player.dinoMorph = 0.0;
                        player.hiddenMorph = 0.0;
                        player.boatMorph = player.targetBoatMorph;
                    }
                    changed = true;
                }
            }

            // Rule 2: High Tide Submarine (VEHICLE) requires water — on dry land or off-world scenes, auto-revert to BOT mode!
            if (player.botType === 'HIGHTIDE' && player.mode === 'VEHICLE' && !nearAnyWater) {
                player.mode = 'BOT';
                player.targetMorph = 0.0;
                player.targetBoatMorph = 0.0;
                player.targetDinoMorph = 0.0;
                player.targetHiddenMorph = 0.0;
                if (immediate) {
                    player.morph = 0.0;
                    player.boatMorph = 0.0;
                    player.dinoMorph = 0.0;
                    player.hiddenMorph = 0.0;
                }
                changed = true;
            }

            // Rule 3: Toreinbotto Train Mode (VEHICLE) requires railway tracks (or water for Rail-Ferry Boat Mode) —
            // off-track on dry land or in any off-world/underground scene, auto-revert to BOT mode!
            if (player.botType === 'TOREINBOTTO' && player.mode === 'VEHICLE' && !player.onRailwayTrack && !nearAnyWater) {
                player.mode = 'BOT';
                player.targetMorph = 0.0;
                player.targetBoatMorph = 0.0;
                player.targetDinoMorph = 0.0;
                player.targetHiddenMorph = 0.0;
                if (immediate) {
                    player.morph = 0.0;
                    player.boatMorph = 0.0;
                    player.dinoMorph = 0.0;
                    player.hiddenMorph = 0.0;
                }
                changed = true;
            }

            if (changed) {
                syncHUDToActiveBot();
            }
        }

        export function updateAllBotTransforms(dt: number, now: number) {
            const pExt = player as PlayerStateExt;
            const bExt = buddyBot as BuddyStateExt;

            // Enforce environment/mode safety invariants continuously
            enforceEnvironmentModeRules(false);

            // Smoothly interpolate active player vehicle & dino morphs (~0.95s duration matching the 5-step transformation sound!)
            const morphSpeed = 1.05;
            if (player.morph < player.targetMorph) {
                player.morph = Math.min(player.targetMorph, player.morph + dt * morphSpeed);
            } else if (player.morph > player.targetMorph) {
                player.morph = Math.max(player.targetMorph, player.morph - dt * morphSpeed);
            }

            if (player.boatMorph === undefined) player.boatMorph = 0;
            if (player.targetBoatMorph === undefined) player.targetBoatMorph = 0;

            // All bots in vehicle mode (except High Tide, Toreinbotto on rails, and Custom Seaplanes landing on pontoons) auto-morph to boat mode in water
            const canHaveBoat = player.botType !== 'HIGHTIDE'
                && !(player.botType === 'TOREINBOTTO' && player.onRailwayTrack)
                && !isCustomBotFlyingVehicle(player.botType)
                && player.mode === 'VEHICLE';
            const waterThresh = getWaterSurfaceY() + 0.7;
            if (canHaveBoat) {
                const inWater = isPointInWater(player.pos.x, player.pos.z) || getSurfaceHeight(player.pos.x, player.pos.z) < waterThresh;
                if (inWater && player.targetBoatMorph !== 1.0) {
                    player.targetBoatMorph = 1.0;
                    sfx.playTransform(true);
                    syncHUDToActiveBot();
                } else if (!inWater && player.targetBoatMorph !== 0.0) {
                    player.targetBoatMorph = 0.0;
                    sfx.playTransform(false);
                    syncHUDToActiveBot();
                }
            } else if (player.mode !== 'VEHICLE' || !canHaveBoat) {
                player.targetBoatMorph = 0.0;
            }

            if (player.boatMorph < player.targetBoatMorph) {
                player.boatMorph = Math.min(player.targetBoatMorph, player.boatMorph + dt * morphSpeed);
            } else if (player.boatMorph > player.targetBoatMorph) {
                player.boatMorph = Math.max(player.targetBoatMorph, player.boatMorph - dt * morphSpeed);
            }

            if (player.dinoMorph < player.targetDinoMorph) {
                player.dinoMorph = Math.min(player.targetDinoMorph, player.dinoMorph + dt * morphSpeed);
            } else if (player.dinoMorph > player.targetDinoMorph) {
                player.dinoMorph = Math.max(player.targetDinoMorph, player.dinoMorph - dt * morphSpeed);
            }

            if (player.hiddenMorph === undefined) player.hiddenMorph = 0;
            if (player.targetHiddenMorph === undefined) player.targetHiddenMorph = 0;
            if (player.hiddenMorph < player.targetHiddenMorph) {
                player.hiddenMorph = Math.min(player.targetHiddenMorph, player.hiddenMorph + dt * morphSpeed);
            } else if (player.hiddenMorph > player.targetHiddenMorph) {
                player.hiddenMorph = Math.max(player.targetHiddenMorph, player.hiddenMorph - dt * morphSpeed);
            }

            // Buddy Bot mirrors player mode & morphs (Toreinbotto stays in Bot/Dino mode as wingman so he never turns into an off-track train!)
            const isPlayerVehOrBoat = (player.mode === 'VEHICLE' || player.mode === 'HIDDEN_VEHICLE');
            if (buddyBot.botType === 'TOREINBOTTO' && isPlayerVehOrBoat) {
                bExt.mode = 'DINO';
                buddyBot.targetMorph = 0.0;
                buddyBot.targetDinoMorph = 1.0;
                buddyBot.targetHiddenMorph = 0.0;
                buddyBot.targetBoatMorph = 0.0;
            } else if (isPlayerVehOrBoat) {
                bExt.mode = 'VEHICLE';
                buddyBot.targetMorph = 1.0;
                buddyBot.targetDinoMorph = 0.0;
                buddyBot.targetHiddenMorph = (player.mode === 'HIDDEN_VEHICLE' && Boolean(getBotHiddenVehicleMode(buddyBot.botType))) ? 1.0 : 0.0;
                if (buddyBot.botType !== 'HIGHTIDE') {
                    const buddyInWater = isPointInWater(buddyBot.pos.x, buddyBot.pos.z) || getSurfaceHeight(buddyBot.pos.x, buddyBot.pos.z) < waterThresh;
                    buddyBot.targetBoatMorph = (buddyBot.targetHiddenMorph > 0.5) ? 0.0 : (buddyInWater ? 1.0 : 0.0);
                } else {
                    buddyBot.targetBoatMorph = 0.0;
                }
            } else {
                buddyBot.targetMorph = player.targetMorph;
                buddyBot.targetDinoMorph = player.targetDinoMorph;
                buddyBot.targetHiddenMorph = 0.0;
                if (buddyBot.botType !== 'HIGHTIDE' && bExt.mode === 'VEHICLE') {
                    const buddyInWater = isPointInWater(buddyBot.pos.x, buddyBot.pos.z) || getSurfaceHeight(buddyBot.pos.x, buddyBot.pos.z) < waterThresh;
                    buddyBot.targetBoatMorph = buddyInWater ? 1.0 : 0.0;
                } else {
                    buddyBot.targetBoatMorph = 0.0;
                }
            }

            if (buddyBot.morph < buddyBot.targetMorph) {
                buddyBot.morph = Math.min(buddyBot.targetMorph, buddyBot.morph + dt * morphSpeed);
            } else if (buddyBot.morph > buddyBot.targetMorph) {
                buddyBot.morph = Math.max(buddyBot.targetMorph, buddyBot.morph - dt * morphSpeed);
            }
            if (buddyBot.boatMorph === undefined) buddyBot.boatMorph = 0;
            if (buddyBot.boatMorph < buddyBot.targetBoatMorph) {
                buddyBot.boatMorph = Math.min(buddyBot.targetBoatMorph, buddyBot.boatMorph + dt * morphSpeed);
            } else if (buddyBot.boatMorph > buddyBot.targetBoatMorph) {
                buddyBot.boatMorph = Math.max(buddyBot.targetBoatMorph, buddyBot.boatMorph - dt * morphSpeed);
            }
            if (buddyBot.dinoMorph < buddyBot.targetDinoMorph) {
                buddyBot.dinoMorph = Math.min(buddyBot.targetDinoMorph, buddyBot.dinoMorph + dt * morphSpeed);
            } else if (buddyBot.dinoMorph > buddyBot.targetDinoMorph) {
                buddyBot.dinoMorph = Math.max(buddyBot.targetDinoMorph, buddyBot.dinoMorph - dt * morphSpeed);
            }
            if (buddyBot.hiddenMorph === undefined) buddyBot.hiddenMorph = 0;
            if (buddyBot.targetHiddenMorph === undefined) buddyBot.targetHiddenMorph = 0;
            if (buddyBot.hiddenMorph < buddyBot.targetHiddenMorph) {
                buddyBot.hiddenMorph = Math.min(buddyBot.targetHiddenMorph, buddyBot.hiddenMorph + dt * morphSpeed);
            } else if (buddyBot.hiddenMorph > buddyBot.targetHiddenMorph) {
                buddyBot.hiddenMorph = Math.max(buddyBot.targetHiddenMorph, buddyBot.hiddenMorph - dt * morphSpeed);
            }

            const parkingSlots: Record<string, { x: number; y: number; z: number; rotY: number; morph: number }> = HQ_PARKING_SLOTS;
            const rigs = botRigs;
            if (rigs) Object.keys(rigs).forEach(botKey => {
                const rig = rigs[botKey];
                const shouldBeMega = Boolean(
                    (botKey === player.botType && isBotDocked(botKey)) ||
                    (botKey === buddyBot.botType && isBotDocked(botKey))
                );
                if (rig.isMega !== shouldBeMega) {
                    setBotRigMega(rig, shouldBeMega);
                }
                if (botKey === player.botType) {
                    // Active Bot follows player physics position & heading
                    rig.root.visible = true;
                    rig.root.position.copy(player.pos);
                    rig.root.rotation.y = player.heading;
                    // Forward pitch tilt for Blades & flying hidden vehicles; Terrain pitch & roll slope adaptation for Ground Vehicles
                    if ((botKey === 'BLADES' && (player.mode === 'VEHICLE' || player.mode === 'DINO')) || isBotFlyingHiddenVehicle(botKey, player.mode)) {
                        rig.chassis.rotation.x = THREE.MathUtils.lerp(rig.chassis.rotation.x, (player.speed / 65) * 0.22, dt * 6);
                        rig.chassis.rotation.z = THREE.MathUtils.lerp(rig.chassis.rotation.z, pExt.roll || 0, dt * 6);
                    } else if (player.mode === 'VEHICLE' || player.mode === 'DINO' || player.mode === 'HIDDEN_VEHICLE') {
                        rig.chassis.rotation.x = -(pExt.pitch || 0);
                        rig.chassis.rotation.z = pExt.roll || 0;
                    } else {
                        rig.chassis.rotation.x = -(pExt.pitch || 0) * 0.35;
                        rig.chassis.rotation.z = (pExt.roll || 0) * 0.35;
                    }
                    applyBotRigMorph(rig, player.morph, player.dinoMorph, player.walkCycle, player.speed, player.smashTimer, now, player.scoopTimer, player.boatMorph || 0,
                        botKey === 'BOULDER' && ((player.drillEquipTimer || 0) > 0 || worldState.drillAnim?.active)
                            ? (worldState.drillAnim?.active ? 1.0 : Math.min(1.0, (player.drillEquipTimer || 0) / 0.25))
                            : 0,
                        player.hiddenMorph || 0,
                        player.airBlend || 0,
                        player.vy || 0,
                        player.landTimer || 0
                    );
                    // Articulate Toreinbotto's trailing Shinkansen cars smoothly along ANY switched track, station platform siding & passing siding!
                    if (botKey === 'TOREINBOTTO' && rig.toreinbottoTrainCars && rig.toreinbottoTrainCars.length > 0) {
                        const onSurfaceRail = worldState.activeArea === 'SURFACE' && player.mode === 'VEHICLE' && Boolean(player.onRailwayTrack);
                        const curTrackId: RailTrackId = (player.trackId as RailTrackId) || 'MAIN_LOOP';
                        const curTrack = RAIL_TRACKS[curTrackId] || RAIL_TRACKS.MAIN_LOOP;
                        const dir = (player.trackDir ?? 1) >= 0 ? 1 : -1;
                        const passOff = curTrackId === 'MAIN_LOOP' ? (player.railPassingOffset || 0) : 0;
                        const sidBlend = player.stationSidingBlend || 0;
                        const cosH = Math.cos(player.heading);
                        const sinH = Math.sin(player.heading);
                        const chPitch = rig.chassis.rotation.x || 0;
                        const cosP = Math.cos(-chPitch);
                        const sinP = Math.sin(-chPitch);
                        for (let ci = 0; ci < rig.toreinbottoTrainCars.length; ci++) {
                            const tc = rig.toreinbottoTrainCars[ci];
                            if (onSurfaceRail && curTrack.totalDist > 0) {
                                const rawDist = (player.trackDist ?? 0) - dir * tc.offset;
                                const cDist = curTrack.closed
                                    ? ((rawDist % curTrack.totalDist) + curTrack.totalDist) % curTrack.totalDist
                                    : Math.max(0, Math.min(curTrack.totalDist, rawDist));
                                const pose = getTrackPoseOnTrack(curTrackId, cDist, dir);
                                const cSiding = getStationSidingWorldOffset(curTrackId, cDist, pose.heading, dir, sidBlend);
                                const cRightX = Math.cos(pose.heading);
                                const cRightZ = -Math.sin(pose.heading);
                                const wx = pose.x + cRightX * passOff + cSiding.dx;
                                const wz = pose.z + cRightZ * passOff + cSiding.dz;
                                const wy = passOff > 0.1 ? Math.max(pose.y, getSurfaceHeight(wx, wz) + 0.22) : pose.y;
                                const dx = wx - player.pos.x;
                                const dy = wy - player.pos.y;
                                const dz = wz - player.pos.z;
                                // Transform world offset into rig.root space (undo yaw), then into rig.chassis space (undo pitch)
                                const lx = dx * cosH - dz * sinH;
                                const lzRoot = dx * sinH + dz * cosH;
                                const ly = dy * cosP - lzRoot * sinP;
                                const lz = dy * sinP + lzRoot * cosP;
                                tc.group.position.set(lx, ly, lz);
                                tc.group.rotation.order = 'YXZ';
                                tc.group.rotation.set(-pose.pitch - chPitch, (pose.heading + cSiding.turnoutYaw) - player.heading, 0);
                            } else {
                                tc.group.position.set(0, 0, -tc.offset);
                                tc.group.rotation.set(0, 0, 0);
                            }
                        }
                    }
                    if (botKey === 'BOULDER' && worldState.drillAnim?.active) {
                        const dAnim = worldState.drillAnim;
                        if (dAnim.timer / dAnim.duration < 0.58) {
                            const vib = Math.sin(now * 0.08) * 0.04;
                            const isVehMode = player.mode === 'VEHICLE' || player.morph > 0.5;
                            rig.chassis.rotation.x = dAnim.direction === 'DOWN'
                                ? (isVehMode ? 0.88 : 0.36) + vib
                                : (isVehMode ? -0.82 : -0.22) + vib;
                        }
                    }
                } else if (botKey === buddyBot.botType) {
                    // Buddy Bot follows wingman physics position & heading
                    rig.root.visible = true;
                    rig.root.position.copy(buddyBot.pos);
                    rig.root.rotation.y = buddyBot.heading;
                    if (botKey === 'BLADES' && (player.mode === 'VEHICLE' || player.mode === 'DINO')) {
                        rig.chassis.rotation.x = THREE.MathUtils.lerp(rig.chassis.rotation.x, (buddyBot.speed / 65) * 0.28, dt * 6);
                        rig.chassis.rotation.z = THREE.MathUtils.lerp(rig.chassis.rotation.z, 0, dt * 6);
                    } else if (player.mode === 'VEHICLE' || player.mode === 'DINO') {
                        rig.chassis.rotation.x = -(bExt.pitch || 0);
                        rig.chassis.rotation.z = bExt.roll || 0;
                    } else {
                        rig.chassis.rotation.x = -(bExt.pitch || 0) * 0.35;
                        rig.chassis.rotation.z = (bExt.roll || 0) * 0.35;
                    }
                    applyBotRigMorph(rig, buddyBot.morph, buddyBot.dinoMorph, buddyBot.walkCycle, buddyBot.speed, buddyBot.smashTimer, now, buddyBot.scoopTimer, buddyBot.boatMorph || 0, 0, buddyBot.hiddenMorph || 0);
                } else if (worldState.activeArea === 'UNDERGROUND') {
                    rig.root.visible = false;
                } else {
                    // Inactive Bots stay parked in standby at Rescue Bots Headquarters or hidden if secret ally!
                    const slot = parkingSlots[botKey];
                    if (slot) {
                        // Performance optimization: Cull inactive parked bot rigs when beyond 140m of camera
                        const camDist = Math.hypot(camera.position.x - slot.x, camera.position.z - slot.z);
                        if (camDist > 140) {
                            rig.root.visible = false;
                        } else {
                            rig.root.visible = true;
                            rig.root.position.set(slot.x, slot.y, slot.z);
                            rig.root.rotation.y = slot.rotY;
                            rig.chassis.rotation.x = 0;
                            rig.chassis.rotation.z = 0;
                            applyBotRigMorph(rig, slot.morph, 0, 0, 0, 0, now);
                        }
                    } else {
                        rig.root.visible = false;
                        rig.root.position.set(0, -999, 0);
                    }
                }
            });

            // Sync World NPC visibility with active player character (hide in world while actively controlled)
            if (typeof visitingAutobots !== 'undefined') {
                for (let a = 0; a < visitingAutobots.length; a++) {
                    const ally = visitingAutobots[a];
                    if (ally.root) {
                        ally.root.visible = (player.botType !== ally.id && buddyBot.botType !== ally.id);
                    }
                }
            }
        }


        export function setPlayerMode(nextMode: string) {
            if (worldState.activeArea === 'RAIL_TUNNEL') {
                showToast("TUNNEL LOCK ACTIVE", "Transforming is locked inside the Mainland Express Tunnel!");
                sfx.playSpeechPop();
                return;
            }
            if (nextMode === 'HIDDEN_VEHICLE') {
                const hiddenCfg = getBotHiddenVehicleMode(player.botType);
                if (!hiddenCfg) return;
                player.onRailwayTrack = false;
                player.mode = 'HIDDEN_VEHICLE';
                player.targetMorph = 1.0;
                player.targetBoatMorph = 0.0;
                player.targetDinoMorph = 0.0;
                player.targetHiddenMorph = 1.0;
                sfx.playTransform(true);
                if (hiddenCfg.canFly) {
                    player.flightAlt = Math.max(player.flightAlt, hiddenCfg.defaultFlightAlt ?? 16);
                    player.grounded = false;
                    sfx.playFlightAscend();
                } else {
                    player.flightAlt = 0;
                }
                showToast(
                    hiddenCfg.toastTitle || `${hiddenCfg.name} MODE!`,
                    hiddenCfg.toastSubtitle || `${BOT_METADATA[player.botType].name} transformed into ${hiddenCfg.name}!`
                );
                speakBotCatchphrase(player.botType, 'TO_HIDDEN_VEHICLE');
                syncHUDToActiveBot();
                progression.playerMode = player.mode;
                saveProgression();
                return;
            }
            if (nextMode === 'VEHICLE') {
                if (player.botType === 'HIGHTIDE' && !isNearWater(player.pos.x, player.pos.z, 22.0)) {
                    showToast("WATER REQUIRED TO SUBMERGE", "High Tide's submarine mode requires water! Head to the harbor or shoreline!");
                    sfx.playSpeechPop();
                    return;
                }
                if (player.botType === 'TOREINBOTTO') {
                    const nearRail = isNearRailwayTrack(player.pos.x, player.pos.z, 26.0);
                    const nearWat = isNearWater(player.pos.x, player.pos.z, 22.0);
                    if (nearRail) {
                        const nearest = findNearestRailwayPoint(player.pos.x, player.pos.z);
                        const dotDir = Math.sin(player.heading) * Math.sin(nearest.heading) + Math.cos(player.heading) * Math.cos(nearest.heading);
                        player.trackId = nearest.trackId;
                        player.trackDir = dotDir >= 0 ? 1 : -1;
                        player.trackDist = nearest.distOnTrack;
                        player.onRailwayTrack = true;
                        player.railPassingOffset = 0;
                        player.hasWaypoint = false;
                        waypointGroup.visible = false;
                        const pose = getTrackPoseOnTrack(nearest.trackId, player.trackDist, player.trackDir);
                        player.pos.set(pose.x, pose.y, pose.z);
                        player.heading = pose.heading;
                        player.mode = 'VEHICLE';
                        player.targetMorph = 1.0;
                        player.targetBoatMorph = 0.0;
                        player.targetDinoMorph = 0.0;
                        player.targetHiddenMorph = 0.0;
                        player.flightAlt = 0;
                        sfx.playTransform(true);
                        sfx.playTrainWhistle();
                        showToast("ALL ABOARD! • SHINKANSEN RAIL MODE", "Toreinbotto is locked onto the Griffin Rock Railway tracks!");
                        speakBotCatchphrase('TOREINBOTTO', 'TO_VEHICLE');
                        syncHUDToActiveBot();
                        progression.playerMode = player.mode;
                        saveProgression();
                        return;
                    } else if (nearWat) {
                        player.onRailwayTrack = false;
                        player.mode = 'VEHICLE';
                        player.targetMorph = 1.0;
                        player.targetBoatMorph = 1.0;
                        player.targetDinoMorph = 0.0;
                        player.targetHiddenMorph = 0.0;
                        player.flightAlt = 0;
                        sfx.playTransform(true);
                        showToast("RAIL-FERRY CATAMARAN!", "Toreinbotto transformed into Express Rail-Ferry Boat Mode!");
                        speakBotCatchphrase('TOREINBOTTO', 'TO_VEHICLE');
                        syncHUDToActiveBot();
                        progression.playerMode = player.mode;
                        saveProgression();
                        return;
                    } else {
                        showToast("RAILWAY TRACKS REQUIRED", "Head to Griffin Rock's train tracks or Central Station to enter Train Mode!");
                        sfx.playSpeechPop();
                        return;
                    }
                }
                const inWater = isPointInWater(player.pos.x, player.pos.z) || getSurfaceHeight(player.pos.x, player.pos.z) < getWaterSurfaceY() + 0.7;
                player.onRailwayTrack = false;
                player.mode = 'VEHICLE';
                player.targetMorph = 1.0;
                player.targetBoatMorph = (player.botType !== 'HIGHTIDE' && !isCustomBotFlyingVehicle(player.botType) && inWater) ? 1.0 : 0.0;
                player.targetDinoMorph = 0.0;
                player.targetHiddenMorph = 0.0;
                sfx.playTransform(true);
                if (player.botType === 'STRATOSPHERE') {
                    // Stratosphere transforms onto his tricycle landing gear on the ground (taxi, then take off!)
                    player.flightAlt = 0;
                    player.grounded = true;
                } else if (player.botType === 'BLADES' || (player.botType === 'QUICKSHADOW' && isBotDocked('QUICKSHADOW')) || isCustomBotFlyingVehicle(player.botType)) {
                    player.flightAlt = Math.max(player.flightAlt, 16);
                    player.grounded = false;
                } else {
                    player.flightAlt = 0;
                }
                speakBotCatchphrase(player.botType, 'TO_VEHICLE');
                if (player.botType === 'STRATOSPHERE' && !inWater) {
                    showToast("JUMBO RESCUE JET READY!", "Taxi on the ground, build speed or tap TAKE OFF to fly, and LOWER to land!");
                } else if (player.botType !== 'HIGHTIDE' && inWater) {
                    const bName = BOT_METADATA[player.botType]?.boatName || 'BOAT';
                    showToast(`${bName} MODE!`, `${BOT_METADATA[player.botType].name} transformed into ${bName}!`);
                }
            } else if (nextMode === 'DINO') {
                // High Tide's Plesiosaur / Titan Mosasaur Dino Mode is fully amphibious (works on land AND water!).
                // Other bots in deep open water must steer back to shore before leaving Boat Mode.
                if (player.botType !== 'HIGHTIDE' && !player.onRailwayTrack && isPointInWater(player.pos.x, player.pos.z) && !isNearWater(player.pos.x, player.pos.z, 6.0)) {
                    showToast("RETURN TO SHORE", `${BOT_METADATA[player.botType].name} must steer to the beach or harbor dock before transforming out of Boat Mode!`);
                    sfx.playSpeechPop();
                    return;
                }
                player.onRailwayTrack = false;
                player.mode = 'DINO';
                player.targetMorph = 0.0;
                player.targetBoatMorph = 0.0;
                player.targetDinoMorph = 1.0;
                player.targetHiddenMorph = 0.0;
                sfx.playTransform(true);
                sfx.playDinoRoar(player.botType);
                if (player.botType === 'BLADES' || player.botType === 'STRATOSPHERE' || isCustomBotFlyingDino(player.botType)) {
                    player.flightAlt = Math.max(player.flightAlt, 18);
                    player.grounded = false;
                } else {
                    player.flightAlt = 0;
                }
                if (player.botType === 'HIGHTIDE') {
                    const isMega = Boolean(progression.highTideDocked);
                    showToast("AMPHIBIOUS DINO MODE", `High Tide transformed into ${isMega ? 'Titan Mosasaur' : 'Amphibious Plesiosaur'}!`);
                }
                const meta = BOT_METADATA[player.botType];
                showToast("DINOBOT MODE!", `${meta.name} • ${meta.dinoName}!`);
                speakBotCatchphrase(player.botType, 'TO_DINO');
            } else {
                const inSurfaceWater = worldState.activeArea === 'SURFACE' && !player.onRailwayTrack && isPointInWater(player.pos.x, player.pos.z);
                if (inSurfaceWater) {
                    showToast("RETURN TO SHORE", `${BOT_METADATA[player.botType].name} must steer onto dry land before transforming into Robot Mode!`);
                    sfx.playSpeechPop();
                    return;
                }
                player.onRailwayTrack = false;
                player.mode = 'BOT';
                player.targetMorph = 0.0;
                player.targetBoatMorph = 0.0;
                player.targetDinoMorph = 0.0;
                player.targetHiddenMorph = 0.0;
                player.flightAlt = 0;
                sfx.playTransform(false);
                speakBotCatchphrase(player.botType, 'TO_BOT');
            }
            syncHUDToActiveBot();
            progression.playerMode = player.mode;
            saveProgression();
        }

        export function toggleHiddenVehicleMode() {
            if (worldState.activeArea === 'RAIL_TUNNEL') return;
            const hiddenCfg = getBotHiddenVehicleMode(player.botType);
            if (!hiddenCfg) return;
            if (player.mode === 'HIDDEN_VEHICLE') {
                setPlayerMode('VEHICLE');
            } else {
                setPlayerMode('HIDDEN_VEHICLE');
            }
        }

        export function dockHighTideMegabot() {
            if (player.botType !== 'HIGHTIDE' || progression.highTideDocked) return;
            progression.highTideDocked = true;
            saveProgression();

            sfx.playTransform(true);
            if (typeof sfx.playRankUp === 'function') sfx.playRankUp();
            spawnBurstParticles(player.pos.x, player.pos.y + 4.0, player.pos.z, 0x06b6d4, 32, 2.2);
            spawnBurstParticles(player.pos.x, player.pos.y + 2.0, player.pos.z, 0xfacc15, 24, 1.8);

            if (highTideWorldShip) {
                highTideWorldShip.visible = false;
            }

            const rig = botRigs?.['HIGHTIDE'];
            if (rig) {
                setHighTideRigMega(rig, true);
            }

            showToast("⚓ MEGABOT EXO-ARMOR ENGAGED!", "High Tide combined with Oceanic Rescue Vessel!");
            speakBotCatchphrase('HIGHTIDE', 'DOCK');
            syncHUDToActiveBot();
        }

        export function undockHighTideMegabot() {
            if (player.botType !== 'HIGHTIDE' || !progression.highTideDocked) return;
            progression.highTideDocked = false;
            saveProgression();

            sfx.playTransform(false);
            spawnBurstParticles(player.pos.x, player.pos.y + 2.5, player.pos.z, 0x38bdf8, 22, 1.6);

            if (highTideWorldShip) {
                // Return ship to harbor bay mooring or nearby in water
                if (isNearWater(player.pos.x, player.pos.z, 30.0)) {
                    const shipAngle = player.heading + Math.PI * 0.5;
                    highTideWorldShip.position.set(
                        player.pos.x + Math.sin(shipAngle) * 16.0,
                        -0.45,
                        player.pos.z + Math.cos(shipAngle) * 16.0
                    );
                    highTideWorldShip.rotation.y = player.heading;
                } else {
                    highTideWorldShip.position.set(-95, -0.45, 1480);
                    highTideWorldShip.rotation.y = 0.35;
                }
                highTideWorldShip.visible = true;
            }

            const rig = botRigs?.['HIGHTIDE'];
            if (rig) {
                setHighTideRigMega(rig, false);
            }

            showToast("⚓ MEGABOT EXO-ARMOR DISENGAGED", "High Tide returned to Reconnaissance Mode.");
            speakBotCatchphrase('HIGHTIDE', 'UNDOCK');
            syncHUDToActiveBot();
        }

        export function dockOptimusMegabot() {
            if (player.botType !== 'OPTIMUS' || progression.optimusDocked) return;
            progression.optimusDocked = true;
            saveProgression();

            sfx.playTransform(true);
            if (typeof sfx.playRankUp === 'function') sfx.playRankUp();
            spawnBurstParticles(player.pos.x, player.pos.y + 4.0, player.pos.z, 0xdc2626, 32, 2.2);
            spawnBurstParticles(player.pos.x, player.pos.y + 2.0, player.pos.z, 0x06b6d4, 28, 2.0);

            if (optimusWorldTrailer) {
                optimusWorldTrailer.visible = false;
            }

            const rig = botRigs?.['OPTIMUS'];
            if (rig) {
                setOptimusRigMega(rig, true);
            }

            showToast("🚚 APEX MEGABOT ENGAGED!", "Optimus Prime docked with Heavy Command Trailer!");
            speakBotCatchphrase('OPTIMUS', 'DOCK');
            syncHUDToActiveBot();
        }

        export function undockOptimusMegabot() {
            if (player.botType !== 'OPTIMUS' || !progression.optimusDocked) return;
            progression.optimusDocked = false;
            saveProgression();

            sfx.playTransform(false);
            spawnBurstParticles(player.pos.x, player.pos.y + 2.5, player.pos.z, 0xdc2626, 22, 1.6);

            if (optimusWorldTrailer) {
                const hqDist = Math.hypot(player.pos.x - (-22), player.pos.z - (-38));
                if (hqDist < 35.0) {
                    const trailerGroundY = getSurfaceHeight(-22, -38);
                    optimusWorldTrailer.position.set(-22, trailerGroundY, -38);
                    optimusWorldTrailer.rotation.y = 0;
                } else {
                    const trailerAngle = player.heading + Math.PI;
                    const tx = player.pos.x + Math.sin(trailerAngle) * 14.0;
                    const tz = player.pos.z + Math.cos(trailerAngle) * 14.0;
                    const trailerGroundY = getSurfaceHeight(tx, tz);
                    optimusWorldTrailer.position.set(tx, trailerGroundY, tz);
                    optimusWorldTrailer.rotation.y = player.heading;
                }
                optimusWorldTrailer.visible = true;
            }

            const rig = botRigs?.['OPTIMUS'];
            if (rig) {
                setOptimusRigMega(rig, false);
            }

            showToast("🚚 MEGABOT DISENGAGED", "Optimus Prime decoupled from Command Trailer.");
            speakBotCatchphrase('OPTIMUS', 'UNDOCK');
            syncHUDToActiveBot();
        }

        export function dockBotMegabot(botType = player.botType) {
            if (botType === 'HIGHTIDE') {
                dockHighTideMegabot();
                return;
            }
            if (botType === 'OPTIMUS') {
                dockOptimusMegabot();
                return;
            }
            if (isBotDocked(botType)) return;
            setBotDocked(botType, true);
            saveProgression();

            sfx.playTransform(true);
            if (typeof sfx.playRankUp === 'function') sfx.playRankUp();
            spawnBurstParticles(player.pos.x, player.pos.y + 3.0, player.pos.z, 0x38bdf8, 30, 2.0);

            const worldMesh = WORLD_MEGA_ATTACHMENTS && WORLD_MEGA_ATTACHMENTS[botType];
            if (worldMesh) {
                worldMesh.visible = false;
            }

            const rig = botRigs ? botRigs[botType] : null;
            if (rig) {
                setBotRigMega(rig, true);
            }

            if (botType === 'QUICKSHADOW' && player.mode === 'VEHICLE') {
                player.flightAlt = Math.max(player.flightAlt, 16);
                player.grounded = false;
            }

            const meta = BOT_METADATA[`${botType}_MEGA`] || BOT_METADATA[botType];
            showToast(`⭐ ${meta.name} ENGAGED!`, `${meta.name} equipped ${meta.vehName} mega module!`);
            speakBotCatchphrase(botType, 'DEPLOY');
            syncHUDToActiveBot();
        }

        export function undockBotMegabot(botType = player.botType) {
            if (botType === 'HIGHTIDE') {
                undockHighTideMegabot();
                return;
            }
            if (botType === 'OPTIMUS') {
                undockOptimusMegabot();
                return;
            }
            if (!isBotDocked(botType)) return;
            setBotDocked(botType, false);
            if (botType === 'QUICKSHADOW') {
                player.flightAlt = 0;
            }
            saveProgression();

            sfx.playTransform(false);
            spawnBurstParticles(player.pos.x, player.pos.y + 2.0, player.pos.z, 0x94a3b8, 20, 1.5);

            const worldMesh = WORLD_MEGA_ATTACHMENTS && WORLD_MEGA_ATTACHMENTS[botType];
            const megaLocs = WORLD_MEGA_LOCATIONS as Record<string, { x: number; z: number; rotY?: number }>;
            const defaultLoc = megaLocs && megaLocs[botType];
            if (worldMesh) {
                if (defaultLoc && Math.hypot(player.pos.x - defaultLoc.x, player.pos.z - defaultLoc.z) < 35.0) {
                    const gy = getSurfaceHeight(defaultLoc.x, defaultLoc.z);
                    worldMesh.position.set(defaultLoc.x, gy, defaultLoc.z);
                    worldMesh.rotation.y = defaultLoc.rotY || 0;
                } else {
                    const trailerAngle = player.heading + Math.PI;
                    const tx = player.pos.x + Math.sin(trailerAngle) * 12.0;
                    const tz = player.pos.z + Math.cos(trailerAngle) * 12.0;
                    const gy = getSurfaceHeight(tx, tz);
                    worldMesh.position.set(tx, gy, tz);
                    worldMesh.rotation.y = player.heading;
                }
                worldMesh.visible = true;
            }

            const rig = botRigs ? botRigs[botType] : null;
            if (rig) {
                setBotRigMega(rig, false);
            }

            const meta = BOT_METADATA[botType];
            showToast(`⭐ MEGABOT DISENGAGED`, `${meta.name} returned to standard form.`);
            syncHUDToActiveBot();
        }

        export function dockActiveBotMegabot() {
            dockBotMegabot(player.botType);
        }

        export function undockActiveBotMegabot() {
            undockBotMegabot(player.botType);
        }

        // Transform Cycle (Robot -> Vehicle -> Dinobot -> Robot)
        export function triggerTransform() {
            if (worldState.activeArea === 'RAIL_TUNNEL') {
                showToast("TUNNEL LOCK ACTIVE", "Transforming is locked inside the Mainland Express Tunnel!");
                sfx.playSpeechPop();
                return;
            }
            const hasDino = BOT_METADATA[player.botType] && BOT_METADATA[player.botType].dinoName;
            if (player.botType === 'TOREINBOTTO') {
                const nearRail = isNearRailwayTrack(player.pos.x, player.pos.z, 26.0);
                const nearWater = isNearWater(player.pos.x, player.pos.z, 22.0);
                if (player.mode === 'BOT') {
                    if (nearRail || nearWater) {
                        setPlayerMode('VEHICLE');
                    } else {
                        setPlayerMode('DINO');
                    }
                } else if (player.mode === 'VEHICLE') {
                    setPlayerMode('DINO');
                } else {
                    setPlayerMode('BOT');
                }
                return;
            }
            if (player.botType === 'HEATWAVE') {
                if (player.mode === 'BOT') {
                    setPlayerMode('VEHICLE');
                } else if (player.mode === 'VEHICLE') {
                    setPlayerMode('DINO');
                } else {
                    setPlayerMode('BOT');
                }
                return;
            }
            if (player.botType === 'HIGHTIDE') {
                const inWaterNow = worldState.activeArea === 'SURFACE' && isPointInWater(player.pos.x, player.pos.z);
                const nearWater = isNearWater(player.pos.x, player.pos.z, 24.0);
                if (player.mode === 'BOT') {
                    if (nearWater) {
                        setPlayerMode('VEHICLE');
                    } else {
                        // High Tide's Dino Mode is fully amphibious and can roam seamlessly on land or ocean water!
                        setPlayerMode('DINO');
                    }
                } else if (player.mode === 'VEHICLE') {
                    setPlayerMode('DINO');
                } else {
                    // In water, cycle directly back to Submarine Mode instead of Robot Mode!
                    setPlayerMode(inWaterNow ? 'VEHICLE' : 'BOT');
                }
                return;
            }
            if (player.mode === 'BOT') {
                setPlayerMode('VEHICLE');
            } else if (player.mode === 'VEHICLE') {
                if (hasDino) {
                    setPlayerMode('DINO');
                } else {
                    setPlayerMode('BOT');
                }
            } else {
                setPlayerMode('BOT');
            }
        }

        export function checkHitMorBotWithSpecialAbility(attackRadius = 48.0, attackName = "") {
            if (worldState.activeArea === 'UNDERGROUND') return false;
            if (typeof morbotBattle === 'undefined' || !morbotBattle || (morbotBattle.state !== 'PURSUIT' && morbotBattle.state !== 'ROBOT')) {
                return false;
            }
            if (morbotBattle.hp <= 0 || morbotBattle.invulnerableTimer > 0) {
                return false;
            }
            const dx = morbotBattle.pos.x - player.pos.x;
            const dz = morbotBattle.pos.z - player.pos.z;
            const dist = Math.hypot(dx, dz);

            // Forward direction check
            const toMorBotAng = Math.atan2(dx, dz);
            let angleDiff = Math.abs(toMorBotAng - player.heading);
            while (angleDiff > Math.PI) angleDiff = Math.abs(angleDiff - Math.PI * 2);

            // Target cone: within forward hemisphere (< 1.5 rad) up to attackRadius, or point-blank melee (< 8m):
            const inForwardCone = angleDiff < 1.5 && dist <= attackRadius;
            const inCloseBlast = dist <= 8.0;

            if (inForwardCone || inCloseBlast) {
                morbotBattle.damageMorBot(1, attackName);
                spawnBurstParticles(morbotBattle.pos.x, morbotBattle.pos.y + 2.0, morbotBattle.pos.z, 0x38bdf8, 22, 1.8);
                spawnEnergonLightningParticles(morbotBattle.pos.x, morbotBattle.pos.y + 2.2, morbotBattle.pos.z, 18);
                return true;
            }
            return false;
        }

        // Bot-Specific Special Action (Adapts across Bot, Vehicle, and Dinobot Modes!)
        export function triggerPrimaryAction() {
            if (worldState.activeArea === 'RAIL_TUNNEL') {
                triggerRailTunnelBoost();
                return;
            }
            const isUnderground = worldState.activeArea === 'UNDERGROUND';
            if (isUnderground) {
                triggerNearbyDinoReaction(player.pos.x, player.pos.z);
            } else {
                // Check MorBot hit with active bot's special ability
                const currentBotMeta = BOT_METADATA[player.botType] as (BotMetaEntry & { powerName?: string }) | undefined;
                const botAttackName = currentBotMeta ? `${currentBotMeta.name} ${currentBotMeta.powerName || "SPECIAL POWER"}` : "HEROIC SPECIAL POWER";
                checkHitMorBotWithSpecialAbility(48.0, botAttackName);
            }

            if (player.botType === 'HEATWAVE') {
                // Aimed High-Pressure Water Cannon Arc (from Ladder Turret or Brachiosaur Snout!)
                player.waterTimer = 1.65;
                if (player.mode === 'DINO') {
                    player.smashTimer = 0.45;
                    sfx.playDinoRoar('HEATWAVE');
                }
                sfx.playWaterSpray();
                checkHitMorBotWithSpecialAbility(34.0, "WATER CANNON");

                const aimX = player.pos.x + Math.sin(player.heading) * 14;
                const aimZ = player.pos.z + Math.cos(player.heading) * 14;
                checkWaterCannonFoliage(player.pos.x, player.pos.z, player.heading, aimX, aimZ, 0.15);
                return;
            }

            if (player.botType === 'CHASE') {
                const isBoat = player.mode === 'VEHICLE' && ((player.targetBoatMorph ?? 0) > 0.5 || (player.boatMorph ?? 0) > 0.4);
                if (isBoat) {
                    player.sonarTimer = 1.6;
                    sfx.playSirenPulse();
                    checkHitMorBotWithSpecialAbility(38.0, "DEPTH SONAR PULSE");
                    beacons.forEach(beacon => {
                        beacon.nodes.forEach(n => {
                            if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 26.0) {
                                clearHazardNode(beacon, n, 'WATER');
                            }
                        });
                    });
                    spawnBurstParticles(player.pos.x, -0.2, player.pos.z, 0x06b6d4, 24, 2.2);
                    spawnBurstParticles(player.pos.x, -0.2, player.pos.z, 0x38bdf8, 18, 1.8);
                    showToast("DEPTH SONAR PULSE!", "Coast Guard Interceptor emitted a high-frequency ocean sonar scan!");
                    return;
                }

                // Police Energy Net & Tow Winch / Stegosaurus Tail Spike EMP Shockwave!
                player.sonarTimer = 1.45;
                player.netTimer = 1.35;
                checkHitMorBotWithSpecialAbility(30.0, "STINGER EMP");

                // Target the closest uncleared hazard node within 26m, or deploy 12m in front of Chase!
                let targetNode: { x: number; y: number; z: number } | null = null;
                let bestDist = 26.0;
                beacons.forEach(beacon => {
                    beacon.nodes.forEach(n => {
                        if (!n.cleared) {
                            const d = Math.hypot(player.pos.x - n.x, player.pos.z - n.z);
                            if (d < bestDist) {
                                bestDist = d;
                                targetNode = n;
                            }
                        }
                    });
                });

                const foundTarget = targetNode as { x: number; y: number; z: number } | null;
                if (foundTarget) {
                    player.netTarget.set(foundTarget.x, foundTarget.y + 0.5, foundTarget.z);
                } else {
                    const tx = player.pos.x + Math.sin(player.heading) * 12.0;
                    const tz = player.pos.z + Math.cos(player.heading) * 12.0;
                    player.netTarget.set(tx, Math.max(0, getTerrainHeight(tx, tz)) + 0.5, tz);
                }

                if (player.mode === 'DINO') {
                    player.smashTimer = 0.45;
                    sfx.playDinoRoar('CHASE');
                } else {
                    sfx.playSirenPulse();
                }
                beacons.forEach(beacon => {
                    beacon.nodes.forEach(n => {
                        if (!n.cleared && (Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 18.5 || Math.hypot(player.netTarget.x - n.x, player.netTarget.z - n.z) < 10.0)) {
                            clearHazardNode(beacon, n, 'HEAVY');
                        }
                    });
                });
                return;
            }

            if (player.botType === 'BLADES') {
                const isBoat = player.mode === 'VEHICLE' && ((player.targetBoatMorph ?? 0) > 0.5 || (player.boatMorph ?? 0) > 0.4);
                if (isBoat) {
                    player.boostTimer = 2.4;
                    player.speed = Math.max(player.speed + 22, 78);
                    sfx.playSmash();
                    checkHitMorBotWithSpecialAbility(34.0, "HOVER AIR JET");
                    beacons.forEach(beacon => {
                        beacon.nodes.forEach(n => {
                            if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 22.0) {
                                clearHazardNode(beacon, n, 'HEAVY');
                            }
                        });
                    });
                    spawnBurstParticles(player.pos.x - Math.sin(player.heading) * 3.0, -0.3, player.pos.z - Math.cos(player.heading) * 3.0, 0xffffff, 24, 2.0);
                    spawnBurstParticles(player.pos.x, -0.3, player.pos.z, 0x38bdf8, 16, 1.6);
                    showToast("HOVER AIR JET!", "Hovercraft twin lift-fans launched a high-speed air-cushion surge!");
                    return;
                }

                // Helicopter Rescue Winch & Rotor Cyclone / Pterosaur Wing Gale!
                player.winchTimer = 1.65;
                player.sonarTimer = 1.45;
                if (player.mode === 'DINO') {
                    sfx.playDinoRoar('BLADES');
                } else {
                    sfx.playSmash();
                }
                beacons.forEach(beacon => {
                    beacon.nodes.forEach(n => {
                        if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 20.5) {
                            clearHazardNode(beacon, n, 'HEAVY');
                        }
                    });
                });
                return;
            }

            if (player.botType === 'OPTIMUS') {
                const isMega = Boolean(progression.optimusDocked);
                const clearRadius = isMega ? 38.0 : 25.0;

                if (player.mode === 'DINO') {
                    // T-REX DINOBOT MODE: Primal T-Rex Roar & Seismic Ground Stomp!
                    player.smashTimer = isMega ? 0.75 : 0.65;
                    sfx.playDinoRoar('OPTIMUS');
                    sfx.playSmash();
                    spawnBurstParticles(
                        player.pos.x + Math.sin(player.heading) * (isMega ? 6.5 : 3.8),
                        player.pos.y + 0.8,
                        player.pos.z + Math.cos(player.heading) * (isMega ? 6.5 : 3.8),
                        0xdc2626,
                        isMega ? 28 : 18,
                        isMega ? 2.6 : 1.8
                    );
                    spawnBurstParticles(
                        player.pos.x + Math.sin(player.heading) * (isMega ? 6.5 : 3.8),
                        player.pos.y + 0.8,
                        player.pos.z + Math.cos(player.heading) * (isMega ? 6.5 : 3.8),
                        0x2563eb,
                        isMega ? 24 : 14,
                        isMega ? 2.2 : 1.5
                    );
                    spawnBurstParticles(
                        player.pos.x,
                        player.pos.y + 0.2,
                        player.pos.z,
                        0xfacc15,
                        isMega ? 28 : 16,
                        isMega ? 2.8 : 2.0
                    );
                    beacons.forEach(beacon => {
                        beacon.nodes.forEach(n => {
                            if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < clearRadius) {
                                clearHazardNode(beacon, n, 'HEAVY');
                            }
                        });
                    });
                    showToast(
                        isMega ? "🦖 PRIMAL EARTHQUAKE!" : "🦖 PRIMAL T-REX ROAR!",
                        isMega ? "Mega Optimus unleashes a devastating seismic titan shockwave!" : "Optimus Prime unleashes a seismic dinosaur shockwave!"
                    );
                    return;
                } else if (player.mode === 'VEHICLE') {
                    const isBoat = (player.targetBoatMorph ?? 0) > 0.5 || (player.boatMorph ?? 0) > 0.4;
                    if (isBoat) {
                        player.waterTimer = 2.4;
                        sfx.playWaterSpray();
                        checkHitMorBotWithSpecialAbility(42.0, "COMMAND WATER CANNON");
                        const aimX = player.pos.x + Math.sin(player.heading) * 16;
                        const aimZ = player.pos.z + Math.cos(player.heading) * 16;
                        checkWaterCannonFoliage(player.pos.x, player.pos.z, player.heading, aimX, aimZ, 0.15);
                        beacons.forEach(beacon => {
                            beacon.nodes.forEach(n => {
                                if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < (isMega ? 40.0 : 28.0)) {
                                    clearHazardNode(beacon, n, 'WATER');
                                }
                            });
                        });
                        spawnBurstParticles(player.pos.x + Math.sin(player.heading) * 5.0, 0.4, player.pos.z + Math.cos(player.heading) * 5.0, 0x38bdf8, 28, 2.4);
                        showToast("COMMAND WATER DELUGE!", "Flagship dual heavy deluge monitors discharged high-pressure torrents!");
                        return;
                    }
                    if (isMega) {
                        player.waterTimer = 2.2;
                        sfx.playWaterSpray();
                    }
                    sfx.playSmash();
                } else {
                    player.smashTimer = isMega ? 0.7 : 0.55;
                    if (isMega) {
                        sfx.playSmash();
                        sfx.playEnergonCollect();
                    } else {
                        sfx.playEnergonCollect();
                        sfx.playBeaconRestore();
                    }
                }
                const optimusAttackType = (isMega && player.mode === 'VEHICLE') ? 'WATER' : 'HEAVY';
                beacons.forEach(beacon => {
                    beacon.nodes.forEach(n => {
                        if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < clearRadius) {
                            clearHazardNode(beacon, n, optimusAttackType);
                        }
                    });
                });
                spawnBurstParticles(
                    player.pos.x + Math.sin(player.heading) * (isMega ? 4.5 : 3.5),
                    player.pos.y + (isMega ? 1.5 : 1.2),
                    player.pos.z + Math.cos(player.heading) * (isMega ? 4.5 : 3.5),
                    isMega ? 0x06b6d4 : 0x38bdf8,
                    isMega ? 28 : 16,
                    isMega ? 2.2 : 1.6
                );
                if (isMega) {
                    spawnBurstParticles(
                        player.pos.x + Math.sin(player.heading) * 4.5,
                        player.pos.y + 1.5,
                        player.pos.z + Math.cos(player.heading) * 4.5,
                        0xdc2626,
                        20,
                        2.0
                    );
                }
                return;
            }

            if (player.botType === 'BUMBLEBEE') {
                // BUMBLEBEE: Stinger Pulse Blasters / Nitro Turbo / Velociraptor Pounce Leap / Jet Boat
                const isBoat = player.mode === 'VEHICLE' && ((player.targetBoatMorph ?? 0) > 0.5 || (player.boatMorph ?? 0) > 0.4);
                if (isBoat) {
                    player.boostTimer = 2.2;
                    player.speed = Math.max(player.speed + 24, 82);
                    sfx.playStuntChime();
                    checkHitMorBotWithSpecialAbility(34.0, "TURBO ROOSTER-TAIL");
                    beacons.forEach(beacon => {
                        beacon.nodes.forEach(n => {
                            if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 22.0) {
                                clearHazardNode(beacon, n, 'HEAVY');
                            }
                        });
                    });
                    spawnBurstParticles(player.pos.x - Math.sin(player.heading) * 4.0, 0.5, player.pos.z - Math.cos(player.heading) * 4.0, 0xfacc15, 20, 2.2);
                    spawnBurstParticles(player.pos.x - Math.sin(player.heading) * 4.0, 0.8, player.pos.z - Math.cos(player.heading) * 4.0, 0x38bdf8, 24, 2.4);
                    showToast("TURBO ROOSTER-TAIL!", "Jet boat twin waterjets opened up with a massive rooster-tail boost!");
                    return;
                }

                if (player.mode === 'DINO') {
                    player.smashTimer = 0.5;
                    player.vy = 24.0;
                    player.grounded = false;
                    player.boostTimer = 1.4;
                    sfx.playDinoRoar('BUMBLEBEE');
                } else if (player.mode === 'VEHICLE') {
                    if (isBotDocked('BUMBLEBEE')) {
                        player.vy = 28.0;
                        player.grounded = false;
                        sfx.playBoingSound();
                        sfx.playStuntChime();
                        spawnBurstParticles(player.pos.x, player.pos.y + 0.5, player.pos.z, 0xfacc15, 24, 1.8);
                        showToast("MONSTER TRUCK BOUNCE!", "Bumblebee launched a mega monster jump!");
                    } else {
                        player.boostTimer = 1.8;
                        player.speed = Math.max(player.speed, 42.0);
                        sfx.playStuntChime();
                    }
                } else {
                    player.smashTimer = 0.4;
                    sfx.playSirenPulse();
                }
                beacons.forEach(beacon => {
                    beacon.nodes.forEach(n => {
                        if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 20.0) {
                            clearHazardNode(beacon, n, 'HEAVY');
                        }
                    });
                });
                spawnBurstParticles(
                    player.pos.x + Math.sin(player.heading) * 3.0,
                    player.pos.y + 0.8,
                    player.pos.z + Math.cos(player.heading) * 3.0,
                    0xfacc15,
                    14,
                    1.3
                );
                return;
            }

            if (player.botType === 'BLURR') {
                const isBoat = player.mode === 'VEHICLE' && ((player.targetBoatMorph ?? 0) > 0.5 || (player.boatMorph ?? 0) > 0.4);
                if (isBoat) {
                    player.boostTimer = 2.6;
                    player.speed = Math.max(player.speed + 28, 88);
                    sfx.playStuntChime();
                    sfx.playWarpWhoosh();
                    checkHitMorBotWithSpecialAbility(36.0, "SUPERSONIC HYDRO-GLIDE");
                    beacons.forEach(beacon => {
                        beacon.nodes.forEach(n => {
                            if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 25.0) {
                                clearHazardNode(beacon, n, 'HEAVY');
                            }
                        });
                    });
                    spawnBurstParticles(player.pos.x, 0.2, player.pos.z, 0xa855f7, 24, 2.2);
                    spawnBurstParticles(player.pos.x, 0.2, player.pos.z, 0x22c55e, 18, 1.8);
                    showToast("SUPERSONIC HYDRO-GLIDE!", "Blurr rose onto ocean hydrofoils for supersonic wave riding!");
                    return;
                }

                if (player.mode === 'DINO') {
                    // GALLIMIMUS: Sonic Stride Supersonic Dash & Lightning Sprint!
                    player.boostTimer = 2.4;
                    player.speed = Math.max(player.speed, 64.0);
                    sfx.playDinoRoar('BLURR');
                    sfx.playStuntChime();
                } else {
                    player.boostTimer = 2.2;
                    player.speed = Math.max(player.speed, 52.0);
                    sfx.playStuntChime();
                    sfx.playTransform(false);
                }
                beacons.forEach(beacon => {
                    beacon.nodes.forEach(n => {
                        if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 24.0) {
                            clearHazardNode(beacon, n, 'HEAVY');
                        }
                    });
                });
                spawnBurstParticles(
                    player.pos.x,
                    player.pos.y + 0.5,
                    player.pos.z,
                    0xa855f7,
                    18,
                    1.8
                );
                spawnBurstParticles(
                    player.pos.x,
                    player.pos.y + 0.5,
                    player.pos.z,
                    0x22c55e,
                    12,
                    1.4
                );
                return;
            }

            if (player.botType === 'SALVAGE') {
                if (isPlayerInRefuseTippingBay(17.5)) {
                    triggerSalvageRefuseDump();
                    return;
                }
                if (isDumpsterNearPlayer(player, 8.5)) {
                    triggerDumpsterHopperDump(player);
                    return;
                }
                const isBoat = player.mode === 'VEHICLE' && ((player.targetBoatMorph ?? 0) > 0.5 || (player.boatMorph ?? 0) > 0.4);
                if (isBoat) {
                    player.scoopTimer = 1.3;
                    player.smashTimer = 0.5;
                    sfx.playRockBreak();
                    const skimmedCount = collectFloatingGarbageNearSalvage(player, 18.0);
                    checkHitMorBotWithSpecialAbility(34.0, "OCEAN SKIMMER SCOOP");
                    beacons.forEach(beacon => {
                        beacon.nodes.forEach(n => {
                            if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 24.0) {
                                clearHazardNode(beacon, n, 'HEAVY');
                            }
                        });
                    });
                    spawnBurstParticles(player.pos.x + Math.sin(player.heading) * 4.0, 0.2, player.pos.z + Math.cos(player.heading) * 4.0, 0x84cc16, 20, 1.8);
                    spawnBurstParticles(player.pos.x + Math.sin(player.heading) * 4.0, 0.2, player.pos.z + Math.cos(player.heading) * 4.0, 0x0284c7, 16, 1.6);
                    showToast(
                        skimmedCount > 0 ? `OCEAN SKIMMER SCOOP! (${skimmedCount})` : "OCEAN SKIMMER SCOOP!",
                        skimmedCount > 0
                            ? `Scooped ${skimmedCount} floating garbage patch${skimmedCount > 1 ? 'es' : ''} into Salvage's hopper!`
                            : "Catamaran collection scoop deployed to recover ocean debris!"
                    );
                    return;
                }

                if (player.mode === 'DINO') {
                    // ANKYLOSAURUS: Heavy Wrecking Club Tail Smash & Ground Shockwave!
                    player.smashTimer = 0.65;
                    sfx.playDinoRoar('SALVAGE');
                    sfx.playRockBreak();
                } else {
                    player.scoopTimer = 1.2;
                    player.smashTimer = 0.5;
                    sfx.playRockBreak();
                    collectFloatingGarbageNearSalvage(player, 12.0);
                }
                beacons.forEach(beacon => {
                    beacon.nodes.forEach(n => {
                        if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 24.0) {
                            clearHazardNode(beacon, n, 'HEAVY');
                        }
                    });
                });
                spawnBurstParticles(
                    player.pos.x + Math.sin(player.heading) * 4.0,
                    player.pos.y + 0.7,
                    player.pos.z + Math.cos(player.heading) * 4.0,
                    0x84cc16,
                    16,
                    1.5
                );
                return;
            }

            if (player.botType === 'HIGHTIDE') {
                const isMega = Boolean(progression.highTideDocked);
                const clearRadius = isMega ? 38.0 : 24.0;
                player.smashTimer = isMega ? 0.6 : 0.45;

                if (player.mode === 'DINO') {
                    player.waterTimer = isMega ? 2.8 : 2.0;
                    sfx.playDinoRoar('HIGHTIDE');
                    sfx.playWaterSpray();
                } else {
                    player.waterTimer = isMega ? 2.5 : 1.8;
                    sfx.playWaterSpray();
                    sfx.playSmash();
                }
                beacons.forEach(beacon => {
                    beacon.nodes.forEach(n => {
                        if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < clearRadius) {
                            clearHazardNode(beacon, n, 'WATER');
                        }
                    });
                });
                spawnBurstParticles(
                    player.pos.x + Math.sin(player.heading) * (isMega ? 7.0 : 4.0),
                    player.pos.y + (isMega ? 1.5 : 0.8),
                    player.pos.z + Math.cos(player.heading) * (isMega ? 7.0 : 4.0),
                    0x38bdf8,
                    isMega ? 32 : 18,
                    isMega ? 2.4 : 1.6
                );
                return;
            }

            if (player.botType === 'STARSPEED') {
                const isHiddenJet = player.mode === 'HIDDEN_VEHICLE';
                if (isHiddenJet) {
                    const hiddenCfg = getBotHiddenVehicleMode('STARSPEED');
                    player.boostTimer = 2.6;
                    player.speed = Math.max(player.speed + 28, hiddenCfg?.boostSpeed ?? 112);
                    sfx.playWarpWhoosh();
                    sfx.playFlightAscend();
                    checkHitMorBotWithSpecialAbility(42.0, "VTOL AFTERBURNER");
                    beacons.forEach(beacon => {
                        beacon.nodes.forEach(n => {
                            if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 28.0) {
                                clearHazardNode(beacon, n, 'HEAVY');
                            }
                        });
                    });
                    spawnBurstParticles(player.pos.x - Math.sin(player.heading) * 3.5, player.pos.y + 1.2, player.pos.z - Math.cos(player.heading) * 3.5, 0x38bdf8, 22, 1.8);
                    spawnBurstParticles(player.pos.x - Math.sin(player.heading) * 3.5, player.pos.y + 1.0, player.pos.z - Math.cos(player.heading) * 3.5, 0xf43f5e, 14, 1.4);
                    spawnSparkleGlints(player.pos.x, player.pos.y + 1.4, player.pos.z, 18);
                    showToast("VTOL AFTERBURNER!", "Starspeed's Hover Fighter Jet blasted into supersonic flight!");
                    return;
                }
                const isBoat = player.mode === 'VEHICLE' && ((player.targetBoatMorph ?? 0) > 0.5 || (player.boatMorph ?? 0) > 0.4);
                if (isBoat) {
                    player.boostTimer = 2.4;
                    player.speed = Math.max(player.speed + 26, 86);
                    sfx.playWarpWhoosh();
                    checkHitMorBotWithSpecialAbility(36.0, "HYDRO JET SURGE");
                    beacons.forEach(beacon => {
                        beacon.nodes.forEach(n => {
                            if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 24.0) {
                                clearHazardNode(beacon, n, 'HEAVY');
                            }
                        });
                    });
                    spawnBurstParticles(player.pos.x, 0.2, player.pos.z, 0x06b6d4, 22, 1.8);
                    spawnSparkleGlints(player.pos.x, 0.8, player.pos.z, 20);
                    showToast("HYDRO JET SURGE!", "Starspeed tore across the waves on his Cosmic Jet Ski!");
                    return;
                }
                if (player.mode === 'DINO') {
                    player.boostTimer = 2.2;
                    player.smashTimer = 0.55;
                    player.speed = Math.max(player.speed, 56.0);
                    sfx.playDinoRoar('OPTIMUS');
                    sfx.playStuntChime();
                    showToast("SPINO SAIL CHARGE!", "Starspeed charged forward with his glowing Spinosaurus sail!");
                } else {
                    player.boostTimer = 2.2;
                    player.speed = Math.max(player.speed, 54.0);
                    sfx.playEnergyCharge();
                    sfx.playStuntChime();
                    showToast(player.mode === 'VEHICLE' ? "MOTO WHEELIE BOOST!" : "STARLIGHT DASH!", "Starspeed surged forward with cosmic speed!");
                }
                checkHitMorBotWithSpecialAbility(36.0, "STARLIGHT CHARGE");
                beacons.forEach(beacon => {
                    beacon.nodes.forEach(n => {
                        if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 24.0) {
                            clearHazardNode(beacon, n, 'HEAVY');
                        }
                    });
                });
                spawnBurstParticles(player.pos.x, player.pos.y + 1.4, player.pos.z, 0x06b6d4, 18, 1.4);
                return;
            }

            if (isCustomBot(player.botType)) {
                const cfg = getCustomBotConfig(player.botType);
                const meta = BOT_METADATA[player.botType];
                const isBoat = player.mode === 'VEHICLE' && ((player.targetBoatMorph ?? 0) > 0.5 || (player.boatMorph ?? 0) > 0.4);
                const primHex = cfg ? parseInt(cfg.primaryColor.slice(1), 16) : 0x38bdf8;
                const secHex = cfg ? parseInt(cfg.secondaryColor.slice(1), 16) : 0xfacc15;

                if (isBoat) {
                    const bSpec = cfg ? CUSTOM_BOAT_SPECS[cfg.boatType || 'PONTOON_BARGE'] : CUSTOM_BOAT_SPECS.PONTOON_BARGE;
                    player.boostTimer = 2.4;
                    player.speed = Math.max(player.speed + 24, bSpec.boostSpeed);
                    sfx.playWarpWhoosh();
                    spawnBurstParticles(player.pos.x, 0.25, player.pos.z, primHex, 20, 1.7);
                    spawnSparkleGlints(player.pos.x, 0.9, player.pos.z, 18);
                    showToast(`${bSpec.actionLabel}!`, `${meta?.name || 'Custom Bot'} surged across the waves in ${bSpec.name} mode!`);
                } else if (player.mode === 'DINO') {
                    const dSpec = cfg ? CUSTOM_DINO_SPECS[cfg.dinoType] : CUSTOM_DINO_SPECS.CARNOTAURUS;
                    player.boostTimer = 2.3;
                    player.smashTimer = 0.55;
                    player.speed = Math.max(player.speed + 20, dSpec.boostSpeed * 0.85);
                    sfx.playDinoRoar(dSpec.quadruped ? 'BOULDER' : 'OPTIMUS');
                    sfx.playStuntChime();
                    spawnBurstParticles(player.pos.x, player.pos.y + 1.5, player.pos.z, secHex, 22, 1.7);
                    showToast(`${dSpec.actionLabel}!`, `${meta?.name || 'Custom Bot'} unleashed ${dSpec.name} power!`);
                } else if (cfg) {
                    triggerCustomVehicleAction(cfg, meta?.name || 'Custom Bot');
                }

                beacons.forEach(beacon => {
                    beacon.nodes.forEach(n => {
                        if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 25.0) {
                            clearHazardNode(beacon, n, 'HEAVY');
                        }
                    });
                });
                return;
            }

            if (player.botType === 'RATCHET') {
                const isBoat = player.mode === 'VEHICLE' && ((player.targetBoatMorph ?? 0) > 0.5 || (player.boatMorph ?? 0) > 0.4);
                // Any Ratchet action also runs his extended-range Med-Scanner pickup sweep!
                const pickedUp = triggerRatchetMedScannerPickup(18.5);
                if (isBoat) {
                    player.boostTimer = 2.4;
                    player.speed = Math.max(player.speed + 24, 82);
                    sfx.playWarpWhoosh();
                    sfx.playMedScan();
                    checkHitMorBotWithSpecialAbility(34.0, "HYDRO-MEDIC SURGE");
                    spawnBurstParticles(player.pos.x, 0.25, player.pos.z, 0x22d3ee, 20, 1.7);
                    spawnSparkleGlints(player.pos.x, 0.9, player.pos.z, 18);
                    if (pickedUp === 0) {
                        showToast("HYDRO-MEDIC SURGE!", "Ratchet's Water Ambulance rocketed across the waves!");
                    }
                    return;
                }
                if (player.mode === 'DINO') {
                    player.boostTimer = 2.0;
                    player.smashTimer = 0.55;
                    player.speed = Math.max(player.speed, 54.0);
                    sfx.playDinoRoar('BOULDER');
                    sfx.playMedScan();
                    checkHitMorBotWithSpecialAbility(38.0, "MED-FRILL CHARGE");
                    spawnBurstParticles(player.pos.x, player.pos.y + 1.4, player.pos.z, 0xef4444, 18, 1.5);
                    if (pickedUp === 0) {
                        showToast("MED-FRILL CHARGE!", "Ratchet charged forward with his armored Triceratops shield!");
                    }
                } else if (player.mode === 'VEHICLE') {
                    player.boostTimer = 2.5;
                    player.speed = Math.max(player.speed + 22, 76);
                    sfx.playSirenPulse();
                    sfx.playMedScan();
                    checkHitMorBotWithSpecialAbility(34.0, "AMBULANCE SIREN BOOST");
                    spawnBurstParticles(player.pos.x, player.pos.y + 1.2, player.pos.z, 0xef4444, 14, 1.3);
                    spawnSparkleGlints(player.pos.x, player.pos.y + 1.8, player.pos.z, 16);
                    if (pickedUp === 0) {
                        showToast("AMBULANCE SIREN BOOST!", "Emergency strobes active — civilian traffic clearing the road!");
                    }
                } else {
                    player.smashTimer = 0.45;
                    player.sonarTimer = 1.6;
                    sfx.playMedScan();
                    checkHitMorBotWithSpecialAbility(36.0, "MED-SCANNER PULSE");
                    spawnBurstParticles(player.pos.x, player.pos.y + 1.8, player.pos.z, 0x22d3ee, 22, 1.6);
                    spawnSparkleGlints(player.pos.x, player.pos.y + 2.0, player.pos.z, 20);
                    if (pickedUp === 0) {
                        showToast("MED-SCANNER PULSE!", "Medical vitals scan complete — check the red cross pips on radar!");
                    }
                }
                beacons.forEach(beacon => {
                    beacon.nodes.forEach(n => {
                        if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 24.0) {
                            clearHazardNode(beacon, n, 'HEAVY');
                        }
                    });
                });
                return;
            }

            if (player.botType === 'STRATOSPHERE') {
                const isBoat = player.mode === 'VEHICLE' && ((player.targetBoatMorph ?? 0) > 0.5 || (player.boatMorph ?? 0) > 0.4);
                player.boostTimer = 2.6;
                player.speed = Math.max(player.speed + 26, isBoat ? 88 : 98);
                sfx.playWarpWhoosh();
                sfx.playStuntChime();
                checkHitMorBotWithSpecialAbility(42.0, 'SONIC JETSTREAM BOOST');
                spawnBurstParticles(player.pos.x, player.pos.y + 1.5, player.pos.z, 0x38bdf8, 26, 2.2);
                spawnSparkleGlints(player.pos.x, player.pos.y + 1.8, player.pos.z, 20);
                showToast(
                    isBoat ? 'SEA-CLIPPER HYDRO SURGE!' : 'SONIC JETSTREAM BOOST!',
                    isBoat ? 'Stratosphere carved across the surf!' : 'All 4 turbofans roaring at maximum thrust!'
                );
                beacons.forEach(beacon => {
                    beacon.nodes.forEach(n => {
                        if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 28.0) {
                            clearHazardNode(beacon, n, 'HEAVY');
                        }
                    });
                });
                return;
            }

            if (player.botType === 'MEGATRON') {
                const beamRange = 42.0;
                const beamRadius = 6.5;
                const aimX = player.pos.x + Math.sin(player.heading) * 10.5;
                const aimZ = player.pos.z + Math.cos(player.heading) * 10.5;
                const beamY = player.pos.y + (player.mode === 'VEHICLE' ? 2.6 : 3.2);
                player.smashTimer = 0.58;
                player.boostTimer = 0;
                sfx.playSmash();
                sfx.playRockBreak();

                let blastedRocks = 0;
                let blastedTrees = 0;
                let blastedBushes = 0;
                let blastedVehicles = 0;

                if (worldState.activeArea === 'SURFACE') {
                    spawnMegatronFusionBeam(player.pos.x, beamY, player.pos.z, player.heading, beamRange);
                    const veg = checkMegatronCannonVegetation(player.pos.x, player.pos.z, player.heading, beamRange, beamRadius);
                    blastedRocks = veg.rocks;
                    blastedTrees = veg.trees;
                    blastedBushes = veg.bushes;
                    blastedVehicles = checkMegatronVehicleBlast(player.pos.x, player.pos.z, player.heading, beamRange, beamRadius);
                }

                checkHitMorBotWithSpecialAbility(46.0, 'FUSION CANNON BLAST');
                spawnBurstParticles(aimX, player.pos.y + 2.2, aimZ, 0xa855f7, 32, 2.6);
                spawnBurstParticles(aimX, player.pos.y + 2.0, aimZ, 0xef4444, 22, 2.2);
                spawnSparkleGlints(aimX, player.pos.y + 2.4, aimZ, 22);

                const hitSummary: string[] = [];
                if (blastedRocks > 0) hitSummary.push(`${blastedRocks} rock${blastedRocks > 1 ? 's' : ''}`);
                if (blastedTrees > 0) hitSummary.push(`${blastedTrees} tree${blastedTrees > 1 ? 's' : ''}`);
                if (blastedBushes > 0) hitSummary.push(`${blastedBushes} bush${blastedBushes > 1 ? 'es' : ''}`);
                if (blastedVehicles > 0) hitSummary.push(`${blastedVehicles} vehicle${blastedVehicles > 1 ? 's' : ''}`);

                if (hitSummary.length > 0) {
                    sfx.playDiscoveryChime();
                    showToast('FUSION CANNON BLAST!', `Obliterated ${hitSummary.join(', ')}!`);
                } else {
                    showToast('FUSION CANNON BLAST!', 'Megatron fired a blazing dark-plasma shockwave!');
                }

                beacons.forEach(beacon => {
                    beacon.nodes.forEach(n => {
                        if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 28.0) {
                            clearHazardNode(beacon, n, 'HEAVY');
                        }
                    });
                });
                return;
            }

            if (player.botType === 'ROLLBACK') {
                const isBoat = player.mode === 'VEHICLE' && ((player.targetBoatMorph ?? 0) > 0.5 || (player.boatMorph ?? 0) > 0.4);
                if (!isBoat && worldState.activeArea === 'SURFACE' && toggleTowWinchForBot('Rollback', 0xf59e0b)) {
                    return;
                }
                player.boostTimer = 2.1;
                player.smashTimer = 0.45;
                player.speed = Math.max(player.speed + 18, isBoat ? 80 : 72);
                sfx.playStuntChime();
                spawnBurstParticles(player.pos.x, player.pos.y + 1.4, player.pos.z, 0xf59e0b, 20, 1.7);
                showToast(
                    isBoat ? 'SALVAGE BARGE SURGE!' : 'ROLLBACK WINCH READY!',
                    isBoat ? 'Harbor barge powered through the waves!' : 'Drive within 28m of any vehicle or bin to hook & tow!'
                );
                beacons.forEach(beacon => {
                    beacon.nodes.forEach(n => {
                        if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 24.0) {
                            clearHazardNode(beacon, n, 'HEAVY');
                        }
                    });
                });
                return;
            }

            if (player.botType === 'TOREINBOTTO') {
                const isBoat = player.mode === 'VEHICLE' && ((player.targetBoatMorph ?? 0) > 0.5 || (player.boatMorph ?? 0) > 0.4);
                if (isBoat) {
                    player.boostTimer = 2.4;
                    player.speed = Math.max(player.speed + 24, 80);
                    sfx.playTrainWhistle();
                    checkHitMorBotWithSpecialAbility(34.0, "EXPRESS WAKE SURGE");
                    spawnBurstParticles(player.pos.x, 0.2, player.pos.z, 0x38bdf8, 22, 1.8);
                    spawnSparkleGlints(player.pos.x, 0.8, player.pos.z, 18);
                    showToast("EXPRESS WAKE SURGE!", "Rail-Ferry Catamaran twin jets surged across the waves!");
                } else if (player.mode === 'VEHICLE') {
                    player.boostTimer = 2.6;
                    player.speed = Math.max(player.speed + 26, 86);
                    sfx.playTrainWhistle();
                    checkHitMorBotWithSpecialAbility(42.0, "SHINKANSEN TURBO SURGE");
                    spawnBurstParticles(player.pos.x, player.pos.y + 1.4, player.pos.z, 0x38bdf8, 24, 1.9);
                    spawnBurstParticles(player.pos.x, player.pos.y + 1.2, player.pos.z, 0xfacc15, 16, 1.6);
                    showToast("SHINKANSEN TURBO SURGE!", "Full express power along the Griffin Rock Railway!");
                } else if (player.mode === 'DINO') {
                    player.boostTimer = 2.2;
                    player.smashTimer = 0.55;
                    player.speed = Math.max(player.speed + 18, 62);
                    sfx.playDinoRoar('TOREINBOTTO');
                    sfx.playTrainWhistle();
                    checkHitMorBotWithSpecialAbility(36.0, "SONIC CREST CHARGE");
                    spawnBurstParticles(player.pos.x, player.pos.y + 1.8, player.pos.z, 0x38bdf8, 22, 1.7);
                    showToast("SONIC CREST CHARGE!", "Parasaurolophus acoustic crest unleashed a shockwave!");
                } else {
                    player.smashTimer = 0.48;
                    player.sonarTimer = 1.6;
                    sfx.playTrainWhistle();
                    checkHitMorBotWithSpecialAbility(36.0, "SONIC WHISTLE BLAST");
                    spawnBurstParticles(player.pos.x, player.pos.y + 1.8, player.pos.z, 0xfacc15, 20, 1.6);
                    spawnSparkleGlints(player.pos.x, player.pos.y + 2.0, player.pos.z, 18);
                    showToast("SONIC WHISTLE BLAST!", "Express acoustic pulse cleared nearby hazards!");
                }
                beacons.forEach(beacon => {
                    beacon.nodes.forEach(n => {
                        if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 25.0) {
                            clearHazardNode(beacon, n, 'HEAVY');
                        }
                    });
                });
                return;
            }

            if (player.botType === 'QUICKSHADOW') {
                const isBoat = player.mode === 'VEHICLE' && ((player.targetBoatMorph ?? 0) > 0.5 || (player.boatMorph ?? 0) > 0.4);
                if (isBoat) {
                    player.boostTimer = 2.4;
                    player.speed = Math.max(player.speed + 25, 84);
                    sfx.playWarpWhoosh();
                    checkHitMorBotWithSpecialAbility(35.0, "STEALTH HYDRO-GLIDE");
                    beacons.forEach(beacon => {
                        beacon.nodes.forEach(n => {
                            if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 24.0) {
                                clearHazardNode(beacon, n, 'HEAVY');
                            }
                        });
                    });
                    spawnBurstParticles(player.pos.x, 0.2, player.pos.z, 0x38bdf8, 22, 1.8);
                    spawnSparkleGlints(player.pos.x, 0.8, player.pos.z, 20);
                    showToast("STEALTH HYDRO-GLIDE!", "Quickshadow sliced through the surf with cloaked water-jets!");
                    return;
                }

                if (player.mode === 'DINO') {
                    // DILOPHOSAURUS: Shadow Ambush Stealth Leap & Covert Strike!
                    player.boostTimer = 2.2;
                    player.smashTimer = 0.55;
                    player.speed = Math.max(player.speed, 54.0);
                    sfx.playDinoRoar('QUICKSHADOW');
                    sfx.playStuntChime();
                } else {
                    player.boostTimer = 2.0;
                    player.speed = Math.max(player.speed, 48.0);
                    sfx.playSirenPulse();
                    sfx.playStuntChime();
                }
                beacons.forEach(beacon => {
                    beacon.nodes.forEach(n => {
                        if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 24.0) {
                            clearHazardNode(beacon, n, 'HEAVY');
                        }
                    });
                });
                spawnBurstParticles(
                    player.pos.x,
                    player.pos.y + 0.6,
                    player.pos.z,
                    0x38bdf8,
                    22,
                    1.7
                );
                spawnSparkleGlints(player.pos.x, player.pos.y + 1.2, player.pos.z, 18);
                return;
            }

            const isBoulderBoat = player.botType === 'BOULDER' && player.mode === 'VEHICLE' && ((player.targetBoatMorph ?? 0) > 0.5 || (player.boatMorph ?? 0) > 0.4);
            if (isBoulderBoat) {
                player.scoopTimer = 1.35;
                player.smashTimer = 0.65;
                sfx.playSmash();
                sfx.playRockBreak();
                checkHitMorBotWithSpecialAbility(38.0, "HYDRAULIC CHANNEL DREDGER");
                checkBoulderScoopAttack(player.pos.x, player.pos.y, player.pos.z, player.heading, 9.5);
                beacons.forEach(beacon => {
                    beacon.nodes.forEach(n => {
                        if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 22.0) {
                            clearHazardNode(beacon, n, 'HEAVY');
                        }
                    });
                });
                spawnBurstParticles(player.pos.x + Math.sin(player.heading) * 4.5, 0.2, player.pos.z + Math.cos(player.heading) * 4.5, 0x10b981, 22, 2.0);
                spawnBurstParticles(player.pos.x + Math.sin(player.heading) * 4.5, 0.4, player.pos.z + Math.cos(player.heading) * 4.5, 0x06b6d4, 18, 1.8);
                showToast("CHANNEL DREDGER RAM!", "Boulder engaged heavy dredging jaws to clear waterways!");
                return;
            }

            player.scoopTimer = 0.85;
            player.smashTimer = 0.45;
            if (isUnderground && player.mode !== 'DINO') {
                player.drillEquipTimer = 0.9;
            }
            if (player.mode === 'DINO') {
                sfx.playDinoRoar('BOULDER');
            } else {
                sfx.playSmash();
            }
            if (isUnderground) {
                checkUndergroundBoulderStrike(player.pos.x, player.pos.y, player.pos.z, player.heading);
            } else if (worldState.activeArea === 'MOON') {
                checkMoonBoulderStrike(player.pos.x, player.pos.y, player.pos.z, player.heading, 10.5);
            } else {
                checkBoulderScoopAttack(player.pos.x, player.pos.y, player.pos.z, player.heading, 8.5);
                beacons.forEach(beacon => {
                    beacon.nodes.forEach(n => {
                        if (!n.cleared && Math.hypot(player.pos.x - n.x, player.pos.z - n.z) < 16.5) {
                            clearHazardNode(beacon, n, 'HEAVY');
                        }
                    });
                });
            }
            spawnBurstParticles(
                player.pos.x + Math.sin(player.heading) * 4.2,
                player.pos.y + 0.6,
                player.pos.z + Math.cos(player.heading) * 4.2,
                0xfacc15,
                10,
                1.15
            );
        }

        export function triggerSecondaryAction() {
            const isBoat = player.botType !== 'HIGHTIDE' && player.mode === 'VEHICLE' && ((player.targetBoatMorph ?? 0) > 0.5 || (player.boatMorph ?? 0) > 0.4);
            const isFlying = !isBoat && (((player.botType === 'BLADES' || player.botType === 'STRATOSPHERE') && (player.mode === 'VEHICLE' || player.mode === 'DINO')) ||
                             (player.botType === 'QUICKSHADOW' && player.mode === 'VEHICLE' && isBotDocked('QUICKSHADOW')) ||
                             (isCustomBotFlyingVehicle(player.botType) && player.mode === 'VEHICLE') ||
                             (isCustomBotFlyingDino(player.botType) && player.mode === 'DINO') ||
                             isBotFlyingHiddenVehicle(player.botType, player.mode));
            if (isFlying) {
                const isStratosphereTakeoff = player.botType === 'STRATOSPHERE' && player.mode === 'VEHICLE' && (player.flightAlt || 0) <= 0.35;
                if (isStratosphereTakeoff) {
                    player.flightAlt = 14;
                    player.grounded = false;
                    player.speed = Math.max(player.speed, 42);
                    sfx.playFlightAscend();
                    sfx.playWarpWhoosh();
                    spawnBurstParticles(player.pos.x, player.pos.y + 0.5, player.pos.z, 0x38bdf8, 16, 1.8);
                    showToast("CLEARED FOR TAKEOFF!", "Stratosphere lifted off! Tap LOWER anytime to land & taxi.");
                    syncHUDToActiveBot();
                    return;
                }
                player.flightAlt = Math.min(95, player.flightAlt + 12);
                sfx.playFlightAscend();
                checkHitMorBotWithSpecialAbility(48.0, player.botType === 'QUICKSHADOW' ? "STEALTH BOMBER STRIKE" : (isBotFlyingHiddenVehicle(player.botType, player.mode) ? "VTOL SONIC PULSE" : "ROTOR GALE"));
                return;
            }
            if ((player.mode === 'BOT' || player.mode === 'DINO') && player.grounded) {
                player.vy = player.energonBoostTimer > 0 ? 28.5 : 21.0;
                player.grounded = false;
                sfx.playSmash();
                checkHitMorBotWithSpecialAbility(45.0, "SEISMIC STOMP");
            } else {
                player.sonarTimer = 1.5;
                sfx.playSirenPulse();
                checkHitMorBotWithSpecialAbility(45.0, "SONAR PULSE SCAN");
            }
        }

        export function triggerDescendAction() {
            const isBoat = player.botType !== 'HIGHTIDE' && player.mode === 'VEHICLE' && ((player.targetBoatMorph ?? 0) > 0.5 || (player.boatMorph ?? 0) > 0.4);
            const isFlying = !isBoat && (((player.botType === 'BLADES' || player.botType === 'STRATOSPHERE') && (player.mode === 'VEHICLE' || player.mode === 'DINO')) ||
                             (player.botType === 'QUICKSHADOW' && player.mode === 'VEHICLE' && isBotDocked('QUICKSHADOW')) ||
                             (isCustomBotFlyingVehicle(player.botType) && player.mode === 'VEHICLE') ||
                             (isCustomBotFlyingDino(player.botType) && player.mode === 'DINO') ||
                             isBotFlyingHiddenVehicle(player.botType, player.mode));
            if (isFlying) {
                const wasAirborne = (player.flightAlt || 0) > 0.35;
                const minAlt = player.botType === 'STRATOSPHERE' && player.mode === 'VEHICLE' ? 0 : 2;
                player.flightAlt = Math.max(minAlt, player.flightAlt - 12);
                sfx.playFlightDescend();
                if (player.botType === 'STRATOSPHERE' && player.mode === 'VEHICLE' && wasAirborne && player.flightAlt <= 0.35) {
                    player.flightAlt = 0;
                    player.grounded = true;
                    sfx.playTireSqueal();
                    spawnBurstParticles(player.pos.x, player.pos.y + 0.4, player.pos.z, 0xe2e8f0, 14, 1.4);
                    showToast("TOUCHDOWN!", "Stratosphere landed on tricycle gear — ready to taxi!");
                    syncHUDToActiveBot();
                }
            }
        }

        export function toggleSiren() {
            if (player.botType !== 'HEATWAVE' && player.botType !== 'CHASE') return;
            sfx.init();
            player.sirenActive = !player.sirenActive;
            if (player.sirenActive) {
                sfx.playSirenPulse();
            }
            syncHUDToActiveBot();
        }

        export function restoreSessionState() {
            const unlockedBots = getUnlockedPlayableBots();

            // 1. Restore Player Bot Selection
            const savedBot = progression.playerBotType;
            if (savedBot && BOT_METADATA[savedBot] && unlockedBots.includes(savedBot)) {
                player.botType = savedBot;
            } else {
                player.botType = 'BOULDER';
                progression.playerBotType = 'BOULDER';
            }

            // 2. Restore Buddy Bot Selection
            const savedBuddy = progression.buddyBotType;
            if (savedBuddy && BOT_METADATA[savedBuddy] && unlockedBots.includes(savedBuddy) && savedBuddy !== player.botType) {
                buddyBot.botType = savedBuddy;
            } else {
                const fallbacks = unlockedBots.filter(b => b !== player.botType);
                buddyBot.botType = fallbacks.length > 0 ? fallbacks[0] : (player.botType === 'BOULDER' ? 'HEATWAVE' : 'BOULDER');
                progression.buddyBotType = buddyBot.botType;
            }

            // 3. Restore Mega Rig Docking
            ALL_PLAYABLE_BOTS.forEach(b => {
                const isMega = isBotDocked(b);
                if (botRigs && botRigs[b]) setBotRigMega(botRigs[b], isMega);
                if (WORLD_MEGA_ATTACHMENTS && WORLD_MEGA_ATTACHMENTS[b]) {
                    WORLD_MEGA_ATTACHMENTS[b].visible = !(player.botType === b && isMega);
                }
            });

            // 4. Restore Player Mode & Morph Values
            const savedMode = progression.playerMode || 'BOT';
            const bExtRestore = buddyBot as BuddyStateExt;
            const restoredHiddenCfg = getBotHiddenVehicleMode(player.botType);
            if (savedMode === 'HIDDEN_VEHICLE' && restoredHiddenCfg) {
                player.mode = 'HIDDEN_VEHICLE';
                player.morph = 1.0;
                player.targetMorph = 1.0;
                player.dinoMorph = 0.0;
                player.targetDinoMorph = 0.0;
                player.hiddenMorph = 1.0;
                player.targetHiddenMorph = 1.0;
                bExtRestore.mode = 'VEHICLE';
                buddyBot.morph = 1.0;
                buddyBot.targetMorph = 1.0;
                buddyBot.dinoMorph = 0.0;
                buddyBot.targetDinoMorph = 0.0;
                if (restoredHiddenCfg.canFly) {
                    player.flightAlt = restoredHiddenCfg.defaultFlightAlt ?? 16;
                    player.grounded = false;
                }
            } else if (savedMode === 'VEHICLE') {
                player.mode = 'VEHICLE';
                player.morph = 1.0;
                player.targetMorph = 1.0;
                player.dinoMorph = 0.0;
                player.targetDinoMorph = 0.0;
                bExtRestore.mode = 'VEHICLE';
                buddyBot.morph = 1.0;
                buddyBot.targetMorph = 1.0;
                buddyBot.dinoMorph = 0.0;
                buddyBot.targetDinoMorph = 0.0;
                if (player.botType === 'BLADES' || (player.botType === 'QUICKSHADOW' && isBotDocked('QUICKSHADOW'))) {
                    player.flightAlt = 16;
                    player.grounded = false;
                }
            } else if (savedMode === 'DINO') {
                player.mode = 'DINO';
                player.morph = 0.0;
                player.targetMorph = 0.0;
                player.dinoMorph = 1.0;
                player.targetDinoMorph = 1.0;
                bExtRestore.mode = 'DINO';
                buddyBot.morph = 0.0;
                buddyBot.targetMorph = 0.0;
                buddyBot.dinoMorph = 1.0;
                buddyBot.targetDinoMorph = 1.0;
                if (player.botType === 'BLADES') {
                    player.flightAlt = 18;
                    player.grounded = false;
                }
            } else {
                player.mode = 'BOT';
                player.morph = 0.0;
                player.targetMorph = 0.0;
                player.dinoMorph = 0.0;
                player.targetDinoMorph = 0.0;
                bExtRestore.mode = 'BOT';
                buddyBot.morph = 0.0;
                buddyBot.targetMorph = 0.0;
                buddyBot.dinoMorph = 0.0;
                buddyBot.targetDinoMorph = 0.0;
            }

            // 5. Restore Map Position & Heading
            if (progression.playerPosition && Number.isFinite(progression.playerPosition.x) && Number.isFinite(progression.playerPosition.z)) {
                const px = Math.max(-2300, Math.min(2300, progression.playerPosition.x));
                const pz = Math.max(-2300, Math.min(2300, progression.playerPosition.z));
                const groundY = getSurfaceHeight(px, pz);
                const py = Math.max(groundY + 0.1, Number.isFinite(progression.playerPosition.y) ? progression.playerPosition.y : groundY + 0.1);
                const heading = Number.isFinite(progression.playerPosition.heading) ? progression.playerPosition.heading : 0;

                player.pos.set(px, py, pz);
                player.heading = heading;

                const backDist = 7.5;
                const sideDist = 4.2;
                buddyBot.heading = heading;
                buddyBot.pos.set(
                    px - Math.sin(heading) * backDist - Math.cos(heading) * sideDist,
                    py,
                    pz - Math.cos(heading) * backDist + Math.sin(heading) * sideDist
                );

                if (camera) {
                    camera.position.set(
                        px + Math.sin(heading) * 16,
                        py + 8,
                        pz + Math.cos(heading) * 16
                    );
                    camera.lookAt(px, py + 3.2, pz);
                }
            }

            // 5B. Enforce environment/mode safety invariants (e.g., no Submarine/Train on dry land or Bot stranded in deep water)
            enforceEnvironmentModeRules(true);

            // 6. Update bot rigs visual transforms immediately
            const now = performance.now();
            const rig = botRigs?.[player.botType];
            if (rig) {
                applyBotRigMorph(rig, player.morph, player.dinoMorph, 0, 0, 0, now, 0, player.boatMorph || 0, 0, player.hiddenMorph || 0);
            }
            const bRig = botRigs?.[buddyBot.botType];
            if (bRig) {
                applyBotRigMorph(bRig, buddyBot.morph, buddyBot.dinoMorph, 0, 0, 0, now, 0);
            }

            updateBotRosterUI();
            syncVisitingAutobotsVisibility();
            syncHUDToActiveBot();
            renderMinimap();
        }

if (typeof window !== 'undefined') {
    window.speakBotCatchphrase = speakBotCatchphrase;
    window.syncHUDToActiveBot = syncHUDToActiveBot;
    window.getUnlockedPlayableBots = getUnlockedPlayableBots;
    window.updateBotRosterUI = updateBotRosterUI;
    window.cycleBuddyBot = cycleBuddyBot;
    window.unlockAndSwitchBot = unlockAndSwitchBot;
    window.setBuddyBot = setBuddyBot;
    window.switchRescueBot = switchRescueBot;
    window.enforceEnvironmentModeRules = enforceEnvironmentModeRules;
    window.updateAllBotTransforms = updateAllBotTransforms;
    window.setPlayerMode = setPlayerMode;
    window.dockHighTideMegabot = dockHighTideMegabot;
    window.undockHighTideMegabot = undockHighTideMegabot;
    window.dockOptimusMegabot = dockOptimusMegabot;
    window.undockOptimusMegabot = undockOptimusMegabot;
    window.dockBotMegabot = dockBotMegabot;
    window.undockBotMegabot = undockBotMegabot;
    window.dockActiveBotMegabot = dockActiveBotMegabot;
    window.undockActiveBotMegabot = undockActiveBotMegabot;
    window.triggerTransform = triggerTransform;
    window.toggleHiddenVehicleMode = toggleHiddenVehicleMode;
    window.triggerPrimaryAction = triggerPrimaryAction;
    window.triggerSecondaryAction = triggerSecondaryAction;
    window.triggerDescendAction = triggerDescendAction;
    window.toggleSiren = toggleSiren;
    window.restoreSessionState = restoreSessionState;
}
