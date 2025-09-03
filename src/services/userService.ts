import {
    createUserWithEmailAndPassword,
    onAuthStateChanged,
    type User as FirebaseUser
} from 'firebase/auth';
import {
    collection,
    doc,
    getDoc,
    getDocs,
    query,
    updateDoc,
    deleteDoc,
    serverTimestamp,
    setDoc,
    orderBy,
    limit,
    startAfter,
    type QuerySnapshot,
    type DocumentData,   
} from 'firebase/firestore';
import { message } from 'antd';
import { db, auth } from '../configs/firebase';
import type { CreateUserData, UpdateUserData, UserData } from '../types/user';

const USERS_PER_PAGE = 10;

// Unified schema for creating/updating user documents
export const createUserDocument = async (
    user: FirebaseUser,
    additionalData?: Partial<{
        role: 'admin' | 'user';
        displayName: string;
    }>
) => {
    const userRef = doc(db, 'users', user.uid);
    const userDoc = await getDoc(userRef);

    if (!userDoc.exists()) {
        const userData = {
            uid: user.uid,
            email: user.email,
            displayName: additionalData?.displayName || user.displayName || null,
            photoURL: user.photoURL,
            role: additionalData?.role || 'user',
            createdAt: serverTimestamp(),
            lastLogin: serverTimestamp(),
            isOnline: true,
        };

        await setDoc(userRef, userData);
    } else {
        // Update lastLogin and isOnline for existing users
        await updateDoc(userRef, {
            lastLogin: serverTimestamp(),
            isOnline: true,
            // Update these fields if they come from Google but weren't set before
            ...(user.displayName && { displayName: user.displayName }),
            ...(user.photoURL && { photoURL: user.photoURL }),
        });
    }
};

// Initialize auth state listener
export const initializeAuthStateListener = () => {
    let currentUserRef: ReturnType<typeof doc> | null = null;

    onAuthStateChanged(auth, async (user) => {
        try {
            // Handle previous user's reference
            if (currentUserRef) {
                await updateDoc(currentUserRef, {
                    isOnline: false,
                    lastSeen: serverTimestamp(),
                });
                currentUserRef = null;
            }

            if (user) {
                // Set up new user's reference
                currentUserRef = doc(db, 'users', user.uid);
                const userDoc = await getDoc(currentUserRef);

                if (!userDoc.exists()) {
                    // Create new user document
                    await setDoc(currentUserRef, {
                        uid: user.uid,
                        email: user.email,
                        displayName: user.displayName,
                        photoURL: user.photoURL,
                        role: 'user',
                        createdAt: serverTimestamp(),
                        lastLogin: serverTimestamp(),
                        lastSeen: serverTimestamp(),
                        isOnline: true,
                    });
                } else {
                    // Update existing user
                    await updateDoc(currentUserRef, {
                        isOnline: true,
                        lastLogin: serverTimestamp(),
                        lastSeen: serverTimestamp(),
                    });
                }
            }
        } catch (error) {
            console.error('Error in auth state listener:', error);
            message.error('Error updating user status');
        }
    });

    // Handle page unload
    window.addEventListener('beforeunload', async () => {
        if (currentUserRef) {
            try {
                await updateDoc(currentUserRef, {
                    isOnline: false,
                    lastSeen: serverTimestamp(),
                });
            } catch (error) {
                console.error('Error updating offline status:', error);
            }
        }
    });
};

// Create new user (Admin flow)
export const createUser = async (userData: CreateUserData) => {
    try {
        // Create auth user
        const userCredential = await createUserWithEmailAndPassword(
            auth,
            userData.email,
            userData.password
        );

        // Create Firestore document using unified schema
        await createUserDocument(userCredential.user, {
            role: userData.role,
            displayName: userData.displayName,
        });

        return userCredential.user;
    } catch (error) {
        console.error('Error creating user:', error);
        throw error;
    }
};

// Update existing user
export const updateUser = async (userData: UpdateUserData) => {
    try {
        const userRef = doc(db, 'users', userData.uid);
        await updateDoc(userRef, {
            role: userData.role,
            displayName: userData.displayName,
            // Never update createdAt, uid, or email here
        });
    } catch (error) {
        console.error('Error updating user:', error);
        throw error;
    }
};

// Delete user account
export const deleteUserAccount = async (uid: string) => {
    try {
        // In a real app, use Admin SDK to delete user auth
        // For now, we'll just delete the Firestore document
        const userRef = doc(db, 'users', uid);
        await deleteDoc(userRef);
    } catch (error) {
        console.error('Error deleting user:', error);
        throw error;
    }
};

// Fetch users with pagination
export const fetchUsers = async (
    lastDoc?: QuerySnapshot<DocumentData>
): Promise<{ users: UserData[]; lastDoc: QuerySnapshot<DocumentData> }> => {
    try {
        const usersRef = collection(db, 'users');
        let usersQuery = query(
            usersRef,
            orderBy('createdAt', 'desc'),
            limit(USERS_PER_PAGE)
        );

        if (lastDoc) {
            usersQuery = query(
                usersRef,
                orderBy('createdAt', 'desc'),
                startAfter(lastDoc),
                limit(USERS_PER_PAGE)
            );
        }

        const snapshot = await getDocs(usersQuery);
        const users: UserData[] = snapshot.docs.map(doc => {
            const data = doc.data();
            return {
                key: doc.id,
                uid: doc.id,
                email: data.email,
                displayName: data.displayName,
                photoURL: data.photoURL,
                role: data.role,
                isOnline: data.isOnline,
                lastLogin: data.lastLogin?.toDate() || null,
                createdAt: data.createdAt.toDate(),
            };
        });

        return { users, lastDoc: snapshot };
    } catch (error) {
        console.error('Error fetching users:', error);
        throw error;
    }
};