import type { UserRole } from './auth';

export interface UserData {
    uid: string;
    email: string | null;
    displayName: string | null;
    photoURL: string | null;
    role: UserRole;
    createdAt: Date;
    lastLogin: Date | null;
    isOnline: boolean;
}

export interface CreateUserData {
    email: string;
    password: string;
    role: UserRole;
    displayName: string;
}

export interface UpdateUserData {
    uid: string;
    role: UserRole;
    displayName: string;
}