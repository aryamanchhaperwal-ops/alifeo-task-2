import { AppError } from './errors';

export interface GeoPoint {
  type: 'Point';
  coordinates: [number, number]; // [longitude, latitude]
}

export function validateCoordinates(lng: number, lat: number): [number, number] {
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
    throw new AppError(422, 'INVALID_COORDINATES', 'Coordinates must be finite numbers.');
  }
  if (lng < -180 || lng > 180 || lat < -90 || lat > 90) {
    throw new AppError(
      422,
      'INVALID_COORDINATES',
      'Coordinates out of bounds. Longitude must be between -180 and 180, latitude between -90 and 90.'
    );
  }
  if (lng === 0 && lat === 0) {
    throw new AppError(422, 'INVALID_COORDINATES', 'Placeholder [0, 0] coordinates are not permitted.');
  }
  return [lng, lat];
}

export function buildGeoPoint(lng: number, lat: number): GeoPoint {
  const coordinates = validateCoordinates(lng, lat);
  return {
    type: 'Point',
    coordinates
  };
}
