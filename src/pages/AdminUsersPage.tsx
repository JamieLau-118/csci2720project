/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Admin User Management Page (Admin Action 2: CRUD user accounts in MongoDB)
 */
import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState } from '../components/FeedbackStates';
import { formatDateTime } from '../utils/formatters';
import type { AdminUserItem, PaginationInfo } from '../types';

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { pushToast } = useToast();

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal state
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingUser, setEditingUser] = useState<AdminUserItem | null>(null);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailVerified, setEmailVerified] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState<AdminUserItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminListUsers({
        search: debouncedSearch || undefined,
        page,
        limit: 15,
      });
      setUsers(res.users);
      setPagination(res.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const openCreate = () => {
    setEditingUser(null);
    setUsername('');
    setEmail('');
    setPassword('');
    setEmailVerified(true);
    setFormError(null);
    setModalMode('create');
  };

  const openEdit = (target: AdminUserItem) => {
    setEditingUser(target);
    setUsername(target.username);
    setEmail(target.email || '');
    setPassword('');
    setEmailVerified(target.emailVerified);
    setFormError(null);
    setModalMode('edit');
  };

  const closeModal = () => {
    if (saving) return;
    setModalMode(null);
    setEditingUser(null);
    setFormError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (username.trim().length < 3) {
      setFormError('Username must be at least 3 characters.');
      return;
    }
    if (modalMode === 'create' && password.length < 8) {
      setFormError('Password must be at least 8 characters.');
      return;
    }
    if (modalMode === 'edit' && password && password.length < 8) {
      setFormError('New password must be at least 8 characters if resetting.');
      return;
    }

    setSaving(true);
    try {
      if (modalMode === 'create') {
        const res = await api.adminCreateUser({
          username: username.trim(),
          password,
          email: email.trim() || undefined,
          emailVerified,
        });
        pushToast(res.message, 'success');
      } else if (modalMode === 'edit' && editingUser) {
        const res = await api.adminUpdateUser(editingUser._id, {
          username: username.trim(),
          email: email.trim() || undefined,
          password: password || undefined,
          emailVerified,
        });
        pushToast(res.message, 'success');
      }
      setModalMode(null);
      await loadUsers();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save user.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await api.adminDeleteUser(deleteTarget._id);
      pushToast(res.message, 'success');
      setDeleteTarget(null);
      await loadUsers();
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Unable to delete user.',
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
          <h1 className="h3 fw-bold mb-1">Admin — User Management</h1>
          <p className="text-muted-custom mb-0">
            Create standard user accounts, update usernames, reset passwords
            securely, and manage verification status.
          </p>
        </div>
        <button type="button" className="btn btn-teal" onClick={openCreate}>
          + Create User
        </button>
      </div>

      <section className="app-card p-3 mb-4" aria-label="Search users">
        <div className="row g-3 align-items-center">
          <div className="col-12 col-md-6">
            <label htmlFor="admin-user-search" className="visually-hidden">
              Search users by username or email
            </label>
            <input
              id="admin-user-search"
              type="search"
              className="form-control"
              placeholder="Search by username or email…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="col-12 col-md-6 text-md-end small text-muted-custom">
            Total accounts: <strong>{pagination.total}</strong>
          </div>
        </div>
      </section>

      {error && <ErrorState message={error} onRetry={loadUsers} />}
      {loading && <LoadingState message="Loading user accounts…" />}

      {!loading && !error && users.length === 0 && (
        <EmptyState
          title="No Users Found"
          description="No user accounts match your search."
        />
      )}

      {!loading && !error && users.length > 0 && (
        <>
          <section className="app-card overflow-hidden mb-3">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0 small">
                <thead>
                  <tr>
                    <th scope="col">Username</th>
                    <th scope="col">Email</th>
                    <th scope="col">Role</th>
                    <th scope="col">Status</th>
                    <th scope="col">Created</th>
                    <th scope="col" className="text-end">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const isSelf = currentUser?.id === u._id;
                    const deleteDisabled = isSelf || u.role === 'admin';
                    return (
                      <tr key={u._id}>
                        <td className="fw-semibold">
                          {u.username}{' '}
                          {isSelf && (
                            <span className="badge text-bg-info ms-1">You</span>
                          )}
                        </td>
                        <td>
                          {u.email || (
                            <span className="text-muted-custom">None set</span>
                          )}
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              u.role === 'admin'
                                ? 'text-bg-dark'
                                : 'text-bg-secondary'
                            }`}
                          >
                            {u.role === 'admin' ? '★ Admin' : '● User'}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              u.emailVerified
                                ? 'text-bg-success'
                                : 'text-bg-warning'
                            }`}
                          >
                            {u.emailVerified ? '✓ Verified' : '⏳ Unverified'}
                          </span>
                        </td>
                        <td>{formatDateTime(u.createdAt)}</td>
                        <td className="text-end text-nowrap">
                          <div className="btn-group btn-group-sm">
                            <button
                              type="button"
                              className="btn btn-outline-teal"
                              onClick={() => openEdit(u)}
                            >
                              Edit / Reset PW
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              disabled={deleteDisabled}
                              title={
                                deleteDisabled
                                  ? 'Administrator accounts cannot be deleted here'
                                  : `Delete ${u.username}`
                              }
                              onClick={() => setDeleteTarget(u)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <nav
            aria-label="Admin users pagination"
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

      {/* Create / Edit User Modal */}
      {modalMode && (
        <div
          className="app-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-user-modal-title"
        >
          <div className="app-modal-panel p-4" style={{ maxWidth: 500 }}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 id="admin-user-modal-title" className="h5 fw-bold mb-0">
                {modalMode === 'create'
                  ? 'Create Standard User'
                  : `Edit User: ${editingUser?.username}`}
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
              <div className="mb-3">
                <label htmlFor="au-username" className="form-label fw-semibold">
                  Username *
                </label>
                <input
                  id="au-username"
                  type="text"
                  className="form-control"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={saving}
                  required
                />
              </div>

              <div className="mb-3">
                <label htmlFor="au-password" className="form-label fw-semibold">
                  {modalMode === 'create'
                    ? 'Password * (min 8 chars)'
                    : 'Reset Password (leave blank to keep current)'}
                </label>
                <input
                  id="au-password"
                  type="password"
                  className="form-control"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={saving}
                  required={modalMode === 'create'}
                />
              </div>

              <div className="mb-3">
                <label htmlFor="au-email" className="form-label fw-semibold">
                  Email Address (optional)
                </label>
                <input
                  id="au-email"
                  type="email"
                  className="form-control"
                  placeholder="Optional — not required for admin-created users"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={saving}
                />
              </div>

              <div className="form-check mb-4">
                <input
                  id="au-verified"
                  type="checkbox"
                  className="form-check-input"
                  checked={emailVerified}
                  onChange={(e) => setEmailVerified(e.target.checked)}
                  disabled={
                    saving ||
                    (modalMode === 'edit' && currentUser?.id === editingUser?._id)
                  }
                />
                <label htmlFor="au-verified" className="form-check-label">
                  Mark account as verified (allows immediate login)
                </label>
              </div>

              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-teal"
                  disabled={saving}
                >
                  {saving
                    ? 'Saving…'
                    : modalMode === 'create'
                      ? 'Create User'
                      : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete User Account?"
        message={`Are you sure you want to permanently delete user "${deleteTarget?.username || ''}" along with their comments, likes, and verification tokens?`}
        confirmLabel="Delete User"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
