/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Route Guard for Protected User & Admin Views.
 */
import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingState } from './FeedbackStates';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

export function ProtectedRoute({
  children,
  requireAdmin = false,
}: ProtectedRouteProps) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="container py-5">
        <LoadingState message="Verifying your session…" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!user.emailVerified) {
    return (
      <Navigate
        to="/verify-email"
        state={{ email: user.email || '' }}
        replace
      />
    );
  }

  if (requireAdmin && user.role !== 'admin') {
    return (
      <div className="container py-5">
        <div className="app-card p-5 text-center" role="alert">
          <h1 className="h4 fw-bold text-danger mb-2">403 — Access Forbidden</h1>
          <p className="text-muted-custom mb-3">
            Administrator privileges are required to view this page.
          </p>
          <a href="/locations" className="btn btn-teal">
            Return to Locations
          </a>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
