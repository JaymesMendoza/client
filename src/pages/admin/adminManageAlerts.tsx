import React, { useEffect, useState, useCallback } from 'react';
import {
  Table,
  Tag,
  Space,
  Button,
  Modal,
  Input,
  Card,
  Row,
  Col,
  Select,
  Statistic,
  Spin,
  Typography
} from 'antd';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import type { Alert, AlertSeverity, AlertStatus } from '../../types/alert';
import { alertService } from '../../services/alertService';
import { useAuth } from '../../contexts/AuthContext';

const { Title } = Typography;
const { confirm } = Modal;
const { Option } = Select;
const { TextArea } = Input;

const AdminManageAlerts: React.FC = () => {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ total: 0, critical: 0, warning: 0, resolved: 0 });
  const [filters, setFilters] = useState<{
    severity?: AlertSeverity;
    fountainId?: string;
    status?: AlertStatus;
  }>({});

  // Load alert statistics
  const loadStats = useCallback(async () => {
    try {
      const stats = await alertService.getAlertStats();
      setStats(stats);
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  }, []);

  // Subscribe to alerts with filters
  useEffect(() => {
    const unsubscribe = alertService.subscribeToAlerts(
      (updatedAlerts) => {
        setAlerts(updatedAlerts);
        setLoading(false);
      },
      filters
    );

    loadStats();

    return () => unsubscribe();
  }, [filters, loadStats]);

  // Handle alert acknowledgment
  const handleAcknowledge = (alertId: string) => {
    if (!user?.uid) return;
    alertService.acknowledgeAlert(alertId, user.uid);
  };

  // Handle alert resolution with notes
  const handleResolve = (alertId: string) => {
    Modal.confirm({
      title: 'Resolve Alert',
      content: (
        <div>
          <p>Add resolution notes (optional):</p>
          <TextArea rows={4} id="resolution-notes" />
        </div>
      ),
      onOk: async () => {
        if (!user?.uid) return;
        const notes = (document.getElementById('resolution-notes') as HTMLTextAreaElement)?.value;
        await alertService.resolveAlert(alertId, user.uid, notes);
      },
    });
  };

  // Handle alert deletion
  const handleDelete = (alertId: string) => {
    confirm({
      title: 'Are you sure you want to delete this alert?',
      icon: <ExclamationCircleOutlined />,
      content: 'This action cannot be undone.',
      okText: 'Yes',
      okType: 'danger',
      cancelText: 'No',
      onOk: () => alertService.deleteAlert(alertId),
    });
  };

  const columns = [
    {
      title: 'Alert ID',
      dataIndex: 'id',
      key: 'id',
      width: 100,
      ellipsis: true,
    },
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
      width: 100,
    },
    {
      title: 'Triggered At',
      dataIndex: 'triggeredAt',
      key: 'triggeredAt',
      render: (triggeredAt: any) => triggeredAt.toDate().toLocaleString(),
      width: 150,
    },
    {
      title: 'Severity',
      dataIndex: 'severity',
      key: 'severity',
      width: 100,
      render: (severity: AlertSeverity) => {
        const colors = {
          critical: 'red',
          warning: 'orange',
          resolved: 'green',
        };
        return <Tag color={colors[severity]}>{severity.toUpperCase()}</Tag>;
      },
    },
    {
      title: 'Fountain',
      dataIndex: 'fountainName',
      key: 'fountainName',
      width: 150,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: AlertStatus) => {
        const colors = {
          new: 'blue',
          acknowledged: 'purple',
          resolved: 'green',
        };
        return <Tag color={colors[status]}>{status.toUpperCase()}</Tag>;
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 250,
      render: (_: any, record: Alert) => (
        <Space size="small">
          {record.status === 'new' && (
            <Button size="small" onClick={() => handleAcknowledge(record.id)}>
              Acknowledge
            </Button>
          )}
          {record.status !== 'resolved' && (
            <Button size="small" type="primary" onClick={() => handleResolve(record.id)}>
              Resolve
            </Button>
          )}
          <Button
            size="small"
            danger
            onClick={() => handleDelete(record.id)}
          >
            Delete
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Title level={2}>Manage Alerts</Title>
      
      {/* Statistics Cards */}
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card>
            <Statistic title="Total Alerts" value={stats.total} />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic 
              title="Critical" 
              value={stats.critical} 
              valueStyle={{ color: '#cf1322' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic 
              title="Warning" 
              value={stats.warning} 
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic 
              title="Resolved" 
              value={stats.resolved} 
              valueStyle={{ color: '#3f8600' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Filters */}
      <Card style={{ marginBottom: 24 }}>
        <Row gutter={16}>
          <Col span={8}>
            <Select
              style={{ width: '100%' }}
              placeholder="Filter by Severity"
              allowClear
              onChange={(value) => setFilters(prev => ({ ...prev, severity: value }))}
            >
              <Option value="critical">Critical</Option>
              <Option value="warning">Warning</Option>
              <Option value="resolved">Resolved</Option>
            </Select>
          </Col>
          <Col span={8}>
            <Select
              style={{ width: '100%' }}
              placeholder="Filter by Status"
              allowClear
              onChange={(value) => setFilters(prev => ({ ...prev, status: value }))}
            >
              <Option value="new">New</Option>
              <Option value="acknowledged">Acknowledged</Option>
              <Option value="resolved">Resolved</Option>
            </Select>
          </Col>
        </Row>
      </Card>

      {/* Alerts Table */}
      <Card>
        <Spin spinning={loading}>
          <Table
            columns={columns}
            dataSource={alerts}
            rowKey="id"
            pagination={{
              defaultPageSize: 10,
              showSizeChanger: true,
              showQuickJumper: true,
            }}
            scroll={{ x: 1200 }}
          />
        </Spin>
      </Card>
    </div>
  );
};

export default AdminManageAlerts;
