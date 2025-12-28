
import React, { useState, useEffect } from 'react';
import { db } from '../services/mockDb';
import { Grade, User, Student, UserRole, ActivityMetadata } from '../types';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { SCHOOL_NAME, SCHOOL_ADDRESS, Icons } from '../constants';

const StudentDashboard: React.FC<{ user: User; activeTab: string }> = ({ user, activeTab }) => {
  const [grades, setGrades] = useState<any[]>([]);
  const [summaryGrade, setSummaryGrade] = useState<Grade | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<any | null>(null);

  useEffect(() => {
    const studentGrades = db.getStudentGrades(user.id);
    const allGrades = db.getGrades();
    const SUMMARY_ID = `SUMMARY_${user.className}`;
    const summary = allGrades.find(g => g.studentId === user.id && g.assignmentId === SUMMARY_ID);
    
    setGrades(studentGrades);
    setSummaryGrade(summary || null);
    setLoading(false);
  }, [user.id, user.className]);

  const generatePDF = () => {
    const doc = new jsPDF();
    const student = db.getStudents().find(s => s.id === user.id);
    if (!student) return;

    const waliKelas = db.getTeachers().find(t => t.role === UserRole.HOMEROOM && t.className === student.className);

    // 1. Header Sekolah (KOP SURAT)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(SCHOOL_NAME.toUpperCase(), 105, 15, { align: 'center' });
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(SCHOOL_ADDRESS, 105, 21, { align: 'center' });
    doc.setLineWidth(0.8);
    doc.line(20, 25, 190, 25);
    doc.setLineWidth(0.2);
    doc.line(20, 26, 190, 26);

    // 2. Identitas Siswa
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('LAPORAN HASIL BELAJAR (RAPOR)', 105, 35, { align: 'center' });

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('Nama Peserta Didik', 20, 45);
    doc.text(`: ${student.name}`, 55, 45);
    doc.text('NISN / NIS', 20, 50);
    doc.text(`: ${student.nis}`, 55, 50);
    doc.text('Sekolah', 20, 55);
    doc.text(`: ${SCHOOL_NAME}`, 55, 55);

    doc.text('Kelas', 130, 45);
    doc.text(`: ${student.className}`, 155, 45);
    doc.text('Semester', 130, 50);
    doc.text(': 1 (Ganjil)', 155, 50);
    doc.text('Tahun Pelajaran', 130, 55);
    doc.text(': 2023/2024', 155, 55);

    // 3. Tabel Nilai
    const tableData = grades.map((item: any, idx: number) => [
      idx + 1,
      item.subjectName,
      item.kkm,
      item.grade?.daily || 0,
      item.grade?.assignment || 0,
      item.grade?.report || 0,
      (item.grade?.report || 0) >= item.kkm ? 'Tuntas' : 'Perlu Bimbingan'
    ]);

    autoTable(doc, {
      startY: 65,
      head: [['No', 'Mata Pelajaran', 'KKM', 'Rerata UH', 'Rerata Tugas', 'Nilai Rapor', 'Keterangan']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [63, 81, 181], halign: 'center', fontSize: 9 },
      styles: { fontSize: 8 },
      columnStyles: {
        0: { halign: 'center' },
        2: { halign: 'center' },
        3: { halign: 'center' },
        4: { halign: 'center' },
        5: { halign: 'center', fontStyle: 'bold' }
      }
    });

    let currentY = (doc as any).lastAutoTable.finalY + 10;

    // 4. Ekstrakurikuler & Absensi
    doc.setFont('helvetica', 'bold').setFontSize(9);
    doc.text('A. Kegiatan Ekstrakurikuler', 20, currentY);
    const ekskulData = summaryGrade?.extracurricular?.map((e, idx) => [idx + 1, e.name, e.grade]) || [['-', '-', '-']];
    autoTable(doc, {
      startY: currentY + 2,
      head: [['No', 'Kegiatan Ekstrakurikuler', 'Nilai']],
      body: ekskulData,
      theme: 'grid',
      headStyles: { fillColor: [100, 116, 139], fontSize: 8 },
      styles: { fontSize: 8 },
      tableWidth: 100,
      margin: { left: 20 }
    });

    const absensiY = currentY;
    doc.text('B. Ketidakhadiran', 130, absensiY);
    doc.setFont('helvetica', 'normal').setFontSize(8);
    doc.text(`Sakit : ${summaryGrade?.attendance?.sick || 0} hari`, 130, absensiY + 7);
    doc.text(`Izin : ${summaryGrade?.attendance?.excused || 0} hari`, 130, absensiY + 12);
    doc.text(`Alpa : ${summaryGrade?.attendance?.absent || 0} hari`, 130, absensiY + 17);

    currentY = Math.max((doc as any).lastAutoTable.finalY + 10, absensiY + 25);
    doc.setFont('helvetica', 'bold').text('C. Catatan Wali Kelas:', 20, currentY);
    doc.setFont('helvetica', 'italic').setFontSize(8);
    doc.text(summaryGrade?.notes || 'Tetap semangat dalam belajar dan pertahankan prestasimu!', 20, currentY + 5, { maxWidth: 170 });

    // 5. Tanda Tangan
    currentY += 25;
    doc.setFont('helvetica', 'normal').setFontSize(9);
    doc.text('Mengetahui,', 30, currentY);
    doc.text('Orang Tua/Wali,', 30, currentY + 5);

    doc.text('Kota Cerdas, 20 Des 2023', 140, currentY);
    doc.text('Wali Kelas,', 140, currentY + 5);

    currentY += 25;
    doc.text('( ................................ )', 25, currentY);
    doc.setFont('helvetica', 'bold');
    doc.text(waliKelas?.name || '................................', 135, currentY);

    doc.save(`Rapor_${student.name.replace(/\s+/g, '_')}.pdf`);
  };

  if (activeTab === 'assignments') {
    return (
      <div className="space-y-6 animate-in fade-in">
        <h2 className="text-2xl font-black text-slate-800">Daftar Aktivitas & Tugas</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {grades.map((item, idx) => (
            <div key={idx} className="bg-white rounded-3xl border p-6 shadow-sm">
               <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center font-bold">{item.subjectName.charAt(0)}</div>
                  <h3 className="font-bold text-slate-800">{item.subjectName}</h3>
               </div>
               <div className="space-y-3">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Ulangan Harian (UH)</p>
                  {item.metadata?.harian.length > 0 ? item.metadata.harian.map((h:any, i:number) => {
                    const score = item.grade?.dailyDetail?.[i];
                    return (
                      <div key={i} className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100">
                        <div className="flex flex-col">
                           <span className="text-xs font-bold text-slate-700">{h.name}</span>
                           <span className="text-[9px] text-slate-400 font-black uppercase">{h.code}</span>
                        </div>
                        {score > 0 ? (
                          <span className="bg-emerald-100 text-emerald-600 px-3 py-1 rounded-lg text-xs font-black">{score}</span>
                        ) : (
                          <span className="bg-rose-100 text-rose-600 px-3 py-1 rounded-lg text-[9px] font-black uppercase">Belum Ada Nilai</span>
                        )}
                      </div>
                    );
                  }) : <p className="text-xs text-slate-400 italic">Belum ada UH yang didefinisikan.</p>}

                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-4">Penugasan (Tugas)</p>
                  {item.metadata?.tugas.length > 0 ? item.metadata.tugas.map((t:any, i:number) => {
                    const score = item.grade?.assignmentDetail?.[i];
                    return (
                      <div key={i} className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100">
                        <div className="flex flex-col">
                           <span className="text-xs font-bold text-slate-700">{t.name}</span>
                           <span className="text-[9px] text-slate-400 font-black uppercase">{t.code}</span>
                        </div>
                        {score > 0 ? (
                          <span className="bg-indigo-100 text-indigo-600 px-3 py-1 rounded-lg text-xs font-black">{score}</span>
                        ) : (
                          <span className="bg-amber-100 text-amber-600 px-3 py-1 rounded-lg text-[9px] font-black uppercase">Belum Dikumpulkan</span>
                        )}
                      </div>
                    );
                  }) : <p className="text-xs text-slate-400 italic">Belum ada tugas yang didefinisikan.</p>}
               </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12">
      {/* Halo Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-8 rounded-3xl border border-slate-100 shadow-xl">
        <div>
          <h2 className="text-3xl font-black text-slate-800 tracking-tight">Halo, {user.name}! 👋</h2>
          <p className="text-slate-500 font-medium">Lihat ringkasan nilai rapor semester 1 milikmu di bawah ini.</p>
        </div>
        <button 
          onClick={generatePDF}
          className="bg-indigo-600 text-white px-6 py-3 rounded-2xl font-black shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all flex items-center gap-2"
        >
          <Icons.FileText /> Cetak Rapor (PDF)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
          {grades.map((item, i) => (
            <div key={i} onClick={() => setSelectedItem(item)} className="bg-white p-6 rounded-3xl border shadow-sm hover:shadow-xl transition-all group cursor-pointer">
              <h3 className="text-lg font-black text-slate-800 mb-4 group-hover:text-indigo-600 transition-colors">{item.subjectName}</h3>
              <div className="flex justify-between items-end">
                 <div className="space-y-1">
                    <span className="block text-[10px] font-black text-slate-400 uppercase">Nilai Rapor</span>
                    <span className={`text-4xl font-black ${item.grade?.report >= item.kkm ? 'text-emerald-500' : 'text-rose-500'}`}>{item.grade?.report || '-'}</span>
                 </div>
                 <div className="text-right">
                    <span className="text-[10px] font-black text-slate-400 uppercase block">KKM: {item.kkm}</span>
                    <span className="text-[10px] font-bold text-indigo-400">Klik Detail &rarr;</span>
                 </div>
              </div>
            </div>
          ))}
        </div>
        {/* Sidebar Info */}
        <div className="space-y-6">
           <div className="bg-slate-900 text-white p-8 rounded-3xl shadow-xl">
              <h3 className="font-black uppercase text-xs tracking-widest text-slate-400 mb-6">Pesan Wali Kelas</h3>
              <p className="italic text-slate-300 text-sm leading-relaxed">"{summaryGrade?.notes || "Tetap semangat dalam belajar dan pertahankan prestasimu untuk masa depan yang lebih cerah!"}"</p>
           </div>
           
           <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
              <h3 className="font-black uppercase text-xs tracking-widest text-slate-400 mb-4">Status Absensi</h3>
              <div className="grid grid-cols-3 gap-2">
                 <div className="text-center p-3 bg-slate-50 rounded-2xl">
                    <span className="block text-xl font-black text-slate-800">{summaryGrade?.attendance?.sick || 0}</span>
                    <span className="text-[8px] font-black uppercase text-slate-400">Sakit</span>
                 </div>
                 <div className="text-center p-3 bg-slate-50 rounded-2xl">
                    <span className="block text-xl font-black text-slate-800">{summaryGrade?.attendance?.excused || 0}</span>
                    <span className="text-[8px] font-black uppercase text-slate-400">Izin</span>
                 </div>
                 <div className="text-center p-3 bg-slate-50 rounded-2xl">
                    <span className="block text-xl font-black text-slate-800">{summaryGrade?.attendance?.absent || 0}</span>
                    <span className="text-[8px] font-black uppercase text-slate-400">Alpa</span>
                 </div>
              </div>
           </div>
        </div>
      </div>

      {/* Detail Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
           <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95">
              <div className="bg-indigo-600 p-8 text-white flex justify-between items-center">
                 <div>
                    <h2 className="text-2xl font-black">{selectedItem.subjectName}</h2>
                    <p className="text-indigo-200 text-xs font-bold uppercase tracking-widest">Detail Nilai Mata Pelajaran</p>
                 </div>
                 <button onClick={()=>setSelectedItem(null)} className="text-3xl hover:rotate-90 transition-transform">&times;</button>
              </div>
              <div className="p-8 space-y-6">
                 <div>
                    <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                       <div className="w-1.5 h-4 bg-emerald-500 rounded-full"></div>
                       Rincian Nilai Harian (UH)
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                       {selectedItem.metadata?.harian.length > 0 ? selectedItem.metadata.harian.map((h:any, i:number) => (
                         <div key={i} className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                            <span className="block text-[8px] font-black text-slate-400 mb-1">{h.code}</span>
                            <span className="block text-[10px] font-bold text-slate-700 truncate mb-2">{h.name}</span>
                            <span className="text-xl font-black text-indigo-600">{selectedItem.grade?.dailyDetail?.[i] || '-'}</span>
                         </div>
                       )) : <p className="text-xs text-slate-400 italic col-span-full">Tidak ada data ulangan.</p>}
                    </div>
                 </div>
                 <div>
                    <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                       <div className="w-1.5 h-4 bg-indigo-500 rounded-full"></div>
                       Rincian Penugasan (Tugas)
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                       {selectedItem.metadata?.tugas.length > 0 ? selectedItem.metadata.tugas.map((t:any, i:number) => (
                         <div key={i} className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                            <span className="block text-[8px] font-black text-slate-400 mb-1">{t.code}</span>
                            <span className="block text-[10px] font-bold text-slate-700 truncate mb-2">{t.name}</span>
                            <span className="text-xl font-black text-emerald-600">{selectedItem.grade?.assignmentDetail?.[i] || '-'}</span>
                         </div>
                       )) : <p className="text-xs text-slate-400 italic col-span-full">Tidak ada data tugas.</p>}
                    </div>
                 </div>
              </div>
              <div className="p-6 bg-slate-50 border-t flex justify-end">
                 <button onClick={()=>setSelectedItem(null)} className="px-6 py-2 bg-white border rounded-xl font-bold text-slate-600 hover:bg-slate-100 transition-colors">Tutup</button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default StudentDashboard;
