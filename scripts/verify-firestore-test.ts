import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };
import { TableBill } from '../src/types/billingTypes';

const app = initializeApp(firebaseConfig);
const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);

// Helper function to create clean empty table bill
function createEmptyTableBill(tableId: number): TableBill {
  const dateStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  return {
    tableId,
    tableName: `TABLE ${tableId}`,
    billNo: 0,
    tokenNo: 0,
    customerName: '',
    customerPhone: '',
    cashierName: 'biller',
    items: [],
    subTotal: 0,
    discount: 0,
    tax: 0,
    grandTotal: 0,
    status: 'AVAILABLE',
    payment: {
      method: 'CASH',
      cashAmount: 0,
      upiAmount: 0,
      tenderedCash: 0,
      changeGiven: 0,
      transactionRef: '',
      isSettled: false,
    },
    createdAt: dateStr,
    updatedAt: dateStr,
    isSaved: false,
    occupiedAt: undefined,
  };
}

async function runStepByStepTest() {
  console.log('====================================================');
  console.log('FIRESTORE DIRECT INSPECTION TEST: tables/table_1');
  console.log('====================================================\n');

  const table1DocRef = doc(db, 'tables', 'table_1');

  // STEP 3A: Add 2 items to Table 1 & Save (F1)
  console.log('>>> STEP 3A: Creating Table 1 bill with 2 items and saving to Firestore...');
  const table1With2Items: TableBill = {
    tableId: 1,
    tableName: 'TABLE 1',
    billNo: 101,
    tokenNo: 12,
    customerName: 'Rahul Verma',
    customerPhone: '9876543210',
    cashierName: 'biller',
    items: [
      {
        id: 'item-1',
        menuItemId: 'm1',
        name: 'Cold Coffee',
        qty: 1,
        price: 120,
        total: 120,
      },
      {
        id: 'item-2',
        menuItemId: 'm2',
        name: 'Veg Cheese Sandwich',
        qty: 1,
        price: 150,
        total: 150,
      },
    ],
    subTotal: 270,
    discount: 0,
    tax: 0,
    grandTotal: 270,
    status: 'OCCUPIED',
    payment: {
      method: 'CASH',
      cashAmount: 270,
      upiAmount: 0,
      tenderedCash: 270,
      changeGiven: 0,
      transactionRef: '',
      isSettled: false,
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isSaved: true,
    occupiedAt: new Date().toISOString(),
  };

  // Perform clean overwrite as implemented in saveTablesToFirestore
  const cleanPayload3A = JSON.parse(JSON.stringify(table1With2Items));
  await setDoc(table1DocRef, cleanPayload3A);
  console.log('✓ Save command executed successfully.\n');

  // DIRECT QUERY 1: Inspect Firestore
  console.log('>>> DIRECT FIRESTORE QUERY RESULT [After Adding 2 Items & Save]:');
  const snap1 = await getDoc(table1DocRef);
  if (!snap1.exists()) {
    console.error('ERROR: Document does not exist!');
  } else {
    console.log(JSON.stringify(snap1.data(), null, 2));
  }

  console.log('\n----------------------------------------------------\n');

  // STEP 3B: Click Clear on Table 1
  console.log('>>> STEP 3B: Clearing Table 1 and saving clean reset bill to Firestore...');
  const table1Cleared: TableBill = createEmptyTableBill(1);

  // Perform clean overwrite
  const cleanPayload3B = JSON.parse(JSON.stringify(table1Cleared));
  await setDoc(table1DocRef, cleanPayload3B);
  console.log('✓ Clear command executed successfully.\n');

  // DIRECT QUERY 2: Inspect Firestore
  console.log('>>> DIRECT FIRESTORE QUERY RESULT [After Clicking Clear on Table 1]:');
  const snap2 = await getDoc(table1DocRef);
  if (!snap2.exists()) {
    console.log('Document does not exist in Firestore (100% empty).');
  } else {
    console.log(JSON.stringify(snap2.data(), null, 2));
  }

  console.log('\n====================================================');
  console.log('TEST COMPLETE');
  console.log('====================================================');
  process.exit(0);
}

runStepByStepTest().catch((err) => {
  console.error(err);
  process.exit(1);
});
