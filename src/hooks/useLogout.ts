import { useState } from 'react';
import { signOut } from 'firebase/auth';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { message } from 'antd';
import { auth, db } from '../configs/firebase';

export const useLogout = () => {
    const [isLoading, setIsLoading] = useState(false);

    const logout = async () => {
        setIsLoading(true);
        try {
            const user = auth.currentUser;
            if (user) {
                // First update the online status
                const userRef = doc(db, 'users', user.uid);
                await updateDoc(userRef, {
                    isOnline: false,
                    lastSeen: serverTimestamp(),
                });

                // Then sign out
                await signOut(auth);
                message.success('Successfully logged out');
            }
        } catch (error) {
            console.error('Logout error:', error);
            message.error('Error during logout');
        } finally {
            setIsLoading(false);
        }
    };

    return { logout, isLoading };
};