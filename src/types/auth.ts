import type { User as FirebaseUser } from 'firebase/auth';
import type { UserData } from './user';

export type UserRole = 'admin' | 'user';

export interface AuthContextType {
    user: FirebaseUser | null;
    userData: UserData | null;
    isLoading: boolean;
    isAdmin: boolean;
    isAuthenticated: boolean;
}

export interface LoginCredentials {
    email: string;
    password: string;
}

export interface LoginHookReturn {
    login: (credentials: LoginCredentials) => Promise<void>;
    loginWithGoogle: () => Promise<void>;
    isLoading: boolean;
    error: Error | null;
}