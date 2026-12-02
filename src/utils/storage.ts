import type { HostStandState } from '../types/hostStand';
import { createSeedState } from '../data/seedState';

const STORAGE_KEY = 'couverts_host_stand_v1';

export function loadHostStandState(): HostStandState {
  if (typeof window === 'undefined') {
    return createSeedState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createSeedState();
    }
    const parsed = JSON.parse(raw) as Partial<HostStandState>;
    if (!Array.isArray(parsed.tables) || !Array.isArray(parsed.waitlist)) {
      return createSeedState();
    }
    return {
      tables: parsed.tables,
      waitlist: parsed.waitlist,
    };
  } catch {
    return createSeedState();
  }
}

export function saveHostStandState(state: HostStandState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota or storage restriction errors silently
  }
}

export function clearHostStandState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
