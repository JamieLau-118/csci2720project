/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * User Signup Page (Creates unverified user account & dispatches 6-digit OTP).
 */
import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ThemeToggle } from '../components/ThemeToggle';

export default function SignupPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user && user.emailVerified) {
    return <Navigate to="/locations" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (username.trim().length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password confirmation does not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.signup({
        username: username.trim(),
        email: email.trim().toLowerCase(),
        password,
        confirmPassword,
      });
      pushToast(
        'Confirmation code sent! Check your email (or backend terminal in dev console mode).',
        'success'
      );
      navigate('/verify-email', {
        state: {
          email: res.email,
          expiresInMinutes: res.expiresInMinutes,
          resendCooldownSeconds: res.resendCooldownSeconds,
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Signup failed.');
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
          <h1 className="h4 fw-bold mb-1">Create Your Account</h1>
          <p className="text-muted-custom small mb-0">
            We&apos;ll send a 6-digit confirmation code to verify your email
          </p>
        </div>

        {error && (
          <div className="alert alert-danger py-2 px-3 small" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="mb-3">
            <label htmlFor="signup-username" className="form-label fw-semibold">
              Username
            </label>
            <input
              id="signup-username"
              type="text"
              className="form-control"
              autoComplete="username"
              placeholder="3-30 chars (letters, numbers, _, -, .)"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={submitting}
              required
            />
          </div>

          <div className="mb-3">
            <label htmlFor="signup-email" className="form-label fw-semibold">
              Email Address
            </label>
            <input
              id="signup-email"
              type="email"
              className="form-control"
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
              required
            />
          </div>

          <div className="mb-3">
            <label htmlFor="signup-password" className="form-label fw-semibold">
              Password
            </label>
            <input
              id="signup-password"
              type="password"
              className="form-control"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              required
            />
          </div>

          <div className="mb-4">
            <label htmlFor="signup-confirm" className="form-label fw-semibold">
              Confirm Password
            </label>
            <input
              id="signup-confirm"
              type="password"
              className="form-control"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={submitting}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-teal w-100 py-2"
            disabled={submitting}
          >
            {submitting ? 'Creating account…' : 'Sign Up & Send Code'}
          </button>
        </form>

        <hr className="my-4" />

        <p className="text-center small text-muted-custom mb-0">
          Already have an account?{' '}
          <Link to="/login" className="fw-semibold">
            Sign in
          </Link>
        </p>
      </main>
    </div>
  );
}
