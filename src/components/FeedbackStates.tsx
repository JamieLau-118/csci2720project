/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Consistent Loading, Empty, and Error UI State Components.
 */
import React from 'react';

export function LoadingState({ message = 'Loading data…' }: { message?: string }) {
  return (
    <div className="app-card p-5 text-center" role="status" aria-live="polite">
      <div
        className="spinner-border text-info mb-3"
        style={{ width: '2.25rem', height: '2.25rem' }}
        aria-hidden="true"
      />
      <p className="mb-0 text-muted-custom fw-medium">{message}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="app-card p-5 text-center">
      <h2 className="h5 fw-bold mb-2">{title}</h2>
      <p className="text-muted-custom mb-3">{description}</p>
      {action}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="alert alert-danger d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3" role="alert">
      <div>
        <strong>Error: </strong>
        {message}
      </div>
      {onRetry && (
        <button
          type="button"
          className="btn btn-sm btn-outline-danger flex-shrink-0"
          onClick={onRetry}
        >
          Retry
        </button>
      )}
    </div>
  );
}
