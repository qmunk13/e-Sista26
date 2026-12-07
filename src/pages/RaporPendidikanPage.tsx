import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import Swal from 'sweetalert2';
import {
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Filter,
  HelpCircle,
  Layers,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { db } from '../data/db';
import { useStore } from '../store';
import { DEFAULT_APP_CONFIG, normalizeProductionGasUrl } from '../data/config';
import {
  ArkasPbdRow,
  EdsButirRow,
  FAQ_RAPOR_2026,
  GLOSARIUM_RAPOR_2026,
  INTENSITAS_EDS_OPTIONS,
  IntensitasEds,
  JenjangSatuan,
  LabelCapaianRapor,
  MonevPbdRow,
  RaporIndikator2026,
  RktPbdRow,
  SATUAN_SATU_ATAP_DEFAULT,
  SatuanPendidikanUnit,
  TahunDataRapor,
  buildDefaultArkasForUnit,
  buildDefaultEdsForUnit,
  buildDefaultIndikatorForUnit,
  buildDefaultMonevForUnit,
  buildDefaultRktForUnit,
  scoreToLabel,
} from '../data/raporPendidikan2026Data';

type WorkflowTab =
  | 'ringkasan'
  | 'refleksi'
  | 'pbd'
  | 'eds'
  | 'monev'
  | 'glosarium';

const FORMAT_IDR = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

function badgeClassForLabel(label: LabelCapaianRapor): string {
  if (label === 'Baik') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (label === 'Sedang') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-rose-50 text-rose-800 border-rose-200';
}

function serializeIndikatorRow(item: RaporIndikator2026) {
  return {
    RaporMutuID: item.raporMutuId,
    TahunData: item.tahunData,
    NPSN: item.npsn,
    SatuanPendidikan: item.satuanPendidikan,
    Jenjang: item.jenjang,
    KodeIndikator: item.kode,
    NamaIndikator: item.nama,
    SkorCapaian: item.skorCapaian,
    LabelCapaian: item.labelCapaian,
    Kategori: item.kategori,
    SkorTahunLalu: item.skorTahunLalu,
    DeltaPerubahan: item.deltaPerubahan,
    PeringkatKabKota: item.peringkatKabKota,
    PeringkatNasional: item.peringkatNasional,
    SumberData: item.sumberData,
    RekomendasiPBD: item.rekomendasiPBD,
    UpdatedAt: item.updatedAt,
  };
}

export default function RaporPendidikanPage() {
  const { settings } = useStore();
  const [tahunData, setTahunData] = useState<TahunDataRapor>('2026');
  const [selectedJenjang, setSelectedJenjang] = useState<JenjangSatuan>('PKBM');
  const [activeTab, setActiveTab] = useState<WorkflowTab>('ringkasan');

  const [indikatorOverrides, setIndikatorOverrides] = useState<Record<string, { skor: number; sumberData?: string; rekomendasi?: string }>>({});
  const [rktList, setRktList] = useState<RktPbdRow[]>([]);
  const [arkasList, setArkasList] = useState<ArkasPbdRow[]>([]);
  const [edsList, setEdsList] = useState<EdsButirRow[]>([]);
  const [monevList, setMonevList] = useState<MonevPbdRow[]>([]);

  const [selectedKodeRefleksi, setSelectedKodeRefleksi] = useState<string>('A.2');
  const [showOtherSubIndikator, setShowOtherSubIndikator] = useState(false);
  const [filterBenahiJenjang, setFilterBenahiJenjang] = useState<'Semua' | 'Dasar' | 'Menengah'>('Semua');
  const [artiCapaianDrawer, setArtiCapaianDrawer] = useState<RaporIndikator2026 | null>(null);
  const [editingIndikator, setEditingIndikator] = useState<RaporIndikator2026 | null>(null);
  const [editSkorVal, setEditSkorVal] = useState<string>('');
  const [editRekomVal, setEditRekomVal] = useState<string>('');
  const [isPosterOpen, setIsPosterOpen] = useState(false);
  const [isSyncingSheets, setIsSyncingSheets] = useState(false);

  // RKT & ARKAS modal/form state
  const [showRktModal, setShowRktModal] = useState(false);
  const [rktForm, setRktForm] = useState<Partial<RktPbdRow>>({});
  const [showArkasModal, setShowArkasModal] = useState(false);
  const [arkasForm, setArkasForm] = useState<Partial<ArkasPbdRow>>({});

  // Glosarium & FAQ filter
  const [glosariumSearch, setGlosariumSearch] = useState('');
  const [glosariumAbjad, setGlosariumAbjad] = useState<string>('ALL');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const satuanUnits: SatuanPendidikanUnit[] = useMemo(() => {
    const schoolLabel = settings?.schoolName || DEFAULT_APP_CONFIG.schoolName || 'ROMBEL TAMBORA';
    return SATUAN_SATU_ATAP_DEFAULT.map((u, idx) =>
      idx === 0 ? { ...u, namaSatuan: `${schoolLabel} (PKBM / Kesetaraan)` } : u
    );
  }, [settings?.schoolName]);

  const activeUnit = useMemo(
    () => satuanUnits.find((u) => u.jenjang === selectedJenjang) || satuanUnits[0],
    [satuanUnits, selectedJenjang]
  );

  // Load persisted data from db (Supabase-backed + IDB)
  const loadFromDb = () => {
    const savedInd = (db.get('rapor_pendidikan') || []) as any[];
    const overrideMap: Record<string, { skor: number; sumberData?: string; rekomendasi?: string }> = {};
    if (Array.isArray(savedInd)) {
      savedInd.forEach((row) => {
        const id = String(row?.RaporMutuID || '').trim();
        if (!id) return;
        const parsedSkor = Number(row?.SkorCapaian);
        if (Number.isFinite(parsedSkor) && parsedSkor > 0) {
          overrideMap[id] = {
            skor: parsedSkor,
            sumberData: row?.SumberData,
            rekomendasi: row?.RekomendasiPBD,
          };
        }
      });
    }
    setIndikatorOverrides(overrideMap);

    const savedRkt = (db.get('rapor_pbd_rkt') || []) as RktPbdRow[];
    setRktList(Array.isArray(savedRkt) ? savedRkt : []);

    const savedArkas = (db.get('rapor_pbd_arkas') || []) as ArkasPbdRow[];
    setArkasList(Array.isArray(savedArkas) ? savedArkas : []);

    const savedEds = (db.get('rapor_eds') || []) as EdsButirRow[];
    setEdsList(Array.isArray(savedEds) ? savedEds : []);

    const savedMonev = (db.get('rapor_monev') || []) as MonevPbdRow[];
    setMonevList(Array.isArray(savedMonev) ? savedMonev : []);
  };

  useEffect(() => {
    loadFromDb();
    const onDbSynced = () => loadFromDb();
    window.addEventListener('erp-db-synced', onDbSynced);
    return () => window.removeEventListener('erp-db-synced', onDbSynced);
  }, []);

  const syncTableToGasAndDb = async (
    dbKey: 'rapor_pendidikan' | 'rapor_pbd_rkt' | 'rapor_pbd_arkas' | 'rapor_eds' | 'rapor_monev',
    sheetName: string,
    rows: any[]
  ) => {
    db.set(dbKey, rows);
    const gasUrl = normalizeProductionGasUrl(settings?.scriptUrl || DEFAULT_APP_CONFIG.scriptUrl);
    if (!gasUrl || !gasUrl.startsWith('http')) return;
    try {
      await fetch('/api/gas/proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scriptUrl: gasUrl,
          action: 'SYNC_SHEET',
          sheetName,
          data: rows,
        }),
      });
    } catch {
      // Tetap aman di Supabase & local IDB bila jaringan GAS offline
    }
  };

  const indicators = useMemo(() => {
    const base = buildDefaultIndikatorForUnit(activeUnit, tahunData);
    return base.map((item) => {
      const ov = indikatorOverrides[item.raporMutuId];
      if (!ov) return item;
      const skor = Number(ov.skor);
      const delta = Number((skor - item.skorTahunLalu).toFixed(2));
      return {
        ...item,
        skorCapaian: skor,
        deltaPerubahan: delta,
        labelCapaian: scoreToLabel(skor),
        sumberData: ov.sumberData || item.sumberData,
        rekomendasiPBD: ov.rekomendasi || item.rekomendasiPBD,
      };
    });
  }, [activeUnit, tahunData, indikatorOverrides]);

  useEffect(() => {
    if (!indicators.some((i) => i.kode === selectedKodeRefleksi) && indicators.length > 0) {
      setSelectedKodeRefleksi(indicators[0].kode);
    }
  }, [indicators, selectedKodeRefleksi]);

  const activeRktRows = useMemo(() => {
    const filtered = rktList.filter(
      (r) => String(r.TahunData) === tahunData && String(r.Jenjang || 'PKBM') === activeUnit.jenjang
    );
    return filtered.length > 0 ? filtered : buildDefaultRktForUnit(activeUnit, tahunData);
  }, [rktList, tahunData, activeUnit]);

  const activeArkasRows = useMemo(() => {
    const filtered = arkasList.filter(
      (r) => String(r.TahunData) === tahunData && String(r.Jenjang || 'PKBM') === activeUnit.jenjang
    );
    return filtered.length > 0 ? filtered : buildDefaultArkasForUnit(activeUnit, tahunData);
  }, [arkasList, tahunData, activeUnit]);

  const activeEdsRows = useMemo(() => {
    const filtered = edsList.filter(
      (r) => String(r.TahunData) === tahunData && String(r.Jenjang || 'PKBM') === activeUnit.jenjang
    );
    return filtered.length > 0 ? filtered : buildDefaultEdsForUnit(activeUnit, tahunData);
  }, [edsList, tahunData, activeUnit]);

  const activeMonevRows = useMemo(() => {
    const filtered = monevList.filter(
      (r) => String(r.TahunData) === tahunData && String(r.Jenjang || 'PKBM') === activeUnit.jenjang
    );
    return filtered.length > 0 ? filtered : buildDefaultMonevForUnit(activeUnit, tahunData);
  }, [monevList, tahunData, activeUnit]);

  const selectedRefleksiIndikator =
    indicators.find((i) => i.kode === selectedKodeRefleksi) || indicators[0] || null;

  const avgSkor = useMemo(() => {
    if (indicators.length === 0) return 0;
    const sum = indicators.reduce((acc, i) => acc + i.skorCapaian, 0);
    return Number((sum / indicators.length).toFixed(1));
  }, [indicators]);

  const totalAnggaranArkas = useMemo(
    () => activeArkasRows.reduce((sum, r) => sum + Number(r.TotalAnggaran || 0), 0),
    [activeArkasRows]
  );

  const fokusEdsCount = useMemo(
    () => activeEdsRows.filter((e) => e.FokusPerencanaan === 'Ya').length,
    [activeEdsRows]
  );

  const handleManualSyncAll = async () => {
    setIsSyncingSheets(true);
    try {
      const existingInd = ((db.get('rapor_pendidikan') || []) as any[]).filter(
        (r) => !(String(r.TahunData) === tahunData && String(r.Jenjang) === activeUnit.jenjang)
      );
      const mergedInd = [...existingInd, ...indicators.map(serializeIndikatorRow)];

      await Promise.all([
        syncTableToGasAndDb('rapor_pendidikan', 'RAPOR_PENDIDIKAN', mergedInd),
        syncTableToGasAndDb('rapor_pbd_rkt', 'RAPOR_PBD_RKT', replaceScopedRows(rktList, activeRktRows, tahunData, activeUnit.jenjang)),
        syncTableToGasAndDb('rapor_pbd_arkas', 'RAPOR_PBD_ARKAS', replaceScopedRows(arkasList, activeArkasRows, tahunData, activeUnit.jenjang)),
        syncTableToGasAndDb('rapor_eds', 'RAPOR_EDS', replaceScopedRows(edsList, activeEdsRows, tahunData, activeUnit.jenjang)),
        syncTableToGasAndDb('rapor_monev', 'RAPOR_MONEV', replaceScopedRows(monevList, activeMonevRows, tahunData, activeUnit.jenjang)),
      ]);

      Swal.fire({
        icon: 'success',
        title: 'Tersinkron ke Supabase & Backup Sheets',
        text: `Data Rapor Pendidikan Tahun Data ${tahunData} (${activeUnit.labelJenjang}) telah disimpan ke database utama dan backup Spreadsheet.`,
        confirmButtonColor: '#0f766e',
      });
    } finally {
      setIsSyncingSheets(false);
    }
  };

  function replaceScopedRows<T extends { TahunData: any; Jenjang: any }>(
    allRows: T[],
    scopedNew: T[],
    t: TahunDataRapor,
    j: JenjangSatuan
  ): T[] {
    const others = allRows.filter((r) => !(String(r.TahunData) === t && String(r.Jenjang) === j));
    return [...others, ...scopedNew];
  }

  const handleSaveEditedIndikator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingIndikator) return;
    const numeric = Math.max(0, Math.min(100, Number(editSkorVal)));
    if (!Number.isFinite(numeric)) return;

    const updatedOverrides = {
      ...indikatorOverrides,
      [editingIndikator.raporMutuId]: {
        skor: Number(numeric.toFixed(2)),
        rekomendasi: editRekomVal.trim() || editingIndikator.rekomendasiPBD,
      },
    };
    setIndikatorOverrides(updatedOverrides);

    const existing = ((db.get('rapor_pendidikan') || []) as any[]).filter(
      (r) => r.RaporMutuID !== editingIndikator.raporMutuId
    );
    const updatedInd: RaporIndikator2026 = {
      ...editingIndikator,
      skorCapaian: Number(numeric.toFixed(2)),
      deltaPerubahan: Number((numeric - editingIndikator.skorTahunLalu).toFixed(2)),
      labelCapaian: scoreToLabel(numeric),
      rekomendasiPBD: editRekomVal.trim() || editingIndikator.rekomendasiPBD,
      updatedAt: new Date().toISOString(),
    };
    await syncTableToGasAndDb('rapor_pendidikan', 'RAPOR_PENDIDIKAN', [...existing, serializeIndikatorRow(updatedInd)]);
    setEditingIndikator(null);
  };

  const handleAddInspirasiToRkt = async (ind: RaporIndikator2026, insp: RaporIndikator2026['inspirasiBenahi'][number]) => {
    const nowIso = new Date().toISOString();
    const newRow: RktPbdRow = {
      RktID: `RKT-${tahunData}-${activeUnit.jenjang}-${Date.now().toString().slice(-4)}`,
      TahunData: tahunData,
      NPSN: activeUnit.npsn,
      SatuanPendidikan: activeUnit.namaSatuan,
      Jenjang: activeUnit.jenjang,
      IdentifikasiMasalah: `${ind.kode} ${ind.nama} (Capaian: ${ind.labelCapaian} · ${ind.skorCapaian})`,
      AkarMasalah: ind.akarMasalahLevel1[0] ? `${ind.akarMasalahLevel1[0].kode} ${ind.akarMasalahLevel1[0].nama}` : ind.nama,
      StandarSNP: insp.standarSNP,
      KegiatanBenahi: insp.kegiatanBenahi,
      PenjelasanImplementasi: insp.penjelasanImplementasi,
      KodeKegiatan: insp.kodeKegiatanARKAS,
      MembutuhkanBiaya: insp.membutuhkanBiaya ? 'Ya' : 'Tidak',
      KegiatanTanpaAnggaran: insp.membutuhkanBiaya ? 'Integrasi jadwal KBM rutin / Kombel' : insp.penjelasanImplementasi,
      SumberInspirasi: `Inspirasi Benahi ${ind.kode} (${insp.jenjangTarget})`,
      Status: 'Direncanakan',
      CreatedAt: nowIso,
      UpdatedAt: nowIso,
    };

    const nextScoped = [...activeRktRows, newRow];
    const nextAll = replaceScopedRows(rktList, nextScoped, tahunData, activeUnit.jenjang);
    setRktList(nextAll);
    await syncTableToGasAndDb('rapor_pbd_rkt', 'RAPOR_PBD_RKT', nextAll);

    Swal.fire({
      icon: 'success',
      title: 'Ditambahkan ke Lembar Kerja RKT',
      text: `${insp.kegiatanBenahi} masuk ke daftar RKT Tahun Data ${tahunData}.`,
      timer: 2200,
      showConfirmButton: false,
    });
  };

  const handleSaveRktModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const nowIso = new Date().toISOString();
    const id = rktForm.RktID || `RKT-${tahunData}-${activeUnit.jenjang}-${Date.now().toString().slice(-4)}`;
    const row: RktPbdRow = {
      RktID: id,
      TahunData: tahunData,
      NPSN: activeUnit.npsn,
      SatuanPendidikan: activeUnit.namaSatuan,
      Jenjang: activeUnit.jenjang,
      IdentifikasiMasalah: rktForm.IdentifikasiMasalah || 'A.2 Kemampuan Numerasi',
      AkarMasalah: rktForm.AkarMasalah || 'D.1.3 Metode Pembelajaran',
      StandarSNP: rktForm.StandarSNP || 'Standar Proses',
      KegiatanBenahi: rktForm.KegiatanBenahi || 'Kegiatan Benahi PBD',
      PenjelasanImplementasi: rktForm.PenjelasanImplementasi || '-',
      KodeKegiatan: rktForm.KodeKegiatan || '03.03.11',
      MembutuhkanBiaya: rktForm.MembutuhkanBiaya === 'Tidak' ? 'Tidak' : 'Ya',
      KegiatanTanpaAnggaran: rktForm.KegiatanTanpaAnggaran || '-',
      SumberInspirasi: rktForm.SumberInspirasi || 'RKT Satuan Pendidikan',
      Status: (rktForm.Status as RktPbdRow['Status']) || 'Direncanakan',
      CreatedAt: rktForm.CreatedAt || nowIso,
      UpdatedAt: nowIso,
    };

    const exists = activeRktRows.some((r) => r.RktID === id);
    const nextScoped = exists ? activeRktRows.map((r) => (r.RktID === id ? row : r)) : [...activeRktRows, row];
    const nextAll = replaceScopedRows(rktList, nextScoped, tahunData, activeUnit.jenjang);
    setRktList(nextAll);
    await syncTableToGasAndDb('rapor_pbd_rkt', 'RAPOR_PBD_RKT', nextAll);
    setShowRktModal(false);
    setRktForm({});
  };

  const handleDeleteRkt = async (id: string) => {
    const nextScoped = activeRktRows.filter((r) => r.RktID !== id);
    const nextAll = replaceScopedRows(rktList, nextScoped, tahunData, activeUnit.jenjang);
    setRktList(nextAll);
    await syncTableToGasAndDb('rapor_pbd_rkt', 'RAPOR_PBD_RKT', nextAll);
  };

  const handleSaveArkasModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const nowIso = new Date().toISOString();
    const id = arkasForm.ArkasPbdID || `ARK-${tahunData}-${activeUnit.jenjang}-${Date.now().toString().slice(-4)}`;
    const qty = Math.max(1, Number(arkasForm.Jumlah || 1));
    const harga = Math.max(0, Number(arkasForm.HargaSatuan || 0));
    const row: ArkasPbdRow = {
      ArkasPbdID: id,
      RktID: arkasForm.RktID || (activeRktRows[0]?.RktID || ''),
      TahunData: tahunData,
      NPSN: activeUnit.npsn,
      SatuanPendidikan: activeUnit.namaSatuan,
      Jenjang: activeUnit.jenjang,
      ProgramSNP: arkasForm.ProgramSNP || 'Pengembangan Standar Proses',
      SubProgram: arkasForm.SubProgram || 'Peningkatan Mutu Pembelajaran',
      KodeKegiatan: arkasForm.KodeKegiatan || '03.03.11',
      KegiatanARKAS: arkasForm.KegiatanARKAS || 'Kegiatan RKAS PBD',
      PenjelasanImplementasi: arkasForm.PenjelasanImplementasi || '-',
      UraianKegiatan: arkasForm.UraianKegiatan || '-',
      BulanDianggarkan: arkasForm.BulanDianggarkan || 'Juli',
      Jumlah: qty,
      Satuan: arkasForm.Satuan || 'Paket',
      HargaSatuan: harga,
      TotalAnggaran: qty * harga,
      SumberDana: arkasForm.SumberDana || 'BOS / BOP Reguler',
      Status: (arkasForm.Status as ArkasPbdRow['Status']) || 'Draf RKAS',
      UpdatedAt: nowIso,
    };

    const exists = activeArkasRows.some((r) => r.ArkasPbdID === id);
    const nextScoped = exists ? activeArkasRows.map((r) => (r.ArkasPbdID === id ? row : r)) : [...activeArkasRows, row];
    const nextAll = replaceScopedRows(arkasList, nextScoped, tahunData, activeUnit.jenjang);
    setArkasList(nextAll);
    await syncTableToGasAndDb('rapor_pbd_arkas', 'RAPOR_PBD_ARKAS', nextAll);
    setShowArkasModal(false);
    setArkasForm({});
  };

  const handleDeleteArkas = async (id: string) => {
    const nextScoped = activeArkasRows.filter((r) => r.ArkasPbdID !== id);
    const nextAll = replaceScopedRows(arkasList, nextScoped, tahunData, activeUnit.jenjang);
    setArkasList(nextAll);
    await syncTableToGasAndDb('rapor_pbd_arkas', 'RAPOR_PBD_ARKAS', nextAll);
  };

  const handleUpdateEdsIntensitas = async (butirId: string, intensitas: IntensitasEds) => {
    const opt = INTENSITAS_EDS_OPTIONS.find((o) => o.label === intensitas) || INTENSITAS_EDS_OPTIONS[2];
    const nowIso = new Date().toISOString();
    const nextScoped = activeEdsRows.map((row) =>
      row.EdsID === butirId
        ? {
            ...row,
            Intensitas: opt.label,
            SkorIntensitas: opt.skor,
            LabelCapaian: opt.capaian,
            UpdatedAt: nowIso,
          }
        : row
    );
    const nextAll = replaceScopedRows(edsList, nextScoped, tahunData, activeUnit.jenjang);
    setEdsList(nextAll);
    await syncTableToGasAndDb('rapor_eds', 'RAPOR_EDS', nextAll);
  };

  const handleToggleEdsFokus = async (butirId: string) => {
    const current = activeEdsRows.find((r) => r.EdsID === butirId);
    if (!current) return;
    const willSelect = current.FokusPerencanaan !== 'Ya';
    if (willSelect && fokusEdsCount >= 6) {
      Swal.fire({
        icon: 'warning',
        title: 'Batas Maksimal 6 Fokus Perencanaan',
        text: 'Sesuai Panduan Teknis EDS Rapor Pendidikan, pilih maksimal 6 butir Fokus Perencanaan agar RKT & ARKAS tetap terarah.',
        confirmButtonColor: '#b45309',
      });
      return;
    }
    const nowIso = new Date().toISOString();
    const nextScoped = activeEdsRows.map((row) =>
      row.EdsID === butirId
        ? { ...row, FokusPerencanaan: (willSelect ? 'Ya' : 'Tidak') as 'Ya' | 'Tidak', UpdatedAt: nowIso }
        : row
    );
    const nextAll = replaceScopedRows(edsList, nextScoped, tahunData, activeUnit.jenjang);
    setEdsList(nextAll);
    await syncTableToGasAndDb('rapor_eds', 'RAPOR_EDS', nextAll);
  };

  const handleUpdateEdsCatatan = async (butirId: string, catatan: string) => {
    const nextScoped = activeEdsRows.map((row) =>
      row.EdsID === butirId ? { ...row, CatatanRefleksi: catatan, UpdatedAt: new Date().toISOString() } : row
    );
    const nextAll = replaceScopedRows(edsList, nextScoped, tahunData, activeUnit.jenjang);
    setEdsList(nextAll);
    db.set('rapor_eds', nextAll);
  };

  const handleUpdateMonevField = async (monevId: string, patch: Partial<MonevPbdRow>) => {
    const nextScoped = activeMonevRows.map((m) =>
      m.MonevID === monevId ? { ...m, ...patch, UpdatedAt: new Date().toISOString() } : m
    );
    const nextAll = replaceScopedRows(monevList, nextScoped, tahunData, activeUnit.jenjang);
    setMonevList(nextAll);
    await syncTableToGasAndDb('rapor_monev', 'RAPOR_MONEV', nextAll);
  };

  // Official 6-Sheet PBD Excel Export per Panduan 2026
  const handleExportExcelPbd6Sheet = () => {
    const wb = XLSX.utils.book_new();

    const sheet1Panduan = [
      { Bagian: 'Identitas Satuan', Keterangan: `${activeUnit.namaSatuan} (NPSN: ${activeUnit.npsn})` },
      { Bagian: 'Jenjang Satu Atap', Keterangan: activeUnit.labelJenjang },
      { Bagian: 'Tahun Data Rapor', Keterangan: `Tahun Data ${tahunData}` },
      { Bagian: 'Status Akreditasi', Keterangan: `${activeUnit.statusAkreditasi} (s.d. ${activeUnit.masaBerlakuAkreditasi})` },
      { Bagian: 'Siklus 1 — Identifikasi', Keterangan: 'Pilih indikator prioritas & indikator baru Maret 2026 (D.18, D.19, E.6) dengan capaian rendah.' },
      { Bagian: 'Siklus 2 — Refleksi', Keterangan: 'Telusuri akar masalah Level 1 dan Level 2 lalu cek Inspirasi Benahi sesuai jenjang.' },
      { Bagian: 'Siklus 3 — Benahi', Keterangan: 'Masukkan ke Lembar Kerja RKT dan petakan kode kegiatan berbiaya ke Lembar Kerja ARKAS.' },
    ];

    const sheet2Laporan = indicators.map((i) => ({
      Kode: i.kode,
      Indikator: i.nama,
      Dimensi: i.dimensi,
      Kategori: i.kategori,
      TahunData: `Tahun Data ${i.tahunData}`,
      SkorCapaian: i.skorCapaian,
      LabelCapaian: i.labelCapaian,
      SkorTahunLalu: i.skorTahunLalu,
      Delta: i.deltaPerubahan,
      PeringkatKabKota: i.peringkatKabKota,
      PeringkatNasional: i.peringkatNasional,
      ArtiCapaian: i.artiCapaian,
    }));

    const sheet21Keseluruhan = indicators.flatMap((i) =>
      i.inspirasiBenahi.map((b) => ({
        KodeIndikator: i.kode,
        IndikatorMasalah: i.nama,
        AkarMasalahUtama: i.akarMasalahLevel1.map((l) => `${l.kode} ${l.nama}`).join('; '),
        TargetJenjangBenahi: b.jenjangTarget,
        KegiatanBenahi: b.kegiatanBenahi,
        PenjelasanImplementasi: b.penjelasanImplementasi,
        StandarSNP: b.standarSNP,
        KodeKegiatanARKAS: b.kodeKegiatanARKAS,
        MembutuhkanBiaya: b.membutuhkanBiaya ? 'Ya' : 'Tidak',
      }))
    );

    const sheet22Prioritas = indicators
      .filter((i) => i.kategori === 'Prioritas')
      .flatMap((i) =>
        i.inspirasiBenahi.map((b) => ({
          PrioritasKode: i.kode,
          IndikatorPrioritas: i.nama,
          SkorCapaian: i.skorCapaian,
          Label: i.labelCapaian,
          KegiatanBenahiDisarankan: b.kegiatanBenahi,
          KodeARKAS: b.kodeKegiatanARKAS,
          NamaKegiatanARKAS: b.namaKegiatanARKAS,
        }))
      );

    const sheet3Rkt = activeRktRows.map((r, idx) => ({
      No: idx + 1,
      IdentifikasiMasalah: r.IdentifikasiMasalah,
      AkarMasalah: r.AkarMasalah,
      StandarSNP: r.StandarSNP,
      KegiatanBenahi: r.KegiatanBenahi,
      PenjelasanImplementasi: r.PenjelasanImplementasi,
      KodeKegiatan: r.KodeKegiatan,
      MembutuhkanBiaya: r.MembutuhkanBiaya,
      AlternatifTanpaAnggaran: r.KegiatanTanpaAnggaran,
      Status: r.Status,
    }));

    const sheet4Arkas = activeArkasRows.map((a, idx) => ({
      No: idx + 1,
      ProgramSNP: a.ProgramSNP,
      SubProgram: a.SubProgram,
      KodeKegiatan: a.KodeKegiatan,
      KegiatanARKAS: a.KegiatanARKAS,
      UraianKegiatan: a.UraianKegiatan,
      Bulan: a.BulanDianggarkan,
      Jumlah: a.Jumlah,
      Satuan: a.Satuan,
      HargaSatuan: a.HargaSatuan,
      TotalAnggaran: a.TotalAnggaran,
      SumberDana: a.SumberDana,
      Status: a.Status,
    }));

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet1Panduan), '1. PANDUAN PBD');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet2Laporan), '2. LAPORAN RAPOR');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet21Keseluruhan), '2.1 REKOM. KESELURUHAN');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet22Prioritas), '2.2 REKOM. PRIORITAS');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet3Rkt), '3. LEMBAR KERJA RKT');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet4Arkas), '4. LEMBAR KERJA ARKAS');

    XLSX.writeFile(wb, `PBD_Rapor_Pendidikan_${tahunData}_${activeUnit.jenjang}_${activeUnit.npsn}.xlsx`);
  };

  // Official 8-Sheet EDSP Excel Export
  const handleExportExcelEdsp8Sheet = () => {
    const wb = XLSX.utils.book_new();
    const tabel1Profil = [
      {
        NPSN: activeUnit.npsn,
        SatuanPendidikan: activeUnit.namaSatuan,
        Jenjang: activeUnit.labelJenjang,
        TahunData: tahunData,
        Akreditasi: activeUnit.statusAkreditasi,
        KotaKabupaten: activeUnit.kotaKabupaten,
      },
    ];
    const tabel2Rekap = activeEdsRows.map((e) => ({
      NomorButir: e.NomorButir,
      StandarSNP: e.StandarSNP,
      IndikatorTerkait: e.IndikatorTerkait,
      Intensitas: e.Intensitas,
      Skor: e.SkorIntensitas,
      Capaian: e.LabelCapaian,
    }));
    const tabel3Fokus = activeEdsRows
      .filter((e) => e.FokusPerencanaan === 'Ya')
      .slice(0, 6)
      .map((e, idx) => ({
        NoUrutMaks6: idx + 1,
        NomorButir: e.NomorButir,
        Pernyataan: e.Pernyataan,
        IndikatorTerkait: e.IndikatorTerkait,
        CatatanRefleksi: e.CatatanRefleksi,
      }));
    const tabel4Kuesioner = activeEdsRows.map((e) => ({
      NomorButir: e.NomorButir,
      Pernyataan: e.Pernyataan,
      PilihanIntensitas: e.Intensitas,
      Skor1Sd5: e.SkorIntensitas,
      FokusPerencanaan: e.FokusPerencanaan,
      Catatan: e.CatatanRefleksi,
    }));

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tabel1Profil), '1. IDENTITAS EDSP');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tabel2Rekap), '2. REKAP CAPAIAN EDS');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tabel3Fokus), '3. FOKUS PERENCANAAN');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tabel4Kuesioner), '4. LEMBAR ISIAN EDS');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(activeRktRows), '5. RKT TURUNAN EDS');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(activeArkasRows), '6. RKAS TURUNAN EDS');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(activeMonevRows), '7. MONEV EDSP');
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(INTENSITAS_EDS_OPTIONS.map((o) => ({ Skala: o.label, Skor: o.skor, Kategori: o.capaian, Keterangan: o.keterangan }))),
      '8. PANDUAN SKALA EDS'
    );

    XLSX.writeFile(wb, `EDSP_8_Sheet_${tahunData}_${activeUnit.jenjang}_${activeUnit.npsn}.xlsx`);
  };

  // Import CSV / XLSX Rapor Pendidikan scores directly into Year Data & Unit
  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, any>>(firstSheet);
      let matched = 0;
      const nextOverrides = { ...indikatorOverrides };

      rows.forEach((row) => {
        const kode = String(row.Kode || row.KodeIndikator || row.kode || '').trim().toUpperCase();
        const rawSkor = row.SkorCapaian ?? row.Skor ?? row.Nilai ?? row.skor;
        const skorNum = Number(String(rawSkor ?? '').replace(',', '.'));
        const target = indicators.find((i) => i.kode.toUpperCase() === kode);
        if (target && Number.isFinite(skorNum) && skorNum > 0 && skorNum <= 100) {
          nextOverrides[target.raporMutuId] = {
            skor: Number(skorNum.toFixed(2)),
            rekomendasi: String(row.RekomendasiPBD || row.Rekomendasi || target.rekomendasiPBD),
          };
          matched++;
        }
      });

      if (matched > 0) {
        setIndikatorOverrides(nextOverrides);
        const merged = indicators.map((item) => {
          const ov = nextOverrides[item.raporMutuId];
          if (!ov) return serializeIndikatorRow(item);
          return serializeIndikatorRow({
            ...item,
            skorCapaian: ov.skor,
            deltaPerubahan: Number((ov.skor - item.skorTahunLalu).toFixed(2)),
            labelCapaian: scoreToLabel(ov.skor),
            rekomendasiPBD: ov.rekomendasi || item.rekomendasiPBD,
          });
        });
        await syncTableToGasAndDb('rapor_pendidikan', 'RAPOR_PENDIDIKAN', merged);
      }

      Swal.fire({
        icon: matched > 0 ? 'success' : 'info',
        title: matched > 0 ? `${matched} Indikator Berhasil Diimpor` : 'Tidak Ada Baris Indikator Cocok',
        text:
          matched > 0
            ? 'Skor dari berkas Rapor Pendidikan telah diperbarui ke Supabase & Spreadsheet.'
            : 'Pastikan berkas memiliki kolom Kode (misal A.1, D.18, D.19, E.6) dan SkorCapaian.',
      });
    } catch (err: any) {
      Swal.fire({ icon: 'error', title: 'Gagal Mengimpor File', text: err?.message || 'Format berkas tidak valid.' });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const filteredGlosarium = useMemo(() => {
    const q = glosariumSearch.trim().toLowerCase();
    return GLOSARIUM_RAPOR_2026.filter((g) => {
      if (glosariumAbjad !== 'ALL' && g.abjad !== glosariumAbjad) return false;
      if (!q) return true;
      return g.istilah.toLowerCase().includes(q) || g.definisi.toLowerCase().includes(q);
    });
  }, [glosariumSearch, glosariumAbjad]);

  const abjadList = useMemo(
    () => Array.from(new Set(GLOSARIUM_RAPOR_2026.map((g) => g.abjad))).sort(),
    []
  );

  return (
    <div className="space-y-6 pb-10">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleImportFile}
        className="hidden"
      />

      {/* Institutional Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 text-white">
                Tahun Data {tahunData}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                <Award size={14} />
                Nilai Akreditasi: {activeUnit.statusAkreditasi}
              </span>
              <span className="text-slate-500">
                NPSN {activeUnit.npsn} · Berlaku s.d. {activeUnit.masaBerlakuAkreditasi}
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Rapor Pendidikan & Perencanaan Berbasis Data
            </h1>
            <p className="text-sm text-slate-600 max-w-3xl">
              {activeUnit.namaSatuan} · Siklus Identifikasi – Refleksi – Benahi sesuai Panduan Penggunaan Teknis Tahun Data 2026, mencakup indikator baru Maret 2026 (D.18, D.19, E.6), Lembar EDS, dan ekspor PBD 6-Sheet.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer"
            >
              <Upload size={15} />
              <span>Impor Rapor Excel/CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setIsPosterOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer"
            >
              <Printer size={15} />
              <span>Poster Rapor Pendidikan</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcelPbd6Sheet}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition cursor-pointer"
            >
              <Download size={15} />
              <span>Unduh Excel PBD (6 Sheet)</span>
            </button>
            <button
              type="button"
              onClick={handleManualSyncAll}
              disabled={isSyncingSheets}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer"
            >
              <RefreshCw size={15} className={isSyncingSheets ? 'animate-spin' : ''} />
              <span>{isSyncingSheets ? 'Menyinkronkan...' : 'Simpan & Sinkron'}</span>
            </button>
          </div>
        </div>

        {/* Satu Atap & Tahun Data Switcher Bar */}
        <div className="mt-5 pt-4 border-t border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
              <Building2 size={14} className="text-slate-500" />
              Satuan Pendidikan Satu Atap:
            </label>
            <select
              value={selectedJenjang}
              onChange={(e) => setSelectedJenjang(e.target.value as JenjangSatuan)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {satuanUnits.map((u) => (
                <option key={u.jenjang} value={u.jenjang}>
                  {u.labelJenjang} — {u.namaSatuan}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Tahun Data:</span>
            {(['2026', '2025', '2024'] as TahunDataRapor[]).map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setTahunData(yr)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer tabular-nums ${
                  tahunData === yr
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs">
        {[
          { id: 'ringkasan', label: '1. Ringkasan & Capaian', icon: Award },
          { id: 'refleksi', label: '2. Identifikasi & Refleksi', icon: Layers },
          { id: 'pbd', label: '3. Benahi: RKT & ARKAS', icon: Wallet },
          { id: 'eds', label: `4. Lembar EDS (Fokus ${fokusEdsCount}/6)`, icon: ClipboardCheck },
          { id: 'monev', label: '5. Monitoring & Evaluasi', icon: FileSpreadsheet },
          { id: 'glosarium', label: '6. Glosarium A–Z & FAQ', icon: HelpCircle },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as WorkflowTab)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon size={15} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: RINGKASAN & CAPAIAN */}
      {activeTab === 'ringkasan' && (
        <div className="space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-semibold text-slate-500">Rata-rata Capaian Tahun Data {tahunData}</div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-3xl font-bold text-slate-900 tabular-nums">{avgSkor}</span>
                <span className={`px-2.5 py-0.5 rounded-md text-xs font-semibold border ${badgeClassForLabel(scoreToLabel(avgSkor))}`}>
                  {scoreToLabel(avgSkor)}
                </span>
              </div>
              <div className="mt-2 text-xs text-slate-500">
                {indicators.length} indikator aktif · {activeUnit.labelJenjang}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-semibold text-slate-500">Program RKT & Anggaran ARKAS</div>
              <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {activeRktRows.length} RKT · {FORMAT_IDR.format(totalAnggaranArkas)}
              </div>
              <div className="mt-2 text-xs text-slate-500">
                {activeRktRows.filter((r) => r.MembutuhkanBiaya === 'Tidak').length} kegiatan tanpa anggaran
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-semibold text-slate-500">Fokus Perencanaan EDS Terpilih</div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-3xl font-bold text-slate-900 tabular-nums">{fokusEdsCount} / 6</span>
                <span className="text-xs font-semibold text-teal-700">Maksimal 6 Fokus</span>
              </div>
              <div className="mt-2 text-xs text-slate-500">
                {activeEdsRows.length} butir evaluasi 5 skala intensitas
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-semibold text-slate-500">Indikator Rilis Maret 2026</div>
              <div className="mt-2 text-xl font-bold text-slate-900">D.18 · D.19 · E.6</div>
              <div className="mt-2 text-xs text-slate-500">
                Aman Bencana, 7 Kebiasaan Hebat, Buku Pendidikan
              </div>
            </div>
          </div>

          {/* Highlight PAUD rule notice if PAUD selected */}
          {activeUnit.jenjang === 'PAUD' && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950 flex items-start gap-3">
              <Sparkles size={18} className="text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Penyesuaian Jenjang PAUD Tahun Data 2026</p>
                <p className="mt-1 text-amber-900">
                  Menyorot 3 Indikator Prioritas PAUD serta menampilkan <strong>Label Capaian langsung pada setiap Sub-Indikator</strong> untuk mempermudah refleksi tim pendidik PAUD.
                </p>
              </div>
            </div>
          )}

          {/* Indicator Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {indicators.map((ind) => {
              const deltaUp = ind.deltaPerubahan >= 0;
              return (
                <div
                  key={ind.raporMutuId}
                  className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md">
                            {ind.kode}
                          </span>
                          <span className="text-slate-500 font-medium">{ind.kategori}</span>
                          {ind.isBaruMaret2026 && (
                            <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-200 font-semibold">
                              Baru Maret 2026
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1.5 text-base font-bold text-slate-900">{ind.nama}</h3>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-2xl font-bold text-slate-900 tabular-nums">{ind.skorCapaian}</div>
                        <span className={`inline-block mt-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${badgeClassForLabel(ind.labelCapaian)}`}>
                          {ind.labelCapaian}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-xl p-3 border border-slate-100">
                      <div>
                        <div className="text-slate-500">Perubahan Tahun Lalu</div>
                        <div className={`mt-0.5 font-semibold flex items-center gap-1 tabular-nums ${ind.isBaruMaret2026 ? 'text-slate-600' : deltaUp ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {!ind.isBaruMaret2026 && (deltaUp ? <TrendingUp size={13} /> : <TrendingDown size={13} />)}
                          <span>
                            {ind.isBaruMaret2026
                              ? 'Baseline Awal 2026'
                              : `${deltaUp ? '+' : ''}${ind.deltaPerubahan} (dari ${ind.skorTahunLalu})`}
                          </span>
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Peringkat Daerah</div>
                        <div className="mt-0.5 font-semibold text-slate-800 truncate" title={ind.peringkatKabKota}>
                          {ind.peringkatKabKota}
                        </div>
                      </div>
                    </div>

                    {/* Sub-indikator preview with label capaian */}
                    <div className="space-y-1.5">
                      {ind.akarMasalahLevel1.slice(0, 2).map((sub) => (
                        <div key={sub.kode} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-b-0">
                          <span className="text-slate-700 truncate pr-2">
                            <span className="font-mono text-slate-500 mr-1.5">{sub.kode}</span>
                            {sub.nama}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-semibold tabular-nums text-slate-800">{sub.skor}</span>
                            <span className={`px-1.5 py-0.5 rounded text-[11px] font-semibold border ${badgeClassForLabel(sub.labelCapaian)}`}>
                              {sub.labelCapaian}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setArtiCapaianDrawer(ind)}
                      className="text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                    >
                      Apa arti capaian saya?
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingIndikator(ind);
                          setEditSkorVal(String(ind.skorCapaian));
                          setEditRekomVal(ind.rekomendasiPBD);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                      >
                        Ubah Skor
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedKodeRefleksi(ind.kode);
                          setActiveTab('refleksi');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        Pelajari Akar Masalah
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: IDENTIFIKASI & REFLEKSI */}
      {activeTab === 'refleksi' && selectedRefleksiIndikator && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Sidebar List of Indicators */}
          <div className="lg:col-span-4 space-y-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Pilih Indikator ({indicators.length})
              </h3>
              <div className="space-y-1.5">
                {indicators.map((ind) => {
                  const selected = ind.kode === selectedRefleksiIndikator.kode;
                  return (
                    <button
                      key={ind.kode}
                      type="button"
                      onClick={() => {
                        setSelectedKodeRefleksi(ind.kode);
                        setShowOtherSubIndikator(false);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs transition cursor-pointer flex items-center justify-between gap-2 ${
                        selected
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate font-semibold">
                        <span className="font-mono mr-1.5">{ind.kode}</span>
                        {ind.nama}
                      </span>
                      <span className={`font-bold tabular-nums shrink-0 ${selected ? 'text-emerald-300' : 'text-slate-900'}`}>
                        {ind.skorCapaian}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Detail Akar Masalah Level 1 & 2 + Inspirasi Benahi */}
          <div className="lg:col-span-8 space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold text-slate-500">{selectedRefleksiIndikator.dimensi}</span>
                  <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                    {selectedRefleksiIndikator.kode} · {selectedRefleksiIndikator.nama}
                  </h2>
                </div>
                <span className={`px-3 py-1 rounded-lg text-xs font-bold border tabular-nums ${badgeClassForLabel(selectedRefleksiIndikator.labelCapaian)}`}>
                  Skor {selectedRefleksiIndikator.skorCapaian} ({selectedRefleksiIndikator.labelCapaian})
                </span>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700 space-y-1">
                <div className="font-bold text-slate-900">Apa arti capaian saya?</div>
                <p>{selectedRefleksiIndikator.artiCapaian}</p>
                <div className="pt-1 flex flex-wrap gap-4 text-slate-600 font-medium">
                  <span>Kab/Kota: {selectedRefleksiIndikator.peringkatKabKota}</span>
                  <span>Nasional: {selectedRefleksiIndikator.peringkatNasional}</span>
                </div>
              </div>

              {/* Akar Masalah Level 1 */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Akar Masalah — Sub-Indikator (Level 1)
                </h4>
                <div className="space-y-2">
                  {selectedRefleksiIndikator.akarMasalahLevel1
                    .filter((s) => showOtherSubIndikator || !s.isLanjutan)
                    .map((sub) => (
                      <div key={sub.kode} className="rounded-xl border border-slate-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-slate-900">
                            <span className="font-mono text-slate-500 mr-1.5">{sub.kode}</span>
                            {sub.nama}
                            {sub.isPrioritasPaud && (
                              <span className="ml-2 px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded text-[10px]">
                                Prioritas PAUD
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5">{sub.penjelasanSingkat}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-sm font-bold tabular-nums text-slate-900">{sub.skor}</span>
                          <span className={`px-2 py-0.5 rounded text-xs font-semibold border ${badgeClassForLabel(sub.labelCapaian)}`}>
                            {sub.labelCapaian}
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {/* Akar Masalah Level 2 */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Akar Masalah — Indikator Lainnya (Level 2)
                </h4>
                <div className="space-y-2">
                  {selectedRefleksiIndikator.akarMasalahLevel2
                    .filter((s) => showOtherSubIndikator || !s.isLanjutan)
                    .map((sub) => (
                      <div key={sub.kode} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-slate-900">
                            <span className="font-mono text-slate-500 mr-1.5">{sub.kode}</span>
                            {sub.nama}
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5">{sub.penjelasanSingkat}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-sm font-bold tabular-nums text-slate-900">{sub.skor}</span>
                          <span className={`px-2 py-0.5 rounded text-xs font-semibold border ${badgeClassForLabel(sub.labelCapaian)}`}>
                            {sub.labelCapaian}
                          </span>
                        </div>
                      </div>
                    ))}
                </div>

                {(selectedRefleksiIndikator.akarMasalahLevel1.some((s) => s.isLanjutan) ||
                  selectedRefleksiIndikator.akarMasalahLevel2.some((s) => s.isLanjutan)) && (
                  <button
                    type="button"
                    onClick={() => setShowOtherSubIndikator((v) => !v)}
                    className="mt-3 text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                  >
                    {showOtherSubIndikator ? 'Sembunyikan indikator tambahan' : 'Lihat indikator lainnya'}
                  </button>
                )}
              </div>
            </div>

            {/* Inspirasi Benahi + D.19 Dasar vs Menengah Filter + Cek Materi */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Inspirasi Benahi</h3>
                  <p className="text-xs text-slate-500">
                    Pilih kegiatan Benahi yang sesuai (tombol Cek Materi menggantikan Lihat Materi di RGTK sesuai panduan 2026).
                  </p>
                </div>

                {selectedRefleksiIndikator.kode === 'D.19' && (
                  <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                    {(['Semua', 'Dasar', 'Menengah'] as const).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setFilterBenahiJenjang(tier)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          filterBenahiJenjang === tier ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                        }`}
                      >
                        {tier === 'Semua' ? 'Semua Jenjang' : `Jenjang ${tier}`}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                {selectedRefleksiIndikator.inspirasiBenahi
                  .filter(
                    (b) =>
                      selectedRefleksiIndikator.kode !== 'D.19' ||
                      filterBenahiJenjang === 'Semua' ||
                      b.jenjangTarget === filterBenahiJenjang
                  )
                  .map((insp) => (
                    <div key={insp.id} className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-semibold">
                            {insp.standarSNP}
                          </span>
                          <span className="font-mono text-slate-500">Kode ARKAS: {insp.kodeKegiatanARKAS}</span>
                          <span className={`px-2 py-0.5 rounded font-semibold ${insp.membutuhkanBiaya ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>
                            {insp.membutuhkanBiaya ? 'Membutuhkan Biaya' : 'Tanpa Anggaran'}
                          </span>
                          {insp.jenjangTarget !== 'Semua' && (
                            <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-800 font-semibold">
                              Khusus Jenjang {insp.jenjangTarget}
                            </span>
                          )}
                        </div>
                      </div>

                      <h4 className="text-sm font-bold text-slate-900">{insp.kegiatanBenahi}</h4>
                      <p className="text-xs text-slate-600">{insp.penjelasanImplementasi}</p>

                      <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                        <a
                          href={insp.materiUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-900"
                        >
                          <BookOpen size={14} />
                          <span>Cek Materi ({insp.materiJudul})</span>
                          <ExternalLink size={12} />
                        </a>

                        <button
                          type="button"
                          onClick={() => handleAddInspirasiToRkt(selectedRefleksiIndikator, insp)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Plus size={14} />
                          <span>Masukkan ke RKT</span>
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: BENAHI RKT & ARKAS (PBD) */}
      {activeTab === 'pbd' && (
        <div className="space-y-6">
          {/* Lembar Kerja RKT */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Lembar Kerja Rencana Kerja Tahunan (RKT) — Tahun Data {tahunData}
                </h2>
                <p className="text-xs text-slate-500">
                  Menampung kegiatan Benahi berbiaya maupun tanpa anggaran sebagai dasar penyusunan ARKAS/RKAS.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportExcelPbd6Sheet}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                >
                  <FileSpreadsheet size={14} />
                  <span>Ekspor Excel PBD (6 Sheet)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRktForm({ MembutuhkanBiaya: 'Ya', Status: 'Direncanakan' });
                    setShowRktModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Tambah Program RKT</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2.5 pr-3 font-semibold">Identifikasi & Akar Masalah</th>
                    <th className="py-2.5 px-3 font-semibold">Kegiatan Benahi & Implementasi</th>
                    <th className="py-2.5 px-3 font-semibold">Standar / Kode</th>
                    <th className="py-2.5 px-3 font-semibold">Pembiayaan</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 pl-3 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeRktRows.map((row) => (
                    <tr key={row.RktID} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3 pr-3 max-w-xs">
                        <div className="font-bold text-slate-900">{row.IdentifikasiMasalah}</div>
                        <div className="text-slate-500 mt-0.5">{row.AkarMasalah}</div>
                      </td>
                      <td className="py-3 px-3 max-w-sm">
                        <div className="font-semibold text-slate-900">{row.KegiatanBenahi}</div>
                        <div className="text-slate-600 mt-0.5">{row.PenjelasanImplementasi}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-slate-800">{row.StandarSNP}</div>
                        <div className="font-mono text-slate-500 mt-0.5">{row.KodeKegiatan}</div>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded font-semibold ${row.MembutuhkanBiaya === 'Ya' ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>
                          {row.MembutuhkanBiaya === 'Ya' ? 'Butuh Biaya' : 'Tanpa Biaya'}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-700">{row.Status}</td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRktForm(row);
                            setShowRktModal(true);
                          }}
                          className="text-teal-700 hover:underline font-semibold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRkt(row.RktID)}
                          className="text-rose-600 hover:underline font-semibold cursor-pointer"
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Lembar Kerja ARKAS */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Lembar Kerja ARKAS / Rancangan RKAS</h2>
                <p className="text-xs text-slate-500">
                  Total Rancangan Anggaran: <strong className="text-slate-900 tabular-nums">{FORMAT_IDR.format(totalAnggaranArkas)}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setArkasForm({ Jumlah: 1, Satuan: 'Paket', HargaSatuan: 0, BulanDianggarkan: 'Juli', Status: 'Draf RKAS' });
                  setShowArkasModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus size={14} />
                <span>Tambah Item ARKAS</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2.5 pr-3 font-semibold">Kode & Kegiatan ARKAS</th>
                    <th className="py-2.5 px-3 font-semibold">Uraian Belanja</th>
                    <th className="py-2.5 px-3 font-semibold">Bulan</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Vol × Harga</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Total</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 pl-3 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeArkasRows.map((row) => (
                    <tr key={row.ArkasPbdID} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3 pr-3 max-w-xs">
                        <div className="font-mono text-slate-500">{row.KodeKegiatan} · {row.ProgramSNP}</div>
                        <div className="font-bold text-slate-900 mt-0.5">{row.KegiatanARKAS}</div>
                      </td>
                      <td className="py-3 px-3 max-w-xs text-slate-700">
                        <div>{row.UraianKegiatan}</div>
                        <div className="text-slate-500 mt-0.5">{row.SumberDana}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-700">{row.BulanDianggarkan}</td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-700">
                        {row.Jumlah} {row.Satuan} × {FORMAT_IDR.format(row.HargaSatuan)}
                      </td>
                      <td className="py-3 px-3 text-right font-bold tabular-nums text-slate-900">
                        {FORMAT_IDR.format(row.TotalAnggaran)}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-700">{row.Status}</td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            setArkasForm(row);
                            setShowArkasModal(true);
                          }}
                          className="text-teal-700 hover:underline font-semibold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteArkas(row.ArkasPbdID)}
                          className="text-rose-600 hover:underline font-semibold cursor-pointer"
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: LEMBAR EDS (5 SKALA + MAKS 6 FOKUS + 8-SHEET EDSP) */}
      {activeTab === 'eds' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Evaluasi Diri Satuan Pendidikan (Lembar EDS) — {activeUnit.labelJenjang}
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Pilih intensitas praktik nyata (Tidak Pernah s.d. Hampir Selalu) lalu tandai maksimal <strong>6 butir Fokus Perencanaan</strong> untuk Tabel 3 EDSP. Terpilih saat ini: <strong className="tabular-nums">{fokusEdsCount} / 6</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportExcelEdsp8Sheet}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shrink-0 cursor-pointer"
            >
              <Download size={15} />
              <span>Ekspor Excel EDSP (8 Sheet)</span>
            </button>
          </div>

          <div className="space-y-3">
            {activeEdsRows.map((butir) => {
              const isFocus = butir.FokusPerencanaan === 'Ya';
              return (
                <div
                  key={butir.EdsID}
                  className={`rounded-2xl border p-5 bg-white transition ${
                    isFocus ? 'border-teal-500 ring-1 ring-teal-500/20' : 'border-slate-200'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold bg-slate-100 text-slate-800 px-2 py-0.5 rounded">
                          {butir.NomorButir}
                        </span>
                        <span className="font-semibold text-slate-600">{butir.StandarSNP}</span>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono text-slate-600">Indikator: {butir.IndikatorTerkait}</span>
                        <span className={`px-2 py-0.5 rounded font-semibold border ${badgeClassForLabel(butir.LabelCapaian)}`}>
                          {butir.LabelCapaian} (Skor {butir.SkorIntensitas})
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900">{butir.Pernyataan}</p>

                      {/* 5 Intensity Radio-Buttons */}
                      <div className="pt-2 flex flex-wrap gap-2">
                        {INTENSITAS_EDS_OPTIONS.map((opt) => {
                          const selected = butir.Intensitas === opt.label;
                          return (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => handleUpdateEdsIntensitas(butir.EdsID, opt.label)}
                              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                                selected
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {opt.skor}. {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="pt-2">
                        <input
                          type="text"
                          value={butir.CatatanRefleksi}
                          onChange={(e) => handleUpdateEdsCatatan(butir.EdsID, e.target.value)}
                          placeholder="Catatan bukti refleksi internal..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      </div>
                    </div>

                    <div className="shrink-0 flex flex-row lg:flex-col items-center lg:items-end justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleEdsFokus(butir.EdsID)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                          isFocus
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <CheckCircle2 size={14} />
                        <span>{isFocus ? 'Fokus Perencanaan ✓' : 'Pilih Jadi Fokus'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 5: MONITORING & EVALUASI (3 TAHAP) */}
      {activeTab === 'monev' && (
        <div className="space-y-4">
          {activeMonevRows.map((m) => (
            <div key={m.MonevID} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-teal-700 uppercase tracking-wider">{m.Tahap}</span>
                  <h3 className="text-base font-bold text-slate-900 mt-0.5">{m.NamaTahapan}</h3>
                  <p className="text-xs text-slate-600 mt-1">{m.Tujuan}</p>
                </div>
                <select
                  value={m.Status}
                  onChange={(e) => handleUpdateMonevField(m.MonevID, { Status: e.target.value as MonevPbdRow['Status'] })}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-800 shrink-0"
                >
                  <option value="Belum Dimulai">Belum Dimulai</option>
                  <option value="Berproses">Berproses</option>
                  <option value="Tuntas">Tuntas</option>
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-600">
                    Realisasi Program RKT ({m.RealisasiPersen}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={m.RealisasiPersen}
                    onChange={(e) => handleUpdateMonevField(m.MonevID, { RealisasiPersen: Number(e.target.value) })}
                    className="w-full accent-teal-700 mt-1.5"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">
                    Serapan Anggaran ARKAS ({m.SerapanAnggaranPersen}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={m.SerapanAnggaranPersen}
                    onChange={(e) => handleUpdateMonevField(m.MonevID, { SerapanAnggaranPersen: Number(e.target.value) })}
                    className="w-full accent-slate-900 mt-1.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Bukti Perubahan & Implementasi</label>
                  <textarea
                    rows={2}
                    value={m.BuktiPerubahan}
                    onChange={(e) => handleUpdateMonevField(m.MonevID, { BuktiPerubahan: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-800"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Catatan Evaluasi & Tindak Lanjut</label>
                  <textarea
                    rows={2}
                    value={m.RekomendasiTindakLanjut}
                    onChange={(e) => handleUpdateMonevField(m.MonevID, { RekomendasiTindakLanjut: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-800"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 6: GLOSARIUM A-Z & FAQ */}
      {activeTab === 'glosarium' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">Glosarium Teknis A–Z (Tahun Data 2026)</h2>
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={glosariumSearch}
                  onChange={(e) => setGlosariumSearch(e.target.value)}
                  placeholder="Cari istilah..."
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setGlosariumAbjad('ALL')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  glosariumAbjad === 'ALL' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Semua
              </button>
              {abjadList.map((letter) => (
                <button
                  key={letter}
                  type="button"
                  onClick={() => setGlosariumAbjad(letter)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    glosariumAbjad === letter ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {letter}
                </button>
              ))}
            </div>

            <div className="divide-y divide-slate-100">
              {filteredGlosarium.map((item) => (
                <div key={item.istilah} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-slate-900">{item.istilah}</h4>
                    <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                      {item.kategori}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.definisi}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Pertanyaan Umum (FAQ) Rapor Pendidikan 2026</h2>
            <div className="space-y-3">
              {FAQ_RAPOR_2026.map((f, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
                  <h4 className="text-xs font-bold text-slate-900">{f.q}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">{f.a}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: "Apa arti capaian saya?" */}
      {artiCapaianDrawer && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-xs font-bold text-teal-700">{artiCapaianDrawer.kode} · Tahun Data {artiCapaianDrawer.tahunData}</span>
                <h3 className="text-lg font-bold text-slate-900 mt-0.5">{artiCapaianDrawer.nama}</h3>
              </div>
              <button type="button" onClick={() => setArtiCapaianDrawer(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X size={20} />
              </button>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 border border-slate-200 space-y-2 text-xs text-slate-700">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-500">Skor Capaian Saat Ini</span>
                <span className="text-lg font-bold text-slate-900 tabular-nums">
                  {artiCapaianDrawer.skorCapaian} ({artiCapaianDrawer.labelCapaian})
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-500">Peringkat Kab/Kota</span>
                <span className="font-semibold text-slate-900">{artiCapaianDrawer.peringkatKabKota}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-500">Peringkat Nasional</span>
                <span className="font-semibold text-slate-900">{artiCapaianDrawer.peringkatNasional}</span>
              </div>
            </div>
            <div className="text-xs text-slate-700 leading-relaxed space-y-2">
              <p className="font-bold text-slate-900">Penjelasan Makna Capaian:</p>
              <p>{artiCapaianDrawer.artiCapaian}</p>
              <p className="font-bold text-slate-900 pt-1">Rekomendasi Tindak Lanjut:</p>
              <p>{artiCapaianDrawer.rekomendasiPBD}</p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedKodeRefleksi(artiCapaianDrawer.kode);
                  setArtiCapaianDrawer(null);
                  setActiveTab('refleksi');
                }}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                Pelajari Akar Masalah
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Edit Skor Indikator */}
      {editingIndikator && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSaveEditedIndikator} className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Ubah Skor {editingIndikator.kode} · {editingIndikator.nama}
              </h3>
              <button type="button" onClick={() => setEditingIndikator(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Skor Capaian (0–100)</label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={100}
                  required
                  value={editSkorVal}
                  onChange={(e) => setEditSkorVal(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold tabular-nums"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Rekomendasi PBD</label>
                <textarea
                  rows={3}
                  value={editRekomVal}
                  onChange={(e) => setEditRekomVal(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingIndikator(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold cursor-pointer">
                Batal
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold cursor-pointer">
                Simpan ke Supabase
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: RKT Form */}
      {showRktModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSaveRktModal} className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {rktForm.RktID ? 'Edit Program RKT' : 'Tambah Program RKT'}
              </h3>
              <button type="button" onClick={() => setShowRktModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Identifikasi Masalah</label>
                <input
                  required
                  value={rktForm.IdentifikasiMasalah || ''}
                  onChange={(e) => setRktForm({ ...rktForm, IdentifikasiMasalah: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  placeholder="Contoh: D.18 Kesiapsiagaan Bencana & Perubahan Iklim"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Akar Masalah</label>
                <input
                  required
                  value={rktForm.AkarMasalah || ''}
                  onChange={(e) => setRktForm({ ...rktForm, AkarMasalah: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Kegiatan Benahi</label>
                <input
                  required
                  value={rktForm.KegiatanBenahi || ''}
                  onChange={(e) => setRktForm({ ...rktForm, KegiatanBenahi: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Penjelasan Implementasi</label>
                <textarea
                  rows={2}
                  value={rktForm.PenjelasanImplementasi || ''}
                  onChange={(e) => setRktForm({ ...rktForm, PenjelasanImplementasi: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Kode ARKAS</label>
                  <input
                    value={rktForm.KodeKegiatan || ''}
                    onChange={(e) => setRktForm({ ...rktForm, KodeKegiatan: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                    placeholder="05.08.02"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Butuh Biaya?</label>
                  <select
                    value={rktForm.MembutuhkanBiaya || 'Ya'}
                    onChange={(e) => setRktForm({ ...rktForm, MembutuhkanBiaya: e.target.value as 'Ya' | 'Tidak' })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  >
                    <option value="Ya">Ya (Masuk ARKAS)</option>
                    <option value="Tidak">Tidak (Tanpa Anggaran)</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Status</label>
                  <select
                    value={rktForm.Status || 'Direncanakan'}
                    onChange={(e) => setRktForm({ ...rktForm, Status: e.target.value as RktPbdRow['Status'] })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  >
                    <option value="Direncanakan">Direncanakan</option>
                    <option value="Berjalan">Berjalan</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowRktModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold cursor-pointer">
                Batal
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer">
                Simpan RKT
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ARKAS Form */}
      {showArkasModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSaveArkasModal} className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {arkasForm.ArkasPbdID ? 'Edit Item ARKAS' : 'Tambah Item ARKAS'}
              </h3>
              <button type="button" onClick={() => setShowArkasModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Kode Kegiatan</label>
                  <input
                    required
                    value={arkasForm.KodeKegiatan || ''}
                    onChange={(e) => setArkasForm({ ...arkasForm, KodeKegiatan: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                    placeholder="05.02.03"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Program SNP</label>
                  <input
                    required
                    value={arkasForm.ProgramSNP || ''}
                    onChange={(e) => setArkasForm({ ...arkasForm, ProgramSNP: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    placeholder="Pengembangan Sarpras"
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Nama Kegiatan ARKAS</label>
                <input
                  required
                  value={arkasForm.KegiatanARKAS || ''}
                  onChange={(e) => setArkasForm({ ...arkasForm, KegiatanARKAS: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Uraian Belanja</label>
                <input
                  required
                  value={arkasForm.UraianKegiatan || ''}
                  onChange={(e) => setArkasForm({ ...arkasForm, UraianKegiatan: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Bulan</label>
                  <input
                    value={arkasForm.BulanDianggarkan || 'Juli'}
                    onChange={(e) => setArkasForm({ ...arkasForm, BulanDianggarkan: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Jumlah</label>
                  <input
                    type="number"
                    min={1}
                    value={arkasForm.Jumlah ?? 1}
                    onChange={(e) => setArkasForm({ ...arkasForm, Jumlah: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Satuan</label>
                  <input
                    value={arkasForm.Satuan || 'Paket'}
                    onChange={(e) => setArkasForm({ ...arkasForm, Satuan: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Harga Satuan</label>
                  <input
                    type="number"
                    min={0}
                    value={arkasForm.HargaSatuan ?? 0}
                    onChange={(e) => setArkasForm({ ...arkasForm, HargaSatuan: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 tabular-nums"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowArkasModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold cursor-pointer">
                Batal
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold cursor-pointer">
                Simpan ARKAS
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Printable Poster Rapor Pendidikan 2026 */}
      {isPosterOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-8 shadow-2xl space-y-6 my-8">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-teal-700">
                  Poster Rapor Pendidikan Tahun Data {tahunData}
                </div>
                <h2 className="text-2xl font-bold text-slate-900 mt-1">{activeUnit.namaSatuan}</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  NPSN {activeUnit.npsn} · Jenjang {activeUnit.labelJenjang} · Nilai Akreditasi: {activeUnit.statusAkreditasi}
                </p>
              </div>
              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                >
                  <Printer size={14} />
                  <span>Cetak / Simpan PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPosterOpen(false)}
                  className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {indicators.map((ind) => (
                <div key={ind.kode} className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/70">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-slate-700">{ind.kode}</span>
                    <span className={`px-2 py-0.5 rounded font-semibold border ${badgeClassForLabel(ind.labelCapaian)}`}>
                      {ind.labelCapaian}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-900 mt-1.5 line-clamp-2">{ind.nama}</div>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-2xl font-bold text-slate-900 tabular-nums">{ind.skorCapaian}</span>
                    <span className="text-[11px] text-slate-500">
                      {ind.isBaruMaret2026 ? 'Baru 2026' : `Δ ${ind.deltaPerubahan >= 0 ? '+' : ''}${ind.deltaPerubahan}`}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-slate-200 p-4 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Komitmen Benahi Tahun Data {tahunData} (RKT Prioritas)
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-800">
                {activeRktRows.slice(0, 5).map((r, i) => (
                  <li key={r.RktID} className="flex items-start gap-2">
                    <span className="font-bold text-teal-700">{i + 1}.</span>
                    <span>
                      <strong>{r.KegiatanBenahi}</strong> — {r.PenjelasanImplementasi}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
