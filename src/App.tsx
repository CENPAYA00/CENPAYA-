import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import Layout from './components/Layout';
import AdminLayout from './components/AdminLayout';
import StaffLayout from './components/StaffLayout';
import InstallPrompt from './components/InstallPrompt';

// --- LAZY LOADING ALL PAGES ---
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const Legal = lazy(() => import('./pages/Legal'));
const Onboarding = lazy(() => import('./pages/Onboarding'));
const VerifyOtp = lazy(() => import('./pages/VerifyOtp'));
const CompleteProfile = lazy(() => import('./pages/CompleteProfile')); // ADDED THIS

const Market = lazy(() => import('./pages/Market'));
const Checkout = lazy(() => import('./pages/Checkout'));
const Wallet = lazy(() => import('./pages/Wallet'));
const WalletTopup = lazy(() => import('./pages/WalletTopup'));
const Withdraw = lazy(() => import('./pages/Withdraw'));
const Subscribe = lazy(() => import('./pages/Subscribe'));
const Referrals = lazy(() => import('./pages/Referrals'));
const ReferralWithdraw = lazy(() => import('./pages/ReferralWithdraw'));
const Profile = lazy(() => import('./pages/Profile'));
const SellerProfile = lazy(() => import('./pages/SellerProfile'));
const CreateListing = lazy(() => import('./pages/CreateListing'));
const ListingDetail = lazy(() => import('./pages/ListingDetail'));
const StaffPanel = lazy(() => import('./pages/StaffPanel'));
const ViceAdminPanel = lazy(() => import('./pages/ViceAdminPanel'));
const TeamTasksPanel = lazy(() => import('./pages/TeamTasksPanel'));
const TeamCommunications = lazy(() => import('./pages/TeamCommunications'));
const OrderDetail = lazy(() => import('./pages/OrderDetail'));
const Chat = lazy(() => import('./pages/Chat'));
const Search = lazy(() => import('./pages/Search'));
const ChatThread = lazy(() => import('./pages/ChatThread'));
const SupportDashboard = lazy(() => import('./pages/SupportDashboard'));
const Settings = lazy(() => import('./pages/Settings'));
const SettingsReport = lazy(() => import('./pages/SettingsReport'));
const SettingsPersonal = lazy(() => import('./pages/SettingsPersonal'));
const SettingsSecurity = lazy(() => import('./pages/SettingsSecurity'));
const SettingsVerification = lazy(() => import('./pages/SettingsVerification'));
const SettingsNotifications = lazy(() => import('./pages/SettingsNotifications'));
const SettingsPrivacy = lazy(() => import('./pages/SettingsPrivacy'));
const SettingsDetails = lazy(() => import('./pages/SettingsDetails'));
const SettingsTagging = lazy(() => import('./pages/SettingsTagging'));
const SettingsBlocking = lazy(() => import('./pages/SettingsBlocking'));
const SettingsAccount = lazy(() => import('./pages/SettingsAccount'));
const ContactSupport = lazy(() => import('./pages/ContactSupport'));
const MyListings = lazy(() => import('./pages/MyListings'));
const MyOrders = lazy(() => import('./pages/MyOrders'));
const Services = lazy(() => import('./pages/Services'));
const CreateService = lazy(() => import('./pages/CreateService'));
const ServiceDetail = lazy(() => import('./pages/ServiceDetail'));
const ServiceOrder = lazy(() => import('./pages/ServiceOrder'));
const ContactAdmin = lazy(() => import('./pages/ContactAdmin'));
const ContactThread = lazy(() => import('./pages/ContactThread'));
const StaffTicketThread = lazy(() => import('./pages/StaffTicketThread'));
const StaffReports = lazy(() => import('./pages/StaffReports'));
const Notifications = lazy(() => import('./pages/Notifications'));
const SuperAdminDashboard = lazy(() => import('./pages/SuperAdminDashboard'));
const AdminStaff = lazy(() => import('./pages/admin/AdminStaff'));
const StaffAccept = lazy(() => import('./pages/StaffAccept'));
const AdminVault = lazy(() => import('./pages/admin/AdminVault'));
const AdminFinance = lazy(() => import('./pages/admin/AdminFinance'));
const AdminFeatures = lazy(() => import('./pages/admin/AdminFeatures'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'));
const AdminReports = lazy(() => import('./pages/admin/AdminReports'));
const AdminModeration = lazy(() => import('./pages/admin/AdminModeration'));
const AdminSecurity = lazy(() => import('./pages/admin/AdminSecurity'));
const AdminAuditLogViewer = lazy(() => import('./pages/admin/AdminAuditLog'));
const AdminPermissions = lazy(() => import('./pages/admin/AdminPermissions'));
const AdminRegions = lazy(() => import('./pages/admin/AdminRegions'));
const AdminInbox = lazy(() => import('./pages/admin/AdminInbox'));
const AdminTicketThread = lazy(() => import('./pages/admin/AdminTicketThread'));
const AdminLedger = lazy(() => import('./pages/admin/AdminLedger'));
const AdminPaymentMethods = lazy(() => import('./pages/admin/AdminPaymentMethods'));
const AdminEscrow = lazy(() => import('./pages/admin/AdminEscrow'));

export default function App() {
  return (
    <BrowserRouter>
      {/* Suspense shows a loading state while the page downloads */}
      <InstallPrompt />
      <Suspense fallback={<div className="h-screen bg-[#eef2f0] dark:bg-darkbg flex items-center justify-center text-brand font-bold">Loading...</div>}>
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/legal/:slug" element={<Legal />} />
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/verify-otp" element={<VerifyOtp />} />
          <Route path="/complete-profile" element={<CompleteProfile />} /> {/* ADDED THE ROUTE HERE */}

          <Route element={<Layout />}>
            <Route path="/home" element={<Navigate to="/market" replace />} />
            <Route path="/market" element={<Market />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/wallet" element={<Wallet />} />
            <Route path="/wallet/topup" element={<WalletTopup />} />
            <Route path="/withdraw" element={<Withdraw />} />
            <Route path="/subscribe" element={<Subscribe />} />
            <Route path="/referrals" element={<Referrals />} />
            <Route path="/referral-withdraw" element={<ReferralWithdraw />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/seller/:id" element={<SellerProfile />} />
            <Route path="/create-listing" element={<CreateListing />} />
            <Route path="/listing/:id" element={<ListingDetail />} />
            <Route path="/order/:id" element={<OrderDetail />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/search" element={<Search />} />
            <Route path="/chat/:id" element={<ChatThread />} />
            <Route path="/support" element={<SupportDashboard />} />
            <Route path="/staff/accept/:token" element={<StaffAccept />} />

            <Route path="/settings" element={<Settings />} />
            <Route path="/settings/report" element={<SettingsReport />} />
            <Route path="/settings/personal" element={<SettingsPersonal />} />
            <Route path="/settings/security" element={<SettingsSecurity />} />
            <Route path="/settings/verification" element={<SettingsVerification />} />
            <Route path="/settings/notifications" element={<SettingsNotifications />} />
            <Route path="/settings/privacy" element={<SettingsPrivacy />} />
            <Route path="/settings/details" element={<SettingsDetails />} />
            <Route path="/settings/tagging" element={<SettingsTagging />} />
            <Route path="/settings/blocking" element={<SettingsBlocking />} />
            <Route path="/settings/account" element={<SettingsAccount />} />

            <Route path="/contact-support" element={<ContactSupport />} />
            <Route path="/contact-support/:id" element={<ContactThread />} />
            <Route path="/contact-admin" element={<ContactAdmin />} />
            <Route path="/contact-admin/:id" element={<ContactThread />} />

            <Route path="/my-listings" element={<MyListings />} />
            <Route path="/my-orders" element={<MyOrders />} />
            <Route path="/services" element={<Services />} />
            <Route path="/create-service" element={<CreateService />} />
            <Route path="/service/:id" element={<ServiceDetail />} />
            <Route path="/service-order/new" element={<ServiceOrder />} />
            <Route path="/service-order/:id" element={<ServiceOrder />} />

            <Route path="/notifications" element={<Notifications />} />
            {/* Retired social routes redirect to the commerce marketplace; source files remain in Git. */}
            <Route path="/create-post" element={<Navigate to="/market" replace />} />
            <Route path="/post/:id" element={<Navigate to="/market" replace />} />
            <Route path="/reels" element={<Navigate to="/market" replace />} />
            <Route path="/follow" element={<Navigate to="/market" replace />} />
            <Route path="/profile/:id/followers" element={<Navigate to="/market" replace />} />
            <Route path="/profile/:id/following" element={<Navigate to="/market" replace />} />
            <Route path="/my-posts" element={<Navigate to="/market" replace />} />
            <Route path="/archive" element={<Navigate to="/market" replace />} />
            <Route path="/activity" element={<Navigate to="/market" replace />} />
            <Route path="/coupons" element={<Navigate to="/market" replace />} />
            <Route path="/boosted" element={<Navigate to="/market" replace />} />
            <Route path="/saved" element={<Navigate to="/market" replace />} />

          </Route>

          <Route element={<StaffLayout />}>
            <Route path="/staff" element={<StaffPanel />} />
            <Route path="/vice-admin" element={<ViceAdminPanel />} />
            <Route path="/staff/tasks" element={<TeamTasksPanel />} />
            <Route path="/staff/team" element={<TeamCommunications />} />
            <Route path="/staff/management" element={<AdminStaff />} />
            <Route path="/staff/tickets/:id" element={<StaffTicketThread />} />
            <Route path="/staff/reports" element={<StaffReports />} />
          </Route>

          <Route element={<AdminLayout />}>
            <Route path="/admin" element={<SuperAdminDashboard />} />
            <Route path="/admin/staff" element={<AdminStaff />} />
            <Route path="/admin/inbox" element={<AdminInbox />} />
            <Route path="/admin/inbox/:id" element={<AdminTicketThread />} />
            <Route path="/admin/ledger" element={<AdminLedger />} />
            <Route path="/admin/payment-methods" element={<AdminPaymentMethods />} />
            <Route path="/admin/escrow" element={<AdminEscrow />} />
            <Route path="/admin/vault" element={<AdminVault />} />
            <Route path="/admin/finance" element={<AdminFinance />} />
            <Route path="/admin/features" element={<AdminFeatures />} />
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/reports" element={<AdminReports />} />
            <Route path="/admin/moderation" element={<AdminModeration />} />
            <Route path="/admin/security" element={<AdminSecurity />} />
            <Route path="/admin/audit" element={<AdminAuditLogViewer />} />
            <Route path="/admin/permissions" element={<AdminPermissions />} />
            <Route path="/admin/regions" element={<AdminRegions />} />
          </Route>
          <Route path="*" element={<div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-6"><h1 className="text-2xl font-bold text-navy dark:text-white">Page not found</h1><p className="text-sm text-gray-500 mt-2">The page you requested does not exist.</p><a href="/home" className="mt-4 px-4 py-2 rounded-lg bg-brand text-white font-semibold">Return home</a></div>} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
