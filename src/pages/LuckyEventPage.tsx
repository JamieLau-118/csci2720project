/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Random Event Picker ("I'm Feeling Lucky") — Extra Feature E
 * Samples a random valid stored event from MongoDB and links directly to its venue.
 */
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { ErrorState, LoadingState } from '../components/FeedbackStates';
import { formatAgeEligibility, formatFee } from '../utils/formatters';
import type { EventItem, EventLocationSummary } from '../types';

export default function LuckyEventPage() {
  const { pushToast } = useToast();
  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyLike, setBusyLike] = useState(false);

  const pickRandom = useCallback(async (excludeId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getRandomEvent(excludeId);
      setEvent(res.event);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to pick a random event.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void pickRandom();
  }, [pickRandom]);

  const handleLike = async () => {
    if (!event) return;
    setBusyLike(true);
    try {
      const res = await api.toggleEventLike(event._id);
      setEvent((prev) =>
        prev
          ? { ...prev, likedByMe: res.liked, likeCount: res.likeCount }
          : null
      );
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Failed to toggle like.',
        'error'
      );
    } finally {
      setBusyLike(false);
    }
  };

  const locObj =
    event && typeof event.location !== 'string'
      ? (event.location as EventLocationSummary)
      : null;

  return (
    <div style={{ maxWidth: 820 }} className="mx-auto">
      <div className="text-center mb-4">
        <h1 className="h2 fw-bold mb-2">I&apos;m Feeling Lucky</h1>
        <p className="text-muted-custom mb-3">
          Not sure which sports programme to try next? Draw a random valid event
          directly from the stored LCSD database.
        </p>
        <button
          type="button"
          className="btn btn-teal btn-lg px-4"
          onClick={() => pickRandom(event?._id)}
          disabled={loading}
        >
          {loading ? 'Picking an event…' : '🎲 Pick Another Random Event'}
        </button>
      </div>

      {error && <ErrorState message={error} onRetry={() => pickRandom()} />}
      {loading && <LoadingState message="Drawing a random stored event…" />}

      {!loading && !error && event && (
        <article className="app-card p-4 p-md-5">
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
            <div>
              {event.activityType && (
                <span className="badge text-bg-secondary mb-2">
                  {event.activityType}
                </span>
              )}
              <h2 className="h4 fw-bold mb-1">{event.title}</h2>
              <div className="text-muted-custom small">
                Presented by <strong>{event.presenter}</strong>
              </div>
            </div>

            <button
              type="button"
              className={`btn ${
                event.likedByMe ? 'btn-danger' : 'btn-outline-secondary'
              }`}
              disabled={busyLike}
              onClick={handleLike}
              aria-pressed={Boolean(event.likedByMe)}
            >
              {event.likedByMe ? '♥ Liked' : '♡ Like'} ({event.likeCount || 0})
            </button>
          </div>

          <dl className="row mb-4">
            <dt className="col-sm-3 text-muted-custom">Venue</dt>
            <dd className="col-sm-9">
              {locObj ? (
                <Link
                  to={`/locations/${locObj._id}`}
                  className="fw-semibold text-decoration-none"
                >
                  {locObj.name} ({locObj.district})
                </Link>
              ) : (
                event.venueName
              )}
            </dd>

            <dt className="col-sm-3 text-muted-custom">Schedule</dt>
            <dd className="col-sm-9">{event.scheduleDisplay}</dd>

            <dt className="col-sm-3 text-muted-custom">Fee</dt>
            <dd className="col-sm-9">{formatFee(event.fee)}</dd>

            <dt className="col-sm-3 text-muted-custom">Age Eligibility</dt>
            <dd className="col-sm-9">
              {formatAgeEligibility(event.minAge, event.maxAge)}
            </dd>

            {event.targetGroup && (
              <>
                <dt className="col-sm-3 text-muted-custom">Target Group</dt>
                <dd className="col-sm-9">{event.targetGroup}</dd>
              </>
            )}

            <dt className="col-sm-3 text-muted-custom">Description</dt>
            <dd className="col-sm-9 mb-0">{event.description}</dd>
          </dl>

          <div className="d-flex flex-wrap gap-2 pt-3 border-top">
            {locObj && (
              <Link to={`/locations/${locObj._id}`} className="btn btn-teal">
                Inspect Venue &amp; Map &rarr;
              </Link>
            )}
            {event.sourceUrl && (
              <a
                href={event.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline-secondary"
              >
                Official LCSD SmartPLAY Page ↗
              </a>
            )}
          </div>
        </article>
      )}
    </div>
  );
}
