import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../api.ts";

/** The signed-in person, or null when nobody is signed in. */
export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        return await api.me();
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: 15_000,
  });
}

/** Refreshes everything that can change when a loan or item changes. */
export function useRefreshAll(): () => void {
  const client = useQueryClient();
  return useCallback(() => {
    for (const key of ["me", "summary", "items", "item", "my-items", "loans", "loan", "chain", "notifications"]) {
      void client.invalidateQueries({ queryKey: [key] });
    }
  }, [client]);
}

/**
 * Form values that survive leaving the screen and coming back (mobile use is
 * full of interruptions). Kept for the browser session only.
 */
export function useDraft<T>(key: string, initial: T): [T, (next: T) => void, () => void] {
  const storageKey = `bif-draft:${key}`;
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      return saved ? ({ ...initial, ...JSON.parse(saved) } as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(value));
    } catch {
      // Storage can be unavailable (private mode); the form still works.
    }
  }, [storageKey, value]);
  const clear = useCallback(() => {
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      // nothing to clear
    }
  }, [storageKey]);
  return [value, setValue, clear];
}

/** Names the screen in the browser tab and history, so it is identifiable outside the page too. */
export function useScreen(title: string): void {
  useEffect(() => {
    document.title = `${title} · Borrow It Forward`;
  }, [title]);
}
