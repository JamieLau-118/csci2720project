/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Favourite Locations View (User Action 5)
 */
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLocationFilters } from '../context/FilterContext';
import { useToast } from '../context/ToastContext';
import { EmptyState, ErrorState, LoadingState } from '../components/FeedbackStates';
import { formatDistance } from '../utils/formatters';
import type { LocationItem } from '../types';

export default function FavouritesPage() {
  const { toggleFavourite } = useAuth();
  const { userCoords } = useLocationFilters();
  const { pushToast } = useToast();

  const [favourites, setFavourites] = useState<LocationItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const loadFavourites = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getFavourites(userCoords);
      setFavourites(res.favourites);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load favourites.'
      );
    } finally {
      setLoading(false);
    }
  }, [userCoords]);

  useEffect(() => {
    void loadFavourites();
  }, [loadFavourites]);

  const handleRemove = async (loc: LocationItem) => {
    setRemovingId(loc._id);
    try {
      await toggleFavourite(loc._id);
      setFavourites((prev) => prev.filter((item) => item._id !== loc._id));
      pushToast(`Removed ${loc.name} from favourites.`, 'info');
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Could not remove favourite.',
        'error'
      );
    } finally {
      setRemovingId(null);
    }
  };

  const filtered = favourites.filter((loc) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      loc.name.toLowerCase().includes(q) ||
      loc.district.toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">My Favourite Sports Centres</h1>
          <p className="text-muted-custom mb-0">
            Quick access to venues you have saved to your account.
          </p>
        </div>
        <Link to="/locations" className="btn btn-outline-teal btn-sm">
          Browse All Locations
        </Link>
      </div>

      {favourites.length > 0 && (
        <div className="mb-3" style={{ maxWidth: 360 }}>
          <label htmlFor="fav-search" className="visually-hidden">
            Search your favourite venues
          </label>
          <input
            id="fav-search"
            type="search"
            className="form-control"
            placeholder="Filter your saved venues…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      )}

      {error && <ErrorState message={error} onRetry={loadFavourites} />}
      {loading && <LoadingState message="Loading your saved favourites…" />}

      {!loading && !error && favourites.length === 0 && (
        <EmptyState
          title="No Favourite Locations Yet"
          description="Save any Hong Kong Sports Centre from the Locations list or a venue detail page to see it here."
          action={
            <Link to="/locations" className="btn btn-teal">
              Explore Sports Centres
            </Link>
          }
        />
      )}

      {!loading && !error && favourites.length > 0 && filtered.length === 0 && (
        <EmptyState
          title="No Matching Favourites"
          description="None of your saved venues match that search."
          action={
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => setSearch('')}
            >
              Clear Search
            </button>
          }
        />
      )}

      {!loading && !error && filtered.length > 0 && (
        <section className="app-card overflow-hidden">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th scope="col">Venue Name</th>
                  <th scope="col">District</th>
                  {userCoords && <th scope="col">Distance (km)</th>}
                  <th scope="col">Events</th>
                  <th scope="col" className="text-end">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((loc) => (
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
                    {userCoords && <td>{formatDistance(loc.distanceKm)}</td>}
                    <td>
                      <span className="badge rounded-pill text-bg-info">
                        {loc.eventCount} event{loc.eventCount === 1 ? '' : 's'}
                      </span>
                    </td>
                    <td className="text-end">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        disabled={removingId === loc._id}
                        onClick={() => handleRemove(loc)}
                      >
                        {removingId === loc._id ? 'Removing…' : 'Remove'}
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
