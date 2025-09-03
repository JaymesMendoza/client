import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type { User as FirebaseUser } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { message } from 'antd';
import { auth, db } from '../configs/firebase';
import type { AuthContextType } from '../types/auth';
import type { UserData } from '../types/user';
import { createUserDocument, initializeAuthStateListener } from '../services/userService';

const AuthContext = createContext<AuthContextType>({
    user: null,
    userData: null,
    isLoading: true,
    isAdmin: false,
    isAuthenticated: false,
});

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

interface AuthProviderProps {
    children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
    const [user, setUser] = useState<FirebaseUser | null>(null);
    const [userData, setUserData] = useState<UserData | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        // Initialize auth state listener for online/offline status
        initializeAuthStateListener();

        // Listen to Firebase Auth state changes
        const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
            setUser(firebaseUser);
            
            if (!firebaseUser) {
                setUserData(null);
                setIsLoading(false);
            } else {
                try {
                    // Create or update user document with unified schema
                    await createUserDocument(firebaseUser);
                } catch (error) {
                    console.error('Error updating user document:', error);
                    message.error('Error updating user profile');
                }
            }
        });

        return () => {
            unsubscribeAuth();
        };
    }, []);

    // Subscribe to user data in Firestore when auth state changes
    useEffect(() => {
        let unsubscribeFirestore: (() => void) | undefined;

        if (user?.uid) {
            const userRef = doc(db, 'users', user.uid);
            
            try {
                unsubscribeFirestore = onSnapshot(userRef, (doc) => {
                    if (doc.exists()) {
                        const data = doc.data() as Omit<UserData, 'createdAt' | 'lastLogin'>;
                        const docData = doc.data();
                        setUserData({
                            ...data,
                            createdAt: docData.createdAt?.toDate() || new Date(),
                            lastLogin: docData.lastLogin?.toDate() || new Date(),
                        });
                    } else {
                        console.error('User document does not exist in Firestore'); // Debug log
                        message.error('User data not found');
                        setUserData(null);
                    }
                    setIsLoading(false);
                }, (error) => {
                    console.error('Error fetching user data:', error);
                    message.error('Error fetching user data');
                    setIsLoading(false);
                });
            } catch (error) {
                console.error('Error setting up user data listener:', error);
                message.error('Error setting up user data listener');
                setIsLoading(false);
            }
        }

        return () => {
            if (unsubscribeFirestore) {
                unsubscribeFirestore();
            }
        };
    }, [user?.uid]);

    const value: AuthContextType = {
        user,
        userData,
        isLoading,
        isAdmin: userData?.role === 'admin',
        isAuthenticated: !!user && !!userData,
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

export default AuthContext;
