import React, { useMemo, useState } from 'react';
import { Cake } from 'lucide-react';
import { SIDEBAR_MODULE_SCHEMAS } from '../data/schemas';
import { useAppStore } from '../store/useAppStore';
import { GenericRecord, SidebarModuleKey } from '../types/index';
import { formatRupiah } from '../utils/exportUtils';
import { SchemaCrudTable } from './SchemaCrudTable';

interface GenericModuleViewProps {
  moduleKey: SidebarModuleKey;
}

export const GenericModuleView: React.FC<GenericModuleViewProps> = ({ moduleKey }) => {
  const { masterData, sidebarModules, getStudentPhoto } = useAppStore();
  const [birthdayFilter, setBirthdayFilter] = useState<'Semua' | 'Hari Ini' | 'Bulan Ini'>('Bulan Ini');

  const schema = SIDEBAR_MODULE_SCHEMAS[moduleKey];
  const rawRows = sidebarModules[moduleKey] || [];

  // Special live-sync for ULANG TAHUN derived from SISWA.TanggalLahir
  const computedBirthdayRows = useMemo<GenericRecord[]>(() => {
    if (moduleKey !== 'ULANG TAHUN') return [];
    const siswaList = masterData.SISWA || [];
    const now = new Date();
    const curMonth = now.getMonth() + 1;
    const curDay = now.getDate();

    const mapped: GenericRecord[] = siswaList.map((s, idx) => {
      const tgl = String(s.TanggalLahir || '');
      const parts = tgl.split('-');
      const birthYear = Number(parts[0]) || now.getFullYear();
      const birthMonth = Number(parts[1]) || 0;
      const birthDay = Number(parts[2]) || 0;
      const age = birthYear > 1900 ? now.getFullYear() - birthYear : 0;

      let statusHari = 'Terjadwal';
      if (birthMonth === curMonth && birthDay === curDay) statusHari = 'HARI INI!';
      else if (birthMonth === curMonth) statusHari = 'Bulan Ini';

      return {
        NoPDKT: String(s.NoPDKT || `PDKT-${idx + 1}`),
        NISN: String(s.NISN || ''),
        NamaSiswa: String(s.NamaLengkap || ''),
        Kelas: String(s.KelasSaatIni || ''),
        TanggalLahir: tgl,
        Usia: age > 0 ? `${age} Tahun` : '-',
        PasFoto: String(s.PasFoto || '') || getStudentPhoto(undefined, String(s.NISN || ''), String(s.NamaLengkap || '')),
        StatusHariIni: statusHari
      };
    });

    if (birthdayFilter === 'Hari Ini') {
      return mapped.filter(r => r.StatusHariIni === 'HARI INI!');
    }
    if (birthdayFilter === 'Bulan Ini') {
      return mapped.filter(
        r => r.StatusHariIni === 'HARI INI!' || r.StatusHariIni === 'Bulan Ini'
      );
    }
    return mapped;
  }, [moduleKey, masterData.SISWA, birthdayFilter, getStudentPhoto]);

  const rows = moduleKey === 'ULANG TAHUN' ? computedBirthdayRows : rawRows;

  // Dynamic KPI summary banner per module type
  const kpiBanner = useMemo(() => {
    if (moduleKey === 'ULANG TAHUN') {
      const allStudents = masterData.SISWA || [];
      const now = new Date();
      const m = now.getMonth() + 1;
      const d = now.getDate();
      const todayCount = allStudents.filter(s => {
        const p = String(s.TanggalLahir || '').split('-');
        return Number(p[1]) === m && Number(p[2]) === d;
      }).length;
      const monthCount = allStudents.filter(s => {
        const p = String(s.TanggalLahir || '').split('-');
        return Number(p[1]) === m;
      }).length;

      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setBirthdayFilter('Hari Ini')}
            className={`text-left p-4 rounded-2xl border cursor-pointer transition-colors ${
              birthdayFilter === 'Hari Ini'
                ? 'bg-rose-700 text-white border-rose-700'
                : 'bg-white border-slate-200 hover:border-rose-300'
            }`}
          >
            <span className={`text-xs font-semibold ${birthdayFilter === 'Hari Ini' ? 'text-rose-100' : 'text-slate-500'}`}>
              Ulang Tahun Hari Ini
            </span>
            <p className="mt-1 text-2xl font-extrabold font-mono">{todayCount}</p>
          </button>
          <button
            type="button"
            onClick={() => setBirthdayFilter('Bulan Ini')}
            className={`text-left p-4 rounded-2xl border cursor-pointer transition-colors ${
              birthdayFilter === 'Bulan Ini'
                ? 'bg-blue-800 text-white border-blue-800'
                : 'bg-white border-slate-200 hover:border-blue-300'
            }`}
          >
            <span className={`text-xs font-semibold ${birthdayFilter === 'Bulan Ini' ? 'text-blue-100' : 'text-slate-500'}`}>
              Ulang Tahun Bulan Ini
            </span>
            <p className="mt-1 text-2xl font-extrabold font-mono">{monthCount}</p>
          </button>
          <button
            type="button"
            onClick={() => setBirthdayFilter('Semua')}
            className={`text-left p-4 rounded-2xl border cursor-pointer transition-colors ${
              birthdayFilter === 'Semua'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white border-slate-200 hover:border-slate-400'
            }`}
          >
            <span className={`text-xs font-semibold ${birthdayFilter === 'Semua' ? 'text-slate-300' : 'text-slate-500'}`}>
              Semua Tanggal Lahir Siswa
            </span>
            <p className="mt-1 text-2xl font-extrabold font-mono">{allStudents.length}</p>
          </button>
        </div>
      );
    }

    if (moduleKey === 'TAGIHAN') {
      const total = rows.reduce((a, r) => a + (Number(r.TotalTagihan) || 0), 0);
      const terbayar = rows.reduce((a, r) => a + (Number(r.TotalBayar) || 0), 0);
      const sisa = rows.reduce((a, r) => a + (Number(r.SisaTagihan) || 0), 0);
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <span className="text-xs font-semibold text-slate-500">Total Tagihan</span>
            <p className="mt-1 text-xl font-extrabold font-mono text-slate-900">{formatRupiah(total)}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <span className="text-xs font-semibold text-emerald-700">Sudah Dibayar</span>
            <p className="mt-1 text-xl font-extrabold font-mono text-emerald-700">{formatRupiah(terbayar)}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <span className="text-xs font-semibold text-rose-700">Sisa Tunggakan</span>
            <p className="mt-1 text-xl font-extrabold font-mono text-rose-700">{formatRupiah(sisa)}</p>
          </div>
        </div>
      );
    }

    if (moduleKey === 'KAS') {
      const masuk = rows.reduce((a, r) => a + (Number(r.Masuk) || 0), 0);
      const keluar = rows.reduce((a, r) => a + (Number(r.Keluar) || 0), 0);
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <span className="text-xs font-semibold text-emerald-700">Total Kas Masuk</span>
            <p className="mt-1 text-xl font-extrabold font-mono text-emerald-700">{formatRupiah(masuk)}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <span className="text-xs font-semibold text-rose-700">Total Kas Keluar</span>
            <p className="mt-1 text-xl font-extrabold font-mono text-rose-700">{formatRupiah(keluar)}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <span className="text-xs font-semibold text-blue-700">Saldo Kas Bersih</span>
            <p className="mt-1 text-xl font-extrabold font-mono text-blue-900">
              {formatRupiah(masuk - keluar)}
            </p>
          </div>
        </div>
      );
    }

    if (moduleKey === 'TABUNGAN') {
      const saldo = rows.reduce((a, r) => a + (Number(r.SaldoAkhir) || 0), 0);
      const debit = rows.reduce((a, r) => a + (Number(r.Debit) || 0), 0);
      const kredit = rows.reduce((a, r) => a + (Number(r.Kredit) || 0), 0);
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <span className="text-xs font-semibold text-emerald-700">Total Setoran (Debit)</span>
            <p className="mt-1 text-xl font-extrabold font-mono text-emerald-700">{formatRupiah(debit)}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <span className="text-xs font-semibold text-amber-700">Total Penarikan (Kredit)</span>
            <p className="mt-1 text-xl font-extrabold font-mono text-amber-700">{formatRupiah(kredit)}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <span className="text-xs font-semibold text-blue-700">Akumulasi Saldo Akhir</span>
            <p className="mt-1 text-xl font-extrabold font-mono text-blue-900">{formatRupiah(saldo)}</p>
          </div>
        </div>
      );
    }

    if (moduleKey === 'PEMBAYARAN' || moduleKey === 'PENDAPATAN' || moduleKey === 'PENGELUARAN') {
      const sum = rows.reduce((a, r) => a + (Number(r.Nominal) || 0), 0);
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <span className="text-xs font-semibold text-slate-500">Total Transaksi</span>
            <p className="mt-1 text-xl font-extrabold font-mono text-slate-900">{rows.length}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <span className="text-xs font-semibold text-blue-700">Akumulasi Nominal</span>
            <p className="mt-1 text-xl font-extrabold font-mono text-blue-900">{formatRupiah(sum)}</p>
          </div>
        </div>
      );
    }

    return null;
  }, [moduleKey, rows, masterData.SISWA, birthdayFilter]);

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            {moduleKey === 'ULANG TAHUN' && <Cake className="w-5 h-5 text-rose-500" />}
            <h1 className="text-xl font-bold text-slate-900">{schema.title}</h1>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">{schema.description}</p>
        </div>
      </div>

      <SchemaCrudTable
        key={moduleKey}
        schema={schema}
        rows={rows}
        readOnly={moduleKey === 'ULANG TAHUN'}
        kpiBanner={kpiBanner}
      />
    </div>
  );
};
