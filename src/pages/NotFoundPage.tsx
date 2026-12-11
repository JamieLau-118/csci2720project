/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * 404 Not Found Page.
 */
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="container py-5">
      <div className="app-card p-5 text-center mx-auto" style={{ maxWidth: 520 }}>
        <h1 className="display-6 fw-bold mb-2">404 — Page Not Found</h1>
        <p className="text-muted-custom mb-4">
          The page you requested does not exist in HK Sports Explorer.
        </p>
        <Link to="/locations" className="btn btn-teal">
          Go to Locations
        </Link>
      </div>
    </div>
  );
}
