import React, { useState, useEffect } from 'react';
import { 
  Settings as SettingsIcon, Shield, Sliders, Globe, Calendar, 
  Newspaper, Image, FileInput, Database, FileSpreadsheet,
  Wrench, Link2, Check
} from 'lucide-react';
import Settings from './Settings';
import MasterDatabaseViewer from '../components/audit/MasterDatabaseViewer';
import RoleAccessMatrix from '../components/pengaturan/RoleAccessMatrix';
import KonfigurasiUmumTab from '../components/pengaturan/KonfigurasiUmumTab';
import CmsPublikTab from '../components/pengaturan/CmsPublikTab';
import JadwalKegiatanTab from '../components/pengaturan/JadwalKegiatanTab';
import KelolaBeritaTab from '../components/pengaturan/KelolaBeritaTab';
import MediaUnduhanTab from '../components/pengaturan/MediaUnduhanTab';
import KonfigurasiFormTab from '../components/pengaturan/KonfigurasiFormTab';
import { MASTER_TABLES_137 } from '../data/masterDatabase137';
import { downloadMenuStructureExcel } from '../data/menuDataStructureExport';
import CustomDropdown from '../components/common/CustomDropdown';
import { initDatabaseCleanup } from '../utils/databaseCleanup';
import SupabaseConfigTab from '../components/pengaturan/SupabaseConfigTab';
import ModuleZipDownloadButton from '../components/common/ModuleZipDownloadButton';
import { useActiveRole } from '../lib/permissions';

interface PengaturanPageProps {
  initialSubTab?: string;
}

const normalizePengaturanSubTab = (sub?: string): string => {
  const clean = String(sub || '').toLowerCase().trim();
  if (clean === 'profil-npsn' || clean === 'tahun-semester' || clean === 'konfigurasi-umum') return 'konfigurasi-umum';
  if (clean === 'hak-akses') return 'hak-akses';
  if (clean === 'integrasi-gas' || clean === 'settings') return 'settings';
  if (clean === 'supabase' || clean === 'koneksi-supabase' || clean === 'api-supabase') return 'supabase';
  if (clean === 'preferensi' || clean === 'cms-publik') return 'cms-publik';
  if (clean === 'database-master' || clean === 'jadwal-kegiatan' || clean === 'kelola-berita' || clean === 'media-unduhan' || clean === 'konfigurasi-form') return clean;
  return 'settings';
};

