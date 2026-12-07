import React, { useState, useEffect, useMemo } from 'react';
import {
  Send,
  Search,
  Copy,
  Check,
  ExternalLink,
  Users,
  Clock,
  Sparkles,
  CheckCircle2,
  CreditCard,
  GraduationCap,
  Megaphone,
  Smartphone,
  Download,
  Filter,
} from 'lucide-react';
import { useStore } from '../store';
import { Student, WhatsAppMessage } from '../types';
import { INITIAL_WA_MESSAGES, formatWaPhone, generateWaLink } from '../data/whatsappSeed';
import { db } from '../data/db';
import { exportToExcel } from '../lib/excel';
import {
  STUDENT_STATUS_OPTIONS,
  getPaketNameByClass,
  getStatusDisplayInfo,
  normalizeClassName,
  normalizeStudentStatus,
  sortClasses,
} from '../lib/utils';
import Swal from 'sweetalert2';

type PaketFilter = 'Semua' | 'Paket A' | 'Paket B' | 'Paket C';

function getStudentPhone(s: Student): string {
  return String(
    s.parentPhone ||
      s.tlpAyah ||
      s.tlpIbu ||
      s.tlpWali ||
      s.telepon ||
      (s as any).teleponOrtu ||
      (s as any).noHp ||
      (s as any).noWa ||
      (s as any).NoHP ||
      ''
  ).trim();
}

function getStudentParentName(s: Student): string {
  return String(
    s.parentName ||
      s.namaAyah ||
      s.namaIbu ||
      s.namaWali ||
      (s as any).NamaAyah ||
      (s as any).NamaIbu ||
      `Orang Tua dari ${s.name || s.nama || 'Siswa'}`
  ).trim();
}

function getStudentPaket(s: Student): 'Paket A' | 'Paket B' | 'Paket C' | 'Lainnya' {
  const rawKelas = s.class || s.kelas || (s as any).KelasSaatini || '';
  const paketFromClass = getPaketNameByClass(rawKelas);
  if (paketFromClass.includes('PAKET A')) return 'Paket A';
  if (paketFromClass.includes('PAKET B')) return 'Paket B';
  if (paketFromClass.includes('PAKET C')) return 'Paket C';

  const rawJenjang = String((s as any).jenjang || (s as any).paket || (s as any).Jenjang || '').toUpperCase();
  if (rawJenjang.includes('PAKET A') || rawJenjang === 'SD') return 'Paket A';
  if (rawJenjang.includes('PAKET B') || rawJenjang === 'SMP') return 'Paket B';
  if (rawJenjang.includes('PAKET C') || rawJenjang === 'SMA') return 'Paket C';
  return 'Lainnya';
}

function resolveBroadcastMessage(template: string, s: Student, schoolName: string): string {
  const namaSiswa = s.name || s.nama || 'Siswa';
  const kelas = normalizeClassName(s.class || s.kelas) || '-';
  const paket = getStudentPaket(s);
  const status = normalizeStudentStatus(s.status);
  return template
    .replace(/\{NAMA_SISWA\}/gi, namaSiswa)
    .replace(/\{KELAS\}/gi, kelas)
    .replace(/\{PAKET\}/gi, paket)
    .replace(/\{STATUS\}/gi, status)
    .replace(/\{SEKOLAH\}/gi, schoolName);
}

