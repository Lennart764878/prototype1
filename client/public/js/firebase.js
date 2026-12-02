// Firebase connection, exactly as defined in spec.md ("Firebase configuration").
// The web config is client-side configuration, not an authorization mechanism:
// access is controlled by Firestore Security Rules (see firestore.rules).
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAhXSvFhoH6ClWxcdddmyHopnH-BtKCbak",
  authDomain: "prototype-1-7d7bb.firebaseapp.com",
  projectId: "prototype-1-7d7bb",
  storageBucket: "prototype-1-7d7bb.firebasestorage.app",
  messagingSenderId: "803640499468",
  appId: "1:803640499468:web:c028a1c7b76812d0b97d29",
  measurementId: "G-2844YF994X"
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
