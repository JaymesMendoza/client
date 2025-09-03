import React, { useEffect, useState } from 'react';
import {
  Card,
  Form,
  InputNumber,
  Switch,
  Checkbox,
  Button,
  Row,
  Col,
  Typography,
  Space,
  Spin,
  Alert,
  message,
  Tabs,
  Select,
  List,
  Tag,
  Slider,
  FloatButton,
  Modal
} from 'antd';
import {
  GlobalOutlined,
  BellOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  SaveOutlined,
  ClockCircleOutlined,
  ChromeOutlined,
  LogoutOutlined
} from '@ant-design/icons';
import { useAuth } from '../../contexts/AuthContext';
import { settingsService } from '../../services/settingsService';
import type { AdminSettings, AlertType } from '../../types/alert';
import type { CheckboxChangeEvent } from 'antd/es/checkbox';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

const { Title, Text } = Typography;


interface ActiveSession {
  id: string;
  browser: string;
  location: string;
  lastActive: string;
  current: boolean;
}

const MOCK_SESSIONS: ActiveSession[] = [
  {
    id: '1',
    browser: 'Chrome',
    location: 'Manila, Philippines',
    lastActive: new Date().toISOString(),
    current: true
  },
  {
    id: '2',
    browser: 'Firefox',
    location: 'Singapore',
    lastActive: '2025-08-23T10:30:00Z',
    current: false
  }
];

