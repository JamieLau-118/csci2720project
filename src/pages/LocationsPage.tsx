/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Locations Page (User Actions 1, 2, 3, 5)
 * - Dynamic filtering by keywords (debounced), district/area, and Haversine distance
 * - Synchronized live map AND sortable table (Name, Distance, Event Count asc/desc)
 * - Favourite toggle synchronized across pages
 */
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLocationFilters, type SortField } from '../context/FilterContext';
import { useToast } from '../context/ToastContext';
import { FilterBar } from '../components/FilterBar';
import { LocationMap } from '../components/LocationMap';
import { EmptyState, ErrorState, LoadingState } from '../components/FeedbackStates';
import { formatDistance } from '../utils/formatters';
import type { LocationItem } from '../types';

export default function LocationsPage() {
  const navigate = useNavigate();
  const { user, setMeta, toggleFavourite } = useAuth();
  const { pushToast } = useToast();
  const {
    keyword,
    district,
    maxDistance,
    sortBy,
    sortOrder,
    toggleSort,
    userCoords,
    requestGeolocation,
    resetFilters,
  } = useLocationFilters();

  const [debouncedKeyword, setDebouncedKeyword] = useState(keyword);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(true);
  const [busyFavId, setBusyFavId] = useState<string | null>(null);

  // Debounce keyword input by 250ms
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedKeyword(keyword);
    }, 250);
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
        sortBy,
        sortOrder,
      });
      setLocations(res.locations);
      setDistricts(res.districts);
      setMeta(res.meta);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load locations.'
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedKeyword, district, maxDistance, sortBy, sortOrder, userCoords, setMeta]);

  useEffect(() => {
    void loadLocations();
  }, [loadLocations]);

  const handleSortClick = (field: SortField) => {
    if (field === 'distance' && !userCoords) {
      requestGeolocation();
    }
    toggleSort(field);
  };

  const handleToggleFav = async (loc: LocationItem) => {
    setBusyFavId(loc._id);
    try {
      const nowFav = await toggleFavourite(loc._id);
      setLocations((prev) =>
        prev.map((item) =>
          item._id === loc._id ? { ...item, isFavourite: nowFav } : item
        )
      );
      pushToast(
        nowFav
          ? `Added ${loc.name} to favourites.`
          : `Removed ${loc.name} from favourites.`,
        'success'
      );
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Could not update favourite.',
        'error'
      );
    } finally {
      setBusyFavId(null);
    }
  };

  const renderSortIndicator = (field: SortField) => {
    if (sortBy !== field) return <span aria-hidden="true">↕</span>;
    return (
      <span aria-hidden="true" className="text-info">
        {sortOrder === 'asc' ? '▲' : '▼'}
      </span>
    );
  };

  const getAriaSort = (field: SortField): 'ascending' | 'descending' | 'none' => {
    if (sortBy !== field) return 'none';
    return sortOrder === 'asc' ? 'ascending' : 'descending';
  };

  const favSet = new Set(user?.favourites || []);
  const syncedLocations = locations.map((loc) => ({
    ...loc,
    isFavourite: favSet.has(loc._id),
  }));

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
        <div>
          <h1 className="h3 fw-bold mb-1">Hong Kong LCSD Sports Centres</h1>
          <p className="text-muted-custom mb-0">
            Browse, sort, and filter official venues with synchronized list and
            map views.
          </p>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={() => setShowMap((prev) => !prev)}
            aria-expanded={showMap}
          >
            {showMap ? 'Hide Live Map' : 'Show Live Map'}
          </button>
          <Link to="/map" className="btn btn-teal btn-sm">
            Full Map View
          </Link>
        </div>
      </div>

      <FilterBar districts={districts} resultCount={syncedLocations.length} />

      {showMap && !error && (
        <section className="mb-4" aria-label="Synchronized locations map">
          <LocationMap
            locations={syncedLocations}
            userCoords={userCoords}
            height={360}
            onSelectLocation={(id) => navigate(`/locations/${id}`)}
          />
        </section>
      )}

      {error && <ErrorState message={error} onRetry={loadLocations} />}

      {loading && <LoadingState message="Loading sports centres from MongoDB…" />}

      {!loading && !error && syncedLocations.length === 0 && (
        <EmptyState
          title="No Matching Sports Centres"
          description="Try broadening your keyword search, switching districts, or increasing the distance cap."
          action={
            <button type="button" className="btn btn-teal" onClick={resetFilters}>
              Reset All Filters
            </button>
          }
        />
      )}

      {!loading && !error && syncedLocations.length > 0 && (
        <section className="app-card overflow-hidden" aria-label="Locations table">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th scope="col" aria-sort={getAriaSort('name')}>
                    <button
                      type="button"
                      className="sort-header-btn"
                      onClick={() => handleSortClick('name')}
                    >
                      Location Name {renderSortIndicator('name')}
                    </button>
                  </th>
                  <th scope="col">District</th>
                  <th scope="col" aria-sort={getAriaSort('distance')}>
                    <button
                      type="button"
                      className="sort-header-btn"
                      onClick={() => handleSortClick('distance')}
                    >
                      Distance (km) {renderSortIndicator('distance')}
                    </button>
                  </th>
                  <th scope="col" aria-sort={getAriaSort('eventCount')}>
                    <button
                      type="button"
                      className="sort-header-btn"
                      onClick={() => handleSortClick('eventCount')}
                    >
                      Events {renderSortIndicator('eventCount')}
                    </button>
                  </th>
                  <th scope="col" className="text-end">
                    Favourite
                  </th>
                </tr>
              </thead>
              <tbody>
                {syncedLocations.map((loc) => (
                  <tr key={loc._id}>
                    <td>
                      <Link
                        to={`/locations/${loc._id}`}
                        className="fw-semibold text-decoration-none"
                      >
                        {loc.name}
                      </Link>
                      {loc.address && (
                        <div className="small text-muted-custom">
                          {loc.address}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="badge text-bg-secondary">
                        {loc.district}
                      </span>
                    </td>
                    <td>
                      {loc.distanceKm !== null ? (
                        <span className="fw-medium">
                          {formatDistance(loc.distanceKm)}
                        </span>
                      ) : (
                        <span className="text-muted-custom small">
                          Enable location
                        </span>
                      )}
                    </td>
                    <td>
                      <Link
                        to={`/locations/${loc._id}`}
                        className="badge rounded-pill text-bg-info text-decoration-none"
                      >
                        {loc.eventCount} event{loc.eventCount === 1 ? '' : 's'}
                      </Link>
                    </td>
                    <td className="text-end">
                      <button
                        type="button"
                        className={`btn btn-sm ${
                          loc.isFavourite
                            ? 'btn-warning'
                            : 'btn-outline-secondary'
                        }`}
                        disabled={busyFavId === loc._id}
                        onClick={() => handleToggleFav(loc)}
                        aria-pressed={loc.isFavourite}
                        aria-label={
                          loc.isFavourite
                            ? `Remove ${loc.name} from favourites`
                            : `Add ${loc.name} to favourites`
                        }
                      >
                        {loc.isFavourite ? '★ Saved' : '☆ Save'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
