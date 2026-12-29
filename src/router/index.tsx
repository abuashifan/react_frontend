import { createMemoryRouter, Navigate } from 'react-router-dom'
import { ProtectedRoute, CompanySelectionGuard, OnboardingGuard } from './guards'
import { LoginPage } from '@/modules/auth/pages/LoginPage'
import { CompanyPickerPage } from '@/modules/auth/pages/CompanyPickerPage'
import { ForgotPasswordPage } from '@/modules/auth/pages/ForgotPasswordPage'
import { ResetPasswordPage } from '@/modules/auth/pages/ResetPasswordPage'
import { AcceptInvitationPage } from '@/modules/settings/pages/AcceptInvitationPage'
import { ForbiddenPage, NotFoundPage, ServerErrorPage } from '@/modules/errors/ErrorPage'
import { NetworkErrorPage } from '@/modules/errors/NetworkErrorPage'
import { MaintenancePage } from '@/modules/errors/MaintenancePage'
import { OnboardingPage } from '@/modules/onboarding/pages/OnboardingPage'
import DashboardPage from '@/modules/dashboard/pages/DashboardPage'
import { masterDataRoutes } from '@/modules/master-data/routes'
import { importsRoutes } from '@/modules/imports/routes'
import { salesRoutes } from '@/modules/sales/routes'
import { purchaseRoutes } from '@/modules/purchase/routes'
import { inventoryRoutes } from '@/modules/inventory/routes'
import { accountingRoutes } from '@/modules/accounting/routes'
import { cashBankRoutes } from '@/modules/cash-bank/routes'
import { fixedAssetRoutes } from '@/modules/fixed-assets/routes'
import { reportsRoutes } from '@/modules/reports/routes'
import { settingsRoutes } from '@/modules/settings/routes'
import { budgetRoutes } from '@/modules/budget/routes'
import { taxRoutes } from '@/modules/tax/routes'
import { openingBalanceRoutes } from '@/modules/opening-balance/routes'
import { adminRoutes } from '@/modules/admin/routes'

const initialEntry = `${window.location.pathname}${window.location.search}${window.location.hash}`

if (window.location.pathname !== '/') {
  window.history.replaceState(window.history.state, '', '/')
}

export const router = createMemoryRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  // Publik: staf baru membuat akunnya dari tautan undangan di email.
  { path: '/invitations/:token/accept', element: <AcceptInvitationPage /> },
  // Area pengelolaan client. Sesi dan tokennya terpisah dari sesi client, dan
  // tidak satu pun layarnya membaca data perusahaan.
  ...adminRoutes,
  {
    path: '/select-company',
    element: (
      <CompanySelectionGuard>
        <CompanyPickerPage />
      </CompanySelectionGuard>
    ),
  },
  {
    path: '/onboarding',
    element: (
      <OnboardingGuard>
        <OnboardingPage />
      </OnboardingGuard>
    ),
  },
  {
    path: '/',
    element: (
      <ProtectedRoute requireCompany requireOnboarding>
        <DashboardPage />
      </ProtectedRoute>
    ),
  },
  ...masterDataRoutes,
  ...importsRoutes,
  ...salesRoutes,
  { path: '/sales/ar', element: <Navigate to="/sales/ar/summary" replace /> },
  ...purchaseRoutes,
  { path: '/purchase/ap', element: <Navigate to="/purchase/ap/summary" replace /> },
  ...inventoryRoutes,
  ...accountingRoutes,
  ...openingBalanceRoutes,
  ...cashBankRoutes,
  ...fixedAssetRoutes,
  ...reportsRoutes,
  ...budgetRoutes,
  ...taxRoutes,
  ...settingsRoutes,
  { path: '/403', element: <ForbiddenPage /> },
  { path: '/500', element: <ServerErrorPage /> },
  { path: '/network-error', element: <NetworkErrorPage /> },
  { path: '/maintenance', element: <MaintenancePage /> },
  { path: '*', element: <NotFoundPage /> },
], {
  initialEntries: [initialEntry],
})
