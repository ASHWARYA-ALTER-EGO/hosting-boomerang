// The motion of the hero letter, kept apart from the drawing so it can be tested.
// `p` is the position in the loop, from 0 to 1.

export const clamp = (n) => Math.min(1, Math.max(0, n));

// Smootherstep: starts and ends gently, with no sudden change of speed.
export const quint = (t) => t * t * t * (t * (6 * t - 15) + 10);

// Overshoots a little, then settles. Used for the stamps landing.
export const settle = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

const curve = (a, control, b, t) => [
  (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * control[0] + t ** 2 * b[0],
  (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * control[1] + t ** 2 * b[1],
];

// The five parts of the loop.
const OUT = [0.04, 0.3];
const BUMP = [0.3, 0.38];
const HOME = [0.38, 0.6];
const WAIT = [0.6, 0.64];
const AGAIN = [0.64, 0.88];

const progress = ([from, to], p) => clamp((p - from) / (to - from));

/**
 * Where the letter is, how far it is turned and how big it is.
 * Out to the server, a small bounce when it is refused, a spinning curve home,
 * a short wait at the desk, then out again.
 */
export function letterAt(p, { A, B, C, bend }) {
  if (p < BUMP[0]) {
    return { at: mix(A, B, quint(progress(OUT, p))), lean: 0, size: 1 };
  }

  if (p < HOME[0]) {
    const u = progress(BUMP, p);
    const kick = Math.sin(u * Math.PI) * (1 - u);
    const length = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const back = [((A[0] - B[0]) / length) * 16 * kick, ((A[1] - B[1]) / length) * 16 * kick];
    return { at: [B[0] + back[0], B[1] + back[1]], lean: 9 * Math.sin(u * Math.PI * 3) * (1 - u), size: 1 };
  }

  if (p < WAIT[0]) {
    const t = quint(progress(HOME, p));
    return { at: curve(B, bend, C, t), lean: -360 * t, size: 1 };
  }

  if (p < AGAIN[0]) {
    return { at: C, lean: 0, size: 1 + 0.1 * Math.sin(progress(WAIT, p) * Math.PI) };
  }

  return { at: mix(C, B, quint(progress(AGAIN, p))), lean: 0, size: 1 };
}

// How visible the letter is: it fades in at the shop and out at the server.
export const letterOpacity = (p) => quint(clamp(p / 0.03)) * (1 - quint(clamp((p - 0.97) / 0.02)));

/**
 * A stamp shows from `from` to `to`. It lands a little large and settles, so it
 * looks pressed down, then fades out near the end.
 */
export function stampLook(p, from, to) {
  const opacity = clamp((p - from) / 0.015) * (1 - quint(clamp((p - to) / 0.03)));
  const scale = 1 + 0.35 * (1 - settle(clamp((p - from) / 0.045)));
  return { opacity, scale };
}
