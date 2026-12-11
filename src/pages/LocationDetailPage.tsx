/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Individual Location View (User Action 4 + Favourites + Event Likes)
 * Contains:
 *   a. A dedicated Leaflet map showing the location
 *   b. Detailed location metadata & associated LCSD events (with like buttons)
 *   c. Shared user comments where authenticated users can post new comments
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LocationMap } from '../components/LocationMap';
import { EmptyState, ErrorState, LoadingState } from '../components/FeedbackStates';
import {
  formatAgeEligibility,
  formatDateTime,
  formatFee,
} from '../utils/formatters';
import type { CommentItem, EventItem, LocationItem } from '../types';

export default function LocationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, setMeta, toggleFavourite } = useAuth();
  const { pushToast } = useToast();

  const [location, setLocation] = useState<LocationItem | null>(null);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [eventSearch, setEventSearch] = useState('');
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [busyFav, setBusyFav] = useState(false);
  const [busyLikeId, setBusyLikeId] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getLocationById(id);
      setLocation(res.location);
      setEvents(res.events);
      setComments(res.comments);
      setMeta(res.meta);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load location details.'
      );
    } finally {
      setLoading(false);
    }
  }, [id, setMeta]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleFavouriteToggle = async () => {
    if (!location) return;
    setBusyFav(true);
    try {
      const nowFav = await toggleFavourite(location._id);
      setLocation((prev) => (prev ? { ...prev, isFavourite: nowFav } : null));
      pushToast(
        nowFav
          ? `Added ${location.name} to your favourites.`
          : `Removed ${location.name} from your favourites.`,
        'success'
      );
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Failed to update favourites.',
        'error'
      );
    } finally {
      setBusyFav(false);
    }
  };

  const handleLikeToggle = async (eventId: string) => {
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
        err instanceof Error ? err.message : 'Could not update event like.',
        'error'
      );
    } finally {
      setBusyLikeId(null);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!location) return;
    setCommentError(null);
    const trimmed = commentText.trim();
    if (!trimmed) {
      setCommentError('Please write a comment before posting.');
      return;
    }

    setPostingComment(true);
    try {
      const res = await api.addComment(location._id, trimmed);
      setComments((prev) => [res.comment, ...prev]);
      setCommentText('');
      pushToast('Your comment has been posted.', 'success');
    } catch (err) {
      setCommentError(
        err instanceof Error ? err.message : 'Unable to post comment.'
      );
    } finally {
      setPostingComment(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading venue details, events, and comments…" />;
  }

  if (error || !location) {
    return (
      <div>
        <ErrorState
          message={error || 'Location not found.'}
          onRetry={loadDetail}
        />
        <Link to="/locations" className="btn btn-outline-teal mt-2">
          &larr; Back to Locations
        </Link>
      </div>
    );
  }

  const isFav = Boolean(user?.favourites.includes(location._id));
  const filteredEvents = events.filter((ev) => {
    if (!eventSearch.trim()) return true;
    const q = eventSearch.trim().toLowerCase();
    return (
      ev.title.toLowerCase().includes(q) ||
      ev.description.toLowerCase().includes(q) ||
      (ev.activityType || '').toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-3">
        <ol className="breadcrumb mb-0 small">
          <li className="breadcrumb-item">
            <Link to="/locations">Locations</Link>
          </li>
          <li className="breadcrumb-item active" aria-current="page">
            {location.name}
          </li>
        </ol>
      </nav>

      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
        <div>
          <h1 className="h2 fw-bold mb-1">{location.name}</h1>
          <div className="d-flex flex-wrap gap-2 align-items-center">
            <span className="badge text-bg-secondary">{location.district}</span>
            <span className="badge text-bg-info">
              {events.length} stored programme{events.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>
        <button
          type="button"
          className={`btn ${isFav ? 'btn-warning' : 'btn-outline-teal'}`}
          onClick={handleFavouriteToggle}
          disabled={busyFav}
          aria-pressed={isFav}
        >
          {isFav ? '★ Saved in Favourites' : '☆ Add to Favourites'}
        </button>
      </div>

      {/* Top row: Map + Location Details */}
      <div className="row g-4 mb-4">
        <div className="col-12 col-lg-7">
          <section aria-label="Venue map">
            <LocationMap
              locations={[{ ...location, isFavourite: isFav }]}
              height={340}
              singleFocus
            />
          </section>
        </div>

        <div className="col-12 col-lg-5">
          <section className="app-card p-4 h-100" aria-label="Location details">
            <h2 className="h5 fw-bold mb-3">Venue Details</h2>
            <dl className="row mb-0 small">
              <dt className="col-sm-4 text-muted-custom">Official Name</dt>
              <dd className="col-sm-8">{location.name}</dd>

              <dt className="col-sm-4 text-muted-custom">District</dt>
              <dd className="col-sm-8">{location.district}</dd>

              <dt className="col-sm-4 text-muted-custom">Address</dt>
              <dd className="col-sm-8">
                {location.address || 'Not provided in source dataset'}
              </dd>

              <dt className="col-sm-4 text-muted-custom">Coordinates</dt>
              <dd className="col-sm-8">
                <code>
                  {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
                </code>
              </dd>

              {location.openingHours && (
                <>
                  <dt className="col-sm-4 text-muted-custom">Opening Hours</dt>
                  <dd className="col-sm-8">{location.openingHours}</dd>
                </>
              )}

              {location.telephone && (
                <>
                  <dt className="col-sm-4 text-muted-custom">Telephone</dt>
                  <dd className="col-sm-8">{location.telephone}</dd>
                </>
              )}

              {location.website && (
                <>
                  <dt className="col-sm-4 text-muted-custom">Website</dt>
                  <dd className="col-sm-8">
                    <a
                      href={location.website}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Official LCSD Information
                    </a>
                  </dd>
                </>
              )}
            </dl>

            {location.facilityTypes.length > 0 && (
              <div className="mt-3 pt-3 border-top">
                <div className="small fw-semibold text-muted-custom mb-2">
                  Facilities Listed in Official GeoJSON
                </div>
                <div className="d-flex flex-wrap gap-1">
                  {location.facilityTypes.map((f) => (
                    <span key={f} className="badge text-bg-light border text-dark">
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Events at this Location */}
      <section className="app-card p-4 mb-4" aria-label="Events at this venue">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
          <h2 className="h5 fw-bold mb-0">
            Programmes &amp; Events ({filteredEvents.length})
          </h2>
          <div style={{ minWidth: 240 }}>
            <label htmlFor="venue-event-search" className="visually-hidden">
              Filter events at this venue
            </label>
            <input
              id="venue-event-search"
              type="search"
              className="form-control form-control-sm"
              placeholder="Search events at this venue…"
              value={eventSearch}
              onChange={(e) => setEventSearch(e.target.value)}
            />
          </div>
        </div>

        {filteredEvents.length === 0 ? (
          <EmptyState
            title="No Events Found"
            description="No stored programmes match your search at this sports centre."
          />
        ) : (
          <div className="row g-3">
            {filteredEvents.map((ev) => (
              <div key={ev._id} className="col-12 col-md-6">
                <article className="border rounded-3 p-3 h-100 d-flex flex-column justify-content-between">
                  <div>
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <h3 className="h6 fw-bold mb-0">{ev.title}</h3>
                      <button
                        type="button"
                        className={`btn btn-sm flex-shrink-0 ${
                          ev.likedByMe ? 'btn-danger' : 'btn-outline-secondary'
                        }`}
                        disabled={busyLikeId === ev._id}
                        onClick={() => handleLikeToggle(ev._id)}
                        aria-pressed={Boolean(ev.likedByMe)}
                        aria-label={
                          ev.likedByMe
                            ? `Unlike ${ev.title}`
                            : `Like ${ev.title}`
                        }
                      >
                        {ev.likedByMe ? '♥ Liked' : '♡ Like'} ({ev.likeCount || 0})
                      </button>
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
                      <strong>Schedule:</strong> {ev.scheduleDisplay}
                    </p>
                    <p className="small text-muted-custom mb-2">
                      {ev.description}
                    </p>
                  </div>

                  <div className="small text-muted-custom pt-2 border-top d-flex flex-wrap justify-content-between gap-2">
                    <span>
                      <strong>Presenter:</strong> {ev.presenter}
                    </span>
                    {ev.placesLeft !== null && ev.quota !== null && (
                      <span>
                        Places: {ev.placesLeft}/{ev.quota}
                      </span>
                    )}
                  </div>
                </article>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* User Comments */}
      <section className="app-card p-4" aria-label="User comments">
        <h2 className="h5 fw-bold mb-3">
          User Comments ({comments.length})
        </h2>

        <form onSubmit={handlePostComment} className="mb-4" noValidate>
          <label htmlFor="comment-input" className="form-label fw-semibold">
            Add a comment visible to all authenticated users
          </label>
          <textarea
            id="comment-input"
            className="form-control mb-2"
            rows={3}
            maxLength={1000}
            placeholder="Share your experience with this venue, accessibility, facilities, or programmes…"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            disabled={postingComment}
          />
          {commentError && (
            <div className="text-danger small mb-2" role="alert">
              {commentError}
            </div>
          )}
          <div className="d-flex justify-content-between align-items-center">
            <span className="small text-muted-custom">
              {commentText.length}/1000 characters
            </span>
            <button
              type="submit"
              className="btn btn-teal btn-sm"
              disabled={postingComment || !commentText.trim()}
            >
              {postingComment ? 'Posting…' : 'Post Comment'}
            </button>
          </div>
        </form>

        {comments.length === 0 ? (
          <p className="text-muted-custom mb-0">
            No comments yet. Be the first to share a note about {location.name}.
          </p>
        ) : (
          <ul className="list-unstyled d-flex flex-column gap-3 mb-0">
            {comments.map((c) => (
              <li
                key={c._id}
                className="p-3 rounded-3 border"
                style={{ backgroundColor: 'var(--app-surface-alt)' }}
              >
                <div className="d-flex justify-content-between align-items-center mb-1 small">
                  <span className="fw-bold">
                    {c.author.username}
                    {c.author.role === 'admin' && (
                      <span className="badge text-bg-dark ms-2">Admin</span>
                    )}
                  </span>
                  <time
                    className="text-muted-custom"
                    dateTime={c.createdAt}
                  >
                    {formatDateTime(c.createdAt)}
                  </time>
                </div>
                <p className="mb-0" style={{ whiteSpace: 'pre-wrap' }}>
                  {c.content}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
