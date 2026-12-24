// The low approach passes below the last quarter of the climbing turn.
// Points are [east, south, deck elevation] in metres, as in track-runtime.
const spiral = Array.from({ length: 27 }, (_, i) => {
  const angle = i * Math.PI / 12;
  const radius = 92 + 28 * (i / 26) ** 2;
  return [radius * Math.sin(angle), 118 + radius * Math.cos(angle), 10 + i * 2.4];
});

export const route = [
  [-250, 210, 16], [-180, 210, 16], [-110, 210, 12], [-52, 210, 9],
  ...spiral,
  [136, 190, 73], [225, 186, 60], [302, 150, 42], [333, 72, 22],
  [311, 0, 14], [261, -72, 18], [254, -136, 31], [267, -204, 39],
  // Keep the approach and lip flat. Drop away after the first hoop so
  // speed carries the car over the water to the lower landing straight.
  [213, -274, 32], [131, -290, 25], [55, -290, 25], [15, -290, 25],
  [-15, -290, 25], [-55, -290, 18], [-100, -290, 11],
  [-136, -290, 11], [-224, -280, 14], [-300, -224, 12], [-317, -145, 8],
  [-275, -72, 13], [-262, -12, 25], [-307, 53, 33], [-342, 122, 26],
  [-317, 186, 18],
].map(([x, z, y]) => [x, z, y, 'b']);

// Ease the outside edge up before each turn. Offsets to the driver's
// right are positive. The shared car roll limit is .35 rad.
const banks = [
  // Approach, full bank, release, level again, signed angle in degrees.
  [.074, .113, .319, .346, 19],
  [.382, .417, .486, .514, 13],
  [.514, .533, .55, .566, -11],
  [.566, .58, .611, .635, 16],
  [.753, .789, .833, .854, 13],
  [.854, .876, .891, .917, -15],
  [.917, .943, .967, .997, 14],
];
export function crossfall(s, off, T) {
  const u = s / T.TOTAL;
  for (const [a, b, c, d, degrees] of banks) {
    if (u < a || u > d) continue;
    const t = Math.min(1, (u - a) / (b - a), (d - u) / (d - c));
    return off * Math.tan(degrees * Math.PI / 180) * t * t * (3 - 2 * t);
  }
  return 0;
}
