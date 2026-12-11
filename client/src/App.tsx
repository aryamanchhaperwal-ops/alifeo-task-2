import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Navbar } from './components/layout/Navbar';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { HomePage } from './pages/HomePage';
import { VenueDetailPage } from './pages/VenueDetailPage';
import { CustomerBookingsPage } from './pages/CustomerBookingsPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { PartnerDashboardPage } from './pages/partner/PartnerDashboardPage';
import { PartnerOnboardingPage } from './pages/partner/PartnerOnboardingPage';
import { PartnerVenuesPage } from './pages/partner/PartnerVenuesPage';
import { PartnerAvailabilityPage } from './pages/partner/PartnerAvailabilityPage';
import { PartnerBookingsPage } from './pages/partner/PartnerBookingsPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminPartnersPage } from './pages/admin/AdminPartnersPage';
import { AdminVenuesPage } from './pages/admin/AdminVenuesPage';
import { AdminBookingsPage } from './pages/admin/AdminBookingsPage';
import { AdminTaxonomyPage } from './pages/admin/AdminTaxonomyPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <div className="min-h-screen bg-[#FBFBFA] text-[#111111]">
            <Navbar />
            <Routes>
              {/* Public & Customer Discovery */}
              <Route path="/" element={<HomePage />} />
              <Route path="/venues/:venueId" element={<VenueDetailPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* Customer Protected */}
              <Route
                path="/my-requests"
                element={
                  <ProtectedRoute allowedRoles={['customer']}>
                    <CustomerBookingsPage />
                  </ProtectedRoute>
                }
              />

              {/* Partner Dashboard */}
              <Route
                path="/partner"
                element={
                  <ProtectedRoute allowedRoles={['partner']}>
                    <PartnerDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/partner/onboarding"
                element={
                  <ProtectedRoute allowedRoles={['partner']}>
                    <PartnerOnboardingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/partner/venues"
                element={
                  <ProtectedRoute allowedRoles={['partner']}>
                    <PartnerVenuesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/partner/availability"
                element={
                  <ProtectedRoute allowedRoles={['partner']}>
                    <PartnerAvailabilityPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/partner/bookings"
                element={
                  <ProtectedRoute allowedRoles={['partner']}>
                    <PartnerBookingsPage />
                  </ProtectedRoute>
                }
              />

              {/* Administrator Dashboard */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/partners"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminPartnersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/venues"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminVenuesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/bookings"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminBookingsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/taxonomy"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminTaxonomyPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/settings"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminSettingsPage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
