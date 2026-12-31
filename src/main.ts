// Main Entry Point for Griffin Rock Rescue Bots 3D
import * as THREE from 'three';

// State & Core Systems
import { player, buddyBot, botRigs, input, vehicleNPCs } from './state/gameState.js';
import { sfx } from './audio/soundFX.js';
import { gameSettings, loadGameSettings, applyGameSettings, isWinterSeasonActive } from './settings/settings.js';
import { progression, loadProgression, saveProgression } from './progression/progression.js';
import { SVG_ICONS } from './ui/icons.js';

// Rendering & Textures
import { initScene } from './rendering/scene.js';
import * as materials from './rendering/materials.js';
import * as textures from './rendering/textures.js';

// World Systems
import { getTerrainHeight, getSurfaceHeight } from './world/terrain.js';
import { buildTerrainMesh } from './world/terrainMesh.js';
import { initRoads } from './world/roads.js';
import { initRailway, RAIL_STATIONS } from './world/railway.js';
import { initBuildings } from './world/buildings.js';
import { buildInstancedVegetation } from './world/vegetation.js';
import { initProps } from './world/props.js';
import { initDumpsters, activeTrashCans, activeFloatingGarbage } from './world/dumpsters.js';
import { initRefuseCenter, REFUSE_CENTER_POS, REFUSE_TIPPING_PAD } from './world/refuseCenter.js';
import { initTrainPassengers, getCarriedTrainPassengerCount } from './world/trainPassengers.js';
import { initSeasonalWorld, ICE_RINK_POS, XMAS_TREE_POS } from './world/seasonal.js';
import { initBotGarage, openBotGarage, closeBotGarage, GARAGE_POS, GARAGE_PAD_POS } from './world/garage.js';
import {
    initTruckDepot, openTruckDepot, closeTruckDepot, applyAllSavedSemiTrailers,
    TRUCK_DEPOT_POS, TRUCK_DEPOT_PAD_POS
} from './world/truckDepot.js';
import { getCustomWorldActionCounts } from './world/customVehicleActions.js';
import { initAirportAndSecretAlcove, AIRPORT_POS, MEGATRON_HIDEOUT_POS } from './world/airport.js';
import { initWeather, WEATHER_MODES, cycleWeatherMode } from './world/weather.js';
import { initUnderground } from './world/underground.js';
import './world/space.js';
import './world/moon.js';
import { buildHazardSites, beacons, activeParticles, prewarmParticlePool } from './world/emergencies.js';
import { buildEnergonCubes, initGoldenCrests } from './world/collectibles.js';
import { initEmergentRescues } from './world/emergencies.js';
import { initVisitingAutobots, syncVisitingAutobotsVisibility } from './world/allies.js';
import { buildLivingWorldNPCs } from './world/npcs.js';
import { initSurfacePatients } from './world/patients.js';

// Bot Rigs & Player Controls
import { initBotRigs } from './bots/botRigs.js';
import { syncHUDToActiveBot, switchRescueBot, restoreSessionState, initSavedCustomBots } from './physics/player.js';
import { updatePhysics } from './physics/movement.js';

// UI Systems
import { initHUDButtons } from './ui/hud.js';
import { initTacticalMap, openTacticalMap, closeTacticalMap, renderMinimap, renderTacticalMap } from './ui/tacticalMap.js';
import { initSettingsModal, renderSettingsControlsList, syncSettingsUI } from './ui/settingsModal.js';
import { showToast, triggerNPCSpeech } from './ui/dialogs.js';

// Game Loop & Offline Support
import { animate } from './game/loop.js';
import { initOfflineServiceWorker, checkForGameUpdate, showUpdateAvailableBanner, applyPendingServiceWorkerUpdate } from './offline/serviceWorker.js';

