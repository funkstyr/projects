// Postconditions on the engine's numbers. A NaN or an Infinity here would flow into a Save
// and every settle after it (a NaN interval credits nothing forever; an Infinity of Food per
// kill stops every Fight), so a broken formula throws where it is computed instead.

export function finite(value: number, what: string): number {
  if (!Number.isFinite(value)) {
    throw new Error(`${what} is ${String(value)}, not a finite number`);
  }

  return value;
}

export function positive(value: number, what: string): number {
  if (finite(value, what) <= 0) {
    throw new Error(`${what} is ${String(value)}, not above 0`);
  }

  return value;
}
