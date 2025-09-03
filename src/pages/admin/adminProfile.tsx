import React, { useState, useEffect } from 'react';
import {
  Card,
  Avatar,
  Typography,
  Form,
  Input,
  Button,
  Row,
  Col,
  Tag,
  Drawer,
  Space,
  Upload,
  Descriptions,
  Tooltip,
  Badge,
  Skeleton,
  Popconfirm,
  message,
  Divider,
  Modal
} from 'antd';
import {
  UserOutlined,
  LockOutlined,
  UploadOutlined,
  SafetyCertificateOutlined,
  EditOutlined,
  DeleteOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined
} from '@ant-design/icons';
import { useAuth } from '../../contexts/AuthContext';
import { multiFactor } from 'firebase/auth';
import type { RcFile } from 'antd/es/upload';
import { profileService } from '../../services/profileService';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

const { Title, Text } = Typography;

const AdminProfilePage: React.FC = () => {
  const { user } = useAuth();
  const [form] = Form.useForm();
  const [passwordForm] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [editDrawerVisible, setEditDrawerVisible] = useState(false);
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  useEffect(() => {
    if (user) {
      const mfaUser = multiFactor(user);
      setMfaEnabled(mfaUser.enrolledFactors.length > 0);
      setLoading(false);
    }
  }, [user]);

  const handleProfileUpdate = async (values: any) => {
    if (!user) return;
    setUploading(true);

    try {
      await profileService.updateProfileInfo(user, {
        displayName: values.name,
      });
      message.success('Profile updated successfully');
      setEditDrawerVisible(false);
    } catch (error) {
      console.error('Error updating profile:', error);
      message.error('Failed to update profile');
    } finally {
      setUploading(false);
    }
  };

  const handlePasswordChange = async (values: any) => {
    if (!user) return;
    setUploading(true);

    try {
      const success = await profileService.changePassword(
        user,
        values.currentPassword,
        values.newPassword
      );
      if (success) {
        passwordForm.resetFields();
        message.success('Password updated successfully');
      }
    } catch (error) {
      console.error('Error updating password:', error);
      message.error('Failed to update password');
    } finally {
      setUploading(false);
    }
  };

  const handlePhotoUpload = async (file: RcFile) => {
    if (!user) return false;
    setUploading(true);

    try {
      await profileService.uploadProfilePhoto(user, file);
      message.success('Profile photo updated successfully');
    } catch (error) {
      console.error('Error uploading photo:', error);
      message.error('Failed to upload photo');
    } finally {
      setUploading(false);
    }

    return false;
  };

  const handleMFAEnrollment = async () => {
    if (!user) return;

    try {
      const phoneNumber = await new Promise<string>((resolve, reject) => {
        Modal.confirm({
          title: 'Enable Multi-Factor Authentication',
          content: (
            <Form>
              <Form.Item
                label="Phone Number"
                name="phoneNumber"
                rules={[{ required: true, message: 'Please enter your phone number' }]}
              >
                <Input placeholder="+1234567890" />
              </Form.Item>
            </Form>
          ),
          onOk: () => {
            const input = document.querySelector('input[placeholder="+1234567890"]') as HTMLInputElement;
            if (!input?.value) {
              message.error('Please enter a phone number');
              reject(new Error('No phone number provided'));
              return;
            }
            resolve(input.value);
          },
          onCancel: () => reject(new Error('Cancelled')),
        });
      });

      const verificationId = await profileService.enableMFA(user, phoneNumber);
      if (verificationId) {
        const code = await new Promise<string>((resolve, reject) => {
          Modal.confirm({
            title: 'Enter Verification Code',
            content: (
              <Form>
                <Form.Item
                  label="Code"
                  name="verificationCode"
                  rules={[{ required: true, message: 'Please enter the verification code' }]}
                >
                  <Input placeholder="123456" />
                </Form.Item>
              </Form>
            ),
            onOk: () => {
              const input = document.querySelector('input[placeholder="123456"]') as HTMLInputElement;
              if (!input?.value) {
                message.error('Please enter the verification code');
                reject(new Error('No code provided'));
                return;
              }
              resolve(input.value);
            },
            onCancel: () => reject(new Error('Cancelled')),
          });
        });

        const success = await profileService.completeMFAEnrollment(user, verificationId, code);
        if (success) {
          setMfaEnabled(true);
          message.success('MFA enabled successfully');
        }
      }
    } catch (error) {
      if ((error as Error).message !== 'Cancelled') {
        console.error('Error with MFA:', error);
        message.error('Failed to setup MFA');
      }
    }
  };

  const handleDeleteAccount = async () => {
    // Implement account deletion logic
    message.info('Account deletion not implemented');
  };

  if (loading) {
    return (
      <div style={{ padding: 24 }}>
        <Card>
          <Skeleton avatar active paragraph={{ rows: 4 }} />
        </Card>
      </div>
    );
  }

  return (
    <div style={{ padding: 24 }}>
      <Row gutter={24}>
        <Col xs={24} lg={8}>
          <Card>
            <div style={{ textAlign: 'center' }}>
              <Badge.Ribbon 
                text={<Space><CheckCircleOutlined /> Online</Space>} 
                color="green"
              >
                <Avatar
                  size={120}
                  src={user?.photoURL}
                  icon={<UserOutlined />}
                  style={{ marginBottom: 16 }}
                />
              </Badge.Ribbon>
              <Title level={3}>{user?.displayName || 'Admin User'}</Title>
              <Text type="secondary">{user?.email}</Text>
              <div style={{ marginTop: 16 }}>
                <Space>
                  <Tag color="blue" icon={<UserOutlined />}>Admin</Tag>
                  {mfaEnabled && (
                    <Tag color="green" icon={<SafetyCertificateOutlined />}>
                      MFA Enabled
                    </Tag>
                  )}
                </Space>
              </div>
              <Divider />
              <Space direction="vertical" style={{ width: '100%' }}>
                <Button 
                  type="primary" 
                  icon={<EditOutlined />}
                  onClick={() => setEditDrawerVisible(true)}
                  block
                >
                  Edit Profile
                </Button>
                <Popconfirm
                  title="Delete Account"
                  description="Are you sure you want to delete your account? This action cannot be undone."
                  onConfirm={handleDeleteAccount}
                  okText="Yes"
                  cancelText="No"
                  okButtonProps={{ danger: true }}
                >
                  <Button 
                    danger 
                    icon={<DeleteOutlined />}
                    block
                  >
                    Delete Account
                  </Button>
                </Popconfirm>
              </Space>
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={16}>
          <Card title="Profile Information">
            <Descriptions 
              bordered 
              column={{ xs: 1, sm: 2 }}
              size="small"
            >
              <Descriptions.Item label="Display Name">
                {user?.displayName}
              </Descriptions.Item>
              <Descriptions.Item label="Email">
                {user?.email}
              </Descriptions.Item>
              <Descriptions.Item label="Role">
                <Tag color="blue">Admin</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Last Login">
                <Tooltip title={user?.metadata.lastSignInTime}>
                  <Space>
                    <ClockCircleOutlined />
                    {dayjs(user?.metadata.lastSignInTime).fromNow()}
                  </Space>
                </Tooltip>
              </Descriptions.Item>
              <Descriptions.Item label="MFA Status">
                {mfaEnabled ? (
                  <Tag color="green" icon={<SafetyCertificateOutlined />}>
                    Enabled
                  </Tag>
                ) : (
                  <Button 
                    type="link" 
                    onClick={handleMFAEnrollment}
                    style={{ padding: 0 }}
                  >
                    Enable MFA
                  </Button>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Account Created">
                <Tooltip title={user?.metadata.creationTime}>
                  {dayjs(user?.metadata.creationTime).format('MMMM D, YYYY')}
                </Tooltip>
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
      </Row>

      <Drawer
        title="Edit Profile"
        open={editDrawerVisible}
        onClose={() => setEditDrawerVisible(false)}
        width={400}
        extra={
          <Button 
            type="primary" 
            onClick={() => form.submit()}
            loading={uploading}
          >
            Save Changes
          </Button>
        }
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleProfileUpdate}
          initialValues={{
            name: user?.displayName,
            email: user?.email
          }}
        >
          <Form.Item label="Profile Photo">
            <Upload
              beforeUpload={handlePhotoUpload}
              maxCount={1}
              showUploadList={false}
            >
              <Space direction="vertical" align="center" style={{ width: '100%' }}>
                <Avatar
                  size={100}
                  src={user?.photoURL}
                  icon={<UserOutlined />}
                />
                <Button icon={<UploadOutlined />}>
                  Change Photo
                </Button>
              </Space>
            </Upload>
          </Form.Item>

          <Form.Item
            name="name"
            label="Display Name"
            rules={[{ required: true, message: 'Please enter your name' }]}
          >
            <Input prefix={<UserOutlined />} />
          </Form.Item>

          <Form.Item
            name="email"
            label="Email"
          >
            <Input disabled />
          </Form.Item>

          <Divider />

          <Title level={5}>Change Password</Title>
          <Form
            form={passwordForm}
            layout="vertical"
            onFinish={handlePasswordChange}
          >
            <Form.Item
              name="currentPassword"
              rules={[
                { required: true, message: 'Please enter current password' }
              ]}
            >
              <Input.Password
                prefix={<LockOutlined />}
                placeholder="Current Password"
              />
            </Form.Item>

            <Form.Item
              name="newPassword"
              rules={[
                { required: true, message: 'Please enter new password' },
                { min: 8, message: 'Password must be at least 8 characters' }
              ]}
            >
              <Input.Password
                prefix={<LockOutlined />}
                placeholder="New Password"
              />
            </Form.Item>

            <Form.Item
              name="confirmPassword"
              dependencies={['newPassword']}
              rules={[
                { required: true, message: 'Please confirm password' },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value || getFieldValue('newPassword') === value) {
                      return Promise.resolve();
                    }
                    return Promise.reject('Passwords do not match');
                  },
                }),
              ]}
            >
              <Input.Password
                prefix={<LockOutlined />}
                placeholder="Confirm New Password"
              />
            </Form.Item>

            <Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                loading={uploading}
                block
              >
                Change Password
              </Button>
            </Form.Item>
          </Form>
        </Form>
      </Drawer>
    </div>
  );
};

export default AdminProfilePage;