export default function WhatsAppPage() {
  const { students, settings } = useStore();
  const [activeSubTab, setActiveSubTab] = useState<'generator' | 'broadcast' | 'riwayat'>('generator');

  const [messages, setMessages] = useState<WhatsAppMessage[]>(() => {
    const saved = db.get<WhatsAppMessage>('wa_messages');
    return saved && saved.length > 0 ? saved : INITIAL_WA_MESSAGES;
  });

  useEffect(() => {
    db.set('wa_messages', messages, { skipPush: true });
  }, [messages]);

  // Shared / Independent Audience Filters: Status, Paket, Kelas, Search
  const [genStatusFilter, setGenStatusFilter] = useState<string>('Aktif');
  const [genPaketFilter, setGenPaketFilter] = useState<PaketFilter>('Semua');
  const [genClassFilter, setGenClassFilter] = useState<string>('Semua');

  const [broadcastStatus, setBroadcastStatus] = useState<string>('Aktif');
  const [broadcastPaket, setBroadcastPaket] = useState<PaketFilter>('Semua');
  const [broadcastClass, setBroadcastClass] = useState<string>('Semua');
  const [broadcastSearch, setBroadcastSearch] = useState<string>('');
  const [broadcastTemplate, setBroadcastTemplate] = useState<string>(
    'Yth. Orang Tua/Wali dari *{NAMA_SISWA}* ({PAKET} • Kelas {KELAS}), kami informasikan pengumuman kegiatan pembelajaran dari {SEKOLAH}. Terima kasih.'
  );
  const [copiedNumbers, setCopiedNumbers] = useState<boolean>(false);

  // Generator State
  const [selectedKategori, setSelectedKategori] = useState<'Presensi' | 'Tagihan' | 'Pengumuman' | 'Akademik'>('Presensi');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [targetPhone, setTargetPhone] = useState<string>('');
  const [targetName, setTargetName] = useState<string>('');
  const [customMessage, setCustomMessage] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  const [customVars, setCustomVars] = useState({
    waktu: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    tanggal: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
    statusAbsen: 'Hadir',
    bulan: new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
    nominal: '',
    namaBiaya: '',
    waliKelas: 'Wali Kelas',
    hariTanggal: '',
    jam: '',
    tempat: '',
  });

  const schoolName = settings.namaSekolah || settings.schoolName || 'Rombel KTCT Tambora';

  // Status counts for quick badges
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { Semua: students.length };
    STUDENT_STATUS_OPTIONS.forEach((opt) => {
      counts[opt.value] = 0;
    });
    students.forEach((s) => {
      const norm = normalizeStudentStatus(s.status);
      counts[norm] = (counts[norm] || 0) + 1;
    });
    return counts;
  }, [students]);

  // Class list narrowed by Paket filter when applicable
  const getClassesForPaket = (paket: PaketFilter): string[] => {
    const rawSet = new Set<string>();
    students.forEach((s) => {
      if (paket !== 'Semua' && getStudentPaket(s) !== paket) return;
      const cls = normalizeClassName(s.class || s.kelas);
      if (cls) rawSet.add(cls);
    });
    return sortClasses(Array.from(rawSet));
  };

  const generatorClassList = useMemo(() => getClassesForPaket(genPaketFilter), [students, genPaketFilter]);
  const broadcastClassList = useMemo(() => getClassesForPaket(broadcastPaket), [students, broadcastPaket]);

  // Reset class filter if selected class doesn't belong to newly chosen Paket
  useEffect(() => {
    if (genClassFilter !== 'Semua' && !generatorClassList.includes(genClassFilter)) {
      setGenClassFilter('Semua');
    }
  }, [genPaketFilter, generatorClassList, genClassFilter]);

  useEffect(() => {
    if (broadcastClass !== 'Semua' && !broadcastClassList.includes(broadcastClass)) {
      setBroadcastClass('Semua');
    }
  }, [broadcastPaket, broadcastClassList, broadcastClass]);

  const generatorStudents = useMemo(() => {
    return students.filter((s) => {
      const normStatus = normalizeStudentStatus(s.status);
      const sPaket = getStudentPaket(s);
      const sClass = normalizeClassName(s.class || s.kelas);
      if (genStatusFilter !== 'Semua' && normStatus !== genStatusFilter) return false;
      if (genPaketFilter !== 'Semua' && sPaket !== genPaketFilter) return false;
      if (genClassFilter !== 'Semua' && sClass !== genClassFilter) return false;
      return true;
    });
  }, [students, genStatusFilter, genPaketFilter, genClassFilter]);

  const broadcastStudents = useMemo(() => {
    const q = broadcastSearch.toLowerCase().trim();
    return students.filter((s) => {
      const normStatus = normalizeStudentStatus(s.status);
      const sPaket = getStudentPaket(s);
      const sClass = normalizeClassName(s.class || s.kelas);
      if (broadcastStatus !== 'Semua' && normStatus !== broadcastStatus) return false;
      if (broadcastPaket !== 'Semua' && sPaket !== broadcastPaket) return false;
      if (broadcastClass !== 'Semua' && sClass !== broadcastClass) return false;
      if (!q) return true;
      const nameStr = String(s.name || s.nama || '').toLowerCase();
      const nisStr = String(s.nis || s.nisn || s.nopdkt || '').toLowerCase();
      const parentStr = getStudentParentName(s).toLowerCase();
      return nameStr.includes(q) || nisStr.includes(q) || parentStr.includes(q);
    });
  }, [students, broadcastStatus, broadcastPaket, broadcastClass, broadcastSearch]);

  // Auto-populate when student is selected
  useEffect(() => {
    if (!selectedStudentId) return;
    const s = students.find((item) => item.id === selectedStudentId);
    if (!s) return;

    setTargetName(getStudentParentName(s));
    setTargetPhone(getStudentPhone(s));

    const attendances = db.get<any>('absensi') || db.get<any>('presensi') || [];
    const todayStr = new Date().toISOString().split('T')[0];
    const studentAtt = attendances.find(
      (a: any) => (a.studentId === s.id || (s.nis && a.nis === s.nis)) && a.date === todayStr
    );

    const financeBills = db.get<any>('tagihan') || db.get<any>('finance_bills') || [];
    const unpaid = financeBills.find(
      (b: any) => (b.studentId === s.id || (s.nis && b.nis === s.nis)) && b.status !== 'LUNAS'
    );

    const nextVars = {
      ...customVars,
      statusAbsen: studentAtt?.status || customVars.statusAbsen,
      waktu: studentAtt?.time || customVars.waktu,
      nominal: unpaid ? Number(unpaid.nominal || unpaid.amount || 0).toLocaleString('id-ID') : customVars.nominal,
      namaBiaya: unpaid ? unpaid.title || unpaid.posName || unpaid.NamaBiaya || '' : customVars.namaBiaya,
    };
    setCustomVars(nextVars);
    generateTemplateMessage(s, nextVars);
  }, [selectedStudentId]);

  const generateTemplateMessage = (studentObj?: Student, varsOverride?: typeof customVars) => {
    const s = studentObj || students.find((item) => item.id === selectedStudentId) || generatorStudents[0];
    const vars = varsOverride || customVars;
    const namaSiswa = s?.name || s?.nama || '[Nama Siswa]';
    const kelas = normalizeClassName(s?.class || s?.kelas) || '[Kelas]';

    let msg = '';
    if (selectedKategori === 'Presensi') {
      if (vars.statusAbsen === 'Hadir') {
        msg = `Bapak/Ibu Orang Tua dari *${namaSiswa}* (Kelas ${kelas}), kami informasikan bahwa ananda telah hadir dan melakukan presensi masuk di sekolah pada *${vars.waktu}* WIB dalam keadaan sehat. Terima kasih atas perhatiannya.\n\n- ${schoolName}`;
      } else {
        msg = `Yth. Orang Tua/Wali dari *${namaSiswa}* (Kelas ${kelas}), ananda tercatat *belum hadir / ${vars.statusAbsen}* pada KBM hari ini tanggal ${vars.tanggal}. Mohon konfirmasi mengenai kondisi ananda ke Wali Kelas atau membalas pesan ini.\n\n- ${schoolName}`;
      }
    } else if (selectedKategori === 'Tagihan') {
      msg = `Yth. Bapak/Ibu Wali dari *${namaSiswa}* (Kelas ${kelas}), kami sampaikan rincian tagihan pendidikan bulan *${vars.bulan}* sebesar *Rp ${vars.nominal}* untuk pos *${vars.namaBiaya}*. Pembayaran dapat dilakukan melalui loket tata usaha sekolah. Terima kasih.\n\n- Bendahara ${schoolName}`;
    } else if (selectedKategori === 'Pengumuman') {
      msg = `Yth. Bapak/Ibu Orang Tua Murid ${schoolName}, kami mengundang kehadiran Bapak/Ibu pada agenda sekolah yang diselenggarakan pada *${vars.hariTanggal || '[Hari/Tanggal]'}* pukul *${vars.jam || '[Jam]'}* bertempat di *${vars.tempat || '[Tempat]'}*. Kehadiran Bapak/Ibu sangat berharga bagi kemajuan siswa.\n\n- ${schoolName}`;
    } else {
      msg = `Pemberitahuan Akademik: Pelaksanaan Asesmen Sumatif / Ujian CBT ananda *${namaSiswa}* (Kelas ${kelas}) akan dimulai tanggal *${vars.tanggal}*. Mohon bimbingan belajar di rumah. Kartu tes dapat diakses via Portal Siswa.\n\n- ${schoolName}`;
    }

    setCustomMessage(msg);
  };

  useEffect(() => {
    generateTemplateMessage();
  }, [selectedKategori, customVars]);

  const handleCopyText = () => {
    navigator.clipboard.writeText(customMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const recordOutgoingWa = (kategori: string, penerimaNama: string, nomorHp: string, isiPesan: string) => {
    const newMsg: WhatsAppMessage = {
      id: `WA-${Date.now().toString().slice(-6)}`,
      kategori: kategori as any,
      penerimaNama: penerimaNama || 'Penerima',
      penerimaRole: 'Orang Tua',
      nomorHp: formatWaPhone(nomorHp),
      isiPesan,
      status: 'Terkirim',
      waktuKirim: new Date().toLocaleString('id-ID'),
      pengirim: 'Admin Sekolah',
    };
    const nextMessages = [newMsg, ...messages];
    setMessages(nextMessages);
    db.set('wa_messages', nextMessages);
  };

  const singleWaLink = targetPhone ? generateWaLink(targetPhone, customMessage) : '#';

  const handleCopyFilteredNumbers = () => {
    const validNums = Array.from(
      new Set(
        broadcastStudents
          .map((s) => formatWaPhone(getStudentPhone(s)))
          .filter((num) => num.length >= 9)
      )
    );
    if (validNums.length === 0) {
      Swal.fire({
        icon: 'info',
        title: 'Tidak Ada Nomor WA',
        text: 'Belum ada nomor WhatsApp valid pada filter yang dipilih.',
      });
      return;
    }
    navigator.clipboard.writeText(validNums.join(', '));
    setCopiedNumbers(true);
    setTimeout(() => setCopiedNumbers(false), 2500);
  };

  const handleExportBroadcastContacts = () => {
    const rows = broadcastStudents.map((s, idx) => ({
      No: idx + 1,
      NamaSiswa: s.name || s.nama || '-',
      Status: normalizeStudentStatus(s.status),
      Paket: getStudentPaket(s),
      Kelas: normalizeClassName(s.class || s.kelas) || '-',
      NamaOrtu: getStudentParentName(s),
      NomorWA: formatWaPhone(getStudentPhone(s)) || 'Belum diisi',
    }));
    exportToExcel(rows, `Kontak_WA_${broadcastPaket}_${broadcastClass}_${new Date().toISOString().slice(0, 10)}.xlsx`, 'KONTAK_WA');
  };

  const handleExportWaLog = () => {
    const rows = messages.map((m, idx) => ({
      No: idx + 1,
      'ID Pesan': m.id,
      Kategori: m.kategori,
      'Nama Penerima': m.penerimaNama,
      Role: m.penerimaRole,
      'Nomor WhatsApp': m.nomorHp,
      'Isi Notifikasi': m.isiPesan,
      Status: m.status,
      'Waktu Kirim': m.waktuKirim,
      Pengirim: m.pengirim,
    }));
    exportToExcel(rows, `Log_WhatsApp_Gateway_${new Date().toISOString().slice(0, 10)}.xlsx`, 'LOG_WHATSAPP');
  };

  return (
    <div className="p-3 sm:p-6 lg:p-8 space-y-5 max-w-7xl mx-auto">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-700 to-green-800 rounded-3xl p-5 sm:p-7 text-white shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-white/20 rounded-2xl backdrop-blur-xs">
              <Smartphone size={22} className="text-white" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider px-3 py-1 bg-white/10 rounded-full border border-white/20">
              Pusat Komunikasi & Notifikasi
            </span>
          </div>
          <h1 className="text-xl sm:text-3xl font-black tracking-tight">WhatsApp Notification Center</h1>
          <p className="text-emerald-100 text-xs sm:text-sm">
            Filter sasaran notifikasi berdasarkan Status Siswa, Paket (A/B/C), Kelas, atau Semua siswa secara terpadu
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportWaLog}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white/15 hover:bg-white/25 text-white font-bold rounded-2xl text-xs backdrop-blur-xs border border-white/20 transition cursor-pointer"
          >
            <Download size={14} />
            <span>Ekspor Log Pesan (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Navigation Subtabs */}
      <div className="flex flex-wrap bg-slate-200/70 p-1.5 rounded-2xl gap-1 max-w-3xl">
        <button
          onClick={() => setActiveSubTab('generator')}
          className={`flex-1 min-w-[140px] py-2 px-3 text-xs font-black rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer ${
            activeSubTab === 'generator' ? 'bg-white text-emerald-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Send size={14} />
          <span>Notifikasi Satuan</span>
        </button>
        <button
          onClick={() => setActiveSubTab('broadcast')}
          className={`flex-1 min-w-[160px] py-2 px-3 text-xs font-black rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer ${
            activeSubTab === 'broadcast' ? 'bg-white text-emerald-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users size={14} />
          <span>Filter Massal ({broadcastStudents.length}/{students.length})</span>
        </button>
        <button
          onClick={() => setActiveSubTab('riwayat')}
          className={`flex-1 min-w-[130px] py-2 px-3 text-xs font-black rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer ${
            activeSubTab === 'riwayat' ? 'bg-white text-emerald-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Clock size={14} />
          <span>Riwayat ({messages.length})</span>
        </button>
      </div>

      {/* SUBTAB 1: GENERATOR SATUAN */}
      {activeSubTab === 'generator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/90 shadow-xs space-y-4">
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Sparkles size={18} className="text-emerald-600" />
              <span>Pengaturan Pesan WhatsApp</span>
            </h3>

            {/* Filter Sasaran: Status, Paket, Kelas, Semua */}
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <Filter size={13} className="text-emerald-600" />
                  Filter Daftar Siswa
                </span>
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200">
                  {generatorStudents.length} Siswa Sesuai
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 block mb-1">Status Siswa</label>
                  <select
                    value={genStatusFilter}
                    onChange={(e) => setGenStatusFilter(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
                  >
                    <option value="Semua">Semua Status ({statusCounts.Semua})</option>
                    {STUDENT_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label} ({statusCounts[opt.value] || 0})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 block mb-1">Paket / Jenjang</label>
                  <select
                    value={genPaketFilter}
                    onChange={(e) => setGenPaketFilter(e.target.value as PaketFilter)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
                  >
                    <option value="Semua">Semua Paket</option>
                    <option value="Paket A">Paket A (Kelas 4–6)</option>
                    <option value="Paket B">Paket B (Kelas 7–9)</option>
                    <option value="Paket C">Paket C (Kelas 10–12)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 block mb-1">Kelas</label>
                  <select
                    value={genClassFilter}
                    onChange={(e) => setGenClassFilter(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
                  >
                    <option value="Semua">Semua Kelas</option>
                    {generatorClassList.map((c) => (
                      <option key={c} value={c}>
                        Kelas {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Kategori Selector */}
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1.5">Pilih Kategori Notifikasi:</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'Presensi', label: 'Presensi Siswa', icon: Clock },
                  { id: 'Tagihan', label: 'Iuran & Tagihan', icon: CreditCard },
                  { id: 'Akademik', label: 'Akademik & Ujian', icon: GraduationCap },
                  { id: 'Pengumuman', label: 'Pengumuman/Edaran', icon: Megaphone },
                ].map((cat) => {
                  const Icon = cat.icon;
                  const isSelected = selectedKategori === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedKategori(cat.id as any)}
                      className={`p-3 rounded-2xl border text-left transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-black shadow-xs ring-2 ring-emerald-400/30'
                          : 'bg-slate-50 hover:bg-white border-slate-200 text-slate-600 font-bold'
                      }`}
                    >
                      <Icon size={18} className={isSelected ? 'text-emerald-600' : 'text-slate-400'} />
                      <span className="text-[11px] text-center">{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Student Picker */}
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">Pilih Siswa / Penerima:</label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="">-- Pilih Siswa ({generatorStudents.length} Siswa Terfilter) --</option>
                {generatorStudents.map((s, sIdx) => {
                  const phone = getStudentPhone(s) || 'Belum diisi';
                  const stLabel = normalizeStudentStatus(s.status);
                  const pkg = getStudentPaket(s);
                  return (
                    <option key={`wa-opt-${s.id || 'row'}-${sIdx}`} value={s.id}>
                      {s.name || s.nama} • {pkg} • Kelas {normalizeClassName(s.class || s.kelas) || '-'} ({stLabel}) • WA: {phone}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Dynamic Options for Presensi */}
            {selectedKategori === 'Presensi' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
                <div>
                  <label className="text-[11px] font-bold text-slate-600">Status Kehadiran</label>
                  <select
                    value={customVars.statusAbsen}
                    onChange={(e) => setCustomVars({ ...customVars, statusAbsen: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold"
                  >
                    <option value="Hadir">Hadir Tepat Waktu</option>
                    <option value="Terlambat">Terlambat</option>
                    <option value="Sakit">Sakit (Izin Sakit)</option>
                    <option value="Izin">Izin Keperluan Keluarga</option>
                    <option value="Alpa">Alpa (Tanpa Keterangan)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600">Waktu Presensi</label>
                  <input
                    type="text"
                    value={customVars.waktu}
                    onChange={(e) => setCustomVars({ ...customVars, waktu: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono"
                    placeholder="07:15"
                  />
                </div>
              </div>
            )}

            {/* Dynamic Options for Tagihan */}
            {selectedKategori === 'Tagihan' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
                <div>
                  <label className="text-[11px] font-bold text-slate-600">Nama Pos Biaya</label>
                  <input
                    type="text"
                    value={customVars.namaBiaya}
                    onChange={(e) => setCustomVars({ ...customVars, namaBiaya: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600">Nominal Tagihan (Rp)</label>
                  <input
                    type="text"
                    value={customVars.nominal}
                    onChange={(e) => setCustomVars({ ...customVars, nominal: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
              </div>
            )}

            {/* Target Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-600">Nama Orang Tua / Wali</label>
                <input
                  type="text"
                  value={targetName}
                  onChange={(e) => setTargetName(e.target.value)}
                  placeholder="Bpk / Ibu ..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600">Nomor WhatsApp Tujuan *</label>
                <input
                  type="text"
                  value={targetPhone}
                  onChange={(e) => setTargetPhone(e.target.value)}
                  placeholder="081234567890"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-emerald-800"
                />
              </div>
            </div>

            {/* Message Body Input */}
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">Editor Redaksi Pesan:</label>
              <textarea
                rows={5}
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-sans leading-relaxed"
                placeholder="Tulis atau sesuaikan isi pesan di sini..."
              />
            </div>
          </div>

          {/* WhatsApp Simulator Preview */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="bg-[#121b22] text-white p-5 rounded-3xl border border-slate-800 shadow-xl flex flex-col justify-between flex-grow space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-700 flex items-center justify-center font-black text-sm">
                    {targetName ? targetName.charAt(0).toUpperCase() : 'W'}
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-100">{targetName || 'Orang Tua Murid'}</h4>
                    <span className="text-[10px] text-emerald-400 font-mono">{targetPhone || '+62 812-xxxx-xxxx'}</span>
                  </div>
                </div>
                <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 text-[10px] font-mono rounded">
                  Pratinjau
                </span>
              </div>

              <div className="flex-grow flex flex-col justify-end p-2 space-y-2">
                <div className="self-end max-w-[90%] bg-[#005c4b] text-emerald-50 p-3.5 rounded-2xl rounded-tr-xs shadow-md text-xs font-sans space-y-2">
                  <p className="whitespace-pre-wrap leading-relaxed">
                    {customMessage || 'Pilih siswa untuk membuat pesan notifikasi otomatis...'}
                  </p>
                  <div className="flex items-center justify-end gap-1 text-[9px] text-emerald-300 font-mono">
                    <span>{new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                    <Check size={12} className="text-sky-300" />
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-800">
                {targetPhone ? (
                  <a
                    href={singleWaLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => recordOutgoingWa(selectedKategori, targetName, targetPhone, customMessage)}
                    className="w-full py-3 px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-2xl shadow-lg shadow-emerald-500/30 transition flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                  >
                    <Send size={16} />
                    <span>Kirim Pesan via WhatsApp Sekarang</span>
                    <ExternalLink size={14} />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      Swal.fire({
                        icon: 'warning',
                        title: 'Nomor WhatsApp Kosong',
                        text: 'Pilih siswa atau masukkan nomor WhatsApp tujuan terlebih dahulu.',
                      })
                    }
                    className="w-full py-3 px-4 bg-slate-700 hover:bg-slate-600 text-slate-200 font-black text-xs rounded-2xl transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Send size={16} />
                    <span>Masukkan Nomor WhatsApp Tujuan</span>
                  </button>
                )}

                <button
                  onClick={handleCopyText}
                  className="w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-2xl transition flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                >
                  {copied ? <CheckCircle2 size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  <span>{copied ? 'Teks Berhasil Disalin!' : 'Salin Teks Pesan'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: BROADCAST PER STATUS, PAKET, KELAS, SEMUA */}
      {activeSubTab === 'broadcast' && (
        <div className="bg-white p-4 sm:p-6 rounded-3xl border border-slate-200/90 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-black text-base text-slate-900">
                Daftar Kontak WhatsApp (Per Status, Paket, Kelas, &amp; Semua)
              </h3>
              <p className="text-xs text-slate-500">
                Menampilkan <strong>{broadcastStudents.length}</strong> dari <strong>{students.length}</strong> peserta didik
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleCopyFilteredNumbers}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
              >
                {copiedNumbers ? <CheckCircle2 size={14} className="text-emerald-600" /> : <Copy size={14} />}
                <span>{copiedNumbers ? 'Nomor Disalin!' : 'Salin Nomor Terfilter'}</span>
              </button>
              <button
                onClick={handleExportBroadcastContacts}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold rounded-xl text-xs transition cursor-pointer"
              >
                <Download size={14} />
                <span>Ekspor Kontak (.xlsx)</span>
              </button>
            </div>
          </div>

          {/* Filter Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/70">
            <div>
              <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Status Siswa</label>
              <select
                value={broadcastStatus}
                onChange={(e) => setBroadcastStatus(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
              >
                <option value="Semua">Semua Status ({statusCounts.Semua})</option>
                {STUDENT_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} ({statusCounts[opt.value] || 0})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Paket / Jenjang</label>
              <select
                value={broadcastPaket}
                onChange={(e) => setBroadcastPaket(e.target.value as PaketFilter)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
              >
                <option value="Semua">Semua Paket (A, B, C)</option>
                <option value="Paket A">Paket A (Kelas 4–6)</option>
                <option value="Paket B">Paket B (Kelas 7–9)</option>
                <option value="Paket C">Paket C (Kelas 10–12)</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Kelas</label>
              <select
                value={broadcastClass}
                onChange={(e) => setBroadcastClass(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
              >
                <option value="Semua">Semua Kelas</option>
                {broadcastClassList.map((c) => (
                  <option key={c} value={c}>
                    Kelas {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Cari Siswa / Wali</label>
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Nama, NISN, atau ortu..."
                  value={broadcastSearch}
                  onChange={(e) => setBroadcastSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800"
                />
              </div>
            </div>
          </div>

          {/* Editable Broadcast Message Template */}
          <div className="p-3.5 bg-emerald-50/50 border border-emerald-200/70 rounded-2xl space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-[11px] font-black text-emerald-900">
                Redaksi Pesan Broadcast (Otomatis Personalisasi per Siswa)
              </label>
              <span className="text-[10px] text-emerald-700 font-mono">
                Tag: {'{NAMA_SISWA}'}, {'{KELAS}'}, {'{PAKET}'}, {'{STATUS}'}, {'{SEKOLAH}'}
              </span>
            </div>
            <textarea
              rows={2}
              value={broadcastTemplate}
              onChange={(e) => setBroadcastTemplate(e.target.value)}
              className="w-full p-2.5 bg-white border border-emerald-200 rounded-xl text-xs text-slate-800"
            />
          </div>

          {/* Mobile Card View + Desktop Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-extrabold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3 pl-4">No</th>
                  <th className="p-3">Siswa &amp; Rombel</th>
                  <th className="p-3">Status &amp; Paket</th>
                  <th className="p-3">Orang Tua / Wali</th>
                  <th className="p-3">Nomor WhatsApp</th>
                  <th className="p-3 pr-4 text-right">Kirim</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {broadcastStudents.map((s, idx) => {
                  const rawPhone = getStudentPhone(s);
                  const hasPhone = rawPhone.replace(/\D/g, '').length >= 8;
                  const sClass = normalizeClassName(s.class || s.kelas) || '-';
                  const sPaket = getStudentPaket(s);
                  const statusInfo = getStatusDisplayInfo(s.status);
                  const parentName = getStudentParentName(s);
                  const personalizedMsg = resolveBroadcastMessage(broadcastTemplate, s, schoolName);
                  const waLink = hasPhone ? generateWaLink(rawPhone, personalizedMsg) : '#';

                  return (
                    <tr key={`wa-row-${s.id || 'row'}-${idx}`} className="hover:bg-slate-50/80 transition">
                      <td className="p-3 pl-4 font-mono text-slate-400">{idx + 1}</td>
                      <td className="p-3">
                        <p className="font-bold text-slate-900">{s.name || s.nama}</p>
                        <span className="text-[10px] text-slate-400 font-mono">
                          NISN: {s.nisn || s.nis || '-'} • Kelas {sClass}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${statusInfo.badgeClass}`}>
                            {statusInfo.shortLabel}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700">
                            {sPaket}
                          </span>
                        </div>
                      </td>
                      <td className="p-3 font-semibold text-slate-700">{parentName}</td>
                      <td className="p-3 font-mono font-bold text-slate-800">
                        {hasPhone ? (
                          <span className="text-emerald-700">{rawPhone}</span>
                        ) : (
                          <span className="text-rose-500 italic text-[11px]">Belum diisi di biodata</span>
                        )}
                      </td>
                      <td className="p-3 pr-4 text-right">
                        {hasPhone ? (
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => recordOutgoingWa('Pengumuman', parentName, rawPhone, personalizedMsg)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-[11px] transition shadow-2xs active:scale-95"
                          >
                            <Send size={12} />
                            <span>Buka WA</span>
                          </a>
                        ) : (
                          <span className="text-[10px] text-slate-400">Tidak ada nomor</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {broadcastStudents.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400 text-xs">
                      Tidak ada siswa yang sesuai dengan kombinasi filter Status, Paket, dan Kelas ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBTAB 3: RIWAYAT PESAN */}
      {activeSubTab === 'riwayat' && (
        <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/90 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-black text-base text-slate-900">Riwayat Pengiriman Notifikasi WhatsApp</h3>
              <p className="text-xs text-slate-500">Log pesan yang telah digenerate dan dikirim melalui aplikasi</p>
            </div>
            <button
              onClick={() => {
                Swal.fire({
                  title: 'Bersihkan Riwayat Lokal?',
                  text: 'Riwayat tampilan pesan WhatsApp di browser akan dibersihkan (log di Google Spreadsheet tetap aman).',
                  icon: 'warning',
                  showCancelButton: true,
                  confirmButtonColor: '#e11d48',
                  confirmButtonText: 'Ya, Bersihkan',
                  cancelButtonText: 'Batal',
                }).then((res) => {
                  if (res.isConfirmed) {
                    setMessages([]);
                    db.set('wa_messages', [], { skipPush: true });
                  }
                });
              }}
              className="px-3 py-1.5 bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 font-bold rounded-xl text-xs transition cursor-pointer"
            >
              Hapus Semua Riwayat
            </button>
          </div>

          <div className="space-y-3">
            {messages.map((msg, mIdx) => (
              <div key={`wa-msg-${msg.id || 'row'}-${mIdx}`} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800">
                      {msg.kategori}
                    </span>
                    <span className="font-bold text-slate-900">{msg.penerimaNama}</span>
                    <span className="font-mono text-slate-400">({msg.nomorHp})</span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono">{msg.waktuKirim}</span>
                </div>
                <p className="text-xs text-slate-700 bg-white p-3 rounded-xl border border-slate-100 whitespace-pre-wrap leading-relaxed">
                  {msg.isiPesan}
                </p>
              </div>
            ))}

            {messages.length === 0 && (
              <div className="p-8 text-center text-slate-400 text-xs">
                Belum ada riwayat pesan yang dikirim.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
