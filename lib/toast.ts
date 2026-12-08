import { toast as ding } from "@yusufceng1z/ding-react";

// The app's one way to say something briefly. Every action calls `toast()`
// with a title, an optional line under it, and a variant; Ding draws it as a
// spring-animated pill with a soft tone. The call shape is the UI kit's old
// one, so no call site changed when the renderer did.
//
// One habit did change: a quick toast shown while another quick toast is
// still open morphs it in place rather than stacking under it. Two things
// worth saying at once are therefore said in one toast (see use-create-entry).

export type ToastVariant = "default" | "success" | "warning" | "danger" | "info";

export type ToastOptions = {
  title: string;
  description?: string;
  variant?: ToastVariant;
  /** ms before it closes on its own; 0 keeps it until dismissed. */
  duration?: number;
};

const SOUND_KEY = "kayv:toast-sound";

/** Errors stay long enough to read, then go; a pile of held pills helps nobody. */
const DANGER_MS = 8000;

export function toast(options: ToastOptions): string {
  const { title, description, variant = "default", duration } = options;
  switch (variant) {
    case "success":
      return ding.success(title, { description, duration });
    case "danger":
      return ding.error(title, { description, duration: duration ?? DANGER_MS });
    case "warning":
      return ding.warning(title, { description, duration });
    case "info":
    case "default":
      return ding.info(title, { description, duration });
  }
}

/** Closes one toast by the id `toast()` returned, or every toast with no id. */
export function dismissToast(id?: string): void {
  ding.dismiss(id);
}

/** Whether toasts play their tone; per device, on unless switched off. */
export function toastSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

/** Switches the tone on or off and remembers it on this device. */
export function setToastSound(enabled: boolean): void {
  try {
    window.localStorage.setItem(SOUND_KEY, enabled ? "on" : "off");
  } catch {
    // Storage blocked: the choice lasts for this visit only.
  }
  ding.configure({ sound: enabled, volume: 0.35 });
}

/**
 * Called once at mount: the motion and the tone every toast shares. Position
 * and theme are the Toaster component's, so they live in one place.
 */
export function configureToasts(): void {
  ding.configure({
    sound: toastSoundEnabled(),
    volume: 0.35,
    // A quick, settled spring: arrives with a little life, never bounces twice.
    springs: {
      enter: { stiffness: 420, damping: 32, mass: 1 },
      morph: { stiffness: 380, damping: 30, mass: 1 },
      stack: { stiffness: 320, damping: 30, mass: 1 },
    },
  });
}
