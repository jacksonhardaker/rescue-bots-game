// Offline Service Worker Registration, Version Update Detection & Safe-Save Refresh
import { saveProgression } from '../progression/progression.js';
import { saveGameSettings } from '../settings/settings.js';
import { savePlayerMapPosition } from '../game/loop.js';
import { SVG_ICONS } from '../ui/icons.js';
import { bindButton } from '../ui/hud.js';
import { sfx } from '../audio/soundFX.js';

let _registration: ServiceWorkerRegistration | null = null;
let _waitingWorker: ServiceWorker | null = null;
let _isRefreshing = false;
let _uiBound = false;
let _lastUpdateCheckMs = 0;

const UPDATE_CHECK_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes
const UPDATE_CHECK_MIN_GAP_MS = 60 * 1000; // Throttle visibility/online checks to 60s

/**
 * Synchronously flushes all player progress, active position/bot/mode,
 * custom bots, and graphics/audio/control settings to localStorage
 * right before activating an updated Service Worker and refreshing.
 */
export function saveAllProgressBeforeRefresh(): void {
    try {
        savePlayerMapPosition(true);
    } catch (e) {
        console.warn('[offline-sw] savePlayerMapPosition failed before refresh:', e);
    }
    try {
        saveProgression({ immediate: true });
    } catch (e) {
        console.warn('[offline-sw] saveProgression failed before refresh:', e);
    }
    try {
        saveGameSettings();
    } catch (e) {
        console.warn('[offline-sw] saveGameSettings failed before refresh:', e);
    }
}

export function showUpdateAvailableBanner(worker?: ServiceWorker | null): void {
    if (worker) _waitingWorker = worker;
    const banner = document.getElementById('sw-update-banner');
    if (!banner) return;
    banner.classList.remove('hidden');
}

export function hideUpdateAvailableBanner(): void {
    const banner = document.getElementById('sw-update-banner');
    if (!banner) return;
    banner.classList.add('hidden');
}

export function applyPendingServiceWorkerUpdate(): void {
    if (_isRefreshing) return;
    _isRefreshing = true;

    const refreshBtn = document.getElementById('btn-sw-refresh') as HTMLButtonElement | null;
    if (refreshBtn) {
        refreshBtn.disabled = true;
        refreshBtn.textContent = 'SAVING...';
    }

    // 1. Guarantee all progress & settings are flushed to localStorage BEFORE activating/reloading
    saveAllProgressBeforeRefresh();

    const triggerReload = () => {
        window.location.reload();
    };

    const waiting = _waitingWorker || _registration?.waiting || null;
    if (waiting && 'serviceWorker' in navigator) {
        let reloaded = false;
        const safeReload = () => {
            if (reloaded) return;
            reloaded = true;
            triggerReload();
        };

        navigator.serviceWorker.addEventListener('controllerchange', safeReload, { once: true });
        waiting.postMessage({ type: 'SKIP_WAITING' });

        // Safety fallback in case controllerchange already fired or browser delays activation
        window.setTimeout(safeReload, 2200);
    } else {
        triggerReload();
    }
}

export async function checkForGameUpdate(force = false): Promise<boolean> {
    if (!_registration && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        try {
            const existing = await navigator.serviceWorker.getRegistration('./');
            if (existing) {
                _registration = existing;
                attachRegistrationListeners(existing);
            }
        } catch {
            // Ignore
        }
    }
    if (!_registration) return false;
    const now = Date.now();
    if (!force && now - _lastUpdateCheckMs < UPDATE_CHECK_MIN_GAP_MS) {
        return Boolean(_registration.waiting);
    }
    _lastUpdateCheckMs = now;
    try {
        await _registration.update();
        if (_registration.waiting) {
            showUpdateAvailableBanner(_registration.waiting);
            return true;
        }
    } catch {
        // Offline or network unreachable — silent no-op so offline play is uninterrupted
    }
    return false;
}

function bindUpdateBannerUI(): void {
    if (_uiBound || typeof document === 'undefined') return;
    _uiBound = true;

    const iconEl = document.getElementById('sw-update-icon');
    if (iconEl) {
        iconEl.innerHTML = SVG_ICONS.UPDATE_REFRESH || SVG_ICONS.RESET || '';
    }

    bindButton('btn-sw-refresh', () => {
        if (typeof sfx?.playWaypointTap === 'function') sfx.playWaypointTap();
        applyPendingServiceWorkerUpdate();
    });

    bindButton('btn-sw-dismiss', () => {
        if (typeof sfx?.playWaypointTap === 'function') sfx.playWaypointTap();
        hideUpdateAvailableBanner();
    });
}

function attachRegistrationListeners(reg: ServiceWorkerRegistration): void {
    // If an updated worker is already waiting (e.g., user dismissed earlier), show the prompt
    if (reg.waiting && navigator.serviceWorker.controller) {
        showUpdateAvailableBanner(reg.waiting);
    }

    reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        const onStateChange = () => {
            // Only prompt when an existing controller is being replaced (not first-ever install)
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                showUpdateAvailableBanner(reg.waiting || installing);
            }
        };
        if (installing.state === 'installed') {
            onStateChange();
        } else {
            installing.addEventListener('statechange', onStateChange);
        }
    });
}

export function initOfflineServiceWorker(): void {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
    bindUpdateBannerUI();

    if (!('serviceWorker' in navigator)) return;

    // Service workers require HTTPS or localhost/127.0.0.1 (skip file:// or Vite dev server)
    const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const isSecure = window.location.protocol === 'https:' || isLocalhost;
    if (!isSecure) return;

    // Skip SW registration during Vite HMR dev mode so live reload stays instant
    const viteEnv = (import.meta as unknown as { env?: { DEV?: boolean } }).env;
    if (viteEnv?.DEV) return;

    const onRegistrationReady = (reg: ServiceWorkerRegistration) => {
        if (_registration === reg) return;
        _registration = reg;
        attachRegistrationListeners(reg);

        // Check periodically & when returning online or foregrounding the tab
        window.setInterval(() => {
            void checkForGameUpdate(false);
        }, UPDATE_CHECK_INTERVAL_MS);

        window.addEventListener('online', () => {
            void checkForGameUpdate(true);
        });

        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                void checkForGameUpdate(false);
            }
        });
    };

    // Attach to any existing registration immediately (works even when launched completely offline)
    navigator.serviceWorker
        .getRegistration('./')
        .then((existing) => {
            if (existing) onRegistrationReady(existing);
        })
        .catch(() => {});

    navigator.serviceWorker
        .register('./sw.js', { scope: './', updateViaCache: 'none' })
        .then(onRegistrationReady)
        .catch((err) => {
            if (!_registration) {
                console.warn('[offline-sw] Service Worker registration skipped:', err);
            }
        });
}
