import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
    apiKey: "AIzaSyCkrRD-_n7WCb5b5nuYY9IS6Xk1cnt7fJs",
    authDomain: "puretrack-2.firebaseapp.com",
    databaseURL: "https://puretrack-2-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "puretrack-2",
    storageBucket: "puretrack-2.firebasestorage.app",
    messagingSenderId: "970474675012",
    appId: "1:970474675012:web:ea77c8080af02282aa5511",
    measurementId: "G-RX9R5F3S07"
  };

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;
