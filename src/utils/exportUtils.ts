import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AppConfig, GenericRecord, Question, UserAccount } from '../types/index';
import { GradedQuestionDetail, stripHtml } from './scoring';

export function formatRupiah(val: unknown): string {
  const num = Number(String(val ?? '0').replace(/[^0-9.-]/g, '')) || 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(num);
}

export function sanitizeSheetName(name: string): string {
  return name.replace(/[\\/?*[\]:]/g, '_').slice(0, 31) || 'Sheet1';
}

export function exportGenericExcel(
  filename: string,
  sheetName: string,
  columns: string[],
  rows: GenericRecord[]
): void {
  const formattedRows = rows.map(row => {
    const obj: Record<string, string | number | boolean> = {};
    columns.forEach(col => {
      obj[col] = row[col] ?? '';
    });
    return obj;
  });
  const ws = XLSX.utils.json_to_sheet(formattedRows, { header: columns });
  ws['!cols'] = columns.map(c => ({ wch: Math.max(14, Math.min(38, c.length + 6)) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName(sheetName));
  const safeFile = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(wb, safeFile);
}

export function downloadTemplateExcel(schemaKey: string, columns: string[]): void {
  const sampleRow: Record<string, string> = {};
  columns.forEach(col => {
    sampleRow[col] = '';
  });
  const ws = XLSX.utils.json_to_sheet([sampleRow], { header: columns });
  ws['!cols'] = columns.map(c => ({ wch: Math.max(14, Math.min(34, c.length + 5)) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName(schemaKey));
  XLSX.writeFile(wb, `Template_${schemaKey.replace(/\s+/g, '_')}.xlsx`);
}

export async function importExcelRows(
  file: File,
  expectedColumns?: string[]
): Promise<Record<string, string>[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return [];
  const ws = wb.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });

  return rawRows
    .map(raw => {
      const cleaned: Record<string, string> = {};
      if (expectedColumns && expectedColumns.length > 0) {
        const lowerMap = new Map<string, string>();
        Object.keys(raw).forEach(k => lowerMap.set(k.trim().toLowerCase(), k));
        expectedColumns.forEach(col => {
          const matchedKey = lowerMap.get(col.trim().toLowerCase());
          cleaned[col] = matchedKey ? String(raw[matchedKey] ?? '').trim() : '';
        });
      } else {
        Object.entries(raw).forEach(([k, v]) => {
          cleaned[k.trim()] = String(v ?? '').trim();
        });
      }
      return cleaned;
    })
    .filter(row => Object.values(row).some(v => v !== ''));
}

export interface MultiSheetSchemaEntry {
  key: string;
  columns: string[];
}

export function downloadMultiSheetTemplateWorkbook(schemas: MultiSheetSchemaEntry[]): void {
  const wb = XLSX.utils.book_new();
  schemas.forEach(({ key, columns }) => {
    const sampleRow: Record<string, string> = {};
    columns.forEach(c => {
      sampleRow[c] = '';
    });
    const ws = XLSX.utils.json_to_sheet([sampleRow], { header: columns });
    ws['!cols'] = columns.map(c => ({ wch: Math.max(14, Math.min(32, c.length + 5)) }));
    XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName(key));
  });
  XLSX.writeFile(wb, 'Template_Master_Semua_Sheet_SISTA.xlsx');
}

export function exportAllSheetsWorkbook(
  entries: Array<{ key: string; columns: string[]; rows: GenericRecord[] }>
): void {
  const wb = XLSX.utils.book_new();
  entries.forEach(({ key, columns, rows }) => {
    const formatted =
      rows.length > 0
        ? rows.map(r => {
            const obj: Record<string, string | number | boolean> = {};
            columns.forEach(c => {
              obj[c] = r[c] ?? '';
            });
            return obj;
          })
        : [
            columns.reduce<Record<string, string>>((acc, c) => {
              acc[c] = '';
              return acc;
            }, {})
          ];
    const ws = XLSX.utils.json_to_sheet(formatted, { header: columns });
    ws['!cols'] = columns.map(c => ({ wch: Math.max(14, Math.min(34, c.length + 5)) }));
    XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName(key));
  });
  XLSX.writeFile(wb, `Backup_Database_Lengkap_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export interface ParsedMultiSheetResult {
  matched: Array<{ key: string; sheetName: string; rows: Record<string, string>[] }>;
  unmatchedSheets: string[];
}

export async function parseMultiSheetWorkbook(
  file: File,
  schemas: MultiSheetSchemaEntry[]
): Promise<ParsedMultiSheetResult> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });

  const normalizeName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const schemaMap = new Map<string, MultiSheetSchemaEntry>();
  schemas.forEach(sc => {
    schemaMap.set(normalizeName(sc.key), sc);
    schemaMap.set(normalizeName(sanitizeSheetName(sc.key)), sc);
  });

  const matched: Array<{ key: string; sheetName: string; rows: Record<string, string>[] }> = [];
  const unmatchedSheets: string[] = [];

  wb.SheetNames.forEach(sheetName => {
    const schema = schemaMap.get(normalizeName(sheetName));
    if (!schema) {
      unmatchedSheets.push(sheetName);
      return;
    }
    const ws = wb.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
    const parsedRows = rawRows
      .map(raw => {
        const cleaned: Record<string, string> = {};
        const lowerMap = new Map<string, string>();
        Object.keys(raw).forEach(k => lowerMap.set(k.trim().toLowerCase(), k));
        schema.columns.forEach(col => {
          const matchedKey = lowerMap.get(col.trim().toLowerCase());
          cleaned[col] = matchedKey ? String(raw[matchedKey] ?? '').trim() : '';
        });
        return cleaned;
      })
      .filter(row => Object.values(row).some(v => v !== ''));

    if (parsedRows.length > 0) {
      matched.push({ key: schema.key, sheetName, rows: parsedRows });
    }
  });

  return { matched, unmatchedSheets };
}

export interface FilteredResultRowExport {
  no: number;
  studentId: string;
  nisn: string;
  studentName: string;
  studentClass: string;
  subject: string;
  jenisUjian: string;
  statusLabel: string;
  submitTime: string;
  score: number | string;
  violationCount: number;
}

export function exportFilteredResultsExcel(
  rows: FilteredResultRowExport[],
  filterSummary: string
): void {
  const columns = [
    'No',
    'User ID',
    'NISN',
    'Nama Siswa',
    'Kelas',
    'Mata Pelajaran',
    'Jenis Ujian',
    'Status Pengerjaan',
    'Waktu Submit',
    'Nilai Akhir',
    'Pelanggaran'
  ];
  const data = rows.map(r => ({
    No: r.no,
    'User ID': r.studentId,
    NISN: r.nisn || '-',
    'Nama Siswa': r.studentName,
    Kelas: r.studentClass,
    'Mata Pelajaran': r.subject,
    'Jenis Ujian': r.jenisUjian || '-',
    'Status Pengerjaan': r.statusLabel,
    'Waktu Submit': r.submitTime || '-',
    'Nilai Akhir': r.score,
    Pelanggaran: r.violationCount
  }));
  const ws = XLSX.utils.json_to_sheet(data, { header: columns });
  ws['!cols'] = [
    { wch: 6 },
    { wch: 12 },
    { wch: 14 },
    { wch: 28 },
    { wch: 14 },
    { wch: 24 },
    { wch: 16 },
    { wch: 22 },
    { wch: 20 },
    { wch: 12 },
    { wch: 12 }
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap Nilai');
  const safeTag = filterSummary.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 45);
  XLSX.writeFile(wb, `Rekap_Nilai_${safeTag || 'Terfilter'}.xlsx`);
}

export function exportFilteredResultsPdf(
  rows: FilteredResultRowExport[],
  appName: string,
  filterSummary: string
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`${appName || 'SISTA ROMBEL'} — Laporan Rekapitulasi Nilai Ujian`, 14, 15);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(80, 90, 105);
  doc.text(`Filter Aktif: ${filterSummary}   |   Total Data: ${rows.length} baris   |   Dicetak: ${new Date().toLocaleString('id-ID')}`, 14, 21);

  autoTable(doc, {
    startY: 26,
    head: [['No', 'User ID', 'Nama Siswa', 'Kelas', 'Mata Pelajaran', 'Jenis', 'Status', 'Waktu Submit', 'Nilai', 'Pelanggaran']],
    body: rows.map(r => [
      r.no,
      r.studentId,
      r.studentName,
      r.studentClass,
      r.subject,
      r.jenisUjian || '-',
      r.statusLabel,
      r.submitTime || '-',
      String(r.score),
      String(r.violationCount)
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      8: { halign: 'center', fontStyle: 'bold' },
      9: { halign: 'center' }
    }
  });

  const safeTag = filterSummary.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 45);
  doc.save(`Laporan_Nilai_${safeTag || 'Terfilter'}.pdf`);
}

export interface FilteredAnswerExportItem {
  studentId: string;
  nisn: string;
  studentName: string;
  studentClass: string;
  subject: string;
  statusLabel: string;
  finalScore: number;
  details: GradedQuestionDetail[];
}

export function exportFilteredAnswersExcel(
  items: FilteredAnswerExportItem[],
  filterSummary: string
): void {
  const columns = [
    'No',
    'User ID',
    'NISN',
    'Nama Siswa',
    'Kelas',
    'Mata Pelajaran',
    'Status',
    'Nilai Total',
    'No Soal',
    'Tipe Soal',
    'Pertanyaan',
    'Jawaban Siswa',
    'Kunci Jawaban',
    'Skor Soal',
    'Bobot Maks',
    'Status Koreksi'
  ];

  const rows: Record<string, string | number>[] = [];
  let rowNo = 1;
  items.forEach(item => {
    if (item.details.length === 0) {
      rows.push({
        No: rowNo++,
        'User ID': item.studentId,
        NISN: item.nisn || '-',
        'Nama Siswa': item.studentName,
        Kelas: item.studentClass,
        'Mata Pelajaran': item.subject,
        Status: item.statusLabel,
        'Nilai Total': item.finalScore,
        'No Soal': '-',
        'Tipe Soal': '-',
        Pertanyaan: '-',
        'Jawaban Siswa': '(Belum mengerjakan / belum ada jawaban)',
        'Kunci Jawaban': '-',
        'Skor Soal': 0,
        'Bobot Maks': 0,
        'Status Koreksi': item.statusLabel
      });
    } else {
      item.details.forEach(d => {
        rows.push({
          No: rowNo++,
          'User ID': item.studentId,
          NISN: item.nisn || '-',
          'Nama Siswa': item.studentName,
          Kelas: item.studentClass,
          'Mata Pelajaran': item.subject,
          Status: item.statusLabel,
          'Nilai Total': item.finalScore,
          'No Soal': d.no,
          'Tipe Soal': d.type,
          Pertanyaan: stripHtml(d.question),
          'Jawaban Siswa': d.studentAnsDisplay,
          'Kunci Jawaban': d.keyDisplay,
          'Skor Soal': d.point,
          'Bobot Maks': d.maxPoint,
          'Status Koreksi': d.statusText
        });
      });
    }
  });

  const ws = XLSX.utils.json_to_sheet(rows, { header: columns });
  ws['!cols'] = [
    { wch: 6 },
    { wch: 11 },
    { wch: 13 },
    { wch: 24 },
    { wch: 12 },
    { wch: 22 },
    { wch: 18 },
    { wch: 11 },
    { wch: 8 },
    { wch: 13 },
    { wch: 42 },
    { wch: 32 },
    { wch: 28 },
    { wch: 10 },
    { wch: 10 },
    { wch: 18 }
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Jawaban Terfilter');
  const safeTag = filterSummary.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40);
  XLSX.writeFile(wb, `Jawaban_Siswa_${safeTag || 'Terfilter'}.xlsx`);
}

export function exportStudentLjkPdf(
  studentName: string,
  studentId: string,
  studentClass: string,
  subject: string,
  finalScore: number,
  submitTime: string,
  details: GradedQuestionDetail[],
  appName: string
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(`${appName || 'SISTA ROMBEL'} — Lembar Jawaban Komputer (LJK)`, 14, 15);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Nama: ${studentName} (${studentId})   |   Kelas: ${studentClass}`, 14, 22);
  doc.text(`Mapel: ${subject}   |   Submit: ${submitTime || '-'}   |   Nilai Akhir: ${finalScore}`, 14, 27);

  autoTable(doc, {
    startY: 32,
    head: [['No', 'Tipe', 'Pertanyaan', 'Jawaban Siswa', 'Kunci', 'Poin', 'Status']],
    body: details.map(d => [
      d.no,
      d.type,
      stripHtml(d.question).slice(0, 90),
      d.studentAnsDisplay.slice(0, 75),
      d.keyDisplay.slice(0, 60),
      `${d.point}/${d.maxPoint}`,
      d.statusText
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255 },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 18 },
      5: { cellWidth: 15, halign: 'center' },
      6: { cellWidth: 25 }
    }
  });

  doc.save(`LJK_${studentId}_${subject.replace(/\s+/g, '_')}.pdf`);
}

