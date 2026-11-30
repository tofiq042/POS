import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

const app = getApps().length > 0 ? getApps()[0] : initializeApp({
  projectId: firebaseConfig.projectId,
});

const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
const db = getFirestore(app, databaseId);

async function inspectTable(tableIdNum = 1) {
  console.log(`--- INSPECTING FIRESTORE: tables/table_${tableIdNum} (DB: ${databaseId}) ---`);
  const docRef = db.collection('tables').doc(`table_${tableIdNum}`);
  const docSnap = await docRef.get();
  
  if (!docSnap.exists) {
    console.log(`Document tables/table_${tableIdNum} DOES NOT EXIST in Firestore.`);
  } else {
    const data = docSnap.data();
    console.log(`Document tables/table_${tableIdNum} content:`);
    console.log(JSON.stringify(data, null, 2));
  }
}

async function run() {
  try {
    await inspectTable(1);
  } catch (err) {
    console.error('Error inspecting Firestore:', err);
  }
}

run();
