/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Email Verification Code Page
 * Supports 6-digit code submission, resend cooldown countdown, expiration/attempt
 * error feedback, and restarting signup if the user entered the wrong email.
 */
import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, ApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ThemeToggle } from '../components/ThemeToggle';

interface VerifyState {
  email?: string;
  expiresInMinutes?: number;
  resendCooldownSeconds?: number;
}

export default function VerifyEmailPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { setUser, refreshMeta } = useAuth();
  const { pushToast } = useToast();

  const navState = (location.state as VerifyState | null) || {};
  const [email, setEmail] = useState(navState.email || '');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(
    navState.email
      ? `Enter the 6-digit confirmation code sent to ${navState.email}. Codes expire in ${navState.expiresInMinutes || 10} minutes.`
      : null
  );
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // Restart signup flow (wrong email recovery)
  const [showRestart, setShowRestart] = useState(false);
  const [restartPassword, setRestartPassword] = useState('');
  const [restarting, setRestarting] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError('Please enter the email address you signed up with.');
      return;
    }
    if (!/^\d{6}$/.test(code.trim())) {
      setError('Please enter a valid 6-digit numeric confirmation code.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.verifyEmail({
        email: email.trim().toLowerCase(),
        code: code.trim(),
      });
      if (res.user) {
        setUser(res.user);
        await refreshMeta();
        pushToast('Email verified! Welcome to HK Sports Explorer.', 'success');
        navigate('/locations', { replace: true });
      } else {
        pushToast(res.message, 'info');
        navigate('/login', { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    if (!email.trim()) {
      setError('Enter your email address first to resend the code.');
      return;
    }
    setResending(true);
    try {
      const res = await api.resendCode({ email: email.trim().toLowerCase() });
      setInfo(res.message);
      setCooldown(res.resendCooldownSeconds || 60);
      pushToast('A fresh verification code has been sent.', 'success');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'RESEND_COOLDOWN') {
        const retry =
          typeof err.data?.retryAfterSeconds === 'number'
            ? err.data.retryAfterSeconds
            : 30;
        setCooldown(retry);
      }
      setError(err instanceof Error ? err.message : 'Could not resend code.');
    } finally {
      setResending(false);
    }
  };

  const handleRestart = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !restartPassword) {
      setError('Please enter your email and password to cancel this pending signup.');
      return;
    }
    setRestarting(true);
    try {
      await api.restartSignup({
        email: email.trim().toLowerCase(),
        password: restartPassword,
      });
      pushToast(
        'Pending registration removed. You can now sign up with your correct email.',
        'info'
      );
      navigate('/signup', { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to restart signup.'
      );
    } finally {
      setRestarting(false);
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
            ✉
          </div>
          <h1 className="h4 fw-bold mb-1">Verify Your Email</h1>
          <p className="text-muted-custom small mb-0">
            Confirm your 6-digit one-time verification code
          </p>
        </div>

        {info && (
          <div className="alert alert-info py-2 px-3 small" role="status">
            {info}
          </div>
        )}

        {error && (
          <div className="alert alert-danger py-2 px-3 small" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleVerify} noValidate>
          <div className="mb-3">
            <label htmlFor="verify-email" className="form-label fw-semibold">
              Email Address
            </label>
            <input
              id="verify-email"
              type="email"
              className="form-control"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
              required
            />
          </div>

          <div className="mb-4">
            <label htmlFor="verify-code" className="form-label fw-semibold">
              6-Digit Verification Code
            </label>
            <input
              id="verify-code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              className="form-control otp-input"
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              disabled={submitting}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-teal w-100 py-2 mb-3"
            disabled={submitting}
          >
            {submitting ? 'Verifying…' : 'Verify & Continue'}
          </button>
        </form>

        <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={handleResend}
            disabled={resending || cooldown > 0}
          >
            {resending
              ? 'Sending…'
              : cooldown > 0
                ? `Resend code (${cooldown}s)`
                : 'Resend code'}
          </button>

          <button
            type="button"
            className="btn btn-link btn-sm p-0"
            onClick={() => setShowRestart((prev) => !prev)}
          >
            Entered the wrong email?
          </button>
        </div>

        {showRestart && (
          <form
            onSubmit={handleRestart}
            className="mt-3 p-3 rounded border"
            style={{ backgroundColor: 'var(--app-surface-alt)' }}
          >
            <p className="small text-muted-custom mb-2">
              Cancel your unverified signup and start over with a corrected email
              address by confirming your password:
            </p>
            <div className="mb-2">
              <label htmlFor="restart-pw" className="form-label small fw-semibold mb-1">
                Account Password
              </label>
              <input
                id="restart-pw"
                type="password"
                className="form-control form-control-sm"
                value={restartPassword}
                onChange={(e) => setRestartPassword(e.target.value)}
                disabled={restarting}
                required
              />
            </div>
            <button
              type="submit"
              className="btn btn-outline-danger btn-sm"
              disabled={restarting}
            >
              {restarting ? 'Cancelling…' : 'Restart Signup'}
            </button>
          </form>
        )}

        <hr className="my-4" />
        <p className="text-center small text-muted-custom mb-0">
          Back to{' '}
          <Link to="/login" className="fw-semibold">
            Sign in
          </Link>
        </p>
      </main>
    </div>
  );
}
