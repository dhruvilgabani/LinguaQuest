
import { initializeApp, getApps, getApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  initializeAuth,
  getReactNativePersistence,
} from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  getFirestore,
  doc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyB6bbWyF3DqouyulOCSB8CwPyEv72BnDHE",
  authDomain: "languageapp-c704a.firebaseapp.com",
  projectId: "languageapp-c704a",
  storageBucket: "languageapp-c704a.appspot.com",
  messagingSenderId: "758489048880",
  appId: "1:758489048880:web:c72e09dd011ef67ce68af5",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

if (!globalThis._firebaseAuth) {
  globalThis._firebaseAuth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
}
const auth = globalThis._firebaseAuth;

const db = getFirestore(app);

const signUpUser = async ({ fullName, email, password, role = "user", status ="active" }) => {
  try {
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    try {
      await setDoc(doc(db, "users", user.uid), {
        fullName: fullName?.trim() || "",
        email: email?.toLowerCase() || "",
        userId: user.uid,
        role,
        status,
        createdAt: serverTimestamp(),
        lastLogin: serverTimestamp(),
      });
    } catch {}
    return { success: true, user };
  } catch (error) {
    let message = "An error occurred. Please try again.";
    if (error.code === "auth/email-already-in-use") {
      message = "This email is already registered. Please use a different email or try signing in.";
    } else if (error.code === "auth/weak-password") {
      message = "Password should be at least 6 characters long.";
    } else if (error.code === "auth/invalid-email") {
      message = "Please enter a valid email address.";
    }
    return { success: false, message };
  }
};

const signInUser = async (email, password) => {
  try {
    const { user } = await signInWithEmailAndPassword(auth, email, password);
    try {
      await setDoc(
        doc(db, "users", user.uid),
        { lastLogin: serverTimestamp() },
        { merge: true }
      );
    } catch {}
    return { success: true, user };
  } catch (error) {
    let message = "Sign in failed. Please try again.";
    if (error.code === "auth/user-not-found") {
      message = "No account found with this email. Please check your email or create an account.";
    } else if (error.code === "auth/wrong-password") {
      message = "Incorrect password. Please try again.";
    } else if (error.code === "auth/invalid-email") {
      message = "Please enter a valid email address.";
    }
    return { success: false, message };
  }
};

export { app, auth, db, signUpUser, signInUser };
