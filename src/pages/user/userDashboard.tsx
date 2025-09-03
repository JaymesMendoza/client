import { Typography, Button, Space } from 'antd';
import { useLogout } from '../../hooks/useLogout';

const { Title } = Typography;

const UserDashboard = () => {
  const { logout, isLoading } = useLogout();

  return (
    <div style={{ padding: '24px' }}>
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <Title level={2}>User Dashboard</Title>
        <p>Welcome to your dashboard!</p>
        <Button type="primary" danger onClick={logout} loading={isLoading}>
          Logout
        </Button>
      </Space>
    </div>
  );
};

export default UserDashboard;
