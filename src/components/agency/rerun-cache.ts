"use client";
/**
 * P4 · Browser-side cache for expensive AI reruns (Gemini / Exa), e.g. the same brief PDF or the same
 * test clip uploaded again during rehearsals. Keyed by a SHA-256 of the file bytes; falls back to
 * name + size + lastModified where crypto.subtle is missing (plain-http LAN address on a phone).
 * localStorage only: per browser, survives reloads, never shared or sent anywhere.
 */
const PREFIX = "hs:p4:rerun:";
const TTL_MS = 24 * 60 * 60 * 1000;

export async function fileKey(file: File): Promise<string> {
  try {
    if (globalThis.crypto?.subtle) {
      const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
      return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch {
    /* fall through */
  }
  return `${file.name}|${file.size}|${file.lastModified}`;
}

export function urlKey(url: string): string {
  return url.trim().toLowerCase().replace(/\/+$/, "");
}

export function readCache<T>(kind: string, key: string): T | null {
  try {
    const raw = localStorage.getItem(PREFIX + kind + ":" + key);
    if (!raw) return null;
    const { at, value } = JSON.parse(raw) as { at: number; value: T };
    if (Date.now() - at > TTL_MS) {
      localStorage.removeItem(PREFIX + kind + ":" + key);
      return null;
    }
    return value;
  } catch {
    return null;
  }
}

export function writeCache<T>(kind: string, key: string, value: T): void {
  try {
    localStorage.setItem(PREFIX + kind + ":" + key, JSON.stringify({ at: Date.now(), value }));
  } catch {
    /* storage full or blocked: caching is best-effort */
  }
}

export function dropCache(kind: string, key: string): void {
  try {
    localStorage.removeItem(PREFIX + kind + ":" + key);
  } catch {
    /* ignore */
  }
}
