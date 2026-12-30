// Bars (live and raw) grow from the centre line toward the sign of the value.
export const barStyle = (v: number) =>
  `left: ${v < 0 ? 50 + v * 50 : 50}%; width: ${Math.abs(v) * 50}%`;
