/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Events Directory Page (with Event Likes extra feature & filtering)
 */
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EmptyState, ErrorState, LoadingState } from '../components/FeedbackStates';
import { formatAgeEligibility, formatFee } from '../utils/formatters';
import type { EventItem, EventLocationSummary, PaginationInfo } from '../types';

export default function EventsPage() {
  const { setMeta } = useAuth();
  const { pushToast } = useToast();

  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [district, setDistrict] = useState('');
  const [activityType, setActivityType] = useState('');
  const [feePreference, setFeePreference] = useState('any');
  const [page, setPage] = useState(1);

  const [events, setEvents] = useState<EventItem[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 18,
    total: 0,
    totalPages: 1,
  });
  const [districts, setDistricts] = useState<string[]>([]);
  const [activityTypes, setActivityTypes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyLikeId, setBusyLikeId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedKeyword(keyword);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [keyword]);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getEvents({
        keyword: debouncedKeyword || undefined,
        district: district || undefined,
        activityType: activityType || undefined,
        feePreference,
        page,
        limit: 18,
      });
      setEvents(res.events);
      setPagination(res.pagination);
      setDistricts(res.facets.districts);
      setActivityTypes(res.facets.activityTypes);
      setMeta(res.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events.');
    } finally {
      setLoading(false);
    }
  }, [debouncedKeyword, district, activityType, feePreference, page, setMeta]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const handleToggleLike = async (eventId: string) => {
    setBusyLikeId(eventId);
    try {
      const res = await api.toggleEventLike(eventId);
      setEvents((prev) =>
        prev.map((ev) =>
          ev._id === eventId
            ? { ...ev, likedByMe: res.liked, likeCount: res.likeCount }
            : ev
        )
      );
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Unable to update like.',
        'error'
      );
    } finally {
      setBusyLikeId(null);
    }
  };

  const reset = () => {
    setKeyword('');
    setDistrict('');
    setActivityType('');
    setFeePreference('any');
    setPage(1);
  };

  const getLocationId = (loc: string | EventLocationSummary): string =>
    typeof loc === 'string' ? loc : loc._id;

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
        <div>
          <h1 className="h3 fw-bold mb-1">Community Recreation &amp; Sports Events</h1>
          <p className="text-muted-custom mb-0">
            Browse all {pagination.total} stored LCSD programmes and like your
            favourites.
          </p>
        </div>
        <div className="d-flex gap-2">
          <Link to="/lucky" className="btn btn-outline-teal btn-sm">
            I&apos;m Feeling Lucky
          </Link>
          <Link to="/recommendations" className="btn btn-teal btn-sm">
            Get Recommendations
          </Link>
        </div>
      </div>

      <section className="app-card p-3 p-md-4 mb-4" aria-label="Filter events">
        <div className="row g-3 align-items-end">
          <div className="col-12 col-md-4">
            <label htmlFor="ev-keyword" className="form-label fw-semibold mb-1">
              Keyword
            </label>
            <input
              id="ev-keyword"
              type="search"
              className="form-control"
              placeholder="Search title, activity type, or venue…"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </div>

          <div className="col-12 col-sm-6 col-md-3">
            <label htmlFor="ev-type" className="form-label fw-semibold mb-1">
              Activity Type
            </label>
            <select
              id="ev-type"
              className="form-select"
              value={activityType}
              onChange={(e) => {
                setActivityType(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Activity Types</option>
              {activityTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="col-12 col-sm-6 col-md-2">
            <label htmlFor="ev-district" className="form-label fw-semibold mb-1">
              District
            </label>
            <select
              id="ev-district"
              className="form-select"
              value={district}
              onChange={(e) => {
                setDistrict(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Districts</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="col-12 col-sm-6 col-md-2">
            <label htmlFor="ev-fee" className="form-label fw-semibold mb-1">
              Fee
            </label>
            <select
              id="ev-fee"
              className="form-select"
              value={feePreference}
              onChange={(e) => {
                setFeePreference(e.target.value);
                setPage(1);
              }}
            >
              <option value="any">Any Fee</option>
              <option value="free">Free Only</option>
              <option value="under50">HK$50 or less</option>
              <option value="under100">HK$100 or less</option>
            </select>
          </div>

          <div className="col-12 col-sm-6 col-md-1 d-grid">
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={reset}
            >
              Reset
            </button>
          </div>
        </div>
      </section>

      {error && <ErrorState message={error} onRetry={loadEvents} />}
      {loading && <LoadingState message="Loading stored events…" />}

      {!loading && !error && events.length === 0 && (
        <EmptyState
          title="No Events Match Your Filters"
          description="Try clearing one or more filter criteria to see more stored programmes."
          action={
            <button type="button" className="btn btn-teal" onClick={reset}>
              Reset Filters
            </button>
          }
        />
      )}

      {!loading && !error && events.length > 0 && (
        <>
          <div className="row g-3 mb-4">
            {events.map((ev) => (
              <div key={ev._id} className="col-12 col-md-6 col-xl-4">
                <article className="app-card p-3 h-100 d-flex flex-column justify-content-between">
                  <div>
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <h2 className="h6 fw-bold mb-0">{ev.title}</h2>
                      <button
                        type="button"
                        className={`btn btn-sm flex-shrink-0 ${
                          ev.likedByMe ? 'btn-danger' : 'btn-outline-secondary'
                        }`}
                        disabled={busyLikeId === ev._id}
                        onClick={() => handleToggleLike(ev._id)}
                        aria-pressed={Boolean(ev.likedByMe)}
                      >
                        {ev.likedByMe ? '♥' : '♡'} {ev.likeCount || 0}
                      </button>
                    </div>

                    <div className="mb-2 small">
                      <Link
                        to={`/locations/${getLocationId(ev.location)}`}
                        className="fw-semibold text-decoration-none"
                      >
                        📍 {ev.venueName}
                      </Link>
                      {ev.district && (
                        <span className="text-muted-custom ms-2">
                          ({ev.district})
                        </span>
                      )}
                    </div>

                    <div className="d-flex flex-wrap gap-1 mb-2 small">
                      {ev.activityType && (
                        <span className="badge text-bg-secondary">
                          {ev.activityType}
                        </span>
                      )}
                      <span className="badge text-bg-success">
                        {formatFee(ev.fee)}
                      </span>
                      <span className="badge text-bg-light border text-dark">
                        {formatAgeEligibility(ev.minAge, ev.maxAge)}
                      </span>
                    </div>

                    <p className="small mb-2">
                      <strong>When:</strong> {ev.scheduleDisplay}
                    </p>
                    <p className="small text-muted-custom mb-2">
                      {ev.description}
                    </p>
                  </div>

                  <div className="pt-2 border-top small text-muted-custom">
                    <strong>Presenter:</strong> {ev.presenter}
                  </div>
                </article>
              </div>
            ))}
          </div>

          <nav
            aria-label="Events pagination"
            className="d-flex justify-content-between align-items-center"
          >
            <span className="small text-muted-custom">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total}{' '}
              total events)
            </span>
            <div className="btn-group">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                &larr; Previous
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() =>
                  setPage((p) => Math.min(pagination.totalPages, p + 1))
                }
              >
                Next &rarr;
              </button>
            </div>
          </nav>
        </>
      )}
    </div>
  );
}
