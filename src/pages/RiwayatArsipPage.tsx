import React, { useState, useEffect, useMemo } from 'react';
import {
  Archive, ShieldCheck, Activity, ArrowUpRight,
  Database, CreditCard, Lock, FileCheck2
} from 'lucide-react';
import { useStore } from '../store';
import { db } from '../data/db';
import LogAuditDigitalTab from '../components/riwayat/LogAuditDigitalTab';
import CustomDropdown from '../components/common/CustomDropdown';

interface RiwayatArsipPageProps {
  initialSubTab?: string;
}

function normalizeAuditSubTab(sub?: string): 'dashboard' | 'log-audit' {
  const clean = String(sub || '').toLowerCase().trim();
  if (clean === 'log-audit' || clean === 'audit' || clean === 'keamanan') return 'log-audit';
  return 'dashboard';
}

export default function RiwayatArsipPage({ initialSubTab }: RiwayatArsipPageProps) {
  const [activeSubTab, setActiveSubTab] = useState<'dashboard' | 'log-audit'>(() =>
    normalizeAuditSubTab(initialSubTab)
  );
  const { students } = useStore();

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(normalizeAuditSubTab(initialSubTab));
    }
  }, [initialSubTab]);

  const auditLogsCount = useMemo(() => {
    const logs = (db.get('audit_logs') as any[]) || [];
    return logs.length;
  }, []);

  const alumniCount = useMemo(() => {
    const fromStudents = students.filter((s) => s && s.status === 'Lulus').length;
    const fromDb = ((db.get('alumni') as any[]) || []).length;
    return Math.max(fromStudents, fromDb);
  }, [students]);

  const mutasiCount = useMemo(() => {
    const fromStudents = students.filter((s) => s && (s.status === 'Pindah' || s.status === 'Keluar')).length;
    const fromDb = ((db.get('mutasi') as any[]) || []).length;
    return Math.max(fromStudents, fromDb);
  }, [students]);

  const totalHistorisKas = useMemo(() => {
    const trx = (db.get('riwayat_keuangan_historis') as any[]) || [];
    return trx.reduce((acc, curr) => acc + (Number(curr?.nominal) || 0), 0);
  }, []);

  const navigateToModule = (tab: string, subTab?: string) => {
    window.dispatchEvent(
      new CustomEvent('ERP_navigate_tab', {
        detail: { tab, subTab },
      })
    );
  };

  const subTabs = [
    { id: 'dashboard', label: 'Dashboard Audit Sistem', icon: Archive },
    { id: 'log-audit', label: 'Log Audit Keamanan', icon: ShieldCheck },
  ];

  return (
    <div className="space-y-6 w-full pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white/95 p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center border border-violet-200 flex-shrink-0">
            <ShieldCheck size={22} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              Audit Keamanan &amp; Arsip Sistem
            </h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Pantau jejak audit perubahan data &amp; keamanan sistem. Arsip Alumni, Mutasi, dan Riwayat GTK kini terintegrasi di Master Data; Riwayat Keuangan ada di modul Keuangan.
            </p>
          </div>
        </div>
      </div>

      {/* Sub-Navigation Mobile */}
      <div className="md:hidden bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs">
        <CustomDropdown
          id="riwayat-subtab-mobile"
          label="Pilih Tampilan Audit Sistem:"
          value={activeSubTab}
          onChange={(val) => setActiveSubTab(normalizeAuditSubTab(val))}
          options={subTabs.map((tab) => ({ value: tab.id, label: tab.label }))}
          placeholder="Pilih Menu Audit..."
        />
      </div>

      {/* Sub Tabs Desktop */}
      <div className="hidden md:flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {subTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id as 'dashboard' | 'log-audit')}
              className={`min-h-[42px] flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-slate-200/80'
              }`}
            >
              <Icon size={15} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeSubTab === 'dashboard' && (
        <div className="space-y-6 animate-in fade-in">
          {/* KPI Audit */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div
              onClick={() => setActiveSubTab('log-audit')}
              className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs hover:border-violet-300 transition cursor-pointer group space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Total Log Audit Keamanan</span>
                <ShieldCheck size={18} className="text-violet-600 group-hover:scale-110 transition" />
              </div>
              <div className="text-3xl font-black text-slate-900">{auditLogsCount} Log</div>
              <p className="text-[11px] text-slate-500">Aktivitas baca, ubah, hapus &amp; login terverifikasi</p>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Status Integritas Data</span>
                <Lock size={18} className="text-emerald-600" />
              </div>
              <div className="text-2xl font-black text-emerald-700">Terlindungi RBAC</div>
              <p className="text-[11px] text-slate-500">Audit trail aktif untuk semua mutasi data inti</p>
            </div>

            <div
              onClick={() => setActiveSubTab('log-audit')}
              className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs hover:border-indigo-300 transition cursor-pointer group space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Buka Log Aktivitas Lengkap</span>
                <Activity size={18} className="text-indigo-600 group-hover:scale-110 transition" />
              </div>
              <div className="text-lg font-black text-indigo-700 flex items-center gap-1 pt-1">
                <span>Inspeksi Jejak Audit</span>
                <ArrowUpRight size={16} />
              </div>
              <p className="text-[11px] text-slate-500">Filter log berdasarkan modul, aksi &amp; pengguna</p>
            </div>
          </div>

          {/* Pintasan ke Modul Induk */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <FileCheck2 size={18} className="text-indigo-600" />
                Lokasi Baru Arsip Domain Sekolah (Pintasan Cepat)
              </h3>
              <span className="text-[11px] font-semibold text-slate-500">
                Data historis telah dipindahkan ke modul induk masing-masing agar lebih rapi
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <button
                type="button"
                onClick={() => navigateToModule('master-data', 'alumni')}
                className="text-left p-4 rounded-2xl bg-indigo-50/70 border border-indigo-100 hover:bg-indigo-100/70 transition cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between text-indigo-800 font-black">
                  <span className="flex items-center gap-1.5">
                    <Database size={14} /> Data Alumni
                  </span>
                  <ArrowUpRight size={14} />
                </div>
                <div className="text-lg font-black text-indigo-950">{alumniCount} Alumni</div>
                <p className="text-[11px] text-indigo-700">Dikelola di Master Data → Data Alumni</p>
              </button>

              <button
                type="button"
                onClick={() => navigateToModule('master-data', 'mutasi')}
                className="text-left p-4 rounded-2xl bg-rose-50/70 border border-rose-100 hover:bg-rose-100/70 transition cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between text-rose-800 font-black">
                  <span className="flex items-center gap-1.5">
                    <Database size={14} /> Mutasi &amp; Keluar
                  </span>
                  <ArrowUpRight size={14} />
                </div>
                <div className="text-lg font-black text-rose-950">{mutasiCount} Catatan</div>
                <p className="text-[11px] text-rose-700">Dikelola di Master Data → Mutasi &amp; Keluar</p>
              </button>

              <button
                type="button"
                onClick={() => navigateToModule('master-data', 'riwayat-guru')}
                className="text-left p-4 rounded-2xl bg-sky-50/70 border border-sky-100 hover:bg-sky-100/70 transition cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between text-sky-800 font-black">
                  <span className="flex items-center gap-1.5">
                    <Database size={14} /> Riwayat Guru &amp; Staf
                  </span>
                  <ArrowUpRight size={14} />
                </div>
                <div className="text-lg font-black text-sky-950">Portofolio GTK</div>
                <p className="text-[11px] text-sky-700">Dikelola di Master Data → Riwayat Guru &amp; Staf</p>
              </button>

              <button
                type="button"
                onClick={() => navigateToModule('keuangan', 'riwayat-keuangan')}
                className="text-left p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 hover:bg-emerald-100/70 transition cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between text-emerald-800 font-black">
                  <span className="flex items-center gap-1.5">
                    <CreditCard size={14} /> Riwayat Keuangan
                  </span>
                  <ArrowUpRight size={14} />
                </div>
                <div className="text-lg font-black text-emerald-950">
                  {totalHistorisKas === 0 ? 'Rp 0' : `Rp ${totalHistorisKas.toLocaleString('id-ID')}`}
                </div>
                <p className="text-[11px] text-emerald-700">Dikelola di Keuangan → Riwayat Keuangan</p>
              </button>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'log-audit' && <LogAuditDigitalTab />}
    </div>
  );
}
