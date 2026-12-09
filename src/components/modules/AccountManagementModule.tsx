import React, { useState, useEffect, useCallback } from 'react';
import {
  UserPlus,
  Shield,
  Crown,
  Trash2,
  Edit3,
  Check,
  AlertTriangle,
  ExternalLink,
  KeyRound,
  Mail,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  query,
  limit,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  firebaseConfig,
  handleFirestoreError,
  OperationType,
  createInternalAuthAccount,
} from '../../firebase';
import { useApp } from '../../context/AppContext';
import { MODULE_LABELS } from '../../i18n';
import {
  ALL_MODULE_PERMISSIONS,
  FIELD_LIMITS,
  type AccountInvite,
  type AdminRecord,
  type GovernanceConfig,
  type ModulePermission,
  type StaffAccount,
  type UserRole,
} from '../../types';

export const AccountManagementModule: React.FC = () => {
  const { lang, t, firebaseUser, isPrimaryAdmin, signOutUser, refreshAuthProfile } = useApp();

  const [staffList, setStaffList] = useState<StaffAccount[]>([]);
  const [adminList, setAdminList] = useState<AdminRecord[]>([]);
  const [invites, setInvites] = useState<AccountInvite[]>([]);
  const [governance, setGovernance] = useState<GovernanceConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showEnableEmailHint, setShowEnableEmailHint] = useState(false);

  // Add / Edit Account Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffAccount | null>(null);
  const [formAuthType, setFormAuthType] = useState<'google' | 'internal'>('google');
  const [formRole, setFormRole] = useState<UserRole>('staff');
  const [formEmail, setFormEmail] = useState('');
  const [formUsername, setFormUsername] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formDisplayName, setFormDisplayName] = useState('');
  const [formPermissions, setFormPermissions] = useState<ModulePermission[]>([]);
  const [formActive, setFormActive] = useState(true);
  const [saving, setSaving] = useState(false);

  // Transfer Primary Admin Modal
  const [transferOpen, setTransferOpen] = useState(false);
  const [newPrimaryEmail, setNewPrimaryEmail] = useState('');
  const [revokeOldPrimary, setRevokeOldPrimary] = useState(false);
  const [transferring, setTransferring] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [staffSnap, adminSnap, inviteSnap, govSnap] = await Promise.all([
        getDocs(query(collection(db, 'staff_accounts'), limit(100))),
        getDocs(query(collection(db, 'admins'), limit(50))),
        getDocs(query(collection(db, 'account_invites'), limit(50))),
        getDoc(doc(db, 'system_config', 'governance')),
      ]);

      setStaffList(staffSnap.docs.map((d) => d.data() as StaffAccount));
      setAdminList(adminSnap.docs.map((d) => d.data() as AdminRecord));
      setInvites(inviteSnap.docs.map((d) => ({ ...(d.data() as Omit<AccountInvite, 'id'>), id: d.id })));
      setGovernance(govSnap.exists() ? (govSnap.data() as GovernanceConfig) : null);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'staff_accounts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreateModal = (presetRole: UserRole) => {
    setEditingStaff(null);
    setFormAuthType('google');
    setFormRole(presetRole);
    setFormEmail('');
    setFormUsername('');
    setFormPassword('');
    setFormDisplayName('');
    setFormPermissions(presetRole === 'admin' ? [...ALL_MODULE_PERMISSIONS] : ['fresh_supply']);
    setFormActive(true);
    setErrorMsg(null);
    setShowEnableEmailHint(false);
    setModalOpen(true);
  };

  const openEditModal = (staff: StaffAccount) => {
    setEditingStaff(staff);
    setFormAuthType(staff.authType);
    setFormRole(staff.role);
    setFormEmail(staff.email);
    setFormUsername(staff.username);
    setFormPassword('');
    setFormDisplayName(staff.displayName);
    setFormPermissions(staff.permissions || []);
    setFormActive(staff.active);
    setErrorMsg(null);
    setShowEnableEmailHint(false);
    setModalOpen(true);
  };

  const togglePerm = (perm: ModulePermission) => {
    setFormPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSaving(true);
    setErrorMsg(null);
    setShowEnableEmailHint(false);

    try {
      const effectivePerms = formRole === 'admin' ? [...ALL_MODULE_PERMISSIONS] : formPermissions;

      if (editingStaff) {
        const batch = writeBatch(db);
        const staffRef = doc(db, 'staff_accounts', editingStaff.uid);
        batch.update(staffRef, {
          displayName: formDisplayName.trim().slice(0, FIELD_LIMITS.displayName),
          role: formRole,
          permissions: effectivePerms,
          active: formActive,
          updatedAt: serverTimestamp(),
        });

        const existingAdmin = adminList.find((a) => a.uid === editingStaff.uid);
        if (formRole === 'admin') {
          batch.set(doc(db, 'admins', editingStaff.uid), {
            uid: editingStaff.uid,
            email: editingStaff.email,
            displayName: formDisplayName.trim().slice(0, FIELD_LIMITS.displayName),
            isPrimary: existingAdmin?.isPrimary || false,
            active: formActive,
            inviteId: existingAdmin?.inviteId || '',
            createdAt: existingAdmin?.createdAt || serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else if (existingAdmin && !existingAdmin.isPrimary) {
          batch.delete(doc(db, 'admins', editingStaff.uid));
        }

        await batch.commit();
      } else {
        // Creating a new account
        if (formAuthType === 'google') {
          const emailNormalized = formEmail.trim().toLowerCase().slice(0, FIELD_LIMITS.email);
          if (!emailNormalized || !emailNormalized.includes('@')) {
            setErrorMsg(lang === 'vi' ? 'Vui lòng nhập email Google hợp lệ.' : 'Please enter a valid Google email.');
            setSaving(false);
            return;
          }
          await addDoc(collection(db, 'account_invites'), {
            email: emailNormalized,
            displayName: (formDisplayName.trim() || emailNormalized.split('@')[0]).slice(0, FIELD_LIMITS.displayName),
            role: formRole,
            permissions: effectivePerms,
            active: formActive,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: firebaseUser.uid,
          });
        } else {
          // Internal username + password account
          const cleanUser = formUsername.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
          if (cleanUser.length < 3) {
            setErrorMsg(
              lang === 'vi'
                ? 'Tên đăng nhập tối thiểu 3 ký tự (chữ thường, số, ., _, -).'
                : 'Username must be at least 3 characters (a-z, 0-9, ., _, -).'
            );
            setSaving(false);
            return;
          }
          if (formPassword.length < 6) {
            setErrorMsg(
              lang === 'vi' ? 'Mật khẩu tối thiểu 6 ký tự.' : 'Password must be at least 6 characters.'
            );
            setSaving(false);
            return;
          }

          let createdAuth: { uid: string; email: string };
          try {
            createdAuth = await createInternalAuthAccount(cleanUser, formPassword);
          } catch (authErr: unknown) {
            const code = (authErr as { code?: string })?.code || '';
            if (code === 'auth/operation-not-allowed') {
              setShowEnableEmailHint(true);
              setErrorMsg(
                lang === 'vi'
                  ? 'Email/Password provider chưa được bật trong Firebase Console.'
                  : 'Email/Password provider is not enabled in Firebase Console yet.'
              );
            } else if (code === 'auth/email-already-in-use') {
              setErrorMsg(
                lang === 'vi' ? 'Tên đăng nhập này đã tồn tại.' : 'This internal username already exists.'
              );
            } else {
              setErrorMsg(authErr instanceof Error ? authErr.message : String(authErr));
            }
            setSaving(false);
            return;
          }

          const batch = writeBatch(db);
          const displayName = (formDisplayName.trim() || cleanUser).slice(0, FIELD_LIMITS.displayName);

          batch.set(doc(db, 'staff_accounts', createdAuth.uid), {
            uid: createdAuth.uid,
            email: createdAuth.email,
            username: cleanUser.slice(0, FIELD_LIMITS.username),
            displayName,
            authType: 'internal',
            role: formRole,
            permissions: effectivePerms,
            active: formActive,
            inviteId: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: firebaseUser.uid,
          });

          if (formRole === 'admin') {
            batch.set(doc(db, 'admins', createdAuth.uid), {
              uid: createdAuth.uid,
              email: createdAuth.email,
              displayName,
              isPrimary: false,
              active: formActive,
              inviteId: '',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          await batch.commit();
        }
      }

      setModalOpen(false);
      await loadAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'staff_accounts');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStaff = async (staff: StaffAccount) => {
    const adminRec = adminList.find((a) => a.uid === staff.uid);
    if (adminRec?.isPrimary) return;
    if (!window.confirm(t.confirmDelete)) return;

    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'staff_accounts', staff.uid));
      if (adminRec) {
        batch.delete(doc(db, 'admins', staff.uid));
      }
      await batch.commit();
      await loadAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `staff_accounts/${staff.uid}`);
    }
  };

  const handleDeleteInvite = async (inviteId: string) => {
    if (!window.confirm(t.confirmDelete)) return;
    try {
      await deleteDoc(doc(db, 'account_invites', inviteId));
      await loadAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `account_invites/${inviteId}`);
    }
  };

  const handleTransferPrimaryAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isPrimaryAdmin) return;
    const targetEmail = newPrimaryEmail.trim().toLowerCase().slice(0, FIELD_LIMITS.email);
    if (!targetEmail || !targetEmail.includes('@')) {
      setErrorMsg(lang === 'vi' ? 'Vui lòng nhập email Google mới hợp lệ.' : 'Please enter a valid new Google email.');
      return;
    }

    setTransferring(true);
    setErrorMsg(null);
    try {
      const batch = writeBatch(db);
      const currentEmail = firebaseUser.email || governance?.primaryAdminEmail || '';

      batch.set(doc(db, 'system_config', 'governance'), {
        primaryAdminEmail: targetEmail,
        primaryAdminUid: '',
        previousAdminEmail: currentEmail,
        updatedAt: serverTimestamp(),
        updatedBy: firebaseUser.uid,
      });

      if (revokeOldPrimary) {
        batch.delete(doc(db, 'admins', firebaseUser.uid));
        batch.delete(doc(db, 'staff_accounts', firebaseUser.uid));
      } else {
        batch.update(doc(db, 'admins', firebaseUser.uid), {
          isPrimary: false,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setTransferOpen(false);
      setNewPrimaryEmail('');

      if (revokeOldPrimary) {
        await signOutUser();
      } else {
        await refreshAuthProfile();
        await loadAll();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'system_config/governance');
    } finally {
      setTransferring(false);
    }
  };

  const primaryAdminEmailDisplay =
    governance?.primaryAdminEmail ||
    adminList.find((a) => a.isPrimary)?.email ||
    firebaseUser?.email ||
    '';

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#172318]">
            {lang === 'vi' ? 'Quản lý Tài khoản & Phân quyền (RBAC)' : 'Account & Role-Based Access Control'}
          </h2>
          <p className="text-sm text-[#5A6B5C] mt-0.5">
            {lang === 'vi'
              ? 'Cấp quyền theo từng phân hệ cho nhân sự và quản lý Quản trị viên.'
              : 'Assign granular module permissions for staff and manage Administrators.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openCreateModal('admin')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#315C32] bg-white text-[#315C32] text-xs font-semibold hover:bg-[#EEF6E2] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Shield className="w-4 h-4" />
            <span>{lang === 'vi' ? 'Thêm Quản trị viên' : 'Add Administrator'}</span>
          </button>
          <button
            type="button"
            onClick={() => openCreateModal('staff')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] transition-colors whitespace-nowrap cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>{lang === 'vi' ? 'Thêm Nhân viên' : 'Add Staff Member'}</span>
          </button>
        </div>
      </div>

      {/* Primary Admin Governance Card */}
      <div className="bg-white border border-[#E2E6DF] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#315C32]">
            <Crown className="w-4 h-4 text-[#8DBF45]" />
            <span>{t.primaryAdminBadge}</span>
          </div>
          <div className="font-display text-base font-bold text-[#172318]">
            {primaryAdminEmailDisplay}
          </div>
          <p className="text-xs text-[#5A6B5C]">
            {lang === 'vi'
              ? 'Tài khoản Quản trị viên chính có quyền chuyển giao quyền quản trị cao nhất sang email Google mới.'
              : 'The Primary Administrator can transfer root ownership to a new Google email account.'}
          </p>
        </div>
        {isPrimaryAdmin && (
          <button
            type="button"
            onClick={() => {
              setNewPrimaryEmail('');
              setRevokeOldPrimary(false);
              setErrorMsg(null);
              setTransferOpen(true);
            }}
            className="px-4 py-2 rounded-lg border border-[#E2E6DF] bg-[#FAFBF9] hover:bg-[#EEF6E2] hover:border-[#315C32]/40 text-xs font-semibold text-[#172318] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {lang === 'vi' ? 'Thay thế Quản trị viên chính' : 'Replace Primary Admin'}
          </button>
        )}
      </div>

      {/* Active Accounts Table */}
      <div className="bg-white border border-[#E2E6DF] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E6DF] flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-[#172318]">
            {lang === 'vi' ? 'Danh sách Tài khoản đã kích hoạt' : 'Active Accounts'}
          </h3>
          <span className="text-xs font-mono-num text-[#5A6B5C]">
            {staffList.length} {lang === 'vi' ? 'tài khoản' : 'accounts'}
          </span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-[#5A6B5C]">{t.loading}</div>
        ) : staffList.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5A6B5C]">{t.emptyTitle}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFBF9] border-b border-[#E2E6DF] text-xs font-semibold text-[#5A6B5C]">
                  <th className="py-3 px-5">{lang === 'vi' ? 'Họ tên & Tài khoản' : 'Name & Identity'}</th>
                  <th className="py-3 px-4">{lang === 'vi' ? 'Loại & Vai trò' : 'Auth & Role'}</th>
                  <th className="py-3 px-4">{lang === 'vi' ? 'Phân hệ được phép' : 'Permitted Modules'}</th>
                  <th className="py-3 px-4">{t.status}</th>
                  <th className="py-3 px-5 text-right">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6DF] text-sm">
                {staffList.map((staff) => {
                  const adminRec = adminList.find((a) => a.uid === staff.uid);
                  const isPrimary = Boolean(adminRec?.isPrimary);
                  return (
                    <tr key={staff.uid} className="hover:bg-[#FAFBF9]/70">
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-[#172318]">{staff.displayName}</div>
                        <div className="text-xs text-[#5A6B5C] font-mono-num">
                          {staff.authType === 'internal' ? `@${staff.username}` : staff.email}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-xs font-semibold text-[#172318]">
                          {isPrimary ? t.primaryAdminBadge : staff.role === 'admin' ? t.adminBadge : t.staffBadge}
                        </div>
                        <div className="text-xs text-[#5A6B5C]">
                          {staff.authType === 'google' ? 'Google' : lang === 'vi' ? 'Nội bộ' : 'Internal'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 max-w-md">
                        {staff.role === 'admin' ? (
                          <span className="text-xs font-medium text-[#315C32]">{t.allModules}</span>
                        ) : staff.permissions.length === 0 ? (
                          <span className="text-xs text-amber-700">
                            {lang === 'vi' ? 'Chưa gán phân hệ' : 'No modules assigned'}
                          </span>
                        ) : (
                          <div className="text-xs text-[#5A6B5C] leading-relaxed">
                            {staff.permissions.map((p) => MODULE_LABELS[p]?.[lang] || p).join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold">
                        <span className={staff.active ? 'text-[#315C32]' : 'text-red-700'}>
                          {staff.active
                            ? lang === 'vi'
                              ? 'Đang hoạt động'
                              : 'Active'
                            : lang === 'vi'
                            ? 'Đã khóa'
                            : 'Disabled'}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(staff)}
                            className="p-1.5 rounded-lg border border-[#E2E6DF] text-[#5A6B5C] hover:text-[#315C32] hover:border-[#315C32] transition-colors cursor-pointer"
                            title={t.edit}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {!isPrimary && (
                            <button
                              type="button"
                              onClick={() => handleDeleteStaff(staff)}
                              className="p-1.5 rounded-lg border border-[#E2E6DF] text-[#5A6B5C] hover:text-red-700 hover:border-red-300 transition-colors cursor-pointer"
                              title={t.delete}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pending Google Invites */}
      {invites.length > 0 && (
        <div className="bg-white border border-[#E2E6DF] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E6DF] flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-[#172318]">
              {lang === 'vi' ? 'Lời mời Google đang chờ đăng nhập lần đầu' : 'Pending Google Invites'}
            </h3>
            <span className="text-xs font-mono-num text-[#5A6B5C]">{invites.length}</span>
          </div>
          <div className="divide-y divide-[#E2E6DF]">
            {invites.map((inv) => (
              <div key={inv.id} className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-[#172318]">
                    {inv.displayName} <span className="text-xs font-normal text-[#5A6B5C]">({inv.email})</span>
                  </div>
                  <div className="text-xs text-[#5A6B5C] mt-0.5">
                    {inv.role === 'admin'
                      ? `${t.adminBadge} · ${t.allModules}`
                      : `${t.staffBadge} · ${inv.permissions.map((p) => MODULE_LABELS[p]?.[lang] || p).join(' · ')}`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteInvite(inv.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E6DF] text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer self-start sm:self-auto"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.delete}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create / Edit Staff Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E6DF] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E2E6DF] pb-4">
              <h3 className="font-display text-lg font-bold text-[#172318]">
                {editingStaff
                  ? lang === 'vi'
                    ? 'Chỉnh sửa phân quyền tài khoản'
                    : 'Edit Account Permissions'
                  : formRole === 'admin'
                  ? lang === 'vi'
                    ? 'Thêm Quản trị viên mới'
                    : 'Add New Administrator'
                  : lang === 'vi'
                  ? 'Thêm Tài khoản Nhân viên'
                  : 'Add Staff Account'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-xs font-semibold text-[#5A6B5C] hover:text-[#172318] cursor-pointer"
              >
                {t.close}
              </button>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{errorMsg}</span>
                </div>
                {showEnableEmailHint && (
                  <div className="pt-1 border-t border-red-200/80 space-y-1.5">
                    <p>{t.enablePasswordHint}</p>
                    <a
                      href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold underline text-red-900"
                    >
                      <span>{t.openFirebaseAuthLink}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSaveAccount} className="space-y-4">
              {!editingStaff && (
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F3EE] rounded-lg border border-[#E2E6DF]">
                  <button
                    type="button"
                    onClick={() => setFormAuthType('google')}
                    className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                      formAuthType === 'google' ? 'bg-white text-[#315C32] shadow-xs' : 'text-[#5A6B5C]'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>{t.signInGoogleTab}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormAuthType('internal')}
                    className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                      formAuthType === 'internal' ? 'bg-white text-[#315C32] shadow-xs' : 'text-[#5A6B5C]'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{t.signInInternalTab}</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Tên hiển thị' : 'Display Name'} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.displayName}
                    value={formDisplayName}
                    onChange={(e) => setFormDisplayName(e.target.value)}
                    placeholder={lang === 'vi' ? 'VD: Nguyễn Văn An' : 'e.g. Nguyen Van An'}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Vai trò hệ thống' : 'System Role'}
                  </label>
                  <select
                    value={formRole}
                    disabled={Boolean(editingStaff && adminList.find((a) => a.uid === editingStaff.uid)?.isPrimary)}
                    onChange={(e) => setFormRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg bg-white focus:outline-none focus:border-[#315C32]"
                  >
                    <option value="staff">{t.staffBadge}</option>
                    <option value="admin">{t.adminBadge} ({t.allModules})</option>
                  </select>
                </div>
              </div>

              {!editingStaff && formAuthType === 'google' && (
                <div>
                  <label className="block text-xs font-semibold text-[#172318] mb-1">
                    {lang === 'vi' ? 'Email Google được cấp quyền' : 'Authorized Google Email'} *
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={FIELD_LIMITS.email}
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="nhanvien@gmail.com"
                    className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                  />
                  <p className="text-xs text-[#5A6B5C] mt-1">
                    {lang === 'vi'
                      ? 'Khi người dùng đăng nhập bằng Google với email này, hệ thống sẽ tự động kích hoạt đúng quyền đã chọn.'
                      : 'When this user signs in with Google, their assigned permissions will activate automatically.'}
                  </p>
                </div>
              )}

              {!editingStaff && formAuthType === 'internal' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#172318] mb-1">
                      {t.usernameLabel} *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.username}
                      value={formUsername}
                      onChange={(e) => setFormUsername(e.target.value)}
                      placeholder="nhanvien_thumua"
                      className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#172318] mb-1">
                      {t.passwordLabel} *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                    />
                  </div>
                </div>
              )}

              {formRole === 'staff' && (
                <div className="space-y-2 pt-2">
                  <div className="text-xs font-semibold text-[#172318]">
                    {lang === 'vi' ? 'Tích chọn phân hệ được phép truy cập' : 'Select Permitted Modules'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {ALL_MODULE_PERMISSIONS.map((perm) => {
                      const checked = formPermissions.includes(perm);
                      return (
                        <label
                          key={perm}
                          className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                            checked
                              ? 'border-[#315C32] bg-[#EEF6E2]/50'
                              : 'border-[#E2E6DF] bg-white hover:bg-[#FAFBF9]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePerm(perm)}
                            className="mt-0.5 accent-[#315C32]"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#172318]">
                              {MODULE_LABELS[perm][lang]}
                            </div>
                            <div className="text-[11px] text-[#5A6B5C] leading-snug">
                              {lang === 'vi' ? MODULE_LABELS[perm].descVi : MODULE_LABELS[perm].descEn}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs font-semibold text-[#172318] pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formActive}
                  onChange={(e) => setFormActive(e.target.checked)}
                  className="accent-[#315C32]"
                />
                <span>
                  {lang === 'vi' ? 'Kích hoạt cho phép đăng nhập hệ thống' : 'Account active (allow sign-in)'}
                </span>
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#E2E6DF]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E2E6DF] text-xs font-semibold text-[#5A6B5C] hover:text-[#172318] cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] disabled:opacity-60 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{saving ? t.loading : editingStaff ? t.save : t.create}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Replace / Transfer Primary Admin Modal */}
      {transferOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E6DF] rounded-2xl max-w-lg w-full p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E2E6DF] pb-4">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-[#315C32]" />
                <h3 className="font-display text-lg font-bold text-[#172318]">
                  {lang === 'vi' ? 'Thay thế Quản trị viên chính' : 'Replace Primary Administrator'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTransferOpen(false)}
                className="text-xs font-semibold text-[#5A6B5C] hover:text-[#172318] cursor-pointer"
              >
                {t.close}
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleTransferPrimaryAdmin} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
                {lang === 'vi'
                  ? 'Sau khi chuyển giao, tài khoản Google mới sẽ nắm toàn quyền Quản trị viên chính khi đăng nhập lần tiếp theo.'
                  : 'After transfer, the new Google email will immediately become Primary Administrator on its next sign-in.'}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172318] mb-1">
                  {lang === 'vi' ? 'Email Google Quản trị viên chính mới' : 'New Primary Admin Google Email'} *
                </label>
                <input
                  type="email"
                  required
                  maxLength={FIELD_LIMITS.email}
                  value={newPrimaryEmail}
                  onChange={(e) => setNewPrimaryEmail(e.target.value)}
                  placeholder="director.new@gmail.com"
                  className="w-full px-3 py-2 text-sm border border-[#E2E6DF] rounded-lg focus:outline-none focus:border-[#315C32]"
                />
              </div>

              <label className="flex items-start gap-2.5 p-3.5 rounded-lg border border-red-200 bg-red-50/40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={revokeOldPrimary}
                  onChange={(e) => setRevokeOldPrimary(e.target.checked)}
                  className="mt-0.5 accent-red-700"
                />
                <div className="text-xs">
                  <div className="font-semibold text-red-900">
                    {lang === 'vi'
                      ? 'Thu hồi toàn bộ quyền truy cập của tài khoản cũ ngay lập tức'
                      : 'Revoke old Primary Admin account access immediately'}
                  </div>
                  <div className="text-red-800/80 mt-0.5">
                    {lang === 'vi'
                      ? 'Nếu không chọn, tài khoản hiện tại sẽ chuyển thành Quản trị viên phụ.'
                      : 'If unchecked, your current account remains a standard Administrator.'}
                  </div>
                </div>
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setTransferOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E2E6DF] text-xs font-semibold text-[#5A6B5C] cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={transferring}
                  className="px-4 py-2 rounded-lg bg-[#315C32] text-white text-xs font-semibold hover:bg-[#244625] disabled:opacity-60 cursor-pointer"
                >
                  {transferring
                    ? t.loading
                    : lang === 'vi'
                    ? 'Xác nhận chuyển giao'
                    : 'Confirm Transfer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
