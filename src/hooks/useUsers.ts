import { useState, useEffect } from 'react';
import {
    collection,
    query,
    onSnapshot,
    orderBy,
    doc,
    updateDoc,
    deleteDoc,
    type Unsubscribe,
} from 'firebase/firestore';
import { message } from 'antd';
import { db } from '../configs/firebase';
import type { UserData } from '../types/user';

export const useUsers = () => {
    const [users, setUsers] = useState<UserData[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);

    useEffect(() => {
        setLoading(true);
        let unsubscribe: Unsubscribe;

        try {
            const usersRef = collection(db, 'users');
            const q = query(usersRef, orderBy('createdAt', 'desc'));

            unsubscribe = onSnapshot(q, 
                (snapshot) => {
                    const userData: UserData[] = snapshot.docs.map(doc => ({
                        ...doc.data(),
                        uid: doc.id,
                        createdAt: doc.data().createdAt?.toDate(),
                        lastLogin: doc.data().lastLogin?.toDate() || null,
                    })) as UserData[];

                    setUsers(userData);
                    setLoading(false);
                    setError(null);
                },
                (err) => {
                    console.error('Error fetching users:', err);
                    setError(err as Error);
                    setLoading(false);
                    message.error('Error fetching users');
                }
            );
        } catch (err) {
            console.error('Error setting up users listener:', err);
            setError(err as Error);
            setLoading(false);
            message.error('Error setting up users listener');
        }

        return () => {
            if (unsubscribe) {
                unsubscribe();
            }
        };
    }, []);

    const updateUser = async (uid: string, data: Partial<UserData>) => {
        try {
            const userRef = doc(db, 'users', uid);
            await updateDoc(userRef, data);
            message.success('User updated successfully');
        } catch (err) {
            console.error('Error updating user:', err);
            message.error('Error updating user');
            throw err;
        }
    };

    const deleteUser = async (uid: string) => {
        try {
            const userRef = doc(db, 'users', uid);
            await deleteDoc(userRef);
            message.success('User deleted successfully');
        } catch (err) {
            console.error('Error deleting user:', err);
            message.error('Error deleting user');
            throw err;
        }
    };

    return {
        users,
        loading,
        error,
        updateUser,
        deleteUser,
    };
};
