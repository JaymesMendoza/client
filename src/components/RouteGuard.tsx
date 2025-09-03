import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Spin } from 'antd';
import { useAuth } from '../contexts/AuthContext';

interface RouteGuardProps {
    children: ReactNode;
    requireAuth?: boolean;
    requireAdmin?: boolean;
}

const RouteGuard = ({ 
    children,
    requireAuth = true,
    requireAdmin = false 
}: RouteGuardProps) => {
    const { isAuthenticated, isAdmin, isLoading } = useAuth();
    const location = useLocation();



    if (isLoading) {
        return (
            <div style={{ 
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                height: '100vh'
            }}>
                <Spin size="large" />
            </div>
        );
    }

    // If not authenticated and route requires auth
    if (requireAuth && !isAuthenticated) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    // If authenticated but accessing login page
    if (isAuthenticated && location.pathname === '/login') {
        return <Navigate to={isAdmin ? '/admin' : '/dashboard'} replace />;
    }

    // If route requires admin but user is not admin
    if (requireAdmin && !isAdmin) {
        return <Navigate to="/dashboard" replace />;
    }

    return <>{children}</>;
};

export default RouteGuard;
