import {
  dataUrlBytes,
  fitWithin,
  IMAGE_ATTEMPTS,
  IMAGE_MAX_BYTES,
} from "@/lib/playground/theme-logic";

export type ImageResult = { ok: true; dataUrl: string } | { ok: false; message: string };

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("unreadable"));
    };
    image.src = url;
  });
}

/**
 * Downscale a picture in a canvas (longest side up to 1000 px, JPEG at about 0.7) and make
 * it smaller still until it fits the size the playground is willing to save.
 */
export async function prepareBackgroundImage(file: File, fill: string): Promise<ImageResult> {
  if (!file.type.startsWith("image/")) {
    return { ok: false, message: "That file is not a picture. Try a JPEG, PNG or WebP." };
  }
  let image: HTMLImageElement;
  try {
    image = await loadImage(file);
  } catch {
    return { ok: false, message: "That picture could not be read. Try a different file." };
  }
  const naturalWidth = image.naturalWidth || image.width;
  const naturalHeight = image.naturalHeight || image.height;
  if (!naturalWidth || !naturalHeight) {
    return { ok: false, message: "That picture has no size, so it cannot be used." };
  }
  for (const [side, quality] of IMAGE_ATTEMPTS) {
    const { width, height } = fitWithin(naturalWidth, naturalHeight, side);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return { ok: false, message: "This browser cannot resize pictures here." };
    context.fillStyle = fill;
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    if (dataUrlBytes(dataUrl) <= IMAGE_MAX_BYTES) return { ok: true, dataUrl };
  }
  return {
    ok: false,
    message: "That picture is too detailed to keep in this browser. Try a smaller or simpler one.",
  };
}

/**
 * False only when localStorage is reachable but has no room for this much text. A blocked
 * store returns true: the design then simply lives in memory (the page says so itself).
 */
export function canStore(value: string): boolean {
  const key = "intents.playground.probe";
  try {
    window.localStorage.setItem(key, value);
    window.localStorage.removeItem(key);
    return true;
  } catch (error) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Nothing to clean up.
    }
    return !(
      error instanceof DOMException &&
      (error.name === "QuotaExceededError" ||
        error.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
        error.code === 22)
    );
  }
}
