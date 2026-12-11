/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Login Page (Supports both User and Admin login via username & password).
 */
import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api, ApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ThemeToggle } from '../components/ThemeToggle';

export default function LoginPage() {
  const { user, setUser, refreshMeta } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user && user.emailVerified) {
    return (
      <Navigate
        to={user.role === 'admin' ? '/admin/events' : '/locations'}
        replace
      />
    );
  }

  const fromPath =
    (location.state as { from?: string } | null)?.from || null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !password) {
      setError('Please enter both your username and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.login({ username: username.trim(), password });
      setUser(res.user);
      await refreshMeta();
      pushToast(`Welcome back, ${res.user.username}!`, 'success');
      if (fromPath && fromPath !== '/login') {
        navigate(fromPath, { replace: true });
      } else {
        navigate(res.user.role === 'admin' ? '/admin/events' : '/locations', {
          replace: true,
        });
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'EMAIL_NOT_VERIFIED') {
        const email =
          typeof err.data?.email === 'string' ? err.data.email : '';
        pushToast('Please verify your email address to log in.', 'info');
        navigate('/verify-email', { state: { email } });
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to log in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="position-fixed top-0 end-0 p-3">
        <ThemeToggle />
      </div>

      <main className="app-card auth-card p-4 p-sm-5">
        <div className="text-center mb-4">
          <div className="fs-2 mb-1" aria-hidden="true">
            🏟
          </div>
          <h1 className="h4 fw-bold mb-1">HK Sports Explorer</h1>
          <p className="text-muted-custom small mb-0">
            Sign in with your user or administrator account
          </p>
        </div>

        {error && (
          <div className="alert alert-danger py-2 px-3 small" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="mb-3">
            <label htmlFor="login-username" className="form-label fw-semibold">
              Username
            </label>
            <input
              id="login-username"
              type="text"
              className="form-control"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={submitting}
              required
            />
          </div>

          <div className="mb-4">
            <label htmlFor="login-password" className="form-label fw-semibold">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              className="form-control"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-teal w-100 py-2"
            disabled={submitting}
          >
            {submitting ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <hr className="my-4" />

        <div className="text-center small">
          <p className="mb-2 text-muted-custom">
            Don&apos;t have an account yet?{' '}
            <Link to="/signup" className="fw-semibold">
              Create an account
            </Link>
          </p>
          <p className="mb-0 text-muted-custom">
            Need to enter a confirmation code?{' '}
            <Link to="/verify-email" className="fw-semibold">
              Verify email
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
