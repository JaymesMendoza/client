
import React, { useState, useEffect } from 'react';
import {
  Table,
  Card,
  Button,
  Tag,
  Space,
  Modal,
  Form,
  Input,
  Select,

  Row,
  Col,
  Statistic,
  message,
  Tooltip,
  Badge,
  Popconfirm,
  Alert as AntAlert
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
  SettingOutlined,
  ReloadOutlined,
  WifiOutlined,
  DisconnectOutlined
} from '@ant-design/icons';
import { fountainService } from '../../services/fountainService';
import { telemetryService } from '../../services/telemetryService';
import { alertService } from '../../services/alertService';
import type { FountainData, FountainStatus } from '../../types/fountain';
import type { FountainAlertSummary } from '../../types/alert';
import AlertDrawer from '../../components/alerts/AlertDrawer';
import type { ColumnsType } from 'antd/es/table';

const { Option } = Select;

interface FountainFormData {
  name: string;
  locationName: string;
  status: FountainStatus;
}

const AdminManageWaterFountains: React.FC = () => {
  const [fountains, setFountains] = useState<FountainData[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingFountain, setEditingFountain] = useState<FountainData | null>(null);
  const [form] = Form.useForm();
  const [telemetryAlerts, setTelemetryAlerts] = useState<{ message: string; fountainId: string }[]>([]);
  const [selectedFountain, setSelectedFountain] = useState<FountainData | null>(null);
  const [alertDrawerVisible, setAlertDrawerVisible] = useState(false);
  const [fountainAlerts, setFountainAlerts] = useState<Record<string, FountainAlertSummary>>({});
  const [telemetryMonitoring, setTelemetryMonitoring] = useState(false);

  useEffect(() => {
    loadFountains();
    setupTelemetryMonitoring();
    
    return () => {
      if (telemetryMonitoring) {
        telemetryService.stopMonitoring();
      }
    };
  }, []);

  // Subscribe to alerts for each fountain
  useEffect(() => {
    const unsubscribes = fountains.map(fountain => 
      alertService.subscribeFountainAlertSummary(
        fountain.fountainId,
        (summary) => {
          setFountainAlerts(prev => ({
            ...prev,
            [fountain.fountainId]: summary
          }));
        }
      )
    );

    return () => {
      unsubscribes.forEach(unsubscribe => unsubscribe());
    };
  }, [fountains]);

  const handleShowAlerts = (fountain: FountainData) => {
    setSelectedFountain(fountain);
    setAlertDrawerVisible(true);
  };

  const loadFountains = async () => {
    try {
      setLoading(true);
      const fountainsData = await fountainService.getAllFountains();
      setFountains(fountainsData);
    } catch (error) {
      console.error('Error loading fountains:', error);
      message.error('Failed to load fountains');
    } finally {
      setLoading(false);
    }
  };

  const setupTelemetryMonitoring = async () => {
    try {
      if (!telemetryService.isMonitoringActive()) {
        await telemetryService.startMonitoring();
        setTelemetryMonitoring(true);
      }

      // Subscribe to alerts
      telemetryService.onAlert((alert) => {
        setTelemetryAlerts(prev => [alert, ...prev.slice(0, 9)]); // Keep last 10 alerts
        message.warning(`Alert: ${alert.message}`);
      });

      // Show notification when new ESP32 devices are discovered
      const originalConsoleLog = console.log;
      console.log = (...args) => {
        if (args[0]?.includes?.('✅ ESP32 device registered:')) {
          const fountainId = args[0].split(': ')[1];
          message.success(`🔌 New ESP32 device discovered: ${fountainId}`, 5);
        }
        originalConsoleLog.apply(console, args);
      };

      // Subscribe to real-time fountain updates
      const unsubscribe = fountainService.subscribeFountains((updatedFountains) => {
        setFountains(updatedFountains);
      });

      return unsubscribe;
    } catch (error) {
      console.error('Error setting up telemetry monitoring:', error);
      message.error('Failed to start telemetry monitoring');
    }
  };

  const showModal = (fountain?: FountainData) => {
    setEditingFountain(fountain || null);
    if (fountain) {
      form.setFieldsValue({
        name: fountain.name,
        locationName: fountain.locationName,
        status: fountain.status
      });
    } else {
      form.resetFields();
    }
    setIsModalVisible(true);
  };

  const handleModalOk = async () => {
    try {
      const values: FountainFormData = await form.validateFields();
      
      if (editingFountain) {
        // Update existing fountain
        await fountainService.updateFountain(editingFountain.fountainId, values);
        message.success('Fountain updated successfully');
      } else {
        // Create new fountain
        const fountainData = {
          ...values,
          installedAt: new Date().toISOString(),
          isOnline: false,
          lastUpdated: new Date().toISOString()
        };
        await fountainService.createFountain(fountainData);
        message.success('Fountain created successfully');
      }
      
      setIsModalVisible(false);
      setEditingFountain(null);
      form.resetFields();
      loadFountains();
    } catch (error) {
      console.error('Error saving fountain:', error);
      message.error('Failed to save fountain');
    }
  };

  const handleModalCancel = () => {
    setIsModalVisible(false);
    setEditingFountain(null);
    form.resetFields();
  };

  const handleDeleteFountain = async (fountainId: string) => {
    try {
      await fountainService.deleteFountain(fountainId);
      message.success('Fountain deleted successfully');
      loadFountains();
    } catch (error) {
      console.error('Error deleting fountain:', error);
      message.error('Failed to delete fountain');
    }
  };

  const handleStatusToggle = async (fountainId: string, currentStatus: FountainStatus) => {
    try {
      const newStatus: FountainStatus = currentStatus === 'active' ? 'inactive' : 'active';
      await fountainService.updateFountainStatus(fountainId, newStatus);
      message.success(`Fountain ${newStatus === 'active' ? 'activated' : 'deactivated'}`);
    } catch (error) {
      console.error('Error updating fountain status:', error);
      message.error('Failed to update fountain status');
    }
  };

  const handleSendCalibration = async (fountainId: string) => {
    try {
      await telemetryService.sendCalibrationCommand(fountainId);
      message.success('Calibration command sent');
    } catch (error) {
      console.error('Error sending calibration command:', error);
      message.error('Failed to send calibration command');
    }
  };

  const handleMaintenanceMode = async (fountainId: string, enable: boolean) => {
    try {
      await telemetryService.sendMaintenanceModeCommand(fountainId, enable);
      message.success(`Maintenance mode ${enable ? 'enabled' : 'disabled'}`);
    } catch (error) {
      console.error('Error toggling maintenance mode:', error);
      message.error('Failed to toggle maintenance mode');
    }
  };

  const getStatusColor = (status: FountainStatus): string => {
    return status === 'active' ? 'green' : 'red';
  };

  const getOnlineStatus = (fountain: FountainData) => {
    if (fountain.isOnline) {
      return (
        <Badge status="success" text="Online" />
      );
    } else {
      return (
        <Badge status="error" text="Offline" />
      );
    }
  };

  const columns: ColumnsType<FountainData> = [
    {
      title: 'Fountain ID',
      dataIndex: 'fountainId',
      key: 'fountainId',
      width: 120,
      render: (id) => <code>{id.slice(-8)}</code>
    },
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      render: (name: string) => (
        <Space>
          {name}
          {name.includes('ESP32') && (
            <Tag color="blue" icon="🔌">ESP32</Tag>
          )}
        </Space>
      ),
    },
    {
      title: 'Location',
      dataIndex: 'locationName',
      key: 'locationName',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: FountainStatus) => (
        <Tag color={getStatusColor(status)}>
          {status.toUpperCase()}
        </Tag>
      ),
    },
    {
      title: 'Online Status',
      key: 'onlineStatus',
      render: (_, record) => getOnlineStatus(record),
    },
    {
      title: 'Alerts',
      key: 'alerts',
      width: 120,
      render: (_, record) => {
        const summary = fountainAlerts[record.fountainId];
        if (!summary || summary.unresolved === 0) {
          return <Tag>No Alerts</Tag>;
        }

        const color = summary.critical > 0 ? 'red' : 'orange';
        return (
          <Button
            type="link"
            onClick={() => handleShowAlerts(record)}
          >
            <Badge 
              count={summary.unresolved} 
              style={{ backgroundColor: color }}
            >
              <Tag color={color}>
                {summary.critical > 0 ? 'Critical Alerts' : 'Active Alerts'}
              </Tag>
            </Badge>
          </Button>
        );
      },
    },
    {
      title: 'Last Updated',
      dataIndex: 'lastUpdated',
      key: 'lastUpdated',
      render: (timestamp: string) => new Date(timestamp).toLocaleString(),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 300,
      render: (_, record) => (
        <Space size="small">
          <Tooltip title="Edit">
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => showModal(record)}
            />
          </Tooltip>
          
          <Tooltip title={record.status === 'active' ? 'Deactivate' : 'Activate'}>
            <Button
              type="text"
              icon={record.status === 'active' ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
              onClick={() => handleStatusToggle(record.fountainId, record.status)}
            />
          </Tooltip>
          
          <Tooltip title="Send Calibration">
            <Button
              type="text"
              icon={<SettingOutlined />}
              disabled={!record.isOnline}
              onClick={() => handleSendCalibration(record.fountainId)}
            />
          </Tooltip>
          
          <Tooltip title="Toggle Maintenance Mode">
            <Button
              type="text"
              icon={<ReloadOutlined />}
              disabled={!record.isOnline}
              onClick={() => handleMaintenanceMode(record.fountainId, true)}
            />
          </Tooltip>
          
          <Popconfirm
            title="Are you sure you want to delete this fountain?"
            onConfirm={() => handleDeleteFountain(record.fountainId)}
            okText="Yes"
            cancelText="No"
          >
            <Tooltip title="Delete">
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
              />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const onlineFountains = fountains.filter(f => f.isOnline).length;
  const activeFountains = fountains.filter(f => f.status === 'active').length;

  return (
    <div style={{ padding: '24px' }}>
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col span={6}>
          <Card>
            <Statistic
              title="Total Fountains"
              value={fountains.length}
              prefix={<WifiOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="Online Fountains"
              value={onlineFountains}
              valueStyle={{ color: '#3f8600' }}
              prefix={<WifiOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="Active Fountains"
              value={activeFountains}
              valueStyle={{ color: '#1890ff' }}
              prefix={<PlayCircleOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="Recent Alerts"
              value={telemetryAlerts.length}
              valueStyle={{ color: telemetryAlerts.length > 0 ? '#cf1322' : '#3f8600' }}
              prefix={<DisconnectOutlined />}
            />
          </Card>
        </Col>
      </Row>

      {telemetryAlerts.length > 0 && (
        <AntAlert
          message="Recent Alerts"
          description={telemetryAlerts.slice(0, 3).map(alert => `${alert.fountainId}: ${alert.message}`).join(' | ')}
          type="warning"
          showIcon
          closable
          style={{ marginBottom: '16px' }}
        />
      )}

      <Card
        title="Water Fountain Management"
        extra={
          <Space>
            <Badge 
              status={telemetryMonitoring ? "processing" : "error"} 
              text={telemetryMonitoring ? "Monitoring Active" : "Monitoring Stopped"} 
            />
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => showModal()}
            >
              Add Fountain
            </Button>
          </Space>
        }
      >
        <Table
          columns={columns}
          dataSource={fountains}
          rowKey="fountainId"
          loading={loading}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} fountains`,
          }}
        />
      </Card>

      <Modal
        title={editingFountain ? 'Edit Fountain' : 'Add New Fountain'}
        open={isModalVisible}
        onOk={handleModalOk}
        onCancel={handleModalCancel}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ status: 'active' }}
        >
          <Form.Item
            name="name"
            label="Fountain Name"
            rules={[{ required: true, message: 'Please enter fountain name' }]}
          >
            <Input placeholder="Enter fountain name" />
          </Form.Item>

          <Form.Item
            name="locationName"
            label="Location"
            rules={[{ required: true, message: 'Please enter location' }]}
          >
            <Input placeholder="Enter location name" />
          </Form.Item>

          <Form.Item
            name="status"
            label="Status"
            rules={[{ required: true, message: 'Please select status' }]}
          >
            <Select placeholder="Select status">
              <Option value="active">Active</Option>
              <Option value="inactive">Inactive</Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>

      {/* Alert Drawer */}
      {selectedFountain && (
        <AlertDrawer
          fountainId={selectedFountain.fountainId}
          fountainName={selectedFountain.name}
          visible={alertDrawerVisible}
          onClose={() => {
            setAlertDrawerVisible(false);
            setSelectedFountain(null);
          }}
        />
      )}
    </div>
  );
};

export default AdminManageWaterFountains;