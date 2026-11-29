// Bundled into docs/vendor/lib.js so the site needs no external CDN.
export { initializeApp } from "firebase/app";
export { getAuth, signInAnonymously, onAuthStateChanged, connectAuthEmulator } from "firebase/auth";
export { getDatabase, ref, get, set, update, remove, onValue, onDisconnect, connectDatabaseEmulator } from "firebase/database";
import qrcode from "qrcode-generator";
export { qrcode };
