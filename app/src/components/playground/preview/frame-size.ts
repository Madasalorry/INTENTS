/** Black bezel around the screen, in px. */
export const BEZEL = 10;

export function frameSize(width: number, height: number) {
  return { width: width + BEZEL * 2, height: height + BEZEL * 2 };
}
