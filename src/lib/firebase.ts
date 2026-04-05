import { initializeApp, getApps, getApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';

// Firebase configuration from the original app
const firebaseConfig = {
  apiKey: "AIzaSyDreNOEt5YB0ZUxRzXy1L6e1FG3_1gFhYI",
  authDomain: "lastrimart-979e1.firebaseapp.com",
  databaseURL: "https://lastrimart-979e1-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "lastrimart-979e1",
  storageBucket: "lastrimart-979e1.firebasestorage.app",
  messagingSenderId: "843936935927",
  appId: "1:843936935927:web:9e99a26b8baa72cfd908f2",
  measurementId: "G-V5C9T69B7S"
};

// Initialize Firebase if not already initialized
function getFirebaseApp() {
  if (getApps().length === 0) {
    return initializeApp(firebaseConfig);
  }
  return getApp();
}

export function getFirebaseDatabase() {
  const app = getFirebaseApp();
  return getDatabase(app);
}
