/* eslint-disable react-refresh/only-export-components */
import { lazy } from 'react'
import { Navigate, type RouteObject } from 'react-router-dom'
import { ProtectedRoute } from '@/router/guards'

const TaxProfilePage = lazy(() => import('./pages/TaxProfilePage'))
const TaxRulesPage = lazy(() => import('./pages/TaxRulesPage'))

export const taxRoutes: RouteObject[] = [
  { path: '/tax', element: <Navigate to="/tax/profile" replace /> },
  { path: '/tax/profile', element: <ProtectedRoute permission="tax.profile.view"><TaxProfilePage /></ProtectedRoute> },
  { path: '/tax/rules', element: <ProtectedRoute permission="tax.profile.view"><TaxRulesPage /></ProtectedRoute> },
]
