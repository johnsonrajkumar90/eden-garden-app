/*
 * One app, two modes. "travel" shows homestays, resorts, pet stays and places; "pg" shows PG & Hostels (indigo look).
 * Services and Group trips are in both.
 * - Signed out: the first screen asks which one; the app shows that mode.
 * - Signed in: a PG account (owns a PG, or has a My PG linked or waiting) opens in PG mode, any other in travel.
 *   Switching by hand lasts until the app is closed. Signing out goes back to the first screen.
 */
import { AppState, useAppState } from './state';

export type AppMode = 'travel' | 'pg';

export const PG_INDIGO = '#3730A3';
export const PG_GRAD = ['#1E1B4B', '#312E81', '#4F46E5'] as const;

export const useMode = () => useAppState('mode');
export const isPg = () => AppState.get().mode === 'pg';
export function setMode(m: AppMode) { if (AppState.get().mode !== m) AppState.set({ mode: m }); }

/** The bottom tabs in each mode. */
export const TABS_TRAVEL = ['explore', 'trips', 'services', 'ai', 'account'] as const;
export const TABS_PG = ['explore', 'services', 'mypg', 'trips', 'account'] as const;
export const tabsFor = (m: AppMode): readonly string[] => (m === 'pg' ? TABS_PG : TABS_TRAVEL);
