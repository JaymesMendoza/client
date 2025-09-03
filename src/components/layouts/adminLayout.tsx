import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    Layout,
    Menu,
    Button,
    theme,
    Dropdown,
    Space,
    Avatar,
    Breadcrumb,
    Grid,
} from 'antd';
import type { MenuProps } from 'antd';
import {
    MenuFoldOutlined,
    MenuUnfoldOutlined,
    DashboardOutlined,
    UserOutlined,
    SettingOutlined,
    LogoutOutlined,
    TeamOutlined,
    BarChartOutlined,
    BellOutlined,
} from '@ant-design/icons';
import { useAuth } from '../../contexts/AuthContext';
import { useLogout } from '../../hooks/useLogout';
import { Spin } from 'antd';

const { Header, Content, Footer, Sider } = Layout;
const { useBreakpoint } = Grid;

interface AdminLayoutProps {
    children: ReactNode;
}

const AdminLayout = ({ children }: AdminLayoutProps) => {
    const [collapsed, setCollapsed] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();
    const { userData } = useAuth();
    const { logout, isLoading } = useLogout();
    const screens = useBreakpoint();
    
    const {
        token: { colorBgContainer, borderRadiusLG },
    } = theme.useToken();

    // Menu items for the sidebar
    const menuItems = [
        {
            key: '/admin/dashboard',
            icon: <DashboardOutlined />,
            label: 'Dashboard',
        },
        {
            key: '/admin/users',
            icon: <TeamOutlined />,
            label: 'Manage Users',
        },
        {
            key: '/admin/fountains',
            icon: <BarChartOutlined />,
            label: 'Manage Fountains',
        },
        {
            key: '/admin/alerts',
            icon: <BellOutlined />,
            label: 'Manage Alerts',
        },
    ];

    // User menu items
    const userMenuItems: MenuProps['items'] = [
        {
            key: 'profile',
            icon: <UserOutlined />,
            label: 'Profile',
            onClick: () => navigate('/admin/profile'),
        },
        {
            key: 'settings',
            icon: <SettingOutlined />,
            label: 'Settings',
            onClick: () => navigate('/admin/settings'),
        },
        {
            type: 'divider',
        },
        {
            key: 'logout',
            icon: <LogoutOutlined />,
            label: isLoading ? <Spin size="small" /> : 'Logout',
            onClick: logout,
            disabled: isLoading,
        },
    ];

    // Generate breadcrumb items based on current path
    const getBreadcrumbItems = () => {
        const paths = location.pathname.split('/').filter(Boolean);
        return paths.map((path, index) => ({
            title: path.charAt(0).toUpperCase() + path.slice(1),
            href: '/' + paths.slice(0, index + 1).join('/'),
        }));
    };

    return (
        <Layout style={{ minHeight: '100vh' }}>
            <Sider
                trigger={null}
                collapsible
                collapsed={collapsed}
                breakpoint="lg"
                collapsedWidth={screens.xs ? 0 : 80}
                onBreakpoint={(broken) => {
                    setCollapsed(broken);
                }}
                style={{
                    overflow: 'auto',
                    height: '100vh',
                    position: 'fixed',
                    left: 0,
                    top: 0,
                    bottom: 0,
                }}
            >
                <div style={{ 
                    height: 32, 
                    margin: 16, 
                    background: 'rgba(255, 255, 255, 0.2)',
                    borderRadius: borderRadiusLG,
                }} />
                <Menu
                    theme="dark"
                    mode="inline"
                    selectedKeys={[location.pathname]}
                    items={menuItems}
                    onClick={({ key }) => navigate(key)}
                />
            </Sider>
            <Layout style={{ 
                marginLeft: collapsed ? (screens.xs ? 0 : 80) : 200,
                transition: 'all 0.2s',
            }}>
                <Header style={{ 
                    padding: 0, 
                    background: colorBgContainer,
                    position: 'sticky',
                    top: 0,
                    zIndex: 1,
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                }}>
                    <Button
                        type="text"
                        icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                        onClick={() => setCollapsed(!collapsed)}
                        style={{ fontSize: '16px', width: 64, height: 64 }}
                    />
                    <Space style={{ marginRight: 24 }}>
                        <Dropdown menu={{ items: userMenuItems }} trigger={['click']}>
                            <Space style={{ cursor: 'pointer' }}>
                                <Avatar 
                                    src={userData?.photoURL} 
                                    icon={<UserOutlined />}
                                />
                                {!screens.xs && (
                                    <span>{userData?.displayName || 'Admin'}</span>
                                )}
                            </Space>
                        </Dropdown>
                    </Space>
                </Header>
                <Content style={{ 
                    margin: '24px 16px',
                    padding: 24,
                    minHeight: 280,
                    background: colorBgContainer,
                    borderRadius: borderRadiusLG,
                    overflow: 'initial',
                }}>
                    <Breadcrumb style={{ marginBottom: 16 }} items={getBreadcrumbItems()} />
                    {children}
                </Content>
                <Footer style={{ textAlign: 'center' }}>
                    ©{new Date().getFullYear()} Your App Name. All rights reserved.
                </Footer>
            </Layout>
        </Layout>
    );
};

export default AdminLayout;
