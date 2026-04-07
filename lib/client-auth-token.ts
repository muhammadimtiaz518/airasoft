"use client";

const STORAGE_KEY = "airasoft_auth_token";

export function setStoredAuthToken(token: string | null | undefined): void {
  if (typeof window === "undefined") return;
  if (!token) {
    localStorage.removeItem(STORAGE_KEY);
    return;
  }
  localStorage.setItem(STORAGE_KEY, token);
}

export function getStoredAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  const token = localStorage.getItem(STORAGE_KEY);
  return token?.trim() ? token : null;
}

export function clearStoredAuthToken(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}
