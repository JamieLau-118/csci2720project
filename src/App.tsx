/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Root Single Page Application (SPA) Router with React.lazy Code Splitting
 */
import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { FilterProvider } from './context/FilterContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { ToastContainer } from './components/ToastContainer';
import { LoadingState } from './components/FeedbackStates';

const LoginPage = lazy(() => import('./pages/LoginPage'));
const SignupPage = lazy(() => import('./pages/SignupPage'));
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage'));
const LocationsPage = lazy(() => import('./pages/LocationsPage'));
const MapPage = lazy(() => import('./pages/MapPage'));
const LocationDetailPage = lazy(() => import('./pages/LocationDetailPage'));
const EventsPage = lazy(() => import('./pages/EventsPage'));
const FavouritesPage = lazy(() => import('./pages/FavouritesPage'));
const LuckyEventPage = lazy(() => import('./pages/LuckyEventPage'));
const RecommendationsPage = lazy(() => import('./pages/RecommendationsPage'));
const AdminEventsPage = lazy(() => import('./pages/AdminEventsPage'));
const AdminUsersPage = lazy(() => import('./pages/AdminUsersPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function PageFallback() {
  return (
    <div className="container py-5">
      <LoadingState message="Loading view…" />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <FilterProvider>
            <BrowserRouter>
              <Suspense fallback={<PageFallback />}>
                <Routes>
                  {/* Public Authentication Routes */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/signup" element={<SignupPage />} />
                  <Route path="/verify-email" element={<VerifyEmailPage />} />

                  {/* Protected User & Admin Routes */}
                  <Route
                    path="/"
                    element={<Navigate to="/locations" replace />}
                  />
                  <Route
                    path="/locations"
                    element={
                      <ProtectedRoute>
                        <Layout>
                          <LocationsPage />
                        </Layout>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/locations/:id"
                    element={
                      <ProtectedRoute>
                        <Layout>
                          <LocationDetailPage />
                        </Layout>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/map"
                    element={
                      <ProtectedRoute>
                        <Layout>
                          <MapPage />
                        </Layout>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/events"
                    element={
                      <ProtectedRoute>
                        <Layout>
                          <EventsPage />
                        </Layout>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/favourites"
                    element={
                      <ProtectedRoute>
                        <Layout>
                          <FavouritesPage />
                        </Layout>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/lucky"
                    element={
                      <ProtectedRoute>
                        <Layout>
                          <LuckyEventPage />
                        </Layout>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/recommendations"
                    element={
                      <ProtectedRoute>
                        <Layout>
                          <RecommendationsPage />
                        </Layout>
                      </ProtectedRoute>
                    }
                  />

                  {/* Protected Admin-Only Routes */}
                  <Route
                    path="/admin/events"
                    element={
                      <ProtectedRoute requireAdmin>
                        <Layout>
                          <AdminEventsPage />
                        </Layout>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/users"
                    element={
                      <ProtectedRoute requireAdmin>
                        <Layout>
                          <AdminUsersPage />
                        </Layout>
                      </ProtectedRoute>
                    }
                  />

                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
              <ToastContainer />
            </BrowserRouter>
          </FilterProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
