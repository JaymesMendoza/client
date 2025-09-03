import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
    Row,
    Col,
    Card,
    Form,
    Input,
    Button,
    Typography,
    Divider,
    Space
} from 'antd';
import { GoogleOutlined, LockOutlined, UserOutlined } from '@ant-design/icons';
import { useLogin } from '../hooks/useLogin';
import { useAuth } from '../contexts/AuthContext';
import type { LoginCredentials } from '../types/auth';

const { Title } = Typography;

const Login = () => {
    const navigate = useNavigate();
    const { login, loginWithGoogle, isLoading } = useLogin();
    const { isAuthenticated, userData, isLoading: authLoading } = useAuth();
    const [form] = Form.useForm();

    useEffect(() => {
        if (isAuthenticated && userData) {

            // Redirect based on role
            navigate(userData.role === 'admin' ? '/admin/dashboard' : '/dashboard', { replace: true });
        }
    }, [isAuthenticated, userData, navigate]);

    const handleEmailLogin = async (values: LoginCredentials) => {
        try {
            await login(values);
        } catch (error) {
            form.setFields([
                {
                    name: 'password',
                    errors: ['Invalid email or password'],
                },
            ]);
        }
    };

    const handleGoogleLogin = async () => {
        try {
            await loginWithGoogle();
        } catch (error) {
            // Error is handled by useLogin hook
        }
    };

    if (authLoading) {
        return null; // Or a loading spinner if you prefer
    }

    return (
        <Row
            justify="center"
            align="middle"
            style={{
                minHeight: '100vh',
                background: '#f0f2f5',
            }}
        >
            <Col xs={23} sm={20} md={16} lg={12} xl={8}>
                <Card bordered={false} style={{ boxShadow: '0 1px 2px 0 rgba(0,0,0,0.03)' }}>
                    <div style={{ textAlign: 'center', marginBottom: 24 }}>
                        <Title level={2}>Welcome Back</Title>
                        <Typography.Text type="secondary">
                            Sign in to continue to your account
                        </Typography.Text>
                    </div>

                    <Form
                        form={form}
                        name="login"
                        layout="vertical"
                        onFinish={handleEmailLogin}
                        autoComplete="off"
                    >
                        <Form.Item
                            name="email"
                            rules={[
                                { required: true, message: 'Please input your email!' },
                                { type: 'email', message: 'Please enter a valid email!' },
                            ]}
                        >
                            <Input
                                prefix={<UserOutlined />}
                                placeholder="Email"
                                size="large"
                            />
                        </Form.Item>

                        <Form.Item
                            name="password"
                            rules={[
                                { required: true, message: 'Please input your password!' },
                                { min: 6, message: 'Password must be at least 6 characters!' },
                            ]}
                        >
                            <Input.Password
                                prefix={<LockOutlined />}
                                placeholder="Password"
                                size="large"
                            />
                        </Form.Item>

                        <Form.Item>
                            <Button
                                type="primary"
                                htmlType="submit"
                                size="large"
                                block
                                loading={isLoading}
                            >
                                Sign In
                            </Button>
                        </Form.Item>
                    </Form>

                    <Divider plain>or</Divider>

                    <Space direction="vertical" style={{ width: '100%' }}>
                        <Button
                            icon={<GoogleOutlined />}
                            size="large"
                            onClick={handleGoogleLogin}
                            loading={isLoading}
                            block
                        >
                            Continue with Google
                        </Button>
                    </Space>
                </Card>
            </Col>
        </Row>
    );
};

export default Login;
