import { API_BASE_URL } from '../config';

// The backend powers itself off when nobody is using it. Opening the site starts
// it again through api/wake.js, so it is usually ready by the time someone signs in.

const GIVE_UP_MS = 4 * 60 * 1000;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A powered-off server doesn't refuse connections, it never answers, so every
// check needs its own timeout.
const isUp = async (timeoutMs) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetch(`${API_BASE_URL}/health`, { signal: controller.signal, cache: 'no-store' });
        return response.ok;
    } catch {
        return false;
    } finally {
        clearTimeout(timer);
    }
};

/** Returns false when the server is still shutting down and must be asked again. */
const requestStart = async () => {
    const response = await fetch('/api/wake', { method: 'POST' });
    if (response.status === 409) return false;
    if (!response.ok) throw new Error(`Could not start the server (${response.status})`);
    return true;
};

const start = async () => {
    const deadline = Date.now() + GIVE_UP_MS;
    let requested = await requestStart();
    while (Date.now() < deadline) {
        if (await isUp(3000)) return;
        await wait(requested ? 1000 : 5000);
        if (!requested) requested = await requestStart();
    }
    throw new Error('The server did not start in time');
};

let pending = null; // shared, so the home and sign-in pages follow the same start
let startedAt = 0;

/** When the current start began (ms since epoch), or 0 if none is running. */
export const serverStartedAt = () => startedAt;

/**
 * Resolves once the backend answers, starting it if needed: true if it had to be
 * started, false if it was already up. Rejects if it could not be started.
 */
export const ensureServer = () => {
    pending ??= (async () => {
        if (await isUp(4000)) return false;
        startedAt = Date.now();
        await start();
        return true;
    })().finally(() => {
        pending = null;
        startedAt = 0;
    });
    return pending;
};
