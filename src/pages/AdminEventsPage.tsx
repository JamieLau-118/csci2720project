/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Admin Event Management Page (Admin Action 1: CRUD stored events in MongoDB)
 */
import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState } from '../components/FeedbackStates';
import { formatFee } from '../utils/formatters';
import type { EventItem, EventLocationSummary, PaginationInfo } from '../types';

interface EventFormState {
  title: string;
  locationId: string;
  description: string;
  presenter: string;
  activityType: string;
  targetGroup: string;
  minAge: string;
  maxAge: string;
  fee: string;
  quota: string;
  placesLeft: string;
  startDate: string;
  endDate: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  scheduleDisplay: string;
}

const EMPTY_FORM: EventFormState = {
  title: '',
  locationId: '',
  description: '',
  presenter: 'Leisure and Cultural Services Department',
  activityType: '',
  targetGroup: '',
  minAge: '',
  maxAge: '',
  fee: '',
  quota: '',
  placesLeft: '',
  startDate: '',
  endDate: '',
  dayOfWeek: '',
  startTime: '',
  endTime: '',
  scheduleDisplay: '',
};

export default function AdminEventsPage() {
  const { setMeta } = useAuth();
  const { pushToast } = useToast();

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [page, setPage] = useState(1);

  const [events, setEvents] = useState<EventItem[]>([]);
  const [locations, setLocations] = useState<
    Array<{ _id: string; name: string; district: string }>
  >([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal state
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view' | null>(null);
  const [activeEvent, setActiveEvent] = useState<EventItem | null>(null);
  const [form, setForm] = useState<EventFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminListEvents({
        search: debouncedSearch || undefined,
        locationId: locationFilter || undefined,
        page,
        limit: 15,
      });
      setEvents(res.events);
      setLocations(res.locations);
      setPagination(res.pagination);
      setMeta(res.meta);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load admin events.'
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, locationFilter, page, setMeta]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const openCreateModal = () => {
    setActiveEvent(null);
    setForm({
      ...EMPTY_FORM,
      locationId: locations[0]?._id || '',
    });
    setFormError(null);
    setModalMode('create');
  };

  const openEditOrViewModal = (ev: EventItem, mode: 'edit' | 'view') => {
    const locId =
      typeof ev.location === 'string'
        ? ev.location
        : (ev.location as EventLocationSummary)._id;
    setActiveEvent(ev);
    setForm({
      title: ev.title || '',
      locationId: locId || '',
      description: ev.description || '',
      presenter: ev.presenter || 'Leisure and Cultural Services Department',
      activityType: ev.activityType || '',
      targetGroup: ev.targetGroup || '',
      minAge: ev.minAge !== null && ev.minAge !== undefined ? String(ev.minAge) : '',
      maxAge: ev.maxAge !== null && ev.maxAge !== undefined ? String(ev.maxAge) : '',
      fee: ev.fee !== null && ev.fee !== undefined ? String(ev.fee) : '',
      quota: ev.quota !== null && ev.quota !== undefined ? String(ev.quota) : '',
      placesLeft:
        ev.placesLeft !== null && ev.placesLeft !== undefined
          ? String(ev.placesLeft)
          : '',
      startDate: ev.startDate || '',
      endDate: ev.endDate || '',
      dayOfWeek: ev.dayOfWeek || '',
      startTime: ev.startTime || '',
      endTime: ev.endTime || '',
      scheduleDisplay: ev.scheduleDisplay || '',
    });
    setFormError(null);
    setModalMode(mode);
  };

  const closeModal = () => {
    if (saving) return;
    setModalMode(null);
    setActiveEvent(null);
    setFormError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (form.title.trim().length < 2) {
      setFormError('Event title must be at least 2 characters.');
      return;
    }
    if (!form.locationId) {
      setFormError('Please select a valid Sports Centre venue.');
      return;
    }
    if (form.description.trim().length < 3) {
      setFormError('Description must be at least 3 characters.');
      return;
    }
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      setFormError('End date cannot be earlier than start date.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      locationId: form.locationId,
      description: form.description.trim(),
      presenter: form.presenter.trim() || 'Leisure and Cultural Services Department',
      activityType: form.activityType.trim() || undefined,
      targetGroup: form.targetGroup.trim() || undefined,
      minAge: form.minAge !== '' ? Number(form.minAge) : null,
      maxAge: form.maxAge !== '' ? Number(form.maxAge) : null,
      fee: form.fee !== '' ? Number(form.fee) : null,
      quota: form.quota !== '' ? Number(form.quota) : null,
      placesLeft: form.placesLeft !== '' ? Number(form.placesLeft) : null,
      startDate: form.startDate || undefined,
      endDate: form.endDate || undefined,
      dayOfWeek: form.dayOfWeek.trim() || undefined,
      startTime: form.startTime || undefined,
      endTime: form.endTime || undefined,
      scheduleDisplay: form.scheduleDisplay.trim() || undefined,
    };

    setSaving(true);
    try {
      if (modalMode === 'create') {
        const res = await api.adminCreateEvent(payload);
        setMeta(res.meta);
        pushToast(`Created event "${res.event.title}".`, 'success');
      } else if (modalMode === 'edit' && activeEvent) {
        const res = await api.adminUpdateEvent(activeEvent._id, payload);
        setMeta(res.meta);
        pushToast(`Updated event "${res.event.title}".`, 'success');
      }
      setModalMode(null);
      await loadEvents();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save event.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await api.adminDeleteEvent(deleteTarget._id);
      setMeta(res.meta);
      pushToast(res.message, 'success');
      setDeleteTarget(null);
      await loadEvents();
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Failed to delete event.',
        'error'
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1">Admin — Event Management</h1>
          <p className="text-muted-custom mb-0">
            Create, view, edit, and delete stored LCSD events in MongoDB. Every
            modification updates the public &ldquo;Last Updated&rdquo; timestamp.
          </p>
        </div>
        <button type="button" className="btn btn-teal" onClick={openCreateModal}>
          + Create Event
        </button>
      </div>

      <section className="app-card p-3 mb-4" aria-label="Search admin events">
        <div className="row g-3">
          <div className="col-12 col-md-6">
            <label htmlFor="admin-ev-search" className="visually-hidden">
              Search events
            </label>
            <input
              id="admin-ev-search"
              type="search"
              className="form-control"
              placeholder="Search by title, venue, presenter, or activity no…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="col-12 col-md-4">
            <label htmlFor="admin-ev-loc" className="visually-hidden">
              Filter by location
            </label>
            <select
              id="admin-ev-loc"
              className="form-select"
              value={locationFilter}
              onChange={(e) => {
                setLocationFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Venues ({locations.length})</option>
              {locations.map((l) => (
                <option key={l._id} value={l._id}>
                  {l.name} ({l.district})
                </option>
              ))}
            </select>
          </div>
          <div className="col-12 col-md-2 d-flex align-items-center justify-content-md-end small text-muted-custom">
            Total: <strong className="ms-1">{pagination.total}</strong>
          </div>
        </div>
      </section>

      {error && <ErrorState message={error} onRetry={loadEvents} />}
      {loading && <LoadingState message="Loading admin event list…" />}

      {!loading && !error && events.length === 0 && (
        <EmptyState
          title="No Events Found"
          description="No events match your current search criteria."
        />
      )}

      {!loading && !error && events.length > 0 && (
        <>
          <section className="app-card overflow-hidden mb-3">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0 small">
                <thead>
                  <tr>
                    <th scope="col">Event Title</th>
                    <th scope="col">Venue</th>
                    <th scope="col">Schedule</th>
                    <th scope="col">Fee</th>
                    <th scope="col">Presenter</th>
                    <th scope="col" className="text-end">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((ev) => (
                    <tr key={ev._id}>
                      <td className="fw-semibold" style={{ maxWidth: 260 }}>
                        {ev.title}
                        {ev.activityType && (
                          <div className="text-muted-custom fw-normal">
                            {ev.activityType}
                          </div>
                        )}
                      </td>
                      <td>{ev.venueName}</td>
                      <td style={{ maxWidth: 200 }}>{ev.scheduleDisplay}</td>
                      <td>{formatFee(ev.fee)}</td>
                      <td style={{ maxWidth: 180 }}>{ev.presenter}</td>
                      <td className="text-end text-nowrap">
                        <div className="btn-group btn-group-sm">
                          <button
                            type="button"
                            className="btn btn-outline-secondary"
                            onClick={() => openEditOrViewModal(ev, 'view')}
                          >
                            View
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-teal"
                            onClick={() => openEditOrViewModal(ev, 'edit')}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-danger"
                            onClick={() => setDeleteTarget(ev)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <nav
            aria-label="Admin events pagination"
            className="d-flex justify-content-between align-items-center"
          >
            <span className="small text-muted-custom">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="btn-group btn-group-sm">
              <button
                type="button"
                className="btn btn-outline-secondary"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                &larr; Previous
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary"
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

      {/* Create / Edit / View Modal */}
      {modalMode && (
        <div
          className="app-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-event-modal-title"
        >
          <div className="app-modal-panel p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 id="admin-event-modal-title" className="h5 fw-bold mb-0">
                {modalMode === 'create'
                  ? 'Create New Event'
                  : modalMode === 'edit'
                    ? 'Edit Event'
                    : 'Event Details'}
              </h2>
              <button
                type="button"
                className="btn-close"
                aria-label="Close modal"
                onClick={closeModal}
                disabled={saving}
              />
            </div>

            {formError && (
              <div className="alert alert-danger py-2 px-3 small" role="alert">
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} noValidate>
              <div className="row g-3">
                <div className="col-12">
                  <label htmlFor="ev-f-title" className="form-label fw-semibold">
                    Event Title *
                  </label>
                  <input
                    id="ev-f-title"
                    type="text"
                    className="form-control"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    disabled={modalMode === 'view' || saving}
                    required
                  />
                </div>

                <div className="col-12 col-md-6">
                  <label htmlFor="ev-f-loc" className="form-label fw-semibold">
                    Venue (Location) *
                  </label>
                  <select
                    id="ev-f-loc"
                    className="form-select"
                    value={form.locationId}
                    onChange={(e) =>
                      setForm({ ...form, locationId: e.target.value })
                    }
                    disabled={modalMode === 'view' || saving}
                    required
                  >
                    <option value="">Select a venue…</option>
                    {locations.map((l) => (
                      <option key={l._id} value={l._id}>
                        {l.name} ({l.district})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-12 col-md-6">
                  <label
                    htmlFor="ev-f-presenter"
                    className="form-label fw-semibold"
                  >
                    Presenter / Provider *
                  </label>
                  <input
                    id="ev-f-presenter"
                    type="text"
                    className="form-control"
                    value={form.presenter}
                    onChange={(e) =>
                      setForm({ ...form, presenter: e.target.value })
                    }
                    disabled={modalMode === 'view' || saving}
                    required
                  />
                </div>

                <div className="col-12 col-md-6">
                  <label htmlFor="ev-f-type" className="form-label fw-semibold">
                    Activity Type
                  </label>
                  <input
                    id="ev-f-type"
                    type="text"
                    className="form-control"
                    placeholder="e.g. Badminton, Yoga"
                    value={form.activityType}
                    onChange={(e) =>
                      setForm({ ...form, activityType: e.target.value })
                    }
                    disabled={modalMode === 'view' || saving}
                  />
                </div>

                <div className="col-12 col-md-6">
                  <label htmlFor="ev-f-target" className="form-label fw-semibold">
                    Target Group
                  </label>
                  <input
                    id="ev-f-target"
                    type="text"
                    className="form-control"
                    placeholder="e.g. General Public, Elderly"
                    value={form.targetGroup}
                    onChange={(e) =>
                      setForm({ ...form, targetGroup: e.target.value })
                    }
                    disabled={modalMode === 'view' || saving}
                  />
                </div>

                <div className="col-6 col-md-3">
                  <label htmlFor="ev-f-start" className="form-label fw-semibold">
                    Start Date
                  </label>
                  <input
                    id="ev-f-start"
                    type="date"
                    className="form-control"
                    value={form.startDate}
                    onChange={(e) =>
                      setForm({ ...form, startDate: e.target.value })
                    }
                    disabled={modalMode === 'view' || saving}
                  />
                </div>

                <div className="col-6 col-md-3">
                  <label htmlFor="ev-f-end" className="form-label fw-semibold">
                    End Date
                  </label>
                  <input
                    id="ev-f-end"
                    type="date"
                    className="form-control"
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    disabled={modalMode === 'view' || saving}
                  />
                </div>

                <div className="col-6 col-md-3">
                  <label htmlFor="ev-f-stime" className="form-label fw-semibold">
                    Start Time
                  </label>
                  <input
                    id="ev-f-stime"
                    type="time"
                    className="form-control"
                    value={form.startTime}
                    onChange={(e) =>
                      setForm({ ...form, startTime: e.target.value })
                    }
                    disabled={modalMode === 'view' || saving}
                  />
                </div>

                <div className="col-6 col-md-3">
                  <label htmlFor="ev-f-etime" className="form-label fw-semibold">
                    End Time
                  </label>
                  <input
                    id="ev-f-etime"
                    type="time"
                    className="form-control"
                    value={form.endTime}
                    onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                    disabled={modalMode === 'view' || saving}
                  />
                </div>

                <div className="col-12 col-md-4">
                  <label htmlFor="ev-f-day" className="form-label fw-semibold">
                    Day of Week
                  </label>
                  <input
                    id="ev-f-day"
                    type="text"
                    className="form-control"
                    placeholder="e.g. Sat, Mon & Wed"
                    value={form.dayOfWeek}
                    onChange={(e) =>
                      setForm({ ...form, dayOfWeek: e.target.value })
                    }
                    disabled={modalMode === 'view' || saving}
                  />
                </div>

                <div className="col-4 col-md-2">
                  <label htmlFor="ev-f-fee" className="form-label fw-semibold">
                    Fee (HK$)
                  </label>
                  <input
                    id="ev-f-fee"
                    type="number"
                    min={0}
                    step="0.5"
                    className="form-control"
                    value={form.fee}
                    onChange={(e) => setForm({ ...form, fee: e.target.value })}
                    disabled={modalMode === 'view' || saving}
                  />
                </div>

                <div className="col-4 col-md-3">
                  <label htmlFor="ev-f-minage" className="form-label fw-semibold">
                    Min Age
                  </label>
                  <input
                    id="ev-f-minage"
                    type="number"
                    min={0}
                    max={199}
                    className="form-control"
                    value={form.minAge}
                    onChange={(e) => setForm({ ...form, minAge: e.target.value })}
                    disabled={modalMode === 'view' || saving}
                  />
                </div>

                <div className="col-4 col-md-3">
                  <label htmlFor="ev-f-maxage" className="form-label fw-semibold">
                    Max Age
                  </label>
                  <input
                    id="ev-f-maxage"
                    type="number"
                    min={0}
                    max={199}
                    className="form-control"
                    value={form.maxAge}
                    onChange={(e) => setForm({ ...form, maxAge: e.target.value })}
                    disabled={modalMode === 'view' || saving}
                  />
                </div>

                <div className="col-12">
                  <label htmlFor="ev-f-desc" className="form-label fw-semibold">
                    Description *
                  </label>
                  <textarea
                    id="ev-f-desc"
                    rows={3}
                    className="form-control"
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    disabled={modalMode === 'view' || saving}
                    required
                  />
                </div>
              </div>

              <div className="d-flex justify-content-end gap-2 mt-4">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={closeModal}
                  disabled={saving}
                >
                  {modalMode === 'view' ? 'Close' : 'Cancel'}
                </button>
                {modalMode !== 'view' && (
                  <button
                    type="submit"
                    className="btn btn-teal"
                    disabled={saving}
                  >
                    {saving
                      ? 'Saving…'
                      : modalMode === 'create'
                        ? 'Create Event'
                        : 'Save Changes'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Event?"
        message={`Are you sure you want to permanently delete "${deleteTarget?.title || ''}"? This also removes its like records.`}
        confirmLabel="Delete Event"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
