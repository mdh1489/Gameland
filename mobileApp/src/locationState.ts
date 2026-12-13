import * as Location from 'expo-location';
import { findState } from './usStates';
export async function detectLocationState(): Promise<string> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') throw new Error('Location permission is off. Select your state below.');
  const position = await Location.getCurrentPositionAsync({accuracy: Location.Accuracy.Balanced});
  const addresses = await Location.reverseGeocodeAsync(position.coords);
  for (const address of addresses) {
    if (address.isoCountryCode?.toUpperCase() !== 'US') continue;
    const state = findState(address.region);
    if (state) return state;
  }
  throw new Error('Could not identify a U.S. state. Select your state below.');
}
