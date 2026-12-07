import * as XLSX from 'xlsx';
import { SIBERIKA_ALL_53_MENUS, SIBERIKA_CATEGORIES } from './siberikaMenuData';
import { MASTER_TABLES_137 } from './masterDatabase137';

export function downloadMenuStructureExcel(): void {
  const wb = XLSX.utils.book_new();

  const menuRows = SIBERIKA_ALL_53_MENUS.flatMap((menu) => {
    const subs = Array.isArray(menu.subMenus) && menu.subMenus.length > 0
      ? menu.subMenus
      : [{ id: '-', label: '(Halaman Utama)' }];
    return subs.map((sub, sIdx) => ({
      NoUrutMenu: menu.no,
      MenuID: menu.id,
      NamaMenu: menu.label,
      Kategori: menu.category,
      SubMenuNo: sIdx + 1,
      SubMenuID: sub.id,
      NamaSubMenu: sub.label,
      Deskripsi: menu.description,
    }));
  });

  const tableRows = MASTER_TABLES_137.map((tbl) => ({
    TableID: tbl.id,
    NamaSheetTabel: tbl.name,
    Kategori: tbl.category,
    PrimaryKey: tbl.primaryKey,
    JumlahKolom: tbl.headers.length,
    DaftarKolomKanonik: tbl.headers.join(' | '),
    Deskripsi: tbl.description,
  }));

  const categoryRows = SIBERIKA_CATEGORIES.map((cat, idx) => {
    const menusInCat = SIBERIKA_ALL_53_MENUS.filter((m) => m.category === cat);
    return {
      No: idx + 1,
      KategoriMenu: cat,
      JumlahModul: menusInCat.length,
      DaftarMenu: menusInCat.map((m) => m.label).join(', '),
    };
  });

  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(menuRows), '1. MENU & SUBMENU');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tableRows), '2. MASTER DATABASE');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(categoryRows), '3. RINGKASAN KATEGORI');

  XLSX.writeFile(wb, 'SISTA_ROMBEL_Struktur_Menu_Database.xlsx');
}
