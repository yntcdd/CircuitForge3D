// Only the Firebase functions Circuit Dynamix uses. Bundled by `npm run build` into
// web/vendor/firebase/firebase-bundle.js so the app never needs a CDN.
export { initializeApp, getApps, getApp, deleteApp, setLogLevel, SDK_VERSION } from 'firebase/app';
export {
  getAuth, onAuthStateChanged, onIdTokenChanged, signOut, setPersistence,
  browserLocalPersistence, indexedDBLocalPersistence,
  GoogleAuthProvider, GithubAuthProvider, OAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult,
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  sendPasswordResetEmail, sendEmailVerification, updateProfile, updatePassword,
  EmailAuthProvider, reauthenticateWithCredential, deleteUser,
  signInAnonymously, linkWithCredential, linkWithPopup, signInWithCredential,
} from 'firebase/auth';
export {
  getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, collection, collectionGroup, setDoc, getDoc, getDocs, updateDoc, deleteDoc, addDoc,
  query, where, orderBy, limit, onSnapshot, writeBatch, runTransaction,
  serverTimestamp, increment, arrayUnion, arrayRemove, deleteField,
  getCountFromServer, Timestamp,
} from 'firebase/firestore';
