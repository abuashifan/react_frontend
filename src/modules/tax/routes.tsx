/* eslint-disable react-refresh/only-export-components */
import { lazy } from 'react'
import { Navigate, type RouteObject } from 'react-router-dom'
import { ProtectedRoute } from '@/router/guards'

const TaxProfilePage = lazy(() => import('./pages/TaxProfilePage'))
const TaxSetupPage = lazy(() => import('./pages/TaxSetupPage'))
const UmkmTaxPage = lazy(() => import('./pages/UmkmTaxPage'))
const UmkmTaxMonthPage = lazy(() => import('./pages/UmkmTaxMonthPage'))
const CorporateTaxPage = lazy(() => import('./pages/CorporateTaxPage'))
const PayrollTaxPage = lazy(() => import('./pages/PayrollTaxPage'))
const PayrollTaxMonthPage = lazy(() => import('./pages/PayrollTaxMonthPage'))
const WithholdingPage = lazy(() => import('./pages/WithholdingPage'))
const TaxCalendarPage = lazy(() => import('./pages/TaxCalendarPage'))
const TaxRulesPage = lazy(() => import('./pages/TaxRulesPage'))

export const taxRoutes: RouteObject[] = [
  { path: '/tax', element: <Navigate to="/tax/profile" replace /> },
  { path: '/tax/profile', element: <ProtectedRoute permission="tax.profile.view"><TaxProfilePage /></ProtectedRoute> },
  { path: '/tax/setup', element: <ProtectedRoute permission="tax.profile.view"><TaxSetupPage /></ProtectedRoute> },
  { path: '/tax/calendar', element: <ProtectedRoute permission="tax.calendar.view"><TaxCalendarPage /></ProtectedRoute> },
  { path: '/tax/umkm', element: <ProtectedRoute permission="tax.umkm.view"><UmkmTaxPage /></ProtectedRoute> },
  { path: '/tax/umkm/:period', element: <ProtectedRoute permission="tax.umkm.view"><UmkmTaxMonthPage /></ProtectedRoute> },
  { path: '/tax/corporate', element: <ProtectedRoute permission="tax.corporate.view"><CorporateTaxPage /></ProtectedRoute> },
  { path: '/tax/payroll', element: <ProtectedRoute permission="tax.payroll.view"><PayrollTaxPage /></ProtectedRoute> },
  { path: '/tax/payroll/:period', element: <ProtectedRoute permission="tax.payroll.view"><PayrollTaxMonthPage /></ProtectedRoute> },
  { path: '/tax/withholding', element: <ProtectedRoute permission="tax.withholding.view"><WithholdingPage /></ProtectedRoute> },
  { path: '/tax/rules', element: <ProtectedRoute permission="tax.profile.view"><TaxRulesPage /></ProtectedRoute> },
]
