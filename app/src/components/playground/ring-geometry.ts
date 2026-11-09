/** Shared motion and ring geometry for the playground mockups. */
export const spring = { type: "spring", stiffness: 260, damping: 28 } as const;

export const CX = 130;

function polar(r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return [CX + r * Math.sin(rad), CX - r * Math.cos(rad)] as const;
}

/** An arc from one angle to another. `sweep` 1 runs clockwise, 0 counter-clockwise. */
export function arc(r: number, from: number, to: number, sweep: 0 | 1 = 1) {
  const [x0, y0] = polar(r, from);
  const [x1, y1] = polar(r, to);
  const span = Math.abs(to - from);
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${span > 180 ? 1 : 0} ${sweep} ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
