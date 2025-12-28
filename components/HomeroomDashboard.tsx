
import React, { useState, useEffect } from 'react';
import { db } from '../services/mockDb';
import { Student, Grade, User, Subject, TeachingAssignment, ActivityMetadata } from '../types';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Icons, SCHOOL_NAME, SCHOOL_ADDRESS } from '../constants';
import { exportToExcel } from '../services/excelService';

const HomeroomDashboard: React.FC<{ user: User; activeTab: string; setActiveTab: (t:string)=>void }> = ({ user, activeTab, setActiveTab }) => {
  const [students, setStudents] = useState<Student[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [learnings, setLearnings] = useState<TeachingAssignment[]>([]);
  const [selectedLearningId, setSelectedLearningId] = useState<string>('');
  const [meta, setMeta] = useState<ActivityMetadata | null>(null);
  
  // States for management
  const [studentNotes, setStudentNotes] = useState<{ [key: string]: string }>({});
  const [studentAttendance, setStudentAttendance] = useState<{ [key: string]: { sick: number, excused: number, absent: number } }>({});
  const [studentEkskul, setStudentEkskul] = useState<{ [key: string]: { name: string, grade: string }[] }>({});
  const [saveStatus, setSaveStatus] = useState<{ [key: string]: string }>({});

  useEffect(() => {
    const classStudents = db.getStudents().filter(s => s.className === user.className);
    const classLearnings = db.getLearnings().filter(l => l.className === user.className);
    const allGrades = db.getGrades();
    
    setStudents(classStudents);
    setLearnings(classLearnings);
    setGrades(allGrades);

    if (classLearnings.length > 0) handleSelectLearning(classLearnings[0].id);

    // Initialize local states from DB
    const initialNotes: { [key: string]: string } = {};
    const initialAttendance: { [key: string]: { sick: number, excused: number, absent: number } } = {};
    const initialEkskul: { [key: string]: { name: string, grade: string }[] } = {};

    classStudents.forEach(s => {
      const SUMMARY_ID = `SUMMARY_${user.className}`;
      const summary = allGrades.find(g => g.studentId === s.id && g.assignmentId === SUMMARY_ID);
      initialNotes[s.id] = summary?.notes || '';
      initialAttendance[s.id] = summary?.attendance || { sick: 0, excused: 0, absent: 0 };
      initialEkskul[s.id] = summary?.extracurricular || [];
    });

    setStudentNotes(initialNotes);
    setStudentAttendance(initialAttendance);
    setStudentEkskul(initialEkskul);
  }, [user.className]);

  const handleSelectLearning = (id: string) => {
    setSelectedLearningId(id);
    setMeta(db.getActivity(id));
  };

  const getSummaryGrade = (studentId: string) => {
    const SUMMARY_ID = `SUMMARY_${user.className}`;
    const allGrades = [...db.getGrades()];
    let index = allGrades.findIndex(g => g.studentId === studentId && g.assignmentId === SUMMARY_ID);
    
    if (index === -1) {
      const newSummary: Grade = {
        studentId,
        assignmentId: SUMMARY_ID,
        daily: 0,
        assignment: 0,
        report: 0,
        notes: '',
        attendance: { sick: 0, excused: 0, absent: 0 },
        extracurricular: []
      };
      allGrades.push(newSummary);
      index = allGrades.length - 1;
    }
    return { allGrades, index };
  };

  const saveToDb = (newAllGrades: Grade[], studentId: string, message: string) => {
    db.saveGrades(newAllGrades);
    setGrades(newAllGrades);
    setSaveStatus(prev => ({ ...prev, [studentId]: message }));
    setTimeout(() => {
      setSaveStatus(prev => {
        const next = { ...prev };
        delete next[studentId];
        return next;
      });
    }, 2000);
  };

  const handleSaveAttendance = (studentId: string) => {
    const { allGrades, index } = getSummaryGrade(studentId);
    allGrades[index].attendance = studentAttendance[studentId];
    saveToDb(allGrades, studentId, "Absensi Tersimpan");
  };

  const handleSaveEkskul = (studentId: string) => {
    const { allGrades, index } = getSummaryGrade(studentId);
    allGrades[index].extracurricular = studentEkskul[studentId];
    saveToDb(allGrades, studentId, "Ekskul Tersimpan");
  };

  const handleSaveNote = (studentId: string) => {
    const { allGrades, index } = getSummaryGrade(studentId);
    allGrades[index].notes = studentNotes[studentId];
    saveToDb(allGrades, studentId, "Catatan Tersimpan");
  };

  const drawStudentReport = (doc: jsPDF, student: Student) => {
    const studentGrades = db.getStudentGrades(student.id);
    const SUMMARY_ID = `SUMMARY_${student.className}`;
    const summaryGrade = grades.find(g => g.studentId === student.id && g.assignmentId === SUMMARY_ID);
    const waliKelas = db.getTeachers().find(t => t.role === 'HOMEROOM' && t.className === student.className);

    // Kop Surat
    doc.setFont('helvetica', 'bold').setFontSize(16);
    doc.text(SCHOOL_NAME.toUpperCase(), 105, 15, { align: 'center' });
    doc.setFontSize(9).setFont('helvetica', 'normal');
    doc.text(SCHOOL_ADDRESS, 105, 21, { align: 'center' });
    doc.setLineWidth(0.8).line(20, 25, 190, 25);
    doc.setLineWidth(0.2).line(20, 26, 190, 26);

    // Identitas
    doc.setFontSize(11).setFont('helvetica', 'bold').text('LAPORAN HASIL BELAJAR (RAPOR)', 105, 35, { align: 'center' });
    doc.setFontSize(9).setFont('helvetica', 'normal');
    doc.text('Nama Siswa', 20, 45); doc.text(`: ${student.name}`, 55, 45);
    doc.text('NIS / NISN', 20, 50); doc.text(`: ${student.nis}`, 55, 50);
    doc.text('Kelas', 130, 45); doc.text(`: ${student.className}`, 155, 45);
    doc.text('Tahun Ajaran', 130, 50); doc.text(`: 2023/2024`, 155, 50);

    // Tabel Nilai
    const tableData = studentGrades.map((item: any, idx: number) => [
      idx + 1,
      item.subjectName,
      item.kkm,
      item.grade?.daily || 0,
      item.grade?.assignment || 0,
      item.grade?.report || 0,
      (item.grade?.report || 0) >= item.kkm ? 'Tuntas' : 'Perlu Bimbingan'
    ]);

    autoTable(doc, {
      startY: 60,
      head: [['No', 'Mata Pelajaran', 'KKM', 'Harian', 'Tugas', 'Rapor', 'Keterangan']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [63, 81, 181], halign: 'center', fontSize: 8 },
      styles: { fontSize: 8 }
    });

    let currentY = (doc as any).lastAutoTable.finalY + 10;

    // Ekskul
    doc.setFont('helvetica', 'bold').text('Ekstrakurikuler', 20, currentY);
    const ekskulData = summaryGrade?.extracurricular?.map((e, idx) => [idx + 1, e.name, e.grade]) || [['-', '-', '-']];
    autoTable(doc, {
      startY: currentY + 2,
      head: [['No', 'Kegiatan', 'Nilai']],
      body: ekskulData,
      theme: 'grid',
      headStyles: { fillColor: [100, 116, 139], fontSize: 8 },
      styles: { fontSize: 8 },
      tableWidth: 80,
      margin: { left: 20 }
    });

    // Absensi
    const absensiY = currentY;
    doc.text('Ketidakhadiran', 120, absensiY);
    doc.setFont('helvetica', 'normal').setFontSize(8);
    doc.text(`Sakit : ${summaryGrade?.attendance?.sick || 0} hari`, 120, absensiY + 7);
    doc.text(`Izin : ${summaryGrade?.attendance?.excused || 0} hari`, 120, absensiY + 12);
    doc.text(`Alpa : ${summaryGrade?.attendance?.absent || 0} hari`, 120, absensiY + 17);

    currentY = Math.max((doc as any).lastAutoTable.finalY + 10, absensiY + 25);
    doc.setFont('helvetica', 'bold').text('Catatan Wali Kelas:', 20, currentY);
    doc.setFont('helvetica', 'italic').setFontSize(8).text(summaryGrade?.notes || 'Tetap semangat belajar!', 20, currentY + 5, { maxWidth: 170 });

    // TTD
    currentY += 20;
    doc.setFont('helvetica', 'normal').setFontSize(9);
    doc.text('Orang Tua/Wali,', 30, currentY);
    doc.text('Wali Kelas,', 145, currentY);
    currentY += 20;
    doc.text('( ............................ )', 25, currentY);
    doc.setFont('helvetica', 'bold').text(waliKelas?.name || user.name, 135, currentY);
  };

  const generateReportPDF = (student: Student) => {
    const doc = new jsPDF();
    drawStudentReport(doc, student);
    doc.save(`Rapor_${student.name.replace(/\s+/g, '_')}.pdf`);
  };

  const handlePrintAllClass = () => {
    const doc = new jsPDF();
    students.forEach((s, i) => {
      if (i > 0) doc.addPage();
      drawStudentReport(doc, s);
    });
    doc.save(`Rapor_Satu_Kelas_${user.className}.pdf`);
  };

  const handleExportLegerExcel = () => {
    const headers = ['No', 'NIS', 'Nama'];
    learnings.forEach(l => {
      const s = db.getSubjects().find(sub => sub.id === l.subjectId);
      headers.push(s?.name || 'Mapel');
    });
    headers.push('Sakit', 'Izin', 'Alpa', 'Rerata');

    const body = students.map((s, idx) => {
      const row = [idx + 1, s.nis, s.name];
      let sum = 0;
      learnings.forEach(l => {
        const g = grades.find(gr => gr.studentId === s.id && gr.assignmentId === l.id);
        const report = g?.report || 0;
        row.push(report);
        sum += report;
      });
      const SUMMARY_ID = `SUMMARY_${user.className}`;
      const summary = grades.find(g => g.studentId === s.id && g.assignmentId === SUMMARY_ID);
      row.push(summary?.attendance?.sick || 0);
      row.push(summary?.attendance?.excused || 0);
      row.push(summary?.attendance?.absent || 0);
      row.push((sum / (learnings.length || 1)).toFixed(1));
      return row;
    });

    exportToExcel([[SCHOOL_NAME], [`LEGER NILAI KELAS ${user.className}`], [], headers, ...body], `Leger_${user.className}.xlsx`);
  };

  if (activeTab === 'academic') {
    return (
      <div className="space-y-6 animate-in slide-in-from-bottom">
         <div className="flex justify-between items-center bg-white p-6 rounded-3xl border shadow-sm">
            <div>
               <h2 className="text-xl font-black text-slate-800">Daftar Nilai Siswa</h2>
               <p className="text-xs text-slate-500 font-medium">Monitoring nilai dari guru mata pelajaran.</p>
            </div>
            <select value={selectedLearningId} onChange={e=>handleSelectLearning(e.target.value)} className="border-2 border-indigo-600 rounded-xl px-4 py-2 font-bold text-indigo-600 outline-none">
               {learnings.map(l => (
                 <option key={l.id} value={l.id}>{db.getSubjects().find(s=>s.id===l.subjectId)?.name}</option>
               ))}
            </select>
         </div>
         <div className="bg-white rounded-3xl border shadow-xl overflow-hidden">
            <div className="overflow-x-auto">
               <table className="w-full text-[11px] text-left">
                  <thead className="bg-slate-50 border-b">
                     <tr className="text-slate-400 font-black uppercase">
                        <th className="px-6 py-4">Nama Siswa</th>
                        {meta?.harian.map(h=><th key={h.code} className="px-2 py-4 text-emerald-600">{h.code}</th>)}
                        {meta?.tugas.map(t=><th key={t.code} className="px-2 py-4 text-indigo-600">{t.code}</th>)}
                        <th className="px-6 py-4 text-center bg-indigo-600 text-white">Rapor</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                     {students.map(s => {
                       const g = grades.find(gr => gr.studentId === s.id && gr.assignmentId === selectedLearningId);
                       return (
                         <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                            <td className="px-6 py-3 font-bold text-slate-700">{s.name}</td>
                            {meta?.harian.map((_, i)=><td key={i} className="px-2 py-3 text-center">{g?.dailyDetail?.[i] || '-'}</td>)}
                            {meta?.tugas.map((_, i)=><td key={i} className="px-2 py-3 text-center">{g?.assignmentDetail?.[i] || '-'}</td>)}
                            <td className="px-6 py-3 text-center font-black bg-indigo-50 text-indigo-700">{g?.report || 0}</td>
                         </tr>
                       );
                     })}
                  </tbody>
               </table>
            </div>
         </div>
      </div>
    );
  }

  if (activeTab === 'attendance') {
    return (
      <div className="space-y-6 animate-in slide-in-from-bottom">
        <div className="bg-white p-6 rounded-3xl border shadow-sm">
           <h2 className="text-xl font-black text-slate-800">Rekap Presensi Siswa</h2>
           <p className="text-xs text-slate-500 font-medium">Input ketidakhadiran siswa selama satu semester.</p>
        </div>
        <div className="bg-white rounded-3xl border shadow-xl overflow-hidden">
           <table className="w-full text-left">
              <thead className="bg-slate-50 border-b">
                 <tr className="text-[10px] font-black uppercase text-slate-400">
                    <th className="px-6 py-4">Nama Siswa</th>
                    <th className="px-6 py-4 text-center text-rose-500">Sakit</th>
                    <th className="px-6 py-4 text-center text-amber-500">Izin</th>
                    <th className="px-6 py-4 text-center text-slate-500">Alpa</th>
                    <th className="px-6 py-4 text-right">Aksi</th>
                 </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                 {students.map(s => (
                   <tr key={s.id}>
                      <td className="px-6 py-4 font-bold text-slate-700">{s.name}</td>
                      <td className="px-6 py-4 text-center">
                         <input type="number" className="w-16 border rounded-lg text-center p-1" value={studentAttendance[s.id]?.sick || 0} onChange={e=>setStudentAttendance({...studentAttendance, [s.id]: {...studentAttendance[s.id], sick: parseInt(e.target.value)}})} />
                      </td>
                      <td className="px-6 py-4 text-center">
                         <input type="number" className="w-16 border rounded-lg text-center p-1" value={studentAttendance[s.id]?.excused || 0} onChange={e=>setStudentAttendance({...studentAttendance, [s.id]: {...studentAttendance[s.id], excused: parseInt(e.target.value)}})} />
                      </td>
                      <td className="px-6 py-4 text-center">
                         <input type="number" className="w-16 border rounded-lg text-center p-1" value={studentAttendance[s.id]?.absent || 0} onChange={e=>setStudentAttendance({...studentAttendance, [s.id]: {...studentAttendance[s.id], absent: parseInt(e.target.value)}})} />
                      </td>
                      <td className="px-6 py-4 text-right">
                         <button onClick={()=>handleSaveAttendance(s.id)} className="bg-emerald-600 text-white px-4 py-1.5 rounded-lg text-xs font-bold hover:bg-emerald-700">Simpan</button>
                      </td>
                   </tr>
                 ))}
              </tbody>
           </table>
        </div>
      </div>
    );
  }

  if (activeTab === 'extracurricular') {
    return (
      <div className="space-y-6 animate-in slide-in-from-bottom">
        <div className="bg-white p-6 rounded-3xl border shadow-sm">
           <h2 className="text-xl font-black text-slate-800">Nilai Ekstrakurikuler</h2>
           <p className="text-xs text-slate-500 font-medium">Input kegiatan dan nilai ekstrakurikuler siswa.</p>
        </div>
        <div className="grid grid-cols-1 gap-4">
           {students.map(s => (
             <div key={s.id} className="bg-white p-6 rounded-2xl border flex flex-col md:flex-row gap-4">
                <div className="w-full md:w-1/4">
                   <h3 className="font-bold text-slate-800">{s.name}</h3>
                   <span className="text-[10px] font-black text-slate-400">NIS: {s.nis}</span>
                </div>
                <div className="flex-1 space-y-2">
                   {(studentEkskul[s.id] || []).map((e, idx) => (
                     <div key={idx} className="flex gap-2">
                        <input placeholder="Nama Ekskul" className="flex-1 border rounded-lg p-2 text-sm" value={e.name} onChange={ev => {
                          const newList = [...studentEkskul[s.id]];
                          newList[idx].name = ev.target.value;
                          setStudentEkskul({...studentEkskul, [s.id]: newList});
                        }} />
                        <select className="border rounded-lg p-2 text-sm" value={e.grade} onChange={ev => {
                          const newList = [...studentEkskul[s.id]];
                          newList[idx].grade = ev.target.value;
                          setStudentEkskul({...studentEkskul, [s.id]: newList});
                        }}>
                          <option value="A">Sangat Baik (A)</option>
                          <option value="B">Baik (B)</option>
                          <option value="C">Cukup (C)</option>
                        </select>
                        <button onClick={() => {
                          const newList = [...studentEkskul[s.id]];
                          newList.splice(idx, 1);
                          setStudentEkskul({...studentEkskul, [s.id]: newList});
                        }} className="text-rose-500 font-bold">Hapus</button>
                     </div>
                   ))}
                   <button onClick={() => setStudentEkskul({...studentEkskul, [s.id]: [...(studentEkskul[s.id] || []), {name: '', grade: 'B'}]})} className="text-xs font-bold text-indigo-600">+ Tambah Kegiatan</button>
                </div>
                <div className="flex items-center">
                   <button onClick={()=>handleSaveEkskul(s.id)} className="bg-emerald-600 text-white px-6 py-2 rounded-xl text-sm font-bold shadow-lg shadow-emerald-100">Simpan Ekskul</button>
                </div>
             </div>
           ))}
        </div>
      </div>
    );
  }

  if (activeTab === 'notes') {
    return (
      <div className="space-y-6 animate-in fade-in duration-500">
        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm mb-6">
          <h2 className="text-2xl font-black text-slate-800 mb-2">Catatan Wali Kelas</h2>
          <p className="text-sm text-slate-500 font-medium">Berikan catatan perkembangan atau motivasi untuk setiap siswa di kelas Anda.</p>
        </div>
        <div className="grid grid-cols-1 gap-6">
          {students.map(student => (
            <div key={student.id} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col md:flex-row gap-6 items-start">
              <div className="w-full md:w-1/4"><h3 className="font-bold text-slate-800">{student.name}</h3><p className="text-[10px] text-slate-400 font-black uppercase">NIS: {student.nis}</p></div>
              <div className="flex-1 w-full space-y-3">
                <textarea className="w-full min-h-[100px] p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none text-sm text-slate-700" placeholder="Ketikkan catatan wali kelas di sini..." value={studentNotes[student.id] || ''} onChange={(e) => setStudentNotes({...studentNotes, [student.id]: e.target.value})} />
                <div className="flex items-center justify-end gap-3">
                  {saveStatus[student.id] && <span className="text-xs font-bold text-emerald-600 animate-pulse">{saveStatus[student.id]}</span>}
                  <button onClick={() => handleSaveNote(student.id)} className="bg-indigo-600 text-white px-6 py-2.5 rounded-xl font-bold text-sm hover:bg-indigo-700">Simpan Catatan</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === 'reports') {
    return (
      <div className="space-y-6 animate-in slide-in-from-bottom">
        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
           <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
              <div>
                <h2 className="text-2xl font-black text-slate-800 mb-2">Cetak Rapor Siswa</h2>
                <p className="text-sm text-slate-500 font-medium">Kelola dan unduh laporan hasil belajar siswa.</p>
              </div>
              <div className="flex gap-2">
                 <button onClick={handlePrintAllClass} className="bg-indigo-600 text-white px-6 py-3 rounded-2xl font-black shadow-lg shadow-indigo-100 flex items-center gap-2 hover:bg-indigo-700 transition-all">
                    <Icons.FileText /> Cetak Rapor Masal (PDF)
                 </button>
                 <button onClick={handleExportLegerExcel} className="bg-emerald-600 text-white px-6 py-3 rounded-2xl font-black shadow-lg shadow-emerald-100 flex items-center gap-2 hover:bg-emerald-700 transition-all">
                    <Icons.FileText /> Export Leger (Excel)
                 </button>
              </div>
           </div>
           
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {students.map(student => (
                <div key={student.id} className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex items-center justify-between hover:bg-indigo-50 transition-all">
                   <div>
                      <h3 className="font-bold text-slate-800 text-sm">{student.name}</h3>
                      <p className="text-[10px] text-slate-400 font-black uppercase">NIS: {student.nis}</p>
                   </div>
                   <button onClick={() => generateReportPDF(student)} className="bg-white text-indigo-600 p-2.5 rounded-xl shadow-sm border"><Icons.FileText /></button>
                </div>
              ))}
           </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 text-center text-slate-400">
       <div className="max-w-md mx-auto">
          <h2 className="text-2xl font-black text-slate-800 mb-4">Dashboard Wali Kelas</h2>
          <p className="text-sm font-medium mb-8">Selamat datang di panel kendali wali kelas. Silakan pilih menu di bawah untuk mengelola kelas {user.className}.</p>
       </div>
       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
          <button onClick={()=>setActiveTab('academic')} className="bg-white p-10 rounded-3xl border shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all group">
             <div className="text-indigo-600 mb-4 flex justify-center group-hover:scale-110 transition-transform"><Icons.Book /></div>
             <h3 className="font-black text-slate-700">Nilai Akademik</h3>
          </button>
          <button onClick={()=>setActiveTab('attendance')} className="bg-white p-10 rounded-3xl border shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all group">
             <div className="text-emerald-600 mb-4 flex justify-center group-hover:scale-110 transition-transform"><Icons.FileText /></div>
             <h3 className="font-black text-slate-700">Kelola Absensi</h3>
          </button>
          <button onClick={()=>setActiveTab('extracurricular')} className="bg-white p-10 rounded-3xl border shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all group">
             <div className="text-rose-500 mb-4 flex justify-center group-hover:scale-110 transition-transform"><Icons.Book /></div>
             <h3 className="font-black text-slate-700">Ekstrakurikuler</h3>
          </button>
          <button onClick={()=>setActiveTab('notes')} className="bg-white p-10 rounded-3xl border shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all group">
             <div className="text-amber-600 mb-4 flex justify-center group-hover:scale-110 transition-transform"><Icons.Settings /></div>
             <h3 className="font-black text-slate-700">Catatan Wali</h3>
          </button>
          <button onClick={()=>setActiveTab('reports')} className="bg-white p-10 rounded-3xl border shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all group">
             <div className="text-slate-600 mb-4 flex justify-center group-hover:scale-110 transition-transform"><Icons.FileText /></div>
             <h3 className="font-black text-slate-700">Cetak Rapor</h3>
          </button>
       </div>
    </div>
  );
};

export default HomeroomDashboard;
