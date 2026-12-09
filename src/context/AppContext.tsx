import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  where,
  limit,
  getDocs,
  deleteDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  usernameToInternalEmail,
} from '../firebase';
import {
  ALL_MODULE_PERMISSIONS,
  BOOTSTRAP_PRIMARY_ADMIN_EMAIL,
  type AdminRecord,
  type CompanyProfile,
  type Language,
  type ModulePermission,
  type StaffAccount,
} from '../types';
import { UI_TEXT } from '../i18n';

interface AppContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  t: (typeof UI_TEXT)['vi'] | (typeof UI_TEXT)['en'];
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: StaffAccount | null;
  adminRecord: AdminRecord | null;
  isAdmin: boolean;
  isPrimaryAdmin: boolean;
  hasPermission: (perm: ModulePermission) => boolean;
  unauthorized: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signInInternal: (username: string, password: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  companyProfile: CompanyProfile | null;
  refreshCompanyProfile: () => Promise<void>;
  refreshAuthProfile: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

const DEFAULT_COMPANY_PROFILE = (uid: string): Omit<CompanyProfile, 'updatedAt'> => ({
  companyName: 'Công ty TNHH Lê Trung Thiên',
  companyNameEn: 'Le Trung Thien Co., Ltd.',
  slogan: 'Tinh hoa trái cây sấy dẻo tự nhiên Việt Nam',
  sloganEn: 'Authentic Natural Soft-Dried Fruits of Vietnam',
  address: 'Khu Công Nghiệp Mỹ Tho, Tỉnh Tiền Giang, Việt Nam',
  addressEn: 'My Tho Industrial Park, Tien Giang Province, Vietnam',
  phone: '0273 385 6789',
  zalo: '0908 123 456',
  email: 'lienhe@letrungthien.vn',
  facebook: 'https://facebook.com/letrungthienfruits',
  workingHours: 'Thứ 2 – Thứ 7: 07:30 – 17:00',
  workingHoursEn: 'Mon – Sat: 07:30 – 17:00',
  taxCode: '1201654321',
  updatedBy: uid,
});

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem('ltt_portal_lang');
    return saved === 'en' ? 'en' : 'vi';
  });

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<StaffAccount | null>(null);
  const [adminRecord, setAdminRecord] = useState<AdminRecord | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isPrimaryAdmin, setIsPrimaryAdmin] = useState(false);
  const [unauthorized, setUnauthorized] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [companyProfile, setCompanyProfile] = useState<CompanyProfile | null>(null);

  const setLang = (l: Language) => {
    setLangState(l);
    localStorage.setItem('ltt_portal_lang', l);
  };

  const loadCompanyProfile = useCallback(async () => {
    try {
      const snap = await getDoc(doc(db, 'company_profile', 'main'));
      if (snap.exists()) {
        setCompanyProfile(snap.data() as CompanyProfile);
      }
    } catch {
      // ignore if user isn't authorized yet
    }
  }, []);

  const resolveUserProfile = useCallback(
    async (user: User) => {
      setUnauthorized(false);
      try {
        const uid = user.uid;
        const emailLower = (user.email || '').trim().toLowerCase();

        // 1. Check existing admin doc & staff doc
        let foundAdmin: AdminRecord | null = null;
        let foundStaff: StaffAccount | null = null;

        try {
          const adminSnap = await getDoc(doc(db, 'admins', uid));
          if (adminSnap.exists()) {
            foundAdmin = adminSnap.data() as AdminRecord;
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `admins/${uid}`);
        }

        try {
          const staffSnap = await getDoc(doc(db, 'staff_accounts', uid));
          if (staffSnap.exists()) {
            foundStaff = staffSnap.data() as StaffAccount;
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `staff_accounts/${uid}`);
        }

        // 2. Check governance if verified Google email and not yet admin (or to verify primary admin status)
        if (user.emailVerified && emailLower) {
          let govData: { primaryAdminEmail?: string } | null = null;
          let govExists = false;
          try {
            const govSnap = await getDoc(doc(db, 'system_config', 'governance'));
            govExists = govSnap.exists();
            if (govExists) {
              govData = govSnap.data() as { primaryAdminEmail?: string };
            }
          } catch {
            // Non-primary/non-admin user cannot read system_config/governance
          }

          const isBootstrapMatch = !govExists && emailLower === BOOTSTRAP_PRIMARY_ADMIN_EMAIL;
          const isGovernancePrimaryMatch =
            govExists && govData?.primaryAdminEmail?.toLowerCase() === emailLower;

          if ((isBootstrapMatch || isGovernancePrimaryMatch) && (!foundAdmin || !foundAdmin.active || !foundAdmin.isPrimary)) {
            const batch = writeBatch(db);
            const displayName = user.displayName || emailLower.split('@')[0];

            batch.set(doc(db, 'system_config', 'governance'), {
              primaryAdminEmail: user.email || emailLower,
              primaryAdminUid: uid,
              previousAdminEmail: govExists ? govData?.primaryAdminEmail || '' : '',
              updatedAt: serverTimestamp(),
              updatedBy: uid,
            });

            batch.set(doc(db, 'admins', uid), {
              uid,
              email: user.email || emailLower,
              displayName: displayName.slice(0, 120),
              isPrimary: true,
              active: true,
              inviteId: '',
              createdAt: foundAdmin?.createdAt || serverTimestamp(),
              updatedAt: serverTimestamp(),
            });

            batch.set(doc(db, 'staff_accounts', uid), {
              uid,
              email: user.email || emailLower,
              username: '',
              displayName: displayName.slice(0, 120),
              authType: 'google',
              role: 'admin',
              permissions: [...ALL_MODULE_PERMISSIONS],
              active: true,
              inviteId: '',
              createdAt: foundStaff?.createdAt || serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: foundStaff?.createdBy || uid,
            });

            await batch.commit();

            // Initialize default company profile if first-ever bootstrap
            if (isBootstrapMatch) {
              const compSnap = await getDoc(doc(db, 'company_profile', 'main'));
              if (!compSnap.exists()) {
                await setDoc(doc(db, 'company_profile', 'main'), {
                  ...DEFAULT_COMPANY_PROFILE(uid),
                  updatedAt: serverTimestamp(),
                });
              }
            }

            const refreshedAdmin = await getDoc(doc(db, 'admins', uid));
            const refreshedStaff = await getDoc(doc(db, 'staff_accounts', uid));
            foundAdmin = refreshedAdmin.data() as AdminRecord;
            foundStaff = refreshedStaff.data() as StaffAccount;
          }

          // 3. Check pending Google account invite if still no active profile
          if (!foundStaff && !foundAdmin) {
            try {
              const inviteQ = query(
                collection(db, 'account_invites'),
                where('email', '==', user.email || emailLower),
                limit(1)
              );
              const inviteSnap = await getDocs(inviteQ);
              if (!inviteSnap.empty) {
                const invDoc = inviteSnap.docs[0];
                const inv = invDoc.data() as {
                  email: string;
                  displayName: string;
                  role: 'admin' | 'staff';
                  permissions: ModulePermission[];
                  active: boolean;
                };
                if (inv.active) {
                  const batch = writeBatch(db);
                  const displayName = user.displayName || inv.displayName || emailLower;

                  batch.set(doc(db, 'staff_accounts', uid), {
                    uid,
                    email: user.email || emailLower,
                    username: '',
                    displayName: displayName.slice(0, 120),
                    authType: 'google',
                    role: inv.role,
                    permissions: inv.role === 'admin' ? [...ALL_MODULE_PERMISSIONS] : inv.permissions,
                    active: true,
                    inviteId: invDoc.id,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                    createdBy: uid,
                  });

                  if (inv.role === 'admin') {
                    batch.set(doc(db, 'admins', uid), {
                      uid,
                      email: user.email || emailLower,
                      displayName: displayName.slice(0, 120),
                      isPrimary: false,
                      active: true,
                      inviteId: invDoc.id,
                      createdAt: serverTimestamp(),
                      updatedAt: serverTimestamp(),
                    });
                  }

                  await batch.commit();
                  try {
                    await deleteDoc(doc(db, 'account_invites', invDoc.id));
                  } catch {
                    // non-fatal if invite cleanup fails
                  }

                  const refreshedStaff = await getDoc(doc(db, 'staff_accounts', uid));
                  foundStaff = refreshedStaff.data() as StaffAccount;
                  if (inv.role === 'admin') {
                    const refreshedAdmin = await getDoc(doc(db, 'admins', uid));
                    foundAdmin = refreshedAdmin.data() as AdminRecord;
                  }
                }
              }
            } catch {
              // No matching invite or unauthorized
            }
          }
        }

        const activeAdmin = Boolean(foundAdmin && foundAdmin.active);
        const activeStaff = Boolean(foundStaff && foundStaff.active);

        if (!activeAdmin && !activeStaff) {
          setAdminRecord(null);
          setUserProfile(null);
          setIsAdmin(false);
          setIsPrimaryAdmin(false);
          setUnauthorized(true);
          return;
        }

        setAdminRecord(activeAdmin ? foundAdmin : null);
        setUserProfile(foundStaff);
        setIsAdmin(activeAdmin);
        setIsPrimaryAdmin(Boolean(activeAdmin && foundAdmin?.isPrimary));
        setUnauthorized(false);
        await loadCompanyProfile();
      } catch (err) {
        console.error('Error resolving user profile:', err);
        setUnauthorized(true);
      }
    },
    [loadCompanyProfile]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await resolveUserProfile(user);
      } else {
        setUserProfile(null);
        setAdminRecord(null);
        setIsAdmin(false);
        setIsPrimaryAdmin(false);
        setUnauthorized(false);
        setCompanyProfile(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [resolveUserProfile]);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setAuthError(msg);
      throw err;
    }
  };

  const signInInternal = async (username: string, password: string) => {
    setAuthError(null);
    const email = usernameToInternalEmail(username);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setAuthError(
          lang === 'vi'
            ? 'Phương thức Email/Password chưa được bật trong Firebase Console. Quản trị viên vui lòng bật Email/Password trong Firebase Authentication > Sign-in method.'
            : 'Email/Password sign-in is not enabled in Firebase Console yet. Please enable Email/Password in Firebase Authentication > Sign-in method.'
        );
      } else if (code === 'auth/invalid-credential' || code === 'auth/user-not-found' || code === 'auth/wrong-password') {
        setAuthError(
          lang === 'vi'
            ? 'Tên đăng nhập hoặc mật khẩu không chính xác.'
            : 'Invalid internal username or password.'
        );
      } else {
        setAuthError(err instanceof Error ? err.message : String(err));
      }
      throw err;
    }
  };

  const signOutUser = async () => {
    await signOut(auth);
    setUserProfile(null);
    setAdminRecord(null);
    setIsAdmin(false);
    setIsPrimaryAdmin(false);
    setUnauthorized(false);
  };

  const hasPermission = useCallback(
    (perm: ModulePermission) => {
      if (isAdmin) return true;
      if (!userProfile || !userProfile.active) return false;
      return userProfile.permissions.includes(perm);
    },
    [isAdmin, userProfile]
  );

  const refreshAuthProfile = useCallback(async () => {
    if (auth.currentUser) {
      await resolveUserProfile(auth.currentUser);
    }
  }, [resolveUserProfile]);

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t: UI_TEXT[lang],
        authReady,
        firebaseUser,
        userProfile,
        adminRecord,
        isAdmin,
        isPrimaryAdmin,
        hasPermission,
        unauthorized,
        authError,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signInInternal,
        signOutUser,
        companyProfile,
        refreshCompanyProfile: loadCompanyProfile,
        refreshAuthProfile,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
