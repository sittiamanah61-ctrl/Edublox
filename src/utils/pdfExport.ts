import { jsPDF } from 'jspdf';
import type { AppConfig, QuizQuestion } from '../types/game';

export interface ExportQuestionsPdfOptions {
  questions: QuizQuestion[];
  appConfig: AppConfig;
  includeAnswers: boolean;
  scopeLabel?: string;
  fileName?: string;
}

export function sanitizePdfText(input: string | number | undefined | null): string {
  if (input === undefined || input === null) return '';
  return String(input)
    .replace(/\u00A0/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[–—−]/g, '-')
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[“”„‟]/g, '"')
    .replace(/[•·●○]/g, '-')
    .replace(/…/g, '...')
    .replace(/×/g, 'x')
    .replace(/÷/g, '/')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/≠/g, '!=')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, '');
}

function slugifyFilePart(text: string): string {
  return sanitizePdfText(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

export function exportQuestionsToPdf({
  questions,
  appConfig,
  includeAnswers,
  scopeLabel = 'Semua Gedung & Bab',
  fileName,
}: ExportQuestionsPdfOptions): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 16;

  let cursorY = 14;

  // Header Banner
  const bannerHeight = 28;
  doc.setFillColor(includeAnswers ? 88 : 30, includeAnswers ? 28 : 58, includeAnswers ? 135 : 138);
  doc.roundedRect(marginX, cursorY, contentWidth, bannerHeight, 3, 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(
    sanitizePdfText(`${appConfig.appName || 'EDUBLOX CITY BY SITTY'} - BANK SOAL`),
    marginX + 5,
    cursorY + 8
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    sanitizePdfText(`${appConfig.subjectName} | ${appConfig.className}`),
    marginX + 5,
    cursorY + 14.5
  );

  const modeLabel = includeAnswers
    ? 'EDISI GURU: SOAL, KUNCI JAWABAN & PEMBAHASAN'
    : 'LEMBAR SOAL SISWA (TANPA KUNCI JAWABAN)';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(modeLabel, marginX + 5, cursorY + 20.5);

  const dateStr = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const rightMeta = sanitizePdfText(`Cakupan: ${scopeLabel} | ${questions.length} Soal | ${dateStr}`);
  doc.text(rightMeta, pageWidth - marginX - 5, cursorY + 24.5, { align: 'right' });

  cursorY += bannerHeight + 5;

  // Student Identity Box (Worksheet mode)
  if (!includeAnswers) {
    doc.setDrawColor(203, 213, 225);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(marginX, cursorY, contentWidth, 16, 2, 2, 'FD');

    doc.setTextColor(30, 41, 59);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('Nama Siswa : ________________________________________', marginX + 4, cursorY + 6.5);
    doc.text('Kelas : ___________________', marginX + 118, cursorY + 6.5);
    doc.text('Kelompok / Absen : _______________________', marginX + 4, cursorY + 12.5);
    doc.text('Skor / Nilai : _____________', marginX + 118, cursorY + 12.5);

    cursorY += 21;
  }

  const ensureSpace = (neededHeight: number) => {
    if (cursorY + neededHeight > bottomLimit) {
      doc.addPage();
      cursorY = 16;
    }
  };

  questions.forEach((q, idx) => {
    const num = idx + 1;
    const metaText = sanitizePdfText(
      `Soal #${num}  |  ${q.kodeGedung} - ${q.bab}  |  Tingkat: ${q.tingkatKesulitan}`
    );
    const subText = sanitizePdfText(`Materi: ${q.materi}${q.submateri ? ` (${q.submateri})` : ''}`);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    const questionLines = doc.splitTextToSize(sanitizePdfText(`${num}. ${q.pertanyaan}`), contentWidth);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const optionEntries: { label: 'A' | 'B' | 'C' | 'D'; lines: string[] }[] = [
      { label: 'A', lines: doc.splitTextToSize(sanitizePdfText(q.pilihanA), contentWidth - 9) },
      { label: 'B', lines: doc.splitTextToSize(sanitizePdfText(q.pilihanB), contentWidth - 9) },
      { label: 'C', lines: doc.splitTextToSize(sanitizePdfText(q.pilihanC), contentWidth - 9) },
      { label: 'D', lines: doc.splitTextToSize(sanitizePdfText(q.pilihanD), contentWidth - 9) },
    ];

    const lineHeightStem = 4.6;
    const lineHeightOpt = 4.3;
    const optionBlockHeight = optionEntries.reduce(
      (sum, opt) => sum + opt.lines.length * lineHeightOpt + 1.2,
      0
    );

    let answerBoxHeight = 0;
    let explanationLines: string[] = [];
    let refLines: string[] = [];
    if (includeAnswers) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      explanationLines = doc.splitTextToSize(
        sanitizePdfText(`Pembahasan: ${q.pembahasan || '-'}`),
        contentWidth - 8
      );
      refLines = q.referensiSumber
        ? doc.splitTextToSize(
            sanitizePdfText(`Referensi: ${q.referensiSumber}`),
            contentWidth - 8
          )
        : [];
      answerBoxHeight = 7 + explanationLines.length * 3.9 + refLines.length * 3.8 + 3;
    }

    const totalBlockHeight =
      5 + // meta
      4.5 + // submateri
      questionLines.length * lineHeightStem +
      2 +
      optionBlockHeight +
      (includeAnswers ? answerBoxHeight + 2 : 0) +
      5; // spacing + divider

    ensureSpace(Math.min(totalBlockHeight, bottomLimit - 16));

    // Meta line
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(37, 99, 235);
    doc.text(metaText, marginX, cursorY);
    cursorY += 4;

    // Submateri line
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(subText, marginX, cursorY);
    cursorY += 4.8;

    // Question stem
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    questionLines.forEach((line: string) => {
      ensureSpace(lineHeightStem + 4);
      doc.text(line, marginX, cursorY);
      cursorY += lineHeightStem;
    });
    cursorY += 1.5;

    // Options
    doc.setFontSize(9.5);
    optionEntries.forEach((opt) => {
      const optHeight = opt.lines.length * lineHeightOpt + 1.2;
      ensureSpace(optHeight + 2);
      const isCorrect = includeAnswers && q.kunciJawaban === opt.label;

      doc.setFont('helvetica', isCorrect ? 'bold' : 'bold');
      if (isCorrect) {
        doc.setTextColor(5, 150, 105);
      } else {
        doc.setTextColor(51, 65, 85);
      }
      doc.text(`${opt.label}.`, marginX + 2, cursorY);

      doc.setFont('helvetica', isCorrect ? 'bold' : 'normal');
      opt.lines.forEach((line, lIdx) => {
        doc.text(line, marginX + 8.5, cursorY + lIdx * lineHeightOpt);
      });
      cursorY += opt.lines.length * lineHeightOpt + 1.2;
    });

    // Answer key & explanation box (Teacher edition)
    if (includeAnswers) {
      ensureSpace(answerBoxHeight + 2);
      doc.setDrawColor(167, 243, 208);
      doc.setFillColor(236, 253, 245);
      doc.roundedRect(marginX, cursorY + 1, contentWidth, answerBoxHeight, 2, 2, 'FD');

      let boxY = cursorY + 5.8;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(6, 95, 70);
      doc.text(sanitizePdfText(`Kunci Jawaban: ${q.kunciJawaban}`), marginX + 4, boxY);
      boxY += 4.5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(30, 41, 59);
      explanationLines.forEach((line) => {
        doc.text(line, marginX + 4, boxY);
        boxY += 3.9;
      });

      if (refLines.length > 0) {
        doc.setTextColor(71, 85, 105);
        refLines.forEach((line) => {
          doc.text(line, marginX + 4, boxY);
          boxY += 3.8;
        });
      }

      cursorY += answerBoxHeight + 3;
    }

    // Divider
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, cursorY + 1, pageWidth - marginX, cursorY + 1);
    cursorY += 5.5;
  });

  // Page footers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, pageHeight - 12, pageWidth - marginX, pageHeight - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      sanitizePdfText(`${appConfig.appName || 'EDUBLOX CITY BY SITTY'} - ${appConfig.subjectName} (${appConfig.className})`),
      marginX,
      pageHeight - 7.5
    );
    doc.text(`Halaman ${p} dari ${totalPages}`, pageWidth - marginX, pageHeight - 7.5, {
      align: 'right',
    });
  }

  const scopeSlug = slugifyFilePart(scopeLabel) || 'semua_gedung';
  const defaultFileName = includeAnswers
    ? `soal_kunci_guru_${scopeSlug}.pdf`
    : `lembar_soal_siswa_${scopeSlug}.pdf`;
  const finalName = fileName || defaultFileName;
  doc.save(finalName);
  return finalName;
}
