/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Dedicated Full Map View (User Actions 2 & 3)
 * Shares synchronized filter state with LocationsPage.
 */
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLocationFilters } from '../context/FilterContext';
import { FilterBar } from '../components/FilterBar';
import { LocationMap } from '../components/LocationMap';
import { ErrorState, LoadingState } from '../components/FeedbackStates';
import type { LocationItem } from '../types';

export default function MapPage() {
  const navigate = useNavigate();
  const { user, setMeta } = useAuth();
  const { keyword, district, maxDistance, userCoords } = useLocationFilters();

  const [debouncedKeyword, setDebouncedKeyword] = useState(keyword);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedKeyword(keyword), 250);
    return () => window.clearTimeout(timer);
  }, [keyword]);

  const loadLocations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getLocations({
        keyword: debouncedKeyword || undefined,
        district: district || undefined,
        lat: userCoords?.lat,
        lng: userCoords?.lng,
        maxDistance:
          userCoords && maxDistance ? Number(maxDistance) : undefined,
      });
      setLocations(res.locations);
      setDistricts(res.districts);
      setMeta(res.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load map data.');
    } finally {
      setLoading(false);
    }
  }, [debouncedKeyword, district, maxDistance, userCoords, setMeta]);

  useEffect(() => {
    void loadLocations();
  }, [loadLocations]);

  const favSet = new Set(user?.favourites || []);
  const syncedLocations = locations.map((loc) => ({
    ...loc,
    isFavourite: favSet.has(loc._id),
  }));

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
        <div>
          <h1 className="h3 fw-bold mb-1">Interactive Venues Map</h1>
          <p className="text-muted-custom mb-0">
            Click any Sports Centre pin to inspect event counts and jump
            directly to its detail view.
          </p>
        </div>
        <Link to="/locations" className="btn btn-outline-teal btn-sm">
          Back to Table View
        </Link>
      </div>

      <FilterBar districts={districts} resultCount={syncedLocations.length} />

      <div className="d-flex flex-wrap gap-3 small mb-3 text-muted-custom">
        <span>
          <strong style={{ color: '#0f766e' }}>●</strong> Sports Centre
        </span>
        <span>
          <strong style={{ color: '#d97706' }}>●</strong> Saved Favourite
        </span>
        <span>
          <strong style={{ color: '#2563eb' }}>●</strong> Your Location (when
          enabled)
        </span>
      </div>

      {error && <ErrorState message={error} onRetry={loadLocations} />}
      {loading && <LoadingState message="Loading map markers…" />}

      {!loading && !error && (
        <LocationMap
          locations={syncedLocations}
          userCoords={userCoords}
          height={560}
          onSelectLocation={(id) => navigate(`/locations/${id}`)}
        />
      )}
    </div>
  );
}
