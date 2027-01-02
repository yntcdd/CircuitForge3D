// Firebase project used by Circuit Dynamix (the same project that serves
// https://circuitdynamix.com). The API key is public by design: it only
// identifies the project, and every read and write is checked by firestore.rules.
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBP8kigCo_CCD7YZFfx40WdyFhVjgrlNHo',
  authDomain: 'circuitdynamix.com',          // Google's sign-in window names this address, and Firebase Hosting answers /__/auth/ on it
  projectId: 'circuitforge-3d-517302',
  storageBucket: 'circuitforge-3d-517302.firebasestorage.app',
  messagingSenderId: '292461025845',
  appId: '1:292461025845:web:5bfa93950e05527abdaf7c',
};

// Cloud features (accounts, My Circuits, sharing, the gallery) are optional:
// the simulator keeps working without them, saving locally instead.
export const CLOUD_ENABLED = true;

/** where this browser remembers who is signed in, so the home page can show it before Firebase has loaded */
export const SIGNED_IN_KEY = 'circuitdynamix.signedIn';

export const GALLERY_CATEGORIES = ['Beginner', 'Intermediate', 'Advanced', 'Digital Logic', 'Analog Electronics'];