export function exportKartuUjianPdf(students: UserAccount[], config: AppConfig, classFilter: string): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const list = students.filter(s => s.role === 'Siswa' && (classFilter === 'Semua' || s.class === classFilter));
  let y = 14;
  list.forEach((s, idx) => {
    if (idx > 0 && idx % 4 === 0) {
      doc.addPage();
      y = 14;
    }
    doc.setDrawColor(203, 213, 225);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(14, y, 182, 58, 2, 2, 'FD');

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(`KARTU PESERTA UJIAN — ${config.appName || 'SISTA ROMBEL'}`, 20, y + 9);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`ID Peserta / Username Login : ${s.id}`, 20, y + 20);
    doc.text(`Password Login              : ${s.password}`, 20, y + 26);
    doc.text(`Nama Lengkap                : ${s.username}`, 20, y + 32);
    doc.text(`NISN                        : ${s.nisn || '-'}`, 20, y + 38);
    doc.text(`Kelas / Rombel              : ${s.class}`, 20, y + 44);
    doc.text(`Status Akun                 : ${s.isActive ? 'AKTIF' : 'NON-AKTIF'}`, 20, y + 50);

    y += 64;
  });
  doc.save(`Kartu_Ujian_${classFilter.replace(/\s+/g, '_')}.pdf`);
}

