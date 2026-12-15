import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const databaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
export const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export const ADMIN_EMAIL = 'sahapon.yee@dpu.ac.th';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testFirestoreConnection(): Promise<boolean> {
  if (connectionTested) return true;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}

export function subscribeToAuth(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}

export async function getIdTokenForApi(): Promise<string | null> {
  if (!auth.currentUser) return null;
  return auth.currentUser.getIdToken();
}

function stripUndefined(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

// Generic Firestore helpers with handleFirestoreError
export async function saveUserLeadToFirestore(
  uid: string,
  summaryData: Record<string, unknown>,
  privateData: Record<string, unknown>
) {
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/leadInfo`;
  try {
    const userRef = doc(db, 'users', uid);
    const existingSnap = await getDoc(userRef);
    const isNew = !existingSnap.exists();
    const cleanSummary = stripUndefined(summaryData);
    await setDoc(
      userRef,
      {
        ...cleanSummary,
        uid,
        ...(isNew ? { createdAt: serverTimestamp() } : {}),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  try {
    const cleanPrivate = stripUndefined(privateData);
    await setDoc(
      doc(db, 'users', uid, 'private', 'leadInfo'),
      {
        ...cleanPrivate,
        uid,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }
}

export async function saveOwnedDoc(
  collectionName: 'creativeProfiles' | 'projects' | 'references' | 'agentRuns' | 'searchLogs',
  docId: string,
  ownerId: string,
  payload: Record<string, unknown>
) {
  const path = `${collectionName}/${docId}`;
  try {
    const docRef = doc(db, collectionName, docId);
    let isNew = collectionName === 'agentRuns' || collectionName === 'searchLogs';
    if (!isNew) {
      const existingSnap = await getDoc(docRef);
      isNew = !existingSnap.exists();
    }
    const cleanPayload = stripUndefined(payload);
    delete cleanPayload.createdAt;
    delete cleanPayload.updatedAt;
    const base: Record<string, unknown> = {
      ...cleanPayload,
      ownerId,
    };
    if (collectionName === 'projects') {
      const brief = payload.brief as { projectName?: string; projectType?: string } | undefined;
      if (!base.projectName) {
        base.projectName = brief?.projectName || 'Untitled CreAkA Project';
      }
      if (!base.projectType && brief?.projectType) {
        base.projectType = brief.projectType;
      }
    }
    if (collectionName === 'creativeProfiles' || collectionName === 'projects') {
      if (isNew) base.createdAt = serverTimestamp();
      base.updatedAt = serverTimestamp();
    } else {
      if (isNew) base.createdAt = serverTimestamp();
      if (collectionName === 'references' && !isNew) {
        base.updatedAt = serverTimestamp();
      }
    }
    await setDoc(docRef, base, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadOwnedCollection<T>(
  collectionName: 'creativeProfiles' | 'projects' | 'references' | 'agentRuns' | 'searchLogs',
  ownerId: string,
  maxItems = 50
): Promise<T[]> {
  try {
    const q = query(
      collection(db, collectionName),
      where('ownerId', '==', ownerId),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export async function loadAdminCollection<T>(
  collectionName: 'users' | 'creativeProfiles' | 'projects' | 'references' | 'agentRuns' | 'searchLogs',
  maxItems = 100
): Promise<T[]> {
  try {
    const q = query(collection(db, collectionName), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export async function loadUserPrivateLead(uid: string): Promise<Record<string, unknown> | null> {
  const path = `users/${uid}/private/leadInfo`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'leadInfo'));
    return snap.exists() ? snap.data() : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCommunityPostToFirestore(
  postId: string,
  payload: Record<string, unknown>
) {
  const path = `communityPosts/${postId}`;
  try {
    const docRef = doc(db, 'communityPosts', postId);
    const existingSnap = await getDoc(docRef);
    const isNew = !existingSnap.exists();
    const cleanPayload = stripUndefined(payload);
    delete cleanPayload.createdAt;
    delete cleanPayload.updatedAt;
    await setDoc(
      docRef,
      {
        ...cleanPayload,
        ...(isNew ? { createdAt: serverTimestamp() } : {}),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCommunityPostsFromFirestore<T>(maxItems = 40): Promise<T[]> {
  try {
    const q = query(collection(db, 'communityPosts'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'communityPosts');
  }
}

export async function deleteOwnedDoc(
  collectionName: 'creativeProfiles' | 'projects' | 'references',
  docId: string
) {
  const path = `${collectionName}/${docId}`;
  try {
    await deleteDoc(doc(db, collectionName, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