export default function PengaturanPage({ initialSubTab }: PengaturanPageProps = {}) {
  const { role } = useActiveRole();
  const isAdminRole =
    role.level <= 2 ||
    ['RL-001', 'RL-002', 'RL-003', 'RL-004'].includes(role.id) ||
    Boolean(role.generalActions?.canManageSettings);

  const [copiedPenilaianLink, setCopiedPenilaianLink] = useState(false);

  const handleCopyPenilaianLink = async () => {
    const targetUrl = `${window.location.origin}/?page=penilaian-non-dapodik`;
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopiedPenilaianLink(true);
      setTimeout(() => setCopiedPenilaianLink(false), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = targetUrl;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedPenilaianLink(true);
      setTimeout(() => setCopiedPenilaianLink(false), 2500);
    }
  };

  const [activeSubTab, setActiveSubTab] = useState(() => {
    const normalized = normalizePengaturanSubTab(initialSubTab);
    return normalized === 'supabase' && !isAdminRole ? 'settings' : normalized;
  });

  useEffect(() => {
    if (initialSubTab) {
      const normalized = normalizePengaturanSubTab(initialSubTab);
      setActiveSubTab(normalized === 'supabase' && !isAdminRole ? 'settings' : normalized);
    }
  }, [initialSubTab, isAdminRole]);

  const totalSheets = MASTER_TABLES_137.length;

  const subTabs = [
    { id: 'settings', label: 'Integrasi Spreadsheet & GAS', icon: SettingsIcon },
    ...(isAdminRole ? [{ id: 'supabase', label: 'Koneksi API & Database Supabase', icon: Database }] : []),
    { id: 'database-master', label: `Master Database (${totalSheets} Tabel)`, icon: Database },
    { id: 'hak-akses', label: 'Hak Akses & Role', icon: Shield },
    { id: 'konfigurasi-umum', label: 'Konfigurasi Umum', icon: Sliders },
    { id: 'cms-publik', label: 'CMS Portal Publik', icon: Globe },
    { id: 'jadwal-kegiatan', label: 'Jadwal & Kalender Kerja', icon: Calendar },
    { id: 'kelola-berita', label: 'Kelola Berita & Pengumuman', icon: Newspaper },
    { id: 'media-unduhan', label: 'Media Galeri & Unduhan', icon: Image },
    { id: 'konfigurasi-form', label: 'Konfigurasi Form SPMB', icon: FileInput },
  ];

  return (
    <div className="space-y-6 w-full pb-12">
      {/* Title & Direct Actions */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shrink-0">
            <SettingsIcon size={22} />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              Pengaturan Sistem &amp; Profil Sekolah
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Integrasi Google Apps Script, koneksi database Supabase, hak akses role, dan konfigurasi portal.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          {isAdminRole && (
            <ModuleZipDownloadButton
              bundleId="superadmin"
              label="Unduh ZIP Superadmin"
              fileName="superadmin-bundle.zip"
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 flex-1 sm:flex-initial"
            />
          )}
          {isAdminRole && (
            <ModuleZipDownloadButton
              bundleId="tampilan"
              label="Unduh ZIP Tampilan"
              fileName="tampilan-bundle.zip"
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 flex-1 sm:flex-initial"
            />
          )}
          {isAdminRole && (
            <button
              type="button"
              onClick={handleCopyPenilaianLink}
              className="min-h-[42px] flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 flex-1 sm:flex-initial"
              title="Salin tautan form Penilaian Non-Dapodik"
            >
              {copiedPenilaianLink ? <Check size={15} /> : <Link2 size={15} />}
              <span>{copiedPenilaianLink ? 'Link Tersalin' : 'Salin Link Penilaian'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => initDatabaseCleanup()}
            className="min-h-[42px] flex items-center justify-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 flex-1 sm:flex-initial"
            title="Bersihkan baris duplikat, baris kosong & pulihkan relasi tabel"
          >
            <Wrench size={15} />
            <span>Rapikan Duplikasi</span>
          </button>

          <button
            type="button"
            onClick={downloadMenuStructureExcel}
            className="min-h-[42px] flex items-center justify-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 flex-1 sm:flex-initial"
            title="Unduh file Excel pemetaan struktur menu dan tabel master"
          >
            <FileSpreadsheet size={15} />
            <span>Unduh Struktur (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Sub-Navigation: Mobile Dropdown Selector & Desktop Pill Tabs */}
      <div className="md:hidden bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs">
        <CustomDropdown
          id="pengaturan-subtab-mobile"
          label="Pilih Sub-Menu Pengaturan:"
          value={activeSubTab}
          onChange={(val) => setActiveSubTab(val)}
          options={subTabs.map(tab => ({ value: tab.id, label: tab.label }))}
          placeholder="Pilih Sub-Menu..."
        />
      </div>

      {/* Sub Tabs */}
      <div className="hidden md:flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {subTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all whitespace-nowrap active:scale-95 ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                  : 'bg-white/80 text-slate-600 hover:bg-white hover:text-indigo-600 border border-slate-200/80'
              }`}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeSubTab === 'database-master' && <MasterDatabaseViewer />}
      {activeSubTab === 'settings' && <Settings />}
      {activeSubTab === 'supabase' && <SupabaseConfigTab />}
      {activeSubTab === 'hak-akses' && <RoleAccessMatrix />}
      {activeSubTab === 'konfigurasi-umum' && <KonfigurasiUmumTab />}
      {activeSubTab === 'cms-publik' && <CmsPublikTab />}
      {activeSubTab === 'jadwal-kegiatan' && <JadwalKegiatanTab />}
      {activeSubTab === 'kelola-berita' && <KelolaBeritaTab />}
      {activeSubTab === 'media-unduhan' && <MediaUnduhanTab />}
      {activeSubTab === 'konfigurasi-form' && <KonfigurasiFormTab />}
    </div>
  );
}
