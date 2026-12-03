'use client';

import { useSyncExternalStore } from 'react';

/** The visitor is pressing and holding the hero. */
export const heroHoldState = { current: false };

/**
 * The hero demo is "searching". The road speeds up, but the hero itself stays
 * put (it does not hide its content the way a real hold does).
 */
export const heroBoostState = { current: false };

type Listener = () => void;
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function setHeroHoldState(active: boolean) {
  if (heroHoldState.current === active) return;
  heroHoldState.current = active;
  emit();
}

export function setHeroBoostState(active: boolean) {
  if (heroBoostState.current === active) return;
  heroBoostState.current = active;
  emit();
}

export function subscribeHeroHold(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** True only while the visitor is holding. The hero uses this for its own walkthrough. */
export function useHeroHoldOnly() {
  return useSyncExternalStore(
    subscribeHeroHold,
    () => heroHoldState.current,
    () => false,
  );
}

/**
 * True while holding OR while the demo is searching. The road (Hyperspeed)
 * already uses this hook to speed up, so the demo gets that effect for free.
 */
export function useHeroHold() {
  return useSyncExternalStore(
    subscribeHeroHold,
    () => heroHoldState.current || heroBoostState.current,
    () => false,
  );
}