const admin = require('firebase-admin');

let firebaseApp = null;

const initFirebase = () => {
  try {
    if (!process.env.FIREBASE_PROJECT_ID) {
      console.warn('Firebase not configured — push notifications disabled');
      return null;
    }
    firebaseApp = admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      }),
    });
    console.log('Firebase Admin initialized');
    return firebaseApp;
  } catch (error) {
    console.error('Firebase init error:', error);
    return null;
  }
};

const getFirebase = () => firebaseApp;

module.exports = { initFirebase, getFirebase, admin };
