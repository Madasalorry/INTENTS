/**
 * A ring pill described by its middle angle and its length, so the middle never moves when the length
 * changes (degrees clockwise from 12 o'clock). Import-free so tests can load it directly.
 */
export function centredSpan(centre: number, length: number): { from: number; to: number } {
  return { from: centre - length / 2, to: centre + length / 2 };
}