const AdminSettingsPage: React.FC = () => {
  const { user } = useAuth();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('general');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const settings = await settingsService.getSettings();
      setSettings(settings);
      form.setFieldsValue({
        ...settings.thresholds,
        ...settings.notificationPreferences,
        retentionPolicyDays: settings.retentionPolicyDays,
        mqttRefreshInterval: settings.mqttRefreshInterval
      });
    } catch (error) {
      console.error('Error loading settings:', error);
      message.error('Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAll = async () => {
    if (!user?.uid || !settings) return;
    setSaving(true);

    try {
      const values = await form.validateFields();
      
      // Update thresholds
      await settingsService.updateThresholds({
        pH: {
          min: values.pH.min,
          max: values.pH.max
        },
        tds: {
          max: values.tds.max
        },
        turbidity: {
          max: values.turbidity.max
        }
      }, user.uid);

      // Update other settings
      await settingsService.updateMqttRefreshInterval(values.mqttRefreshInterval, user.uid);
      await settingsService.updateRetentionPolicy(values.retentionPolicyDays, user.uid);

      message.success('All settings saved successfully');
      setHasUnsavedChanges(false);
    } catch (error) {
      console.error('Error saving settings:', error);
      message.error('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleNotificationChange = async (
    type: 'email' | 'push',
    checked: boolean
  ) => {
    if (!user?.uid || !settings) return;
    
    const updatedPreferences = {
      ...settings.notificationPreferences,
      [type]: checked
    };
    
    try {
      await settingsService.updateNotificationPreferences(
        updatedPreferences,
        user.uid
      );
      setSettings({
        ...settings,
        notificationPreferences: updatedPreferences
      });
      message.success(`${type.charAt(0).toUpperCase() + type.slice(1)} notifications ${checked ? 'enabled' : 'disabled'}`);
    } catch (error) {
      console.error(`Error updating ${type} notifications:`, error);
      message.error(`Failed to update ${type} notifications`);
    }
  };

  const handleAlertTypeChange = async (
    type: AlertType,
    e: CheckboxChangeEvent
  ) => {
    if (!user?.uid || !settings) return;
    
    const alertTypes = e.target.checked
      ? [...settings.notificationPreferences.alertTypes, type]
      : settings.notificationPreferences.alertTypes.filter(t => t !== type);
    
    const updatedPreferences = {
      ...settings.notificationPreferences,
      alertTypes
    };
    
    try {
      await settingsService.updateNotificationPreferences(
        updatedPreferences,
        user.uid
      );
      setSettings({
        ...settings,
        notificationPreferences: updatedPreferences
      });
      message.success(`${type.toUpperCase()} alerts ${e.target.checked ? 'enabled' : 'disabled'}`);
    } catch (error) {
      console.error('Error updating alert types:', error);
      message.error('Failed to update alert types');
    }
  };

  const handleSessionTerminate = (sessionId: string) => {
    Modal.confirm({
      title: 'Terminate Session',
      content: 'Are you sure you want to terminate this session?',
      okText: 'Yes',
      cancelText: 'No',
      onOk: () => {
        message.success('Session terminated successfully');
      }
    });
  };

  if (loading) {
    return (
      <div style={{ padding: 24, textAlign: 'center' }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div style={{ padding: 24 }}>
      <Title level={2}>System Settings</Title>

      <Card>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          tabPosition={window.innerWidth >= 768 ? 'left' : 'top'}
          items={[
            {
              key: 'general',
              label: (
                <Space>
                  <GlobalOutlined />
                  General
                </Space>
              ),
              children: (
                <div>
                  <Title level={4}>General Settings</Title>
                  <Row gutter={[24, 24]}>
                    <Col span={24}>
                      <Form.Item label="Theme">
                        <Space>
                          <Switch
                            checked={isDarkMode}
                            onChange={setIsDarkMode}
                            checkedChildren="🌙"
                            unCheckedChildren="☀️"
                          />
                          <Text>{isDarkMode ? 'Dark Mode' : 'Light Mode'}</Text>
                        </Space>
                      </Form.Item>
                    </Col>
                    <Col span={24}>
                      <Form.Item label="Language">
                        <Select
                          defaultValue="en"
                          style={{ width: 200 }}
                          options={[
                            { value: 'en', label: '🇺🇸 English' },
                            { value: 'es', label: '🇪🇸 Spanish' },
                            { value: 'fr', label: '🇫🇷 French' }
                          ]}
                        />
                      </Form.Item>
                    </Col>
                  </Row>
                </div>
              )
            },
            {
              key: 'notifications',
              label: (
                <Space>
                  <BellOutlined />
                  Notifications
                </Space>
              ),
              children: (
                <div>
                  <Title level={4}>Notification Settings</Title>
                  <Row gutter={[24, 24]}>
                    <Col span={24}>
                      <Space direction="vertical" size="large" style={{ width: '100%' }}>
                        <div>
                          <Text strong>Notification Channels</Text>
                          <Row gutter={24} style={{ marginTop: 16 }}>
                            <Col span={12}>
                              <Space>
                                <Switch
                                  checked={settings?.notificationPreferences.email}
                                  onChange={(checked) => handleNotificationChange('email', checked)}
                                />
                                <Text>Email Notifications</Text>
                              </Space>
                            </Col>
                            <Col span={12}>
                              <Space>
                                <Switch
                                  checked={settings?.notificationPreferences.push}
                                  onChange={(checked) => handleNotificationChange('push', checked)}
                                />
                                <Text>Push Notifications</Text>
                              </Space>
                            </Col>
                          </Row>
                        </div>

                        <div>
                          <Text strong>Alert Types</Text>
                          <Row gutter={24} style={{ marginTop: 16 }}>
                            <Col span={8}>
                              <Checkbox
                                checked={settings?.notificationPreferences.alertTypes.includes('pH')}
                                onChange={(e) => handleAlertTypeChange('pH', e)}
                              >
                                pH Alerts
                              </Checkbox>
                            </Col>
                            <Col span={8}>
                              <Checkbox
                                checked={settings?.notificationPreferences.alertTypes.includes('tds')}
                                onChange={(e) => handleAlertTypeChange('tds', e)}
                              >
                                TDS Alerts
                              </Checkbox>
                            </Col>
                            <Col span={8}>
                              <Checkbox
                                checked={settings?.notificationPreferences.alertTypes.includes('turbidity')}
                                onChange={(e) => handleAlertTypeChange('turbidity', e)}
                              >
                                Turbidity Alerts
                              </Checkbox>
                            </Col>
                          </Row>
                        </div>
                      </Space>
                    </Col>
                  </Row>
                </div>
              )
            },
            {
              key: 'security',
              label: (
                <Space>
                  <SafetyCertificateOutlined />
                  Security
                </Space>
              ),
              children: (
                <div>
                  <Title level={4}>Security Settings</Title>
                  <Row gutter={[24, 24]}>
                    <Col span={24}>
                      <Card title="Active Sessions" size="small">
                        <List
                          dataSource={MOCK_SESSIONS}
                          renderItem={session => (
                            <List.Item
                              actions={[
                                session.current ? (
                                  <Tag color="green">Current Session</Tag>
                                ) : (
                                  <Button 
                                    danger 
                                    type="link"
                                    onClick={() => handleSessionTerminate(session.id)}
                                  >
                                    Terminate
                                  </Button>
                                )
                              ]}
                            >
                              <List.Item.Meta
                                avatar={<ChromeOutlined style={{ fontSize: 24 }} />}
                                title={
                                  <Space>
                                    {session.browser}
                                    <Tag>{session.location}</Tag>
                                  </Space>
                                }
                                description={
                                  <Space>
                                    <ClockCircleOutlined />
                                    {dayjs(session.lastActive).fromNow()}
                                  </Space>
                                }
                              />
                            </List.Item>
                          )}
                        />
                      </Card>
                    </Col>
                    <Col span={24}>
                      <Button
                        danger
                        icon={<LogoutOutlined />}
                        onClick={() => Modal.confirm({
                          title: 'Sign Out All Sessions',
                          content: 'This will terminate all sessions except your current one. Continue?',
                          okText: 'Yes',
                          cancelText: 'No',
                          onOk: () => message.success('All other sessions signed out')
                        })}
                      >
                        Sign Out All Other Sessions
                      </Button>
                    </Col>
                  </Row>
                </div>
              )
            },
            {
              key: 'system',
              label: (
                <Space>
                  <SettingOutlined />
                  System
                </Space>
              ),
              children: (
                <div>
                  <Title level={4}>System Settings</Title>
                  <Form
                    form={form}
                    layout="vertical"
                    onValuesChange={() => setHasUnsavedChanges(true)}
                  >
                    <Row gutter={[24, 24]}>
                      <Col span={12}>
                        <Title level={5}>MQTT Settings</Title>
                        <Form.Item
                          name="mqttRefreshInterval"
                          label="Refresh Interval"
                          tooltip="How often to refresh MQTT data (milliseconds)"
                        >
                          <Slider
                            min={1000}
                            max={10000}
                            step={1000}
                            marks={{
                              1000: '1s',
                              5000: '5s',
                              10000: '10s'
                            }}
                          />
                        </Form.Item>
                      </Col>

                      <Col span={12}>
                        <Title level={5}>Data Retention</Title>
                        <Form.Item
                          name="retentionPolicyDays"
                          label="Retention Period"
                          tooltip="How long to keep historical data"
                        >
                          <Select style={{ width: '100%' }}>
                            <Select.Option value={30}>30 Days</Select.Option>
                            <Select.Option value={60}>60 Days</Select.Option>
                            <Select.Option value={90}>90 Days</Select.Option>
                            <Select.Option value={180}>6 Months</Select.Option>
                            <Select.Option value={365}>1 Year</Select.Option>
                          </Select>
                        </Form.Item>
                      </Col>

                      <Col span={24}>
                        <Title level={5}>Alert Thresholds</Title>
                        <Row gutter={24}>
                          <Col span={8}>
                            <Form.Item
                              name={['pH', 'min']}
                              label="Minimum pH"
                              rules={[{ required: true, message: 'Required' }]}
                            >
                              <InputNumber min={0} max={14} step={0.1} style={{ width: '100%' }} />
                            </Form.Item>
                            <Form.Item
                              name={['pH', 'max']}
                              label="Maximum pH"
                              rules={[{ required: true, message: 'Required' }]}
                            >
                              <InputNumber min={0} max={14} step={0.1} style={{ width: '100%' }} />
                            </Form.Item>
                          </Col>

                          <Col span={8}>
                            <Form.Item
                              name={['tds', 'max']}
                              label="Maximum TDS (ppm)"
                              rules={[{ required: true, message: 'Required' }]}
                            >
                              <InputNumber min={0} step={1} style={{ width: '100%' }} />
                            </Form.Item>
                          </Col>

                          <Col span={8}>
                            <Form.Item
                              name={['turbidity', 'max']}
                              label="Maximum Turbidity (NTU)"
                              rules={[{ required: true, message: 'Required' }]}
                            >
                              <InputNumber min={0} step={0.1} style={{ width: '100%' }} />
                            </Form.Item>
                          </Col>
                        </Row>
                      </Col>
                    </Row>
                  </Form>
                </div>
              )
            }
          ]}
        />
      </Card>

      <FloatButton.Group shape="square">
        <FloatButton
          type="primary"
          icon={<SaveOutlined />}
          tooltip="Save Changes"
          onClick={handleSaveAll}
          style={{ opacity: hasUnsavedChanges ? 1 : 0.5 }}
          description="Save all changes"
        />
      </FloatButton.Group>

      {settings?.lastUpdated && (
        <Alert
          style={{ marginTop: 24 }}
          message="Last Updated"
          description={`Last modified by ${settings.updatedBy} on ${settings.lastUpdated.toDate().toLocaleString()}`}
          type="info"
          showIcon
        />
      )}
    </div>
  );
};

export default AdminSettingsPage;