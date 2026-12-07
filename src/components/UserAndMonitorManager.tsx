import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Edit3,
  FileDown,
  LockOpen,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  UserX,
  X
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { UserAccount, UserRole } from '../types/index';
import {
  downloadTemplateExcel,
  exportGenericExcel,
  exportKartuUjianPdf,
  importExcelRows
} from '../utils/exportUtils';
import { ConfirmModal } from './ConfirmModal';
import { StudentAvatar } from './StudentAvatar';

interface UserAndMonitorManagerProps {
  initialTab?: 'users' | 'monitor';
}

export const UserAndMonitorManager: React.FC<UserAndMonitorManagerProps> = ({
  initialTab = 'users'
}) => {
  const {
    currentUser,
    config,
    users,
    exams,
    responses,
    getStudentPhoto,
    getAllClasses,
    getTeacherAssignments,
    saveUser,
    deleteUser,
    toggleUserStatus,
    importUsers,
    unlockResponse,
    resetResponse,
    bulkUnlockResponses,
    bulkResetResponses,
    notify
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<'users' | 'monitor'>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRole, setFilterRole] = useState<string>('Semua');
  const [filterClass, setFilterClass] = useState<string>('Semua');

  // Monitor state
  const [selectedExamId, setSelectedExamId] = useState<string>(exams[0]?.id || 'Semua');
  const [monitorStatusCard, setMonitorStatusCard] = useState<string>('Semua');
  const [selectedMonitorIds, setSelectedMonitorIds] = useState<string[]>([]);

  // Modal state
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userForm, setUserForm] = useState<UserAccount>({
    id: '',
    username: '',
    password: '123',
    role: 'Siswa',
    class: 'Kelas 4',
    isActive: true,
    photoUrl: '',
    nisn: ''
  });
  const [deleteUserTarget, setDeleteUserTarget] = useState<UserAccount | null>(null);
  const [bulkConfirm, setBulkConfirm] = useState<'unlock' | 'reset' | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const allClasses = getAllClasses();
  const teacherScope = getTeacherAssignments(currentUser);

  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      if (teacherScope) {
        if (u.role !== 'Siswa') return false;
        if (!teacherScope.classes.includes(u.class)) return false;
      }
      if (filterRole !== 'Semua' && u.role !== filterRole) return false;
      if (filterClass !== 'Semua' && u.class !== filterClass) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (
          !u.username.toLowerCase().includes(q) &&
          !u.id.toLowerCase().includes(q) &&
          !(u.nisn || '').toLowerCase().includes(q) &&
          !u.class.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [users, filterRole, filterClass, searchQuery, teacherScope]);

  // Monitor records
  const monitorRows = useMemo(() => {
    const targetExams =
      selectedExamId === 'Semua'
        ? exams
        : exams.filter(e => e.id === selectedExamId);

    const siswaList = users.filter(u => {
      if (u.role !== 'Siswa') return false;
      if (teacherScope && !teacherScope.classes.includes(u.class)) return false;
      if (filterClass !== 'Semua' && u.class !== filterClass) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (
          !u.username.toLowerCase().includes(q) &&
          !u.id.toLowerCase().includes(q) &&
          !u.class.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });

    const rows: Array<{
      key: string;
      student: UserAccount;
      examId: string;
      subject: string;
      photoUrl: string;
      statusCategory: 'Belum Login' | 'Sudah Login' | 'Mengerjakan' | 'Selesai' | 'Curang';
      responseId?: string;
      score?: number;
      violationCount: number;
      submitTime?: string;
    }> = [];

    targetExams.forEach(ex => {
      const exClasses = ex.class.split(',').map(c => c.trim().toLowerCase());
      siswaList.forEach(stu => {
        if (!exClasses.includes(stu.class.trim().toLowerCase())) return;
        const resp = responses.find(r => r.studentId === stu.id && r.examId === ex.id);
        let statusCategory: 'Belum Login' | 'Sudah Login' | 'Mengerjakan' | 'Selesai' | 'Curang' =
          'Belum Login';
        if (resp) {
          if (resp.status === 'Curang') statusCategory = 'Curang';
          else if (resp.status === 'Completed') statusCategory = 'Selesai';
          else statusCategory = 'Mengerjakan';
        } else if (stu.hasLoggedIn) {
          statusCategory = 'Sudah Login';
        }

        rows.push({
          key: `${ex.id}-${stu.id}`,
          student: stu,
          examId: ex.id,
          subject: ex.subject,
          photoUrl: getStudentPhoto(stu.id, stu.nisn, stu.username),
          statusCategory,
          responseId: resp?.responseId,
          score: resp?.score,
          violationCount: resp?.violationCount || 0,
          submitTime: resp?.submitTime
        });
      });
    });

    return rows;
  }, [exams, users, responses, selectedExamId, filterClass, searchQuery, teacherScope, getStudentPhoto]);

  const monitorStats = useMemo(() => {
    return {
      total: monitorRows.length,
      belumLogin: monitorRows.filter(r => r.statusCategory === 'Belum Login').length,
      sudahLogin: monitorRows.filter(r => r.statusCategory === 'Sudah Login').length,
      mengerjakan: monitorRows.filter(r => r.statusCategory === 'Mengerjakan').length,
      selesai: monitorRows.filter(r => r.statusCategory === 'Selesai').length,
      curang: monitorRows.filter(r => r.statusCategory === 'Curang').length
    };
  }, [monitorRows]);

  const visibleMonitorRows = useMemo(() => {
    if (monitorStatusCard === 'Semua') return monitorRows;
    return monitorRows.filter(r => r.statusCategory === monitorStatusCard);
  }, [monitorRows, monitorStatusCard]);

  const openAddUser = () => {
    setUserForm({
      id: `SIS-${String(users.length + 1).padStart(3, '0')}`,
      username: '',
      password: '123',
      role: 'Siswa',
      class: filterClass !== 'Semua' ? filterClass : allClasses[0] || 'Kelas 4',
      isActive: true,
      photoUrl: '',
      nisn: ''
    });
    setUserModalOpen(true);
  };

  const openEditUser = (u: UserAccount) => {
    setUserForm({ ...u });
    setUserModalOpen(true);
  };

  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userForm.id.trim() || !userForm.username.trim()) return;
    saveUser(userForm);
    setUserModalOpen(false);
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const cols = ['UserID', 'Nama', 'Password', 'Role', 'Kelas', 'NISN', 'PhotoUrl', 'Status'];
      const raw = await importExcelRows(file, cols);
      const parsed: UserAccount[] = raw
        .filter(r => r.UserID && r.Nama)
        .map(r => ({
          id: r.UserID,
          username: r.Nama,
          password: r.Password || '123',
          role: (['Admin', 'Guru', 'Siswa'].includes(r.Role) ? r.Role : 'Siswa') as UserRole,
          class: r.Kelas || 'Kelas 4',
          nisn: r.NISN || '',
          photoUrl: r.PhotoUrl || '',
          isActive: r.Status.toLowerCase() !== 'non-aktif'
        }));
      importUsers(parsed);
    } catch {
      notify('Gagal membaca file Excel pengguna.', 'error');
    }
    e.target.value = '';
  };

  const handleExportUsers = () => {
    const cols = ['UserID', 'Nama', 'NISN', 'Role', 'Kelas', 'PhotoUrl', 'Status'];
    const rows = filteredUsers.map(u => ({
      UserID: u.id,
      Nama: u.username,
      NISN: u.nisn || '-',
      Role: u.role,
      Kelas: u.class,
      PhotoUrl: getStudentPhoto(u.id, u.nisn, u.username) || '',
      Status: u.isActive ? 'Aktif' : 'Non-Aktif'
    }));
    exportGenericExcel(`Data_Pengguna_${filterClass}.xlsx`, 'Data Pengguna', cols, rows);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {activeTab === 'users' ? 'Manajemen Data Pengguna' : 'Monitor Sesi Ujian Live'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {activeTab === 'users'
              ? 'Kelola akun Admin, Guru, dan Peserta Didik lengkap dengan foto siswa dan cetak kartu.'
              : 'Pantau status login, progres pengerjaan, foto peserta, dan kendali unlock/reset.'}
          </p>
        </div>

        <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'users'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Data Pengguna ({filteredUsers.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('monitor')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'monitor'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Monitor Ujian ({monitorRows.length})
          </button>
        </div>
      </div>

      {activeTab === 'users' ? (
        <>
          {/* Action & Filter Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative min-w-[210px] flex-1 max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Cari nama, ID, atau NISN..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              {currentUser?.role === 'Admin' && (
                <select
                  value={filterRole}
                  onChange={e => setFilterRole(e.target.value)}
                  className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50"
                >
                  <option value="Semua">Semua Role</option>
                  <option value="Siswa">Siswa</option>
                  <option value="Guru">Guru</option>
                  <option value="Admin">Admin</option>
                </select>
              )}
              <select
                value={filterClass}
                onChange={e => setFilterClass(e.target.value)}
                className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50"
              >
                <option value="Semua">Semua Kelas</option>
                {allClasses.map(c => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => exportKartuUjianPdf(users, config, filterClass)}
                className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5 text-rose-600" />
                Kartu PDF
              </button>
              <button
                type="button"
                onClick={handleExportUsers}
                className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" />
                Export Excel
              </button>
              {currentUser?.role === 'Admin' && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTemplateExcel('Pengguna', [
                        'UserID',
                        'Nama',
                        'Password',
                        'Role',
                        'Kelas',
                        'NISN',
                        'PhotoUrl',
                        'Status'
                      ])
                    }
                    className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                  >
                    Template
                  </button>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-blue-600" />
                    Import Excel
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={handleImportExcel}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={openAddUser}
                    className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-blue-700 hover:bg-blue-800 text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Tambah User
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Users Table with Student Photo */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Foto & Nama Pengguna</th>
                    <th className="py-3 px-4 font-semibold">ID / NISN</th>
                    <th className="py-3 px-4 font-semibold">Role</th>
                    <th className="py-3 px-4 font-semibold">Kelas / Penugasan</th>
                    <th className="py-3 px-4 font-semibold">Password</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    {currentUser?.role === 'Admin' && (
                      <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map(u => {
                    const photo =
                      u.role === 'Siswa'
                        ? getStudentPhoto(u.id, u.nisn, u.username)
                        : u.photoUrl || '';
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <StudentAvatar name={u.username} photoUrl={photo} size="md" />
                            <div>
                              <p className="font-bold text-slate-900">{u.username}</p>
                              <p className="text-[11px] text-slate-500">
                                {photo ? 'Foto terhubung' : 'Avatar inisial'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-700">
                          <div className="font-semibold text-slate-900">{u.id}</div>
                          {u.nisn && <div className="text-[11px] text-slate-500">NISN: {u.nisn}</div>}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-700">{u.role}</td>
                        <td className="py-3 px-4 text-slate-700 max-w-xs truncate" title={u.class}>
                          {u.class}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-500">{u.password}</td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            disabled={currentUser?.role !== 'Admin'}
                            onClick={() => toggleUserStatus(u.id)}
                            className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                              u.isActive ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {u.isActive ? (
                              <UserCheck className="w-3.5 h-3.5" />
                            ) : (
                              <UserX className="w-3.5 h-3.5" />
                            )}
                            {u.isActive ? 'Aktif' : 'Non-Aktif'}
                          </button>
                        </td>
                        {currentUser?.role === 'Admin' && (
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditUser(u)}
                                className="p-1.5 rounded-lg text-slate-600 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteUserTarget(u)}
                                className="p-1.5 rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Monitor Clickable Recap Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { key: 'Semua', label: 'Semua Peserta', count: monitorStats.total, tone: 'slate' },
              { key: 'Belum Login', label: 'Belum Login', count: monitorStats.belumLogin, tone: 'slate' },
              { key: 'Sudah Login', label: 'Sudah Login', count: monitorStats.sudahLogin, tone: 'blue' },
              { key: 'Mengerjakan', label: 'Mengerjakan', count: monitorStats.mengerjakan, tone: 'amber' },
              { key: 'Selesai', label: 'Selesai', count: monitorStats.selesai, tone: 'emerald' },
              { key: 'Curang', label: 'Pelanggaran', count: monitorStats.curang, tone: 'rose' }
            ].map(card => {
              const isSelected = monitorStatusCard === card.key;
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => setMonitorStatusCard(card.key)}
                  className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-blue-950 text-white border-blue-950 shadow-sm'
                      : 'bg-white text-slate-900 border-slate-200 hover:border-blue-300'
                  }`}
                >
                  <p className={`text-[11px] font-semibold ${isSelected ? 'text-blue-200' : 'text-slate-500'}`}>
                    {card.label}
                  </p>
                  <p className="mt-1.5 text-2xl font-extrabold font-mono tabular-nums">{card.count}</p>
                </button>
              );
            })}
          </div>

          {/* Monitor Filters & Bulk Actions */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Cari nama atau ID siswa..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <select
                value={selectedExamId}
                onChange={e => setSelectedExamId(e.target.value)}
                className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50"
              >
                <option value="Semua">Semua Mata Pelajaran</option>
                {exams.map(ex => (
                  <option key={ex.id} value={ex.id}>
                    {ex.subject} ({ex.class})
                  </option>
                ))}
              </select>
              <select
                value={filterClass}
                onChange={e => setFilterClass(e.target.value)}
                className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50"
              >
                <option value="Semua">Semua Kelas</option>
                {allClasses.map(c => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {selectedMonitorIds.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBulkConfirm('unlock')}
                  className="px-3 py-2 text-xs font-semibold rounded-xl bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 flex items-center gap-1.5 cursor-pointer"
                >
                  <LockOpen className="w-3.5 h-3.5" />
                  Unlock ({selectedMonitorIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => setBulkConfirm('reset')}
                  className="px-3 py-2 text-xs font-semibold rounded-xl bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset ({selectedMonitorIds.length})
                </button>
              </div>
            )}
          </div>

          {/* Monitor Table with Student Photo */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 w-8">
                      <input
                        type="checkbox"
                        onChange={e => {
                          if (e.target.checked) {
                            setSelectedMonitorIds(
                              visibleMonitorRows
                                .map(r => r.responseId)
                                .filter((id): id is string => Boolean(id))
                            );
                          } else {
                            setSelectedMonitorIds([]);
                          }
                        }}
                      />
                    </th>
                    <th className="py-3 px-4 font-semibold">Foto & Peserta Ujian</th>
                    <th className="py-3 px-4 font-semibold">Kelas</th>
                    <th className="py-3 px-4 font-semibold">Mata Pelajaran</th>
                    <th className="py-3 px-4 font-semibold">Status Ujian</th>
                    <th className="py-3 px-4 font-semibold">Pelanggaran</th>
                    <th className="py-3 px-4 font-semibold">Nilai Sementara</th>
                    <th className="py-3 px-4 font-semibold text-right">Kendali</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleMonitorRows.map(row => {
                    const statusColor =
                      row.statusCategory === 'Selesai'
                        ? 'text-emerald-700 bg-emerald-50'
                        : row.statusCategory === 'Mengerjakan'
                        ? 'text-amber-700 bg-amber-50'
                        : row.statusCategory === 'Curang'
                        ? 'text-rose-700 bg-rose-50'
                        : row.statusCategory === 'Sudah Login'
                        ? 'text-blue-700 bg-blue-50'
                        : 'text-slate-600 bg-slate-100';
                    return (
                      <tr key={row.key} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4">
                          {row.responseId && (
                            <input
                              type="checkbox"
                              checked={selectedMonitorIds.includes(row.responseId)}
                              onChange={e => {
                                const id = row.responseId!;
                                setSelectedMonitorIds(prev =>
                                  e.target.checked ? [...prev, id] : prev.filter(x => x !== id)
                                );
                              }}
                            />
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <StudentAvatar name={row.student.username} photoUrl={row.photoUrl} size="md" />
                            <div>
                              <p className="font-bold text-slate-900">{row.student.username}</p>
                              <p className="text-[11px] font-mono text-slate-500">
                                {row.student.id} {row.student.nisn ? `· ${row.student.nisn}` : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-700">{row.student.class}</td>
                        <td className="py-3 px-4 font-semibold text-slate-800">{row.subject}</td>
                        <td className="py-3 px-4">
                          <span className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${statusColor}`}>
                            {row.statusCategory}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                          {row.violationCount}x
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums font-bold text-slate-900">
                          {row.score !== undefined ? row.score : '-'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {row.responseId ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => unlockResponse(row.responseId!)}
                                className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 font-semibold cursor-pointer"
                                title="Buka Kunci Sesi"
                              >
                                Unlock
                              </button>
                              <button
                                type="button"
                                onClick={() => resetResponse(row.responseId!)}
                                className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 font-semibold cursor-pointer"
                                title="Reset Pengerjaan"
                              >
                                Reset
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* User Add/Edit Modal */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900">
                {users.some(u => u.id === userForm.id) ? 'Edit Pengguna' : 'Tambah Pengguna Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveUser} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ID Pengguna</label>
                  <input
                    type="text"
                    required
                    value={userForm.id}
                    onChange={e => setUserForm({ ...userForm, id: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">NISN (Opsional)</label>
                  <input
                    type="text"
                    value={userForm.nisn || ''}
                    onChange={e => setUserForm({ ...userForm, nisn: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={userForm.username}
                  onChange={e => setUserForm({ ...userForm, username: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Role</label>
                  <select
                    value={userForm.role}
                    onChange={e => setUserForm({ ...userForm, role: e.target.value as UserRole })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="Siswa">Siswa</option>
                    <option value="Guru">Guru</option>
                    <option value="Admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {userForm.role === 'Guru' ? 'Mapel:Kelas (koma)' : 'Kelas'}
                  </label>
                  <input
                    type="text"
                    value={userForm.class}
                    onChange={e => setUserForm({ ...userForm, class: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Password</label>
                  <input
                    type="text"
                    required
                    value={userForm.password}
                    onChange={e => setUserForm({ ...userForm, password: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">URL Foto Siswa</label>
                  <input
                    type="text"
                    value={userForm.photoUrl || ''}
                    onChange={e => setUserForm({ ...userForm, photoUrl: e.target.value })}
                    placeholder="/src/assets/images/..."
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-700 text-white font-semibold hover:bg-blue-800 cursor-pointer"
                >
                  Simpan Pengguna
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteUserTarget)}
        title="Hapus Akun Pengguna"
        message={`Hapus akun "${deleteUserTarget?.username}" (${deleteUserTarget?.id}) dari sistem?`}
        confirmLabel="Hapus User"
        onConfirm={() => {
          if (deleteUserTarget) deleteUser(deleteUserTarget.id);
          setDeleteUserTarget(null);
        }}
        onCancel={() => setDeleteUserTarget(null)}
      />

      <ConfirmModal
        open={Boolean(bulkConfirm)}
        title={bulkConfirm === 'unlock' ? 'Unlock Massal Peserta' : 'Reset Massal Pengerjaan'}
        message={
          bulkConfirm === 'unlock'
            ? `Buka kunci ${selectedMonitorIds.length} sesi ujian terpilih agar siswa dapat melanjutkan ujian?`
            : `Reset ${selectedMonitorIds.length} data pengerjaan siswa terpilih? Jawaban sebelumnya akan dihapus.`
        }
        variant={bulkConfirm === 'unlock' ? 'primary' : 'danger'}
        confirmLabel={bulkConfirm === 'unlock' ? 'Ya, Unlock' : 'Ya, Reset'}
        onConfirm={() => {
          if (bulkConfirm === 'unlock') bulkUnlockResponses(selectedMonitorIds);
          else if (bulkConfirm === 'reset') bulkResetResponses(selectedMonitorIds);
          setSelectedMonitorIds([]);
          setBulkConfirm(null);
        }}
        onCancel={() => setBulkConfirm(null)}
      />
    </div>
  );
};
