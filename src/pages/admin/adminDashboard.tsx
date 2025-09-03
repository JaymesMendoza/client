import { Typography, Button, Space } from 'antd';
import { useLogout } from '../../hooks/useLogout';

const { Title } = Typography;

const AdminDashboard = () => {
  const { logout, isLoading } = useLogout();

  return (
    <div style={{ padding: '24px' }}>
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <Title level={2}>Admin Dashboard</Title>
        <p>Welcome to the admin dashboard!</p>
        <Button type="primary" danger onClick={logout} loading={isLoading}>
          Logout
        </Button>
      </Space>
    </div>
  );
};

export default AdminDashboard;
