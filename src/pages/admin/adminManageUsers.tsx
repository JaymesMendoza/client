import { useState } from 'react';
import {
    Table,
    Space,
    Button,
    Modal,
    Form,
    Input,
    Select,
    Avatar,
    Tag,
    Tooltip,
} from 'antd';
import {
    EditOutlined,
    DeleteOutlined,
    ExclamationCircleOutlined,
    UserOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useUsers } from '../../hooks/useUsers';
import type { UserData } from '../../types/user';

const { confirm } = Modal;

const AdminManageUsers = () => {
    const { users, loading, updateUser, deleteUser } = useUsers();
    const [editModalVisible, setEditModalVisible] = useState(false);
    const [editingUser, setEditingUser] = useState<UserData | null>(null);
    const [form] = Form.useForm();

    // Handle edit user
    const handleEdit = (user: UserData) => {
        setEditingUser(user);
        form.setFieldsValue({
            displayName: user.displayName,
            role: user.role,
        });
        setEditModalVisible(true);
    };

    // Handle update user
    const handleUpdate = async (values: { displayName: string; role: 'admin' | 'user' }) => {
        if (!editingUser) return;

        try {
            await updateUser(editingUser.uid, values);
            setEditModalVisible(false);
            form.resetFields();
            setEditingUser(null);
        } catch (error) {
            // Error is handled in useUsers hook
        }
    };

    // Handle delete user
    const handleDelete = (user: UserData) => {
        confirm({
            title: 'Are you sure you want to delete this user?',
            icon: <ExclamationCircleOutlined />,
            content: 'This action cannot be undone.',
            okText: 'Yes',
            okType: 'danger',
            cancelText: 'No',
            onOk: async () => {
                try {
                    await deleteUser(user.uid);
                } catch (error) {
                    // Error is handled in useUsers hook
                }
            },
        });
    };

    // Table columns configuration
    const columns: ColumnsType<UserData> = [
        {
            title: 'Avatar',
            key: 'avatar',
            width: 80,
            render: (_, record) => (
                <Avatar 
                    src={record.photoURL} 
                    icon={<UserOutlined />}
                    alt={record.displayName || 'User avatar'}
                />
            ),
        },
        {
            title: 'Name',
            dataIndex: 'displayName',
            key: 'displayName',
            render: (text) => text || 'N/A',
        },
        {
            title: 'Email',
            dataIndex: 'email',
            key: 'email',
        },
        {
            title: 'Role',
            dataIndex: 'role',
            key: 'role',
            render: (role: string) => (
                <Tag color={role === 'admin' ? 'red' : 'blue'}>
                    {role.toUpperCase()}
                </Tag>
            ),
            filters: [
                { text: 'Admin', value: 'admin' },
                { text: 'User', value: 'user' },
            ],
            onFilter: (value, record) => record.role === value,
        },
        {
            title: 'Status',
            key: 'status',
            render: (_, record) => (
                <Tag color={record.isOnline ? 'success' : 'default'}>
                    {record.isOnline ? 'Online' : 'Offline'}
                </Tag>
            ),
            filters: [
                { text: 'Online', value: true },
                { text: 'Offline', value: false },
            ],
            onFilter: (value, record) => record.isOnline === value,
        },
        {
            title: 'Last Login',
            key: 'lastLogin',
            render: (_, record) => (
                <Tooltip title={record.lastLogin?.toLocaleString()}>
                    {record.lastLogin ? 
                        new Date(record.lastLogin).toLocaleDateString() :
                        'Never'
                    }
                </Tooltip>
            ),
            sorter: (a, b) => {
                if (!a.lastLogin) return 1;
                if (!b.lastLogin) return -1;
                return a.lastLogin.getTime() - b.lastLogin.getTime();
            },
        },
        {
            title: 'Actions',
            key: 'actions',
            render: (_, record) => (
                <Space>
                    <Tooltip title="Edit user">
                        <Button
                            icon={<EditOutlined />}
                            onClick={() => handleEdit(record)}
                        />
                    </Tooltip>
                    <Tooltip title="Delete user">
                        <Button
                            danger
                            icon={<DeleteOutlined />}
                            onClick={() => handleDelete(record)}
                        />
                    </Tooltip>
                </Space>
            ),
        },
    ];

    return (
        <div>
            <Table
                columns={columns}
                dataSource={users}
                rowKey="uid"
                loading={loading}
                pagination={{
                    defaultPageSize: 10,
                    showSizeChanger: true,
                    showQuickJumper: true,
                }}
            />

            {/* Edit User Modal */}
            <Modal
                title="Edit User"
                open={editModalVisible}
                onCancel={() => {
                    setEditModalVisible(false);
                    form.resetFields();
                    setEditingUser(null);
                }}
                footer={null}
            >
                <Form
                    form={form}
                    layout="vertical"
                    onFinish={handleUpdate}
                >
                    <Form.Item
                        name="displayName"
                        label="Display Name"
                        rules={[{ required: true, message: 'Please input display name' }]}
                    >
                        <Input />
                    </Form.Item>

                    <Form.Item
                        name="role"
                        label="Role"
                        rules={[{ required: true, message: 'Please select role' }]}
                    >
                        <Select>
                            <Select.Option value="user">User</Select.Option>
                            <Select.Option value="admin">Admin</Select.Option>
                        </Select>
                    </Form.Item>

                    <Form.Item>
                        <Space>
                            <Button type="primary" htmlType="submit">
                                Update
                            </Button>
                            <Button onClick={() => {
                                setEditModalVisible(false);
                                form.resetFields();
                                setEditingUser(null);
                            }}>
                                Cancel
                            </Button>
                        </Space>
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
};

export default AdminManageUsers;