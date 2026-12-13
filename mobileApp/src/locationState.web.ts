function containsPoint(ring: number[][], longitude: number, latitude: number) {
  let inside = false;
  for (let i = 1; i < ring.length; i++) {
    const [startX, startY] = ring[i - 1];
    const [endX, endY] = ring[i];
    if ((startY > latitude) !== (endY > latitude)
      && longitude < startX + (endX - startX) * (latitude - startY) / (endY - startY)) {
      inside = !inside;
    }
  }
  return inside;
}

export async function detectLocationState(): Promise<string> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error('Location is unavailable in this browser. Select your state below.');
  }

  const { coords: { longitude, latitude } } = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, error => {
      reject(new Error(error.code === 1
        ? 'Location access is off. Select your state below.'
        : 'Location is unavailable. Select your state below.'));
    }, { timeout: 12000, maximumAge: 60000 });
  });
  const { default: boundaries } = await import('./data/us-state-boundaries.json');
  const match = Object.entries(boundaries).find(([, polygons]) =>
    polygons.some(([outer, ...holes]) =>
      containsPoint(outer, longitude, latitude) && !holes.some(ring => containsPoint(ring, longitude, latitude)),
    ),
  );
  if (!match) throw new Error('Could not identify a U.S. state. Select your state below.');
  return match[0];
}
