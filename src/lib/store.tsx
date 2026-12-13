import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { PaRequest, Persisted, Settings } from "../types";
import { isSampleRequest } from "./requestModel";
import { buildSample } from "./sample";
import { defaultSettings } from "./settings";
import { loadState, parseImport, saveState } from "./storage";

interface StoreValue extends Persisted {
  toast: string | null;
  storageError: string | null;
  recovered: boolean;
  saveRequest: (request: PaRequest) => void;
  patchRequest: (id: string, updater: (request: PaRequest) => PaRequest) => void;
  deleteRequest: (id: string) => void;
  updateSettings: (settings: Settings) => void;
  importJson: (raw: string) => string | null;
  clearAll: () => void;
  removeSample: () => void;
  loadSample: () => void;
  dismissPrivacy: () => void;
  showPrivacy: () => void;
  flash: (message: string) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [boot] = useState(loadState);
  const [state, setState] = useState<Persisted>(boot.state);
  const [toast, setToast] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const result = saveState(state);
    setStorageError(result.ok ? null : result.error);
  }, [state]);

  const flash = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const saveRequest = useCallback((request: PaRequest) => {
    setState((current) => {
      const exists = current.requests.some((item) => item.id === request.id);
      const next = { ...request, updatedAt: new Date().toISOString() };
      return {
        ...current,
        requests: exists ? current.requests.map((item) => (item.id === next.id ? next : item)) : [next, ...current.requests],
      };
    });
    flash("Saved in this browser");
  }, [flash]);

  const patchRequest = useCallback((id: string, updater: (request: PaRequest) => PaRequest) => {
    setState((current) => ({
      ...current,
      requests: current.requests.map((request) =>
        request.id === id ? { ...updater(request), id: request.id, updatedAt: new Date().toISOString() } : request,
      ),
    }));
  }, []);

  const deleteRequest = useCallback((id: string) => {
    setState((current) => ({ ...current, requests: current.requests.filter((request) => request.id !== id) }));
    flash("Request removed from this browser");
  }, [flash]);

  const updateSettings = useCallback((settings: Settings) => {
    setState((current) => ({ ...current, settings }));
  }, []);

  const importJson = useCallback((raw: string) => {
    const parsed = parseImport(raw, stateRef.current.settings);
    if (!parsed.ok) return parsed.error;
    setState((current) => ({ ...current, requests: parsed.requests, settings: parsed.settings }));
    flash("Import replaced the data in this browser");
    return null;
  }, [flash]);

  const clearAll = useCallback(() => {
    setState((current) => ({
      ...current,
      requests: [],
      settings: defaultSettings(),
    }));
    flash("Local data cleared");
  }, [flash]);

  const removeSample = useCallback(() => {
    setState((current) => ({ ...current, requests: current.requests.filter((request) => !isSampleRequest(request)) }));
    flash("Sample cases removed");
  }, [flash]);

  const loadSample = useCallback(() => {
    setState((current) => ({
      ...current,
      requests: [...current.requests.filter((request) => !isSampleRequest(request)), ...buildSample(new Date())],
    }));
    flash("Sample cases loaded");
  }, [flash]);

  const dismissPrivacy = useCallback(() => setState((current) => ({ ...current, privacyDismissed: true })), []);
  const showPrivacy = useCallback(() => setState((current) => ({ ...current, privacyDismissed: false })), []);

  const value = useMemo<StoreValue>(
    () => ({
      ...state,
      toast,
      storageError,
      recovered: boot.recovered,
      saveRequest,
      patchRequest,
      deleteRequest,
      updateSettings,
      importJson,
      clearAll,
      removeSample,
      loadSample,
      dismissPrivacy,
      showPrivacy,
      flash,
    }),
    [
      state,
      toast,
      storageError,
      boot.recovered,
      saveRequest,
      patchRequest,
      deleteRequest,
      updateSettings,
      importJson,
      clearAll,
      removeSample,
      loadSample,
      dismissPrivacy,
      showPrivacy,
      flash,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useStore must be used inside StoreProvider");
  return value;
}
