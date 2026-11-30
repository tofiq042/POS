import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

const app = initializeApp(firebaseConfig);
const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);
const auth = getAuth(app);

async function testEmailAuth() {
  const email = 'test_tester@example.com';
  const password = 'TestPassword123!';
  
  let userCred;
  try {
    userCred = await signInWithEmailAndPassword(auth, email, password);
    console.log('Signed in with existing email auth:', userCred.user.uid);
  } catch (err: any) {
    if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
      try {
        userCred = await createUserWithEmailAndPassword(auth, email, password);
        console.log('Created new user with email auth:', userCred.user.uid);
      } catch (createErr: any) {
        console.error('Failed to create user:', createErr.message || createErr);
        return;
      }
    } else {
      console.error('Email sign in failed:', err.message || err);
      return;
    }
  }

  if (userCred && userCred.user) {
    console.log('Testing Firestore Document Fetch for tables/table_1...');
    const docRef = doc(db, 'tables', 'table_1');
    const snap = await getDoc(docRef);
    console.log('Document exists?', snap.exists());
    if (snap.exists()) {
      console.log('Document Data:', JSON.stringify(snap.data(), null, 2));
    } else {
      console.log('Document table_1 is currently empty or does not exist.');
    }
  }
}

testEmailAuth();