// Attach singletons to window for HTML event handlers & debugging
if (typeof window !== 'undefined') {
    Object.assign(window, {
        THREE,
        player,
        buddyBot,
        botRigs,
        input,
        vehicleNPCs,
        sfx,
        gameSettings,
        progression,
        openTacticalMap,
        closeTacticalMap,
        renderMinimap,
        renderTacticalMap,
        renderSettingsControlsList,
        syncSettingsUI,
        showToast,
        triggerNPCSpeech,
        switchRescueBot,
        RAIL_STATIONS,
        REFUSE_CENTER_POS,
        REFUSE_TIPPING_PAD,
        ICE_RINK_POS,
        XMAS_TREE_POS,
        GARAGE_POS,
        GARAGE_PAD_POS,
        openBotGarage,
        closeBotGarage,
        TRUCK_DEPOT_POS,
        TRUCK_DEPOT_PAD_POS,
        openTruckDepot,
        closeTruckDepot,
        getCustomWorldActionCounts,
        AIRPORT_POS,
        MEGATRON_HIDEOUT_POS,
        checkForGameUpdate,
        showUpdateAvailableBanner,
        applyPendingServiceWorkerUpdate,
        activeTrashCans,
        activeFloatingGarbage,
        getCarriedTrainPassengerCount
    });
}

export function initGame() {
    // Fallback redirect for legacy ?botcheck URLs
    if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('botcheck')) {
        const p = new URLSearchParams(location.search);
        p.delete('botcheck');
        const qs = p.toString();
        location.replace('./botcheck.html' + (qs ? '?' + qs : ''));
        return;
    }

    // 1. Initialize Scene & Renderer
    const { scene, camera, renderer } = initScene();

    // 2. Load Settings & Progression
    loadProgression();
    applyGameSettings();

    // 3. Build Island World
    buildTerrainMesh(scene);
    initRoads(scene);
    initRailway(scene);
    initBuildings(scene);
    buildInstancedVegetation(scene);
    initProps(scene);
    initRefuseCenter(scene);
    initBotGarage(scene);
    initTruckDepot(scene);
    initAirportAndSecretAlcove(scene);
    initDumpsters(scene);
    initSeasonalWorld(scene);
    initWeather(scene);
    initUnderground(renderer ?? undefined, camera);

    // 4. Build Bot Models
    initBotRigs(scene);
    initSavedCustomBots(scene);
    applyAllSavedSemiTrailers();

    // 5. Build Quests, Collectibles & Living World
    buildHazardSites(scene);
    buildEnergonCubes(scene);
    initGoldenCrests(scene);
    initEmergentRescues(scene);
    initVisitingAutobots(scene);
    buildLivingWorldNPCs(scene);
    initSurfacePatients(scene);
    initTrainPassengers(scene);

    // 6. Initialize UI & Event Handlers
    initHUDButtons();
    initTacticalMap();
    initSettingsModal();
    initOfflineServiceWorker();

    // 7. Sync Initial State & Restore Session
    restoreSessionState();
    syncHUDToActiveBot();
    syncVisitingAutobotsVisibility();
    renderMinimap();

    // 8. Apply Saved Weather (Defaulting to gentle Winter Snowfall during December!)
    if (progression && typeof cycleWeatherMode === 'function') {
        const initialWeather = (isWinterSeasonActive() && (!progression.weatherMode || progression.weatherMode === 'SUNNY'))
            ? 'SNOW'
            : (progression.weatherMode || 'SUNNY');
        cycleWeatherMode(initialWeather, false);
    }

    // 8B. Pre-warm Particle Pool & Compile WebGL Shaders at Startup (prevents mid-action shader stalls on iPad)
    prewarmParticlePool(scene);
    try {
        renderer?.compile(scene, camera);
    } catch (e) {
        console.warn('WebGL shader pre-compile skipped:', e);
    }

    // 9. Start Main Render & Animation Loop
    requestAnimationFrame(animate);
}

// Auto-run on DOM ready (yield one paint frame so the loading splash renders immediately)
if (typeof window !== 'undefined') {
    const startInit = () => {
        requestAnimationFrame(() => setTimeout(initGame, 0));
    };
    if (document.readyState === 'loading') {
        window.addEventListener('DOMContentLoaded', startInit);
    } else {
        startInit();
    }
}
