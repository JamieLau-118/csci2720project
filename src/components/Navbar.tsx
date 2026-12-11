/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Top Navigation Bar with Role-Aware Links, Theme Switcher,
 * Current Username (Top-Right), and Logout Control.
 */
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ThemeToggle } from './ThemeToggle';

export function Navbar() {
  const { user, logout } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      pushToast('You have been logged out.', 'info');
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="sticky-top">
      <nav
        className="navbar navbar-expand-lg app-navbar"
        aria-label="Primary navigation"
      >
        <div className="container-fluid px-3 px-lg-4">
          <Link
            to="/locations"
            className="navbar-brand app-brand"
            onClick={closeMenu}
          >
            <span aria-hidden="true">🏟</span>
            <span>HK Sports Explorer</span>
          </Link>

          <button
            className="navbar-toggler"
            type="button"
            aria-controls="mainNavContent"
            aria-expanded={menuOpen}
            aria-label="Toggle navigation menu"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span className="navbar-toggler-icon" />
          </button>

          <div
            className={`collapse navbar-collapse ${menuOpen ? 'show' : ''}`}
            id="mainNavContent"
          >
            <ul className="navbar-nav me-auto mb-2 mb-lg-0 gap-1">
              <li className="nav-item">
                <NavLink
                  to="/locations"
                  className={({ isActive }) =>
                    `nav-link app-nav-link ${isActive ? 'active' : ''}`
                  }
                  onClick={closeMenu}
                >
                  Locations
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink
                  to="/map"
                  className={({ isActive }) =>
                    `nav-link app-nav-link ${isActive ? 'active' : ''}`
                  }
                  onClick={closeMenu}
                >
                  Map
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink
                  to="/events"
                  className={({ isActive }) =>
                    `nav-link app-nav-link ${isActive ? 'active' : ''}`
                  }
                  onClick={closeMenu}
                >
                  Events
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink
                  to="/favourites"
                  className={({ isActive }) =>
                    `nav-link app-nav-link ${isActive ? 'active' : ''}`
                  }
                  onClick={closeMenu}
                >
                  Favourites
                  {user && user.favourites.length > 0 && (
                    <span className="badge text-bg-warning ms-1">
                      {user.favourites.length}
                    </span>
                  )}
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink
                  to="/lucky"
                  className={({ isActive }) =>
                    `nav-link app-nav-link ${isActive ? 'active' : ''}`
                  }
                  onClick={closeMenu}
                >
                  Lucky Pick
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink
                  to="/recommendations"
                  className={({ isActive }) =>
                    `nav-link app-nav-link ${isActive ? 'active' : ''}`
                  }
                  onClick={closeMenu}
                >
                  Recommend
                </NavLink>
              </li>

              {user?.role === 'admin' && (
                <>
                  <li className="nav-item ms-lg-2">
                    <NavLink
                      to="/admin/events"
                      className={({ isActive }) =>
                        `nav-link app-nav-link ${isActive ? 'active' : ''}`
                      }
                      onClick={closeMenu}
                    >
                      Admin: Events
                    </NavLink>
                  </li>
                  <li className="nav-item">
                    <NavLink
                      to="/admin/users"
                      className={({ isActive }) =>
                        `nav-link app-nav-link ${isActive ? 'active' : ''}`
                      }
                      onClick={closeMenu}
                    >
                      Admin: Users
                    </NavLink>
                  </li>
                </>
              )}
            </ul>

            {/* Top-right account controls & theme switcher */}
            <div className="d-flex flex-wrap align-items-center gap-2 ms-lg-3">
              <ThemeToggle />

              {user && (
                <div
                  className="d-flex align-items-center gap-2 ps-lg-2 border-start"
                  aria-label="Account controls"
                >
                  <span
                    className="badge rounded-pill text-bg-secondary"
                    title={`Signed in role: ${user.role}`}
                  >
                    {user.role === 'admin' ? '★ Admin' : '● User'}
                  </span>
                  <span
                    className="fw-semibold"
                    data-testid="current-username"
                    aria-label="Current username"
                  >
                    {user.username}
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    onClick={handleLogout}
                    disabled={loggingOut}
                  >
                    {loggingOut ? 'Logging out…' : 'Log out'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>
    </header>
  );
}
