import { isDismissal } from "@/lib/share";

// Hands a generated file to the person: a download in a browser, the system
// share sheet in the Android build (a WebView cannot download). One place
// for both so every export behaves the same.

export type SaveOutcome = "saved" | "dismissed" | "failed";

type SaveFileOptions = {
  /** Shown as the share sheet's title on a phone. */
  title: string;
  /** A MIME type for the browser download, e.g. "application/json". */
  mime: string;
  /** Text to send alongside the file where the share target shows one. */
  text?: string;
};

/** Text content, UTF-8, to base64 for the native filesystem plugin. */
function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

/** Saves text as a file named `filename`. */
export async function saveTextFile(filename: string, text: string, options: SaveFileOptions): Promise<SaveOutcome> {
  return saveFile(filename, { text }, options);
}

/** Saves a data URL (an image, say) as a file named `filename`. */
export async function saveDataUrl(filename: string, dataUrl: string, options: SaveFileOptions): Promise<SaveOutcome> {
  return saveFile(filename, { dataUrl }, options);
}

async function saveFile(
  filename: string,
  content: { text?: string; dataUrl?: string },
  options: SaveFileOptions
): Promise<SaveOutcome> {
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (Capacitor.isNativePlatform()) {
      const { Filesystem, Directory } = await import("@capacitor/filesystem");
      const { Share } = await import("@capacitor/share");
      const data = content.dataUrl !== undefined ? content.dataUrl.split(",")[1] : toBase64(content.text ?? "");
      await Filesystem.writeFile({ path: filename, data, directory: Directory.Cache });
      const { uri } = await Filesystem.getUri({ path: filename, directory: Directory.Cache });
      await Share.share({ title: options.title, text: options.text, files: [uri] });
      return "saved";
    }
    const href =
      content.dataUrl ??
      URL.createObjectURL(new Blob([content.text ?? ""], { type: `${options.mime};charset=utf-8` }));
    const a = document.createElement("a");
    a.href = href;
    a.download = filename;
    a.click();
    if (!content.dataUrl) setTimeout(() => URL.revokeObjectURL(href), 10_000);
    return "saved";
  } catch (err) {
    if (isDismissal(err)) return "dismissed";
    // The toast stays short; the reason is here for whoever is debugging.
    console.error(`Couldn't save ${filename}`, err);
    return "failed";
  }
}
