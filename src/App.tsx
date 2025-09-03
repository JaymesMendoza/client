import "./App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ConfigProvider } from "antd";
import { AuthProvider } from "./contexts/AuthContext";
import RouteGuard from "./components/RouteGuard";
import AdminLayout from "./components/layouts/adminLayout";
import UserLayout from "./components/layouts/userLayout";

// Admin Pages
import Login from "./pages/Login";
import AdminDashboard from "./pages/admin/adminDashboard";
import AdminManageUsers from "./pages/admin/adminManageUsers";
import AdminManageFountains from "./pages/admin/adminManageWaterFountains";
import AdminManageAlerts from "./pages/admin/adminManageAlerts";
import AdminSettings from "./pages/admin/adminSettings";
import AdminProfile from "./pages/admin/adminProfile";

// User Pages
import UserDashboard from "./pages/user/userDashboard";

// User Pages


const App = () => {
  return (
    <ConfigProvider>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<Login />} />

            {/* Admin Routes */}
            <Route path="/admin/*" element={
              <RouteGuard requireAuth requireAdmin>
                <AdminLayout>
                  <Routes>
                    <Route path="dashboard" element={<AdminDashboard />} />
                    <Route path="users" element={<AdminManageUsers />} />
                    <Route path="fountains" element={<AdminManageFountains />} />
                    <Route path="alerts" element={<AdminManageAlerts />} />
                    <Route path="settings" element={<AdminSettings />} />
                    <Route path="profile" element={<AdminProfile />} />
                    <Route path="" element={<Navigate to="dashboard" replace />} />
                  </Routes>
                </AdminLayout>
              </RouteGuard>
            } />

            {/* User Routes */}
            <Route path="/*" element={
              <RouteGuard requireAuth>
                <UserLayout>
                  <Routes>
                    <Route path="dashboard" element={<UserDashboard />} />
                    <Route path="" element={<Navigate to="dashboard" replace />} />
                  </Routes>
                </UserLayout>
              </RouteGuard>
            } />
            
            {/* Catch all */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </ConfigProvider>
  );
};

export default App;