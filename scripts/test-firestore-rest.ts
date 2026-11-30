import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

async function getAccessToken() {
  const res = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', {
    headers: { 'Metadata-Flavor': 'Google' }
  });
  if (!res.ok) {
    throw new Error(`Metadata token fetch failed: ${res.statusText}`);
  }
  const data = await res.json();
  return data.access_token;
}

async function getTableDocument(token: string, tableId = 1) {
  const projectId = firebaseConfig.projectId;
  const dbId = firebaseConfig.firestoreDatabaseId;
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${dbId}/documents/tables/table_${tableId}`;
  
  const res = await fetch(url, {
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });

  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Firestore REST GET failed (${res.status}): ${errText}`);
  }

  const json = await res.json();
  return json;
}

async function writeTableDocument(token: string, tableId: number, fields: any) {
  const projectId = firebaseConfig.projectId;
  const dbId = firebaseConfig.firestoreDatabaseId;
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${dbId}/documents/tables/table_${tableId}`;

  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ fields })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Firestore REST PATCH failed (${res.status}): ${errText}`);
  }

  return await res.json();
}

async function main() {
  try {
    const token = await getAccessToken();
    console.log('Successfully acquired GCP Metadata Bearer token.');
    const doc = await getTableDocument(token, 1);
    console.log('--- CURRENT FIRESTORE DOCUMENT at tables/table_1 ---');
    console.log(JSON.stringify(doc, null, 2));
  } catch (err: any) {
    console.error('REST API Error:', err.message || err);
  }
}

main();
