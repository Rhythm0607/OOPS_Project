export interface Coordinates { lat: number; lng: number }

class LocationService {
	// Stub distance using Haversine
	distanceKm(a: Coordinates, b: Coordinates): number {
		const R = 6371;
		const dLat = ((b.lat - a.lat) * Math.PI) / 180;
		const dLon = ((b.lng - a.lng) * Math.PI) / 180;
		const la1 = (a.lat * Math.PI) / 180;
		const la2 = (b.lat * Math.PI) / 180;
		const x = Math.sin(dLat / 2) ** 2 + Math.sin(dLon / 2) ** 2 * Math.cos(la1) * Math.cos(la2);
		return 2 * R * Math.asin(Math.sqrt(x));
	}
}

export const locationService = new LocationService();
