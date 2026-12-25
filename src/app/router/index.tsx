import { lazy } from 'react'
import { Navigate, createBrowserRouter } from 'react-router-dom'
import { RouteErrorPage } from '@/components/common/RouteErrorPage'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { PublicLayout } from '@/components/layout/PublicLayout'
import {
  AdminArea,
  ApprovedShopGate,
  CustomerArea,
  GuestOnly,
  ShopArea,
  ShopStatusGate,
} from '@/app/router/guards'

const HomePage = lazy(() => import('@/pages/public/HomePage'))
const VehiclesPage = lazy(() => import('@/pages/public/VehiclesPage'))
const VehicleDetailPage = lazy(() => import('@/pages/public/VehicleDetailPage'))
const ShopsPage = lazy(() => import('@/pages/public/ShopsPage'))
const ShopPage = lazy(() => import('@/pages/public/ShopPage'))
const AboutPage = lazy(() => import('@/pages/public/AboutPage'))
const ContactPage = lazy(() => import('@/pages/public/ContactPage'))
const HowItWorksPage = lazy(() => import('@/pages/public/HowItWorksPage'))
const LoginPage = lazy(() => import('@/pages/public/LoginPage'))
const RegisterPage = lazy(() => import('@/pages/public/RegisterPage'))
const CustomerRegisterPage = lazy(() => import('@/pages/public/CustomerRegisterPage'))
const PartnerRegisterPage = lazy(() => import('@/pages/public/PartnerRegisterPage'))
const ForgotPasswordPage = lazy(() => import('@/pages/public/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('@/pages/public/ResetPasswordPage'))
const NotFoundPage = lazy(() => import('@/pages/public/NotFoundPage'))

const NotificationsPage = lazy(() => import('@/pages/shared/NotificationsPage'))

const CustomerOverviewPage = lazy(() => import('@/pages/customer/CustomerOverviewPage'))
const CustomerBookingsPage = lazy(() => import('@/pages/customer/CustomerBookingsPage'))
const CustomerBookingDetailPage = lazy(
  () => import('@/pages/customer/CustomerBookingDetailPage'),
)
const CustomerProfilePage = lazy(() => import('@/pages/customer/CustomerProfilePage'))
const CustomerSettingsPage = lazy(() => import('@/pages/customer/CustomerSettingsPage'))

const ShopOverviewPage = lazy(() => import('@/pages/shop/ShopOverviewPage'))
const ShopVehiclesPage = lazy(() => import('@/pages/shop/ShopVehiclesPage'))
const VehicleFormPage = lazy(() => import('@/pages/shop/VehicleFormPage'))
const ShopBookingsPage = lazy(() => import('@/pages/shop/ShopBookingsPage'))
const ShopBookingDetailPage = lazy(() => import('@/pages/shop/ShopBookingDetailPage'))
const ShopFinancePage = lazy(() => import('@/pages/shop/ShopFinancePage'))
const ShopReviewsPage = lazy(() => import('@/pages/shop/ShopReviewsPage'))
const ShopProfilePage = lazy(() => import('@/pages/shop/ShopProfilePage'))
const ShopApplicationPage = lazy(() => import('@/pages/shop/ShopApplicationPage'))

const AdminOverviewPage = lazy(() => import('@/pages/admin/AdminOverviewPage'))
const AdminShopsPage = lazy(() => import('@/pages/admin/AdminShopsPage'))
const AdminShopDetailPage = lazy(() => import('@/pages/admin/AdminShopDetailPage'))
const AdminVehiclesPage = lazy(() => import('@/pages/admin/AdminVehiclesPage'))
const AdminBookingsPage = lazy(() => import('@/pages/admin/AdminBookingsPage'))
const AdminFinancePage = lazy(() => import('@/pages/admin/AdminFinancePage'))
const AdminReviewsPage = lazy(() => import('@/pages/admin/AdminReviewsPage'))
const AdminUsersPage = lazy(() => import('@/pages/admin/AdminUsersPage'))
const AdminUserDetailPage = lazy(() => import('@/pages/admin/AdminUserDetailPage'))
const AdminSettingsPage = lazy(() => import('@/pages/admin/AdminSettingsPage'))

export const router = createBrowserRouter([
  {
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'vehicles', element: <VehiclesPage /> },
          { path: 'vehicles/:id', element: <VehicleDetailPage /> },
          { path: 'shops', element: <ShopsPage /> },
          { path: 'shops/:slug', element: <ShopPage /> },
          { path: 'about', element: <AboutPage /> },
          { path: 'contact', element: <ContactPage /> },
          { path: 'how-it-works', element: <HowItWorksPage /> },
          {
            element: <GuestOnly />,
            children: [
              { path: 'login', element: <LoginPage /> },
              { path: 'register', element: <RegisterPage /> },
              { path: 'register/customer', element: <CustomerRegisterPage /> },
              { path: 'register/partner', element: <PartnerRegisterPage /> },
              { path: 'forgot-password', element: <ForgotPasswordPage /> },
            ],
          },
          { path: 'reset-password', element: <ResetPasswordPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        element: <ShopStatusGate />,
        children: [
          {
            element: <PublicLayout />,
            children: [
              { path: 'shop/application', element: <ShopApplicationPage /> },
              { path: 'shop/status', element: <Navigate to="/shop/application" replace /> },
            ],
          },
        ],
      },
      {
        element: <CustomerArea />,
        children: [
          {
            path: 'dashboard',
            element: <DashboardLayout workspace="customer" />,
            children: [
              { index: true, element: <CustomerOverviewPage /> },
              { path: 'bookings', element: <CustomerBookingsPage /> },
              { path: 'bookings/:id', element: <CustomerBookingDetailPage /> },
              { path: 'notifications', element: <NotificationsPage /> },
              { path: 'profile', element: <CustomerProfilePage /> },
              { path: 'settings', element: <CustomerSettingsPage /> },
            ],
          },
        ],
      },
      {
        element: <ShopArea />,
        children: [
          {
            path: 'shop',
            element: <DashboardLayout workspace="shop" />,
            children: [
              { index: true, element: <Navigate to="/shop/dashboard" replace /> },
              { path: 'dashboard', element: <ShopOverviewPage /> },
              { path: 'notifications', element: <NotificationsPage /> },
              {
                element: <ApprovedShopGate />,
                children: [
                  { path: 'vehicles', element: <ShopVehiclesPage /> },
                  { path: 'vehicles/new', element: <VehicleFormPage /> },
                  { path: 'vehicles/:id/edit', element: <VehicleFormPage /> },
                  { path: 'bookings', element: <ShopBookingsPage /> },
                  { path: 'bookings/:id', element: <ShopBookingDetailPage /> },
                  { path: 'finance', element: <ShopFinancePage /> },
                  { path: 'reviews', element: <ShopReviewsPage /> },
                ],
              },
              { path: 'profile', element: <ShopProfilePage /> },
            ],
          },
        ],
      },
      {
        element: <AdminArea />,
        children: [
          {
            path: 'admin',
            element: <DashboardLayout workspace="admin" />,
            children: [
              { index: true, element: <AdminOverviewPage /> },
              { path: 'shops', element: <AdminShopsPage /> },
              { path: 'shops/:shopId', element: <AdminShopDetailPage /> },
              { path: 'vehicles', element: <AdminVehiclesPage /> },
              { path: 'bookings', element: <AdminBookingsPage /> },
              { path: 'notifications', element: <NotificationsPage /> },
              { path: 'finance', element: <AdminFinancePage /> },
              { path: 'reviews', element: <AdminReviewsPage /> },
              { path: 'users', element: <AdminUsersPage /> },
              { path: 'users/:userId', element: <AdminUserDetailPage /> },
              { path: 'settings', element: <AdminSettingsPage /> },
            ],
          },
        ],
      },
    ],
  },
])
