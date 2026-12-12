import { useEffect, useRef, useState } from "react";

const DEVICE_KEY = "wc-reminder-device";
const ENABLED_KEY = "wc-reminder-enabled";
const configUrl = "/api/reminders/config";

function readStorage(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storeEnabled(enabled: boolean) {
  try {
    localStorage.setItem(ENABLED_KEY, enabled ? "1" : "0");
  } catch {}
}

function newDeviceKey() {
  const stored = readStorage(DEVICE_KEY);
  if (stored && /^[a-f0-9]{64}$/.test(stored)) return stored;
  const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  localStorage.setItem(DEVICE_KEY, key);
  return key;
}

function browserSupport() {
  if (typeof window === "undefined")
    return { supported: false, installFirst: false };
  const appleMobile =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  const installFirst = appleMobile && !standalone;
  return {
    installFirst,
    supported:
      !installFirst &&
      window.isSecureContext &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window,
  };
}

interface Config {
  publicKey: string | null;
  utcHour: number;
}

interface ReadingState {
  completedOn: string | null;
  paused: boolean;
}

async function postReminder(path: string, payload: object) {
  const response = await fetch(`/api/reminders/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10_000),
    keepalive: path === "state",
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(
      data?.error || "The reminder service could not be reached.",
    );
  }
  return response.json() as Promise<{ enabled: boolean }>;
}

function localProgress(progress: ReadingState) {
  return {
    ...progress,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  };
}

async function registerReminderWorker() {
  await navigator.serviceWorker.register("/reminder-worker.js");
  let timer: number | undefined;
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(
          () =>
            reject(
              new Error(
                "The notification service did not start. Refresh the page and try again.",
              ),
            ),
          10_000,
        );
      }),
    ]);
  } finally {
    window.clearTimeout(timer);
  }
}

function localWindow(hour: number) {
  const start = new Date();
  start.setUTCHours(hour, 0, 0, 0);
  if (start.getTime() + 3_600_000 <= Date.now())
    start.setUTCDate(start.getUTCDate() + 1);
  const end = new Date(start.getTime() + 3_600_000);
  const format = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${format.format(start)}–${format.format(end)}`;
}

export function useDailyReminder(
  settingsOpen: boolean,
  completedOn: ReadingState["completedOn"],
  paused: boolean,
) {
  const [{ supported, installFirst }] = useState(browserSupport);
  const [config, setConfig] = useState<Config | null>(null);
  const [configFailed, setConfigFailed] = useState(false);
  const [enabled, setEnabled] = useState(
    () => readStorage(ENABLED_KEY) === "1" && Boolean(readStorage(DEVICE_KEY)),
  );
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const progress = useRef({ completedOn, paused });
  progress.current = { completedOn, paused };

  useEffect(() => {
    if (!settingsOpen || !supported) return;
    const controller = new AbortController();
    fetch(configUrl, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Reminder config unavailable");
        return response.json() as Promise<Config>;
      })
      .then((data) => {
        if (
          !Number.isInteger(data.utcHour) ||
          data.utcHour < 0 ||
          data.utcHour > 23
        )
          throw new Error("Invalid reminder configuration");
        setConfig(data);
        setConfigFailed(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setConfigFailed(true);
      });
    return () => controller.abort();
  }, [settingsOpen, supported]);

  useEffect(() => {
    if (!enabled || !supported) return;
    const deviceKey = readStorage(DEVICE_KEY);
    if (!deviceKey) return;
    let mounted = true;
    const sync = async () => {
      try {
        if (Notification.permission !== "granted") {
          await postReminder("disable", { deviceKey });
          if (mounted) {
            setEnabled(false);
            storeEnabled(false);
            setNotice("Browser permission for reminders was turned off.");
          }
          return;
        }
        const result = await postReminder("state", {
          deviceKey,
          ...localProgress({ completedOn, paused }),
        });
        if (mounted && !result.enabled) {
          setEnabled(false);
          storeEnabled(false);
          setNotice(
            "This device’s subscription expired. Turn on reminders to reconnect it.",
          );
        }
      } catch {
        // A later focus or progress update can retry after a connection loss.
      }
    };
    void sync();
    window.addEventListener("focus", sync);
    return () => {
      mounted = false;
      window.removeEventListener("focus", sync);
    };
  }, [completedOn, enabled, paused, supported]);

  async function enable() {
    if (!supported || !config?.publicKey || busy) return;
    setBusy(true);
    setNotice("");
    let created: PushSubscription | undefined;
    try {
      const permission =
        Notification.permission === "default"
          ? await Notification.requestPermission()
          : Notification.permission;
      if (permission !== "granted") {
        setNotice(
          permission === "denied"
            ? "Allow notifications for Wird al-Quran in your browser settings to continue."
            : "Choose Allow in the browser prompt to turn on reminders.",
        );
        return;
      }
      const deviceKey = newDeviceKey();
      const registration = await registerReminderWorker();
      const existing = await registration.pushManager.getSubscription();
      const subscription =
        existing ??
        (created = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: Uint8Array.from(
            atob(config.publicKey.replace(/-/g, "+").replace(/_/g, "/")),
            (character) => character.charCodeAt(0),
          ),
        }));
      await postReminder("enable", {
        deviceKey,
        subscription: subscription.toJSON(),
        ...localProgress(progress.current),
      });
      storeEnabled(true);
      setEnabled(true);
      setNotice("Daily reminders are on for this device.");
    } catch (error) {
      await created?.unsubscribe().catch(() => {});
      setNotice(
        error instanceof Error && error.name === "Error"
          ? error.message
          : "Couldn’t turn on notifications. Check browser permissions and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    const deviceKey = readStorage(DEVICE_KEY);
    if (!deviceKey || busy) return;
    setBusy(true);
    setNotice("");
    try {
      const outcomes = await Promise.allSettled([
        postReminder("disable", { deviceKey }),
        navigator.serviceWorker
          .getRegistration()
          .then(async (registration) =>
            (await registration?.pushManager.getSubscription())?.unsubscribe(),
          ),
      ]);
      if (outcomes.every(({ status }) => status === "rejected"))
        throw new Error("Couldn’t turn off reminders. Please try again.");
      storeEnabled(false);
      setEnabled(false);
      setNotice("Daily reminders are off for this device.");
    } catch {
      setNotice("Couldn’t turn off reminders. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function preview() {
    try {
      const registration = await registerReminderWorker();
      await registration.showNotification("A moment for your daily Wird", {
        body: "This is what your daily reminder will look like.",
        icon: "/quran-icon-192.png",
        tag: "daily-wird-preview",
      });
      setNotice("Preview notification sent.");
    } catch {
      setNotice("The browser couldn’t show a preview notification.");
    }
  }

  return {
    enabled,
    busy,
    notice,
    supported,
    installFirst,
    available: !!config?.publicKey,
    loading: config === null && !configFailed,
    schedule: config ? localWindow(config.utcHour) : "",
    enable,
    disable,
    preview,
  };
}