export function downloadQuestionTemplateExcel(): void {
  const columns = ['Tipe', 'Pertanyaan', 'Opsi A', 'Opsi B', 'Opsi C', 'Opsi D', 'Opsi E', 'Kunci', 'Bobot'];
  const sample = [
    {
      Tipe: 'PG',
      Pertanyaan: 'Hasil dari 25 x 4 adalah...',
      'Opsi A': '80',
      'Opsi B': '90',
      'Opsi C': '100',
      'Opsi D': '110',
      'Opsi E': '',
      Kunci: 'C',
      Bobot: '10'
    },
    {
      Tipe: 'Esai',
      Pertanyaan: 'Jelaskan langkah menyelesaikan soal cerita pecahan!',
      'Opsi A': '',
      'Opsi B': '',
      'Opsi C': '',
      'Opsi D': '',
      'Opsi E': '',
      Kunci: 'Rubrik penilaian guru',
      Bobot: '20'
    }
  ];
  const ws = XLSX.utils.json_to_sheet(sample, { header: columns });
  ws['!cols'] = columns.map(() => ({ wch: 22 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template Soal');
  XLSX.writeFile(wb, 'Template_Import_Bank_Soal.xlsx');
}

export function exportQuestionsToExcel(questions: Question[], label: string): void {
  const columns = ['No', 'ExamID', 'Tipe', 'Pertanyaan', 'Opsi / Pernyataan', 'Kunci', 'Bobot', 'Wajib'];
  const rows = questions.map((q, i) => ({
    No: i + 1,
    ExamID: q.examId,
    Tipe: q.type,
    Pertanyaan: stripHtml(q.content),
    'Opsi / Pernyataan': Array.isArray(q.options)
      ? q.options
          .map(o => (typeof o === 'string' ? o : `${o.q} => ${o.a}`))
          .join(' | ')
      : '',
    Kunci: q.key,
    Bobot: q.point,
    Wajib: q.isRequired ? 'Ya' : 'Tidak'
  }));
  exportGenericExcel(`Bank_Soal_${label.replace(/\s+/g, '_')}.xlsx`, 'Bank Soal', columns, rows);
}
