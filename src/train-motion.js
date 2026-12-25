const cruise = 3.55;
const route = 234;
const braking = 2.4;
const departure = 2;
const dwell = 5;
const delay = dwell + (braking + departure) / 2;
const cycle = route / cruise + delay;

export function trainDistanceAt(time, startDistance, stop) {
  const clock = time + startDistance / cruise;
  const elapsed = ((clock % cycle) + cycle) % cycle;
  const brakingStarts = stop / cruise - braking / 2;
  const brakingEnds = brakingStarts + braking;
  const departureStarts = brakingEnds + dwell;
  const departureEnds = departureStarts + departure;

  if (elapsed < brakingStarts) return elapsed * cruise;
  if (elapsed < brakingEnds) {
    const remaining = brakingEnds - elapsed;
    return stop - cruise * remaining ** 2 / (2 * braking);
  }
  if (elapsed < departureStarts) return stop;
  if (elapsed < departureEnds) {
    const accelerating = elapsed - departureStarts;
    return stop + cruise * accelerating ** 2 / (2 * departure);
  }
  return (elapsed - delay) * cruise;
}
