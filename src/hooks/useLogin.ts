import { useState } from 'react';
import { 
    signInWithEmailAndPassword,
    signInWithPopup,
    GoogleAuthProvider,
    setPersistence,
    browserLocalPersistence
} from 'firebase/auth';
import { message } from 'antd';
import { auth } from '../configs/firebase';
import type { LoginCredentials, LoginHookReturn } from '../types/auth';
import { createUserDocument } from '../services/userService';

export const useLogin = (): LoginHookReturn => {
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<Error | null>(null);



    const login = async (credentials: LoginCredentials) => {
        setIsLoading(true);
        setError(null);

        try {
            await setPersistence(auth, browserLocalPersistence);
            const { user } = await signInWithEmailAndPassword(
                auth,
                credentials.email,
                credentials.password
            );

            // Update user document with unified schema
            await createUserDocument(user);

            message.success('Successfully logged in');
        } catch (err) {
            const error = err as Error;
            console.error('Login error:', error);
            setError(error);
            message.error(error.message);
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    const loginWithGoogle = async () => {
        setIsLoading(true);
        setError(null);

        try {
            await setPersistence(auth, browserLocalPersistence);
            const provider = new GoogleAuthProvider();
            const { user } = await signInWithPopup(auth, provider);

            // Create or update user document with unified schema
            await createUserDocument(user);

            message.success('Successfully logged in with Google');
        } catch (err) {
            const error = err as Error;
            console.error('Google login error:', error);
            setError(error);
            message.error(error.message);
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    return {
        login,
        loginWithGoogle,
        isLoading,
        error,
    };
};
