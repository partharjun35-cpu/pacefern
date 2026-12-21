"use client";

import { useEffect, useState } from "react";

const UPDATE_INTERVAL_MS = 30 * 60 * 1000;

type NativeWindow = Window & {
  Capacitor?: { isNativePlatform?: () => boolean };
  __TAURI_INTERNALS__?: unknown;
  isTauri?: boolean;
};

function isNativeShell(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as NativeWindow;
  try {
    if (w.Capacitor?.isNativePlatform?.()) return true;
  } catch {
    // Ignore bridge errors and fall through to the Tauri checks.
  }
  return w.isTauri === true || typeof w.__TAURI_INTERNALS__ !== "undefined";
}

function userIsEditing(): boolean {
  const active = document.activeElement as HTMLElement | null;
  if (active) {
    const tag = active.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || active.isContentEditable) {
      return true;
    }
  }
  const fields = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
    "input, textarea, select",
  );
  for (const field of fields) {
    if (
      field instanceof HTMLInputElement &&
      ["hidden", "checkbox", "radio", "button", "submit", "reset", "file"].includes(field.type)
    ) {
      continue;
    }
    if (field.value.trim() !== "") return true;
  }
  return false;
}

/**
 * Registers the static-assets-only service worker for the website.
 *
 * Native shells (Capacitor and Tauri) load the live site over the network.
 * The worker is removed there so they can never keep an old build.
 */
export function PwaRegister() {
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    if (isNativeShell()) {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())))
        .catch(() => {});
      if ("caches" in window) {
        window.caches
          .keys()
          .then((keys) =>
            Promise.all(keys.filter((key) => key.startsWith("pacefern-")).map((key) => window.caches.delete(key))),
          )
          .catch(() => {});
      }
      return;
    }

    let disposed = false;
    let registration: ServiceWorkerRegistration | null = null;
    let hadController = Boolean(navigator.serviceWorker.controller);
    let reloading = false;

    const onControllerChange = () => {
      if (!hadController) {
        hadController = true;
        return;
      }
      if (disposed || reloading) return;
      if (userIsEditing()) {
        setUpdateReady(true);
        return;
      }
      reloading = true;
      window.location.reload();
    };

    const checkForUpdate = () => {
      if (!registration) return;
      registration.update().catch(() => {});
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") checkForUpdate();
    };

    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    const register = async () => {
      try {
        const reg = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });
        if (disposed) return;
        registration = reg;

        if (reg.waiting) reg.waiting.postMessage({ type: "SKIP_WAITING" });

        reg.addEventListener("updatefound", () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (installing.state === "installed" && navigator.serviceWorker.controller) {
              installing.postMessage({ type: "SKIP_WAITING" });
            }
          });
        });

        if (navigator.onLine) checkForUpdate();
      } catch {
        // The website works normally without a service worker.
      }
    };

    void register();

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", checkForUpdate);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") checkForUpdate();
    }, UPDATE_INTERVAL_MS);

    return () => {
      disposed = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", checkForUpdate);
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  if (!updateReady) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-3 z-[100] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-line bg-panel p-3 pl-4 shadow-[var(--shadow-pop)] sm:bottom-5"
    >
      <p className="text-[13px] font-semibold text-ink">A new version of PACEFERN is ready.</p>
      <button type="button" onClick={() => window.location.reload()} className="btn btn-primary btn-sm shrink-0">
        Reload
      </button>
    </div>
  );
}
