/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Deterministic Event Recommendation Questionnaire — Extra Feature F
 * Evaluates user preferences strictly against stored LCSD fields:
 *   activityType, district, minAge/maxAge, fee, and dayOfWeek.
 * Every result explains transparently why it was matched.
 */
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, ErrorState, LoadingState } from '../components/FeedbackStates';
import { formatAgeEligibility, formatFee } from '../utils/formatters';
import type { EventLocationSummary, RecommendationResultItem } from '../types';

export default function RecommendationsPage() {
  const { pushToast } = useToast();

  const [availableDistricts, setAvailableDistricts] = useState<string[]>([]);
  const [availableTypes, setAvailableTypes] = useState<string[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [selectedDistricts, setSelectedDistricts] = useState<string[]>([]);
  const [age, setAge] = useState('');
  const [feePreference, setFeePreference] = useState<
    'any' | 'free' | 'under50' | 'under100'
  >('any');
  const [preferredDays, setPreferredDays] = useState<
    'any' | 'weekday' | 'weekend'
  >('any');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [summary, setSummary] = useState<{
    criteriaUsed: number;
    totalCandidatesEvaluated: number;
    totalMatches: number;
  } | null>(null);
  const [results, setResults] = useState<RecommendationResultItem[]>([]);
  const [busyLikeId, setBusyLikeId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getRecommendationOptions()
      .then((res) => {
        if (!active) return;
        setAvailableDistricts(res.districts);
        setAvailableTypes(res.activityTypes);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load questionnaire options.'
        );
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleItem = (list: string[], value: string, setter: (v: string[]) => void) => {
    if (list.includes(value)) {
      setter(list.filter((i) => i !== value));
    } else {
      setter([...list, value]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAge = age.trim() === '' ? null : Number(age.trim());
    if (
      parsedAge !== null &&
      (!Number.isFinite(parsedAge) || parsedAge < 0 || parsedAge > 120)
    ) {
      setError('Please enter a valid age between 0 and 120, or leave blank.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.getRecommendations({
        activityTypes: selectedTypes,
        districts: selectedDistricts,
        age: parsedAge,
        feePreference,
        preferredDays,
      });
      setResults(res.recommendations);
      setSummary({
        criteriaUsed: res.criteriaUsed,
        totalCandidatesEvaluated: res.totalCandidatesEvaluated,
        totalMatches: res.totalMatches,
      });
      setHasSubmitted(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to calculate recommendations.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSelectedTypes([]);
    setSelectedDistricts([]);
    setAge('');
    setFeePreference('any');
    setPreferredDays('any');
    setResults([]);
    setSummary(null);
    setHasSubmitted(false);
    setError(null);
  };

  const handleLike = async (eventId: string) => {
    setBusyLikeId(eventId);
    try {
      const res = await api.toggleEventLike(eventId);
      setResults((prev) =>
        prev.map((item) =>
          item.event._id === eventId
            ? {
                ...item,
                event: {
                  ...item.event,
                  likedByMe: res.liked,
                  likeCount: res.likeCount,
                },
              }
            : item
        )
      );
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Unable to toggle like.',
        'error'
      );
    } finally {
      setBusyLikeId(null);
    }
  };

  if (loadingOptions) {
    return <LoadingState message="Loading activity types and districts…" />;
  }

  return (
    <div>
      <div className="mb-4">
        <h1 className="h3 fw-bold mb-1">Programme Recommendation Questionnaire</h1>
        <p className="text-muted-custom mb-0">
          Tell us your preferences (all fields optional). Our deterministic
          scoring engine evaluates stored LCSD dataset fields and explains why
          each programme matches.
        </p>
      </div>

      {error && <ErrorState message={error} />}

      <form onSubmit={handleSubmit} className="app-card p-4 mb-4" noValidate>
        <div className="mb-4">
          <div className="fw-semibold mb-2">
            1. Preferred Activity Categories (select any)
          </div>
          <div className="d-flex flex-wrap gap-2">
            {availableTypes.map((type) => {
              const selected = selectedTypes.includes(type);
              return (
                <button
                  key={type}
                  type="button"
                  className={`chip-btn ${selected ? 'selected' : ''}`}
                  aria-pressed={selected}
                  onClick={() => toggleItem(selectedTypes, type, setSelectedTypes)}
                >
                  {selected ? '✓ ' : ''}
                  {type}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mb-4">
          <div className="fw-semibold mb-2">
            2. Preferred Districts (select any)
          </div>
          <div className="d-flex flex-wrap gap-2">
            {availableDistricts.map((dist) => {
              const selected = selectedDistricts.includes(dist);
              return (
                <button
                  key={dist}
                  type="button"
                  className={`chip-btn ${selected ? 'selected' : ''}`}
                  aria-pressed={selected}
                  onClick={() =>
                    toggleItem(selectedDistricts, dist, setSelectedDistricts)
                  }
                >
                  {selected ? '✓ ' : ''}
                  {dist}
                </button>
              );
            })}
          </div>
        </div>

        <div className="row g-3 mb-4">
          <div className="col-12 col-md-4">
            <label htmlFor="rec-age" className="form-label fw-semibold">
              3. Participant Age (optional)
            </label>
            <input
              id="rec-age"
              type="number"
              min={0}
              max={120}
              className="form-control"
              placeholder="e.g. 22"
              value={age}
              onChange={(e) => setAge(e.target.value)}
            />
            <div className="form-text">
              Filters out programmes outside official LCSD age eligibility.
            </div>
          </div>

          <div className="col-12 col-md-4">
            <label htmlFor="rec-fee" className="form-label fw-semibold">
              4. Fee Preference
            </label>
            <select
              id="rec-fee"
              className="form-select"
              value={feePreference}
              onChange={(e) =>
                setFeePreference(
                  e.target.value as 'any' | 'free' | 'under50' | 'under100'
                )
              }
            >
              <option value="any">No preference</option>
              <option value="free">Free programmes only (HK$0)</option>
              <option value="under50">Budget friendly (HK$50 or less)</option>
              <option value="under100">Moderate (HK$100 or less)</option>
            </select>
          </div>

          <div className="col-12 col-md-4">
            <label htmlFor="rec-days" className="form-label fw-semibold">
              5. Preferred Schedule
            </label>
            <select
              id="rec-days"
              className="form-select"
              value={preferredDays}
              onChange={(e) =>
                setPreferredDays(
                  e.target.value as 'any' | 'weekday' | 'weekend'
                )
              }
            >
              <option value="any">Any day of the week</option>
              <option value="weekday">Weekdays (Mon–Fri)</option>
              <option value="weekend">Weekends (Sat–Sun)</option>
            </select>
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <button
            type="submit"
            className="btn btn-teal px-4"
            disabled={submitting}
          >
            {submitting ? 'Evaluating…' : 'Find Recommended Programmes'}
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={handleReset}
            disabled={submitting}
          >
            Clear Preferences
          </button>
        </div>
      </form>

      {hasSubmitted && summary && (
        <section aria-label="Recommendation results">
          <div className="d-flex flex-wrap justify-content-between align-items-center mb-3">
            <h2 className="h4 fw-bold mb-0">
              Top Recommendations ({results.length} of {summary.totalMatches}{' '}
              matching)
            </h2>
            <span className="small text-muted-custom">
              Evaluated {summary.totalCandidatesEvaluated} stored programmes
              using {summary.criteriaUsed} active criterion/criteria
            </span>
          </div>

          {results.length === 0 ? (
            <EmptyState
              title="No Exact Matches Found"
              description="No stored programmes satisfied your selected combination (especially age eligibility). Try broadening your districts, categories, or age."
              action={
                <button
                  type="button"
                  className="btn btn-teal"
                  onClick={handleReset}
                >
                  Reset Questionnaire
                </button>
              }
            />
          ) : (
            <div className="row g-3">
              {results.map((item) => {
                const ev = item.event;
                const locId =
                  typeof ev.location === 'string'
                    ? ev.location
                    : (ev.location as EventLocationSummary)._id;
                return (
                  <div key={ev._id} className="col-12 col-lg-6">
                    <article className="app-card p-4 h-100 d-flex flex-column justify-content-between">
                      <div>
                        <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                          <div>
                            <span className="badge text-bg-info me-2">
                              {item.matchPercentage}% match
                            </span>
                            {ev.activityType && (
                              <span className="badge text-bg-secondary">
                                {ev.activityType}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            className={`btn btn-sm ${
                              ev.likedByMe
                                ? 'btn-danger'
                                : 'btn-outline-secondary'
                            }`}
                            disabled={busyLikeId === ev._id}
                            onClick={() => handleLike(ev._id)}
                          >
                            {ev.likedByMe ? '♥' : '♡'} {ev.likeCount || 0}
                          </button>
                        </div>

                        <h3 className="h5 fw-bold mb-1">{ev.title}</h3>
                        <p className="small mb-2">
                          <Link
                            to={`/locations/${locId}`}
                            className="fw-semibold text-decoration-none"
                          >
                            📍 {ev.venueName}
                          </Link>
                          {ev.district && ` · ${ev.district}`}
                        </p>

                        <p className="small mb-2">
                          <strong>Schedule:</strong> {ev.scheduleDisplay} |{' '}
                          <strong>Fee:</strong> {formatFee(ev.fee)} |{' '}
                          <strong>Ages:</strong>{' '}
                          {formatAgeEligibility(ev.minAge, ev.maxAge)}
                        </p>

                        <div
                          className="p-2 px-3 rounded-3 small mb-3"
                          style={{ backgroundColor: 'var(--app-surface-alt)' }}
                        >
                          <div className="fw-semibold mb-1">
                            Why this was recommended:
                          </div>
                          <ul className="mb-0 ps-3">
                            {item.reasons.map((r, i) => (
                              <li key={i}>{r}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="d-flex justify-content-between align-items-center pt-2 border-top small">
                        <span className="text-muted-custom">
                          {ev.presenter}
                        </span>
                        <Link
                          to={`/locations/${locId}`}
                          className="btn btn-sm btn-outline-teal"
                        >
                          View Venue &rarr;
                        </Link>
                      </div>
                    </article>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
