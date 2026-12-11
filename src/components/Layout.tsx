/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Authenticated Application Shell Layout
 * Displays dataset last-updated timestamp and official DATA.GOV.HK attribution.
 */
import React from 'react';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../utils/formatters';
import { Navbar } from './Navbar';

export function Layout({ children }: { children: React.ReactNode }) {
  const { meta } = useAuth();

  return (
    <div className="d-flex flex-column min-vh-100">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Navbar />

      <div className="app-meta-bar py-1 px-3 px-lg-4">
        <div className="container-fluid d-flex flex-wrap justify-content-between align-items-center gap-2">
          <span>
            <strong>Dataset last updated:</strong>{' '}
            <time dateTime={meta?.lastUpdatedAt || undefined}>
              {formatDateTime(meta?.lastUpdatedAt)}
            </time>
            {meta?.lastUpdatedReason ? ` — ${meta.lastUpdatedReason}` : ''}
          </span>
          <span>
            Source: Hong Kong LCSD &amp; CSDI Open Data (DATA.GOV.HK)
          </span>
        </div>
      </div>

      <main id="main-content" className="flex-grow-1 py-4">
        <div className="container-fluid px-3 px-lg-4" style={{ maxWidth: 1380 }}>
          {children}
        </div>
      </main>

      <footer className="app-footer py-3 px-3 px-lg-4 mt-auto">
        <div className="container-fluid d-flex flex-wrap justify-content-between gap-2">
          <span>
            HK Sports Explorer — CSCI 2720 / ESTR 2106 Course Project
          </span>
          <span>
            Map tiles &copy;{' '}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
            >
              OpenStreetMap
            </a>{' '}
            contributors | Programme &amp; venue data &copy; HKSAR LCSD / CSDI
          </span>
        </div>
      </footer>
    </div>
  );
}
