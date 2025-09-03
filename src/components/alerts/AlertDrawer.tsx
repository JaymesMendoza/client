import React, { useEffect, useState } from 'react';
import {
  Drawer,
  Table,
  Tag,
  Space,
  Button,
  Modal,
  Input,
  Typography,
  Badge,
  Spin
} from 'antd';
import { useNavigate } from 'react-router-dom';
import type { Alert, AlertSeverity, AlertStatus } from '../../types/alert';
import { alertService } from '../../services/alertService';
import { useAuth } from '../../contexts/AuthContext';

const { Text } = Typography;
const { TextArea } = Input;

interface AlertDrawerProps {
  fountainId: string;
  fountainName: string;
  visible: boolean;
  onClose: () => void;
}

const AlertDrawer: React.FC<AlertDrawerProps> = ({
  fountainId,
  fountainName,
  visible,
  onClose
}) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;

    if (visible && fountainId) {
      unsubscribe = alertService.subscribeToAlerts(
        (updatedAlerts) => {
          setAlerts(updatedAlerts);
          setLoading(false);
        },
        { fountainId }
      );
    }

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [visible, fountainId]);

  const handleAcknowledge = async (alertId: string) => {
    if (!user?.uid) return;
    await alertService.acknowledgeAlert(alertId, user.uid);
  };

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

  const handleViewInAlerts = () => {
    navigate(`/admin/alerts?fountainId=${fountainId}`);
    onClose();
  };

  const getSeverityTag = (severity: AlertSeverity) => {
    const colors = {
      critical: 'red',
      warning: 'orange',
      resolved: 'green',
    };
    return <Tag color={colors[severity]}>{severity.toUpperCase()}</Tag>;
  };

  const getStatusTag = (status: AlertStatus) => {
    const colors = {
      new: 'blue',
      acknowledged: 'purple',
      resolved: 'green',
    };
    return <Tag color={colors[status]}>{status.toUpperCase()}</Tag>;
  };

  const columns = [
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
      width: 100,
    },
    {
      title: 'Severity',
      dataIndex: 'severity',
      key: 'severity',
      width: 100,
      render: (severity: AlertSeverity) => getSeverityTag(severity),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: AlertStatus) => getStatusTag(status),
    },
    {
      title: 'Message',
      dataIndex: 'message',
      key: 'message',
      ellipsis: true,
    },
    {
      title: 'Triggered At',
      dataIndex: 'triggeredAt',
      key: 'triggeredAt',
      width: 150,
      render: (triggeredAt: any) => triggeredAt.toDate().toLocaleString(),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 200,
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
        </Space>
      ),
    },
  ];

  const unresolvedCount = alerts.filter(a => a.status !== 'resolved').length;
  const criticalCount = alerts.filter(a => a.severity === 'critical' && a.status !== 'resolved').length;

  return (
    <Drawer
      title={
        <Space>
          <span>Alerts for {fountainName}</span>
          {unresolvedCount > 0 && (
            <Badge 
              count={unresolvedCount} 
              style={{ 
                backgroundColor: criticalCount > 0 ? '#f5222d' : '#faad14'
              }} 
            />
          )}
        </Space>
      }
      width={800}
      open={visible}
      onClose={onClose}
      extra={
        <Button type="primary" onClick={handleViewInAlerts}>
          View in Manage Alerts
        </Button>
      }
    >
      <div style={{ marginBottom: 16 }}>
        <Text>
          Showing all alerts for this fountain. Click "View in Manage Alerts" for full alert management.
        </Text>
      </div>

      <Spin spinning={loading}>
        <Table
          columns={columns}
          dataSource={alerts}
          rowKey="id"
          pagination={{
            defaultPageSize: 5,
            showSizeChanger: true,
          }}
          size="small"
        />
      </Spin>
    </Drawer>
  );
};

export default AlertDrawer;
