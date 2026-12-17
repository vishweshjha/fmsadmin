import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import Login from './pages/Login'
import Signup from './pages/Signup'
import ForgotPassword from './pages/ForgotPassword'
import Unauthorized from './pages/Unauthorized'
import Dashboard from './pages/Dashboard'
import UserManagement from './pages/UserManagement'
import KYCVerification from './pages/KYCVerification'
import BookingManagement from './pages/BookingManagement'
import PricingManagement from './pages/PricingManagement'
import SettlementsFinance from './pages/SettlementsFinance'
import AnalyticsReporting from './pages/AnalyticsReporting'
import AuditLogging from './pages/AuditLogging'
import ServiceProviderManagement from './pages/ServiceProviderManagement'
import ServiceManagement from './pages/ServiceManagement'
import CouponManagement from './pages/CouponManagement'
import BannerManagement from './pages/BannerManagement'
import ShiftConfiguration from './pages/ShiftConfiguration'
import ShiftAssignmentManagement from './pages/ShiftAssignmentManagement'
import AttendanceManagement from './pages/AttendanceManagement'
import SalaryLedger from './pages/SalaryLedger'
import IncentivesPenalties from './pages/IncentivesPenalties'
import PayrollSettlement from './pages/PayrollSettlement'
import PayrollReports from './pages/PayrollReports'
import ServiceabilityManagement from './pages/ServiceabilityManagement'
import CookTimeGuideManagement from './pages/CookTimeGuideManagement'
import CookMenuItemManagement from './pages/CookMenuItemManagement'
import NotificationManagement from './pages/NotificationManagement'
import AiAgentHub from './pages/AiAgentHub'
import AIKnowledgeHub from './pages/AIKnowledgeHub'
import { UserRole } from './context/AuthContext'

// Role-based route permissions
const rolePermissions: Record<string, UserRole[]> = {
  '/': ['Super Admin', 'Operations Admin', 'Finance Admin', 'Support Agent', 'Compliance Officer'],
  '/users': ['Super Admin', 'Operations Admin', 'Admin'],
  '/providers': ['Super Admin', 'Operations Admin', 'Admin'],
  '/services': ['Super Admin', 'Operations Admin', 'Admin'],
  '/serviceability': ['Super Admin', 'Operations Admin', 'Admin'],
  '/cook-time-guide': ['Super Admin', 'Operations Admin', 'Admin'],
  '/cook-menu': ['Super Admin', 'Operations Admin', 'Admin'],
  '/kyc': ['Super Admin', 'Compliance Officer'],
  '/bookings': ['Super Admin', 'Operations Admin', 'Support Agent'],
  '/pricing': ['Super Admin', 'Finance Admin'],
  '/settlements': ['Super Admin', 'Finance Admin'],
  '/salary-ledger': ['Super Admin', 'Finance Admin'],
  '/incentives-penalties': ['Super Admin', 'Finance Admin'],
  '/payroll-settlements': ['Super Admin', 'Finance Admin'],
  '/payroll-reports': ['Super Admin', 'Finance Admin'],
  '/analytics': ['Super Admin', 'Operations Admin', 'Finance Admin'],
  '/coupons': ['Super Admin', 'Operations Admin', 'Admin'],
  '/banners': ['Super Admin', 'Operations Admin', 'Admin'],
  '/notifications': ['Super Admin', 'Operations Admin', 'Support Agent', 'Admin'],
  '/ai-hub': ['Super Admin', 'Operations Admin', 'Support Agent', 'Admin'],
  '/shifts': ['Super Admin', 'Operations Admin', 'Admin'],
  '/shifts/assignments': ['Super Admin', 'Operations Admin', 'Admin'],
  '/attendance': ['Super Admin', 'Operations Admin', 'Admin'],
  '/audit': ['Super Admin', 'Compliance Officer'],
}

function AppRoutes() {
  const { isAuthenticated } = useAuth()

  return (
    <Routes>
      {/* Public Routes */}
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/" replace /> : <Login />}
      />
      <Route
        path="/signup"
        element={isAuthenticated ? <Navigate to="/" replace /> : <Signup />}
      />
      <Route
        path="/forgot-password"
        element={isAuthenticated ? <Navigate to="/" replace /> : <ForgotPassword />}
      />
      <Route path="/unauthorized" element={<Unauthorized />} />

      {/* Protected Routes */}
      <Route
        path="/"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/']}>
            <Layout>
              <Dashboard />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/users"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/users']}>
            <Layout>
              <UserManagement />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/kyc"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/kyc']}>
            <Layout>
              <KYCVerification />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/bookings"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/bookings']}>
            <Layout>
              <BookingManagement />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/pricing"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/pricing']}>
            <Layout>
              <PricingManagement />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/settlements"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/settlements']}>
            <Layout>
              <SettlementsFinance />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/salary-ledger"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/salary-ledger']}>
            <Layout>
              <SalaryLedger />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/incentives-penalties"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/incentives-penalties']}>
            <Layout>
              <IncentivesPenalties />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/payroll-settlements"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/payroll-settlements']}>
            <Layout>
              <PayrollSettlement />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/payroll-reports"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/payroll-reports']}>
            <Layout>
              <PayrollReports />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/analytics"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/analytics']}>
            <Layout>
              <AnalyticsReporting />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/audit"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/audit']}>
            <Layout>
              <AuditLogging />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/providers"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/providers']}>
            <Layout>
              <ServiceProviderManagement />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/services"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/services']}>
            <Layout>
              <ServiceManagement />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/coupons"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/coupons']}>
            <Layout>
              <CouponManagement />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/banners"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/banners']}>
            <Layout>
              <BannerManagement />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/shifts"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/shifts']}>
            <Layout>
              <ShiftConfiguration />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/shifts/assignments"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/shifts/assignments']}>
            <Layout>
              <ShiftAssignmentManagement />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/attendance"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/attendance']}>
            <Layout>
              <AttendanceManagement />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/serviceability"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/serviceability']}>
            <Layout>
              <ServiceabilityManagement />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/cook-time-guide"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/cook-time-guide']}>
            <Layout>
              <CookTimeGuideManagement />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/cook-menu"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/cook-menu']}>
            <Layout>
              <CookMenuItemManagement />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/notifications"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/notifications']}>
            <Layout>
              <NotificationManagement />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/ai-hub"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/ai-hub']}>
            <Layout>
              <AiAgentHub />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/ai-hub"
        element={
          <ProtectedRoute requiredRoles={rolePermissions['/ai-hub']}>
            <Layout>
              <AIKnowledgeHub />
            </Layout>
          </ProtectedRoute>
        }
      />

      {/* Catch all - redirect to home */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function QaEnvironmentBanner() {
  const appEnv = (import.meta.env.VITE_APP_ENV || '').toLowerCase()
  const isQa = appEnv === 'qa' || (typeof window !== 'undefined' && window.location.hostname.includes('admin-qa'))
  if (!isQa) return null
  return (
    <div className="sticky top-0 z-50 w-full bg-amber-400 text-amber-950 text-xs font-bold tracking-wide text-center py-1.5 px-3 border-b border-amber-500 shadow-sm">
      QA ENVIRONMENT — Connected to {import.meta.env.VITE_API_URL || 'QA API'} (Test Data Only)
    </div>
  )
}

function App() {
  return (
    <AuthProvider>
      <QaEnvironmentBanner />
      <Router>
        <AppRoutes />
      </Router>
    </AuthProvider>
  )
}

export default App
