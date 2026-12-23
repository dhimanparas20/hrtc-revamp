import type { Contact, Gender, Passenger } from "./hrtc/handoff";

/** Kept only in this browser, and only after the visitor ticks the box. Never send this anywhere. */
const KEY = "pahadi-passengers";
export const MAX_SAVED = 6;

export interface SavedPerson { name: string; age: string; gender: Gender }
export interface SavedPassengers { people: SavedPerson[]; contact: Contact }

const isText = (v: unknown): v is string => typeof v === "string" && v.length <= 150;

export function parseSaved(raw: string | null): SavedPassengers | null {
  try {
    const { people, contact } = JSON.parse(raw ?? "") as SavedPassengers;
    const valid = Array.isArray(people) && people.length > 0
      && people.every((p) => isText(p.name) && /^\d{1,3}$/.test(p.age) && ["male", "female", "transgender"].includes(p.gender))
      && isText(contact.mobile) && isText(contact.email);
    return valid ? { people: people.slice(0, MAX_SAVED), contact: { mobile: contact.mobile, email: contact.email } } : null;
  } catch {
    return null;
  }
}

/** The newest details come first, with one entry for each name. */
export function mergeSaved(old: SavedPassengers | null, passengers: Passenger[], contact: Contact): SavedPassengers {
  const fresh = passengers.map((p) => ({ name: p.name.trim(), age: p.age, gender: p.gender as Gender }));
  const all = [...fresh, ...(old?.people ?? [])];
  const people = all.filter((p, i) => all.findIndex((o) => o.name.toLowerCase() === p.name.toLowerCase()) === i).slice(0, MAX_SAVED);
  return { people, contact: { mobile: contact.mobile, email: contact.email } };
}

export function readSaved(): SavedPassengers | null {
  try {
    return parseSaved(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function savePassengers(passengers: Passenger[], contact: Contact): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(mergeSaved(readSaved(), passengers, contact)));
  } catch {
    // Storage can be blocked.
  }
}

export function forgetPassengers(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was saved.
  }
}
