import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';
import { getAuth, signInAnonymously } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

const app = initializeApp(firebaseConfig);
const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);
const auth = getAuth(app);

async function testSDK() {
  console.log('Attempting Firebase Auth & Firestore connection...');
  try {
    const userCredential = await signInAnonymously(auth);
    console.log('Signed in anonymously as UID:', userCredential.user.uid);

    const docRef = doc(db, 'tables', 'table_1');
    const docSnap = await getDoc(docRef);
    console.log('Doc exists?', docSnap.exists());
    if (docSnap.exists()) {
      console.log('Data:', JSON.stringify(docSnap.data(), null, 2));
    }
  } catch (err: any) {
    console.error('SDK Test Error:', err.message || err);
  }
}

testSDK();
