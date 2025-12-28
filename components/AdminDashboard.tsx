
import React, { useState, useEffect } from 'react';
import { db } from '../services/mockDb';
import { Student, Subject, User, UserRole, TeachingAssignment, Grade, ActivityMetadata } from '../types';
import { exportTemplate, exportToExcel, parseExcel } from '../services/excelService';
import { SCHOOL_NAME, SCHOOL_ADDRESS, Icons } from '../constants';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const AdminDashboard: React.FC<{ activeTab: string }> = ({ activeTab }) => {
  const [students, setStudents] = useState<Student[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [learnings, setLearnings] = useState<TeachingAssignment[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  
  const [showForm, setShowForm] = useState(false);
  const [showWaliForm, setShowWaliForm] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importedData, setImportedData] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [selectedReportClass, setSelectedReportClass] = useState<string>('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<{ id: string, type: string, name?: string } | null>(null);

  const [studentForm, setStudentForm] = useState<Omit<Student, 'id'>>({ nis: '', name: '', password: '', gender: 'L', className: '' });
  const [teacherForm, setTeacherForm] = useState<Omit<User, 'id'>>({ username: '', password: '', name: '', role: UserRole.TEACHER, className: '' });
  const [subjectForm, setSubjectForm] = useState<Omit<Subject, 'id'>>({ code: '', name: '', type: 'MAPEL' });
  const [learningForm, setLearningForm] = useState<Omit<TeachingAssignment, 'id'>>({ subjectId: '', className: '', teacherId: '', kkm: 75 });

  useEffect(() => {
    refreshData();
  }, []);

  const refreshData = () => {
    setStudents(db.getStudents());
    setTeachers(db.getTeachers());
    setSubjects(db.getSubjects());
    setLearnings(db.getLearnings());
    setGrades(db.getGrades());
  };

  const uniqueClasses = Array.from(new Set(db.getStudents().map(s => s.className))).sort();
  const currentWali = teachers.find(t => t.role === UserRole.HOMEROOM && t.className === selectedClass);

  const filteredStudents = selectedClass === 'ALL' 
    ? students 
    : students.filter(s => s.className === selectedClass);

  const reportStudents = selectedReportClass 
    ? students.filter(s => s.className === selectedReportClass)
    : [];

  // --- PDF GENERATION LOGIC ---
  const drawStudentReport = (doc: jsPDF, student: Student) => {
    const studentGrades = db.getStudentGrades(student.id);
    const SUMMARY_ID = `SUMMARY_${student.className}`;
    const summaryGrade = grades.find(g => g.studentId === student.id && g.assignmentId === SUMMARY_ID);
    const waliKelas = teachers.find(t => t.role === UserRole.HOMEROOM && t.className === student.className);

    // Header (Kop Surat)
    doc.setFont('helvetica', 'bold').setFontSize(16);
    doc.text(SCHOOL_NAME.toUpperCase(), 105, 15, { align: 'center' });
    doc.setFontSize(9).setFont('helvetica', 'normal');
    doc.text(SCHOOL_ADDRESS, 105, 21, { align: 'center' });
    doc.setLineWidth(0.8).line(20, 25, 190, 25);
    doc.setLineWidth(0.2).line(20, 26, 190, 26);

    // Identitas
    doc.setFontSize(11).setFont('helvetica', 'bold').text('LAPORAN HASIL BELAJAR (RAPOR)', 105, 35, { align: 'center' });
    doc.setFontSize(9).setFont('helvetica', 'normal');
    doc.text('Nama Peserta Didik', 20, 45); doc.text(`: ${student.name}`, 55, 45);
    doc.text('NISN / NIS', 20, 50); doc.text(`: ${student.nis}`, 55, 50);
    doc.text('Kelas / Semester', 130, 45); doc.text(`: ${student.className} / 1 (Ganjil)`, 160, 45);
    doc.text('Tahun Pelajaran', 130, 50); doc.text(`: 2023/2024`, 160, 50);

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
      head: [['No', 'Mata Pelajaran', 'KKM', 'Rerata UH', 'Rerata Tugas', 'Nilai Rapor', 'Keterangan']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [63, 81, 181], halign: 'center', fontSize: 8 },
      styles: { fontSize: 8 },
      columnStyles: { 0: { halign: 'center' }, 2: { halign: 'center' }, 3: { halign: 'center' }, 4: { halign: 'center' }, 5: { halign: 'center', fontStyle: 'bold' } }
    });

    let currentY = (doc as any).lastAutoTable.finalY + 10;

    // Ekskul & Absensi
    doc.setFont('helvetica', 'bold').text('Ekstrakurikuler', 20, currentY);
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
    doc.text('Ketidakhadiran', 130, absensiY);
    doc.setFont('helvetica', 'normal').setFontSize(8);
    doc.text(`Sakit : ${summaryGrade?.attendance?.sick || 0} hari`, 130, absensiY + 7);
    doc.text(`Izin : ${summaryGrade?.attendance?.excused || 0} hari`, 130, absensiY + 12);
    doc.text(`Alpa : ${summaryGrade?.attendance?.absent || 0} hari`, 130, absensiY + 17);

    currentY = Math.max((doc as any).lastAutoTable.finalY + 10, absensiY + 25);
    doc.setFont('helvetica', 'bold').text('Catatan Wali Kelas:', 20, currentY);
    doc.setFont('helvetica', 'italic').setFontSize(8).text(summaryGrade?.notes || 'Tetap semangat belajar!', 20, currentY + 5, { maxWidth: 170 });

    // Tanda Tangan
    currentY += 20;
    doc.setFont('helvetica', 'normal').setFontSize(9);
    doc.text('Orang Tua/Wali,', 30, currentY);
    doc.text('Wali Kelas,', 145, currentY);
    currentY += 20;
    doc.text('( ............................ )', 25, currentY);
    doc.setFont('helvetica', 'bold').text(waliKelas?.name || '............................', 135, currentY);
  };

  const generateReportPDF = (student: Student) => {
    const doc = new jsPDF();
    drawStudentReport(doc, student);
    doc.save(`Rapor_${student.name.replace(/\s+/g, '_')}.pdf`);
  };

  const handleExportAllReportsPDF = () => {
    if (!selectedReportClass || reportStudents.length === 0) return;
    const doc = new jsPDF();
    reportStudents.forEach((student, index) => {
      if (index > 0) doc.addPage();
      drawStudentReport(doc, student);
    });
    doc.save(`Rapor_Masal_Kelas_${selectedReportClass}.pdf`);
  };

  const handleExportLegerExcel = () => {
    if (!selectedReportClass) return;
    const fileName = `Leger_Nilai_${selectedReportClass}_${new Date().getTime()}.xlsx`;
    const classLearnings = learnings.filter(l => l.className === selectedReportClass);
    const headers = ['No', 'NIS', 'Nama Siswa'];
    classLearnings.forEach(l => {
      const s = subjects.find(sub => sub.id === l.subjectId);
      headers.push(s?.name || 'Mapel');
    });
    headers.push('Sakit', 'Izin', 'Alpa', 'Total Nilai', 'Rata-rata');

    const body = reportStudents.map((s, index) => {
      const rowData: any[] = [index + 1, s.nis, s.name];
      let total = 0;
      classLearnings.forEach(l => {
        const g = grades.find(gr => gr.studentId === s.id && gr.assignmentId === l.id);
        const reportGrade = g?.report || 0;
        rowData.push(reportGrade);
        total += reportGrade;
      });
      const SUMMARY_ID = `SUMMARY_${selectedReportClass}`;
      const summary = grades.find(g => g.studentId === s.id && g.assignmentId === SUMMARY_ID);
      rowData.push(summary?.attendance?.sick || 0);
      rowData.push(summary?.attendance?.excused || 0);
      rowData.push(summary?.attendance?.absent || 0);
      rowData.push(total);
      rowData.push((total / (classLearnings.length || 1)).toFixed(1));
      return rowData;
    });

    exportToExcel([[SCHOOL_NAME], [SCHOOL_ADDRESS], [`LEGER NILAI KELAS ${selectedReportClass}`], [], headers, ...body], fileName);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    try {
      const data = await parseExcel(file);
      if (data && data.length > 0) setImportedData(data);
    } catch (err) { alert("Gagal membaca file Excel."); }
    finally { setIsImporting(false); e.target.value = ''; }
  };

  const handleSaveImportedStudents = () => {
    if (importedData.length === 0) return;
    const getVal = (row: any, searchKeys: string[]) => {
      const keys = Object.keys(row);
      const foundKey = keys.find(k => {
        const normalized = k.trim().toLowerCase();
        return searchKeys.some(sk => normalized === sk.toLowerCase() || normalized.includes(sk.toLowerCase()));
      });
      return foundKey ? row[foundKey] : null;
    };
    const currentStudents = db.getStudents();
    const newStudents: Student[] = importedData.map((row, index) => {
      const nis = String(getVal(row, ['NIS', 'Nomor Induk', 'ID']) || '').trim();
      const name = String(getVal(row, ['NAMA', 'Nama Lengkap', 'Student Name']) || '').trim();
      const className = String(getVal(row, ['KELAS', 'Class', 'Room']) || '').trim();
      const genderRaw = String(getVal(row, ['JENIS KELAMIN', 'GENDER', 'L/P', 'SEX']) || 'L').trim().toUpperCase();
      return { id: (Date.now() + index + Math.random()).toString(), nis, name, gender: genderRaw.startsWith('P') || genderRaw.startsWith('W') ? 'P' : 'L' as 'L' | 'P', className, password: nis };
    }).filter(s => s.nis && s.name && s.className);
    const existingNis = new Set(currentStudents.map(s => s.nis));
    const uniqueNewOnes = newStudents.filter(s => !existingNis.has(s.nis));
    if (uniqueNewOnes.length > 0) { db.saveStudents([...currentStudents, ...uniqueNewOnes]); alert(`Berhasil mengimpor ${uniqueNewOnes.length} siswa baru!`); }
    else { alert("Tidak ada siswa baru untuk diimpor."); }
    setImportedData([]);
    refreshData();
  };

  const executeDelete = () => {
    if (!deleteTarget) return;
    const { id, type } = deleteTarget;
    if (type === 'student') db.deleteStudent(id);
    if (type === 'teacher') db.deleteTeacher(id);
    if (type === 'subject') db.deleteSubject(id);
    if (type === 'learning') db.deleteLearning(id);
    setDeleteTarget(null);
    refreshData();
  };

  const handleDelete = (id: string, type: string, name?: string) => { setDeleteTarget({ id, type, name }); };
  const handleEditTeacher = (teacher: User) => {
    setTeacherForm({ username: teacher.username, name: teacher.name, role: teacher.role, password: teacher.password || '', className: teacher.className || '' });
    setEditingId(teacher.id); setShowForm(true);
  };
  const handleTeacherSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) db.updateTeacher(editingId, teacherForm);
    else db.addTeacher(teacherForm);
    setTeacherForm({ username: '', password: '', name: '', role: UserRole.TEACHER, className: '' });
    setEditingId(null); setShowForm(false); refreshData();
  };
  const handleSetWaliKelas = (teacherId: string) => {
    if (selectedClass === 'ALL') return;
    const allTeachers = [...db.getTeachers()];
    allTeachers.forEach(t => { if (t.className === selectedClass) { t.role = UserRole.TEACHER; t.className = ''; } });
    if (teacherId) {
      const idx = allTeachers.findIndex(t => t.id === teacherId);
      if (idx !== -1) { allTeachers[idx].role = UserRole.HOMEROOM; allTeachers[idx].className = selectedClass; }
    }
    db.saveTeachers(allTeachers); refreshData(); setShowWaliForm(false);
  };

  if (activeTab === 'students') {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div><h2 className="text-2xl font-bold text-slate-800">Data Siswa</h2><p className="text-sm text-slate-500">Kelola data seluruh siswa di sekolah.</p></div>
          <div className="flex gap-2">
            <button onClick={() => exportTemplate('STUDENT')} className="bg-slate-100 text-slate-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors">Template</button>
            <label className="bg-emerald-50 text-emerald-700 px-4 py-2 rounded-lg text-sm font-medium cursor-pointer hover:bg-emerald-100 transition-colors flex items-center gap-2">{isImporting ? 'Memproses...' : 'Impor Excel'}<input type="file" className="hidden" accept=".xlsx, .xls" onChange={handleFileUpload} /></label>
            <button onClick={() => { setShowForm(!showForm); setEditingId(null); }} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700">Tambah Manual</button>
          </div>
        </div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <div className="space-y-2"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Pilih Filter Kelas</label><div className="flex flex-wrap items-center gap-2"><button onClick={() => setSelectedClass('ALL')} className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${selectedClass === 'ALL' ? 'bg-indigo-600 text-white shadow-lg' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>Semua Kelas</button>{uniqueClasses.map(cls => (<button key={cls} onClick={() => setSelectedClass(cls)} className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${selectedClass === cls ? 'bg-indigo-600 text-white shadow-lg' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>{cls}</button>))}</div></div>
          {selectedClass !== 'ALL' && (<div className="border-l-0 md:border-l border-slate-100 md:pl-6 flex flex-col justify-center"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Wali Kelas {selectedClass}</label><div className="flex items-center gap-3"><span className="text-sm font-bold text-slate-800">{currentWali ? currentWali.name : 'Belum Ada Wali Kelas'}</span><button onClick={() => setShowWaliForm(!showWaliForm)} className="p-2 bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-100 transition-colors"><Icons.Settings /></button></div></div>)}
        </div>
        {importedData.length > 0 && (<div className="bg-white border-2 border-emerald-100 rounded-2xl overflow-hidden shadow-xl mb-6"><div className="p-6 border-b border-emerald-50 flex justify-between items-center bg-emerald-50/50"><div><h3 className="font-bold text-emerald-800 text-lg">Preview Data Impor Siswa</h3><p className="text-sm text-emerald-600 font-medium">{importedData.length} baris data terbaca.</p></div><div className="space-x-2"><button onClick={() => setImportedData([])} className="text-slate-500 hover:text-slate-700 px-4 py-2 text-sm font-bold">Batal</button><button onClick={handleSaveImportedStudents} className="bg-emerald-600 text-white px-6 py-2.5 rounded-xl text-sm font-black hover:bg-emerald-700">Simpan {importedData.length} Data Siswa</button></div></div><div className="max-h-[300px] overflow-auto"><table className="w-full text-left text-xs"><thead className="bg-white border-b sticky top-0 font-bold text-slate-400 uppercase"><tr>{Object.keys(importedData[0]).map(h => <th key={h} className="px-6 py-3">{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{importedData.map((row, i) => (<tr key={i} className="hover:bg-indigo-50/30 transition-colors">{Object.values(row).map((v: any, j) => <td key={j} className="px-6 py-2 text-slate-700">{String(v)}</td>)}</tr>))}</tbody></table></div></div>)}
        {showForm && (<form onSubmit={(e) => { e.preventDefault(); db.addStudent(studentForm); refreshData(); setShowForm(false); }} className="bg-white p-6 rounded-xl border border-indigo-100 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-4"><input required placeholder="NIS" className="border rounded-lg px-4 py-2 text-sm" value={studentForm.nis} onChange={e => setStudentForm({...studentForm, nis: e.target.value})} /><input required placeholder="Nama Lengkap" className="border rounded-lg px-4 py-2 text-sm" value={studentForm.name} onChange={e => setStudentForm({...studentForm, name: e.target.value})} /><input placeholder="Sandi (NIS)" type="password" className="border rounded-lg px-4 py-2 text-sm" value={studentForm.password} onChange={e => setStudentForm({...studentForm, password: e.target.value})} /><select className="border rounded-lg px-4 py-2 text-sm" value={studentForm.gender} onChange={e => setStudentForm({...studentForm, gender: e.target.value as any})}><option value="L">Laki-laki</option><option value="P">Perempuan</option></select><input required placeholder="Kelas" className="border rounded-lg px-4 py-2 text-sm" value={studentForm.className} onChange={e => setStudentForm({...studentForm, className: e.target.value})} /><button type="submit" className="md:col-span-5 bg-indigo-600 text-white py-2 rounded font-bold hover:bg-indigo-700">Simpan Siswa</button></form>)}
        {showWaliForm && selectedClass !== 'ALL' && (<div className="bg-indigo-50 p-4 rounded-xl border border-indigo-200"><div className="flex items-center justify-between mb-3"><h4 className="text-sm font-bold text-indigo-800 uppercase tracking-widest">Pilih Wali Kelas {selectedClass}</h4><button onClick={()=>setShowWaliForm(false)} className="text-xs text-indigo-400 font-bold">Tutup</button></div><select className="w-full p-2 border border-indigo-200 rounded-lg text-sm" value={currentWali?.id || ''} onChange={(e)=>handleSetWaliKelas(e.target.value)}><option value="">-- Pilih Guru --</option>{teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>)}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm"><table className="w-full text-left text-sm"><thead className="bg-slate-50 border-b border-slate-200"><tr className="text-slate-600 font-semibold"><th className="px-6 py-4">NIS</th><th className="px-6 py-4">Nama Lengkap</th><th className="px-6 py-4">Kelas</th><th className="px-6 py-4 text-center">L/P</th><th className="px-6 py-4 text-right">Aksi</th></tr></thead><tbody className="divide-y divide-slate-100">{filteredStudents.map(s => (<tr key={s.id} className="hover:bg-slate-50 transition-colors"><td className="px-6 py-4 text-slate-500">{s.nis}</td><td className="px-6 py-4 font-bold text-slate-800">{s.name}</td><td className="px-6 py-4"><span className="bg-slate-100 text-slate-600 px-2 py-1 rounded text-xs font-bold">{s.className}</span></td><td className="px-6 py-4 text-center"><span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${s.gender === 'L' ? 'bg-blue-50 text-blue-600' : 'bg-rose-50 text-rose-600'}`}>{s.gender}</span></td><td className="px-6 py-4 text-right"><button onClick={() => handleDelete(s.id, 'student', s.name)} className="text-rose-500 font-bold text-xs uppercase hover:underline">Hapus</button></td></tr>))}</tbody></table></div>
      </div>
    );
  }

  if (activeTab === 'teachers') {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center"><h2 className="text-2xl font-bold text-slate-800">Data Guru</h2><button onClick={() => { setShowForm(!showForm); setEditingId(null); setTeacherForm({ username: '', password: '', name: '', role: UserRole.TEACHER, className: '' }); }} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700">{showForm ? 'Batal' : 'Tambah Guru'}</button></div>
        {showForm && (<form onSubmit={handleTeacherSubmit} className="bg-white p-6 rounded-xl border border-indigo-100 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-4"><div className="space-y-1"><label className="text-[10px] font-bold text-slate-400 uppercase">Nama & Gelar</label><input required placeholder="Ahmad, S.Pd" className="w-full border rounded-lg px-4 py-2 text-sm" value={teacherForm.name} onChange={e => setTeacherForm({...teacherForm, name: e.target.value})} /></div><div className="space-y-1"><label className="text-[10px] font-bold text-slate-400 uppercase">Username</label><input required placeholder="Username" className="w-full border rounded-lg px-4 py-2 text-sm" value={teacherForm.username} onChange={e => setTeacherForm({...teacherForm, username: e.target.value})} /></div><div className="space-y-1"><label className="text-[10px] font-bold text-slate-400 uppercase">Kata Sandi</label><input required type="password" placeholder="••••••••" className="w-full border rounded-lg px-4 py-2 text-sm" value={teacherForm.password} onChange={e => setTeacherForm({...teacherForm, password: e.target.value})} /></div><div className="space-y-1"><label className="text-[10px] font-bold text-slate-400 uppercase">Peran</label><select className="w-full border rounded-lg px-4 py-2 text-sm" value={teacherForm.role} onChange={e => setTeacherForm({...teacherForm, role: e.target.value as any})}><option value={UserRole.TEACHER}>Guru Mapel</option><option value={UserRole.HOMEROOM}>Wali Kelas</option></select></div>{teacherForm.role === UserRole.HOMEROOM && (<div className="space-y-1"><label className="text-[10px] font-bold text-indigo-600 uppercase">Kelas Wali</label><input required placeholder="10-A" className="w-full border-2 border-indigo-100 rounded-lg px-4 py-2 text-sm" value={teacherForm.className} onChange={e => setTeacherForm({...teacherForm, className: e.target.value})} /></div>)}<button type="submit" className="md:col-span-5 bg-indigo-600 text-white py-2.5 rounded-xl font-bold shadow-lg shadow-indigo-100">{editingId ? 'Perbarui Data Guru' : 'Simpan Akun Guru'}</button></form>)}
        <div className="bg-white border rounded-xl overflow-hidden shadow-sm"><table className="w-full text-left text-sm"><thead className="bg-slate-50 border-b font-semibold text-slate-500 uppercase text-[10px] tracking-wider"><tr><th className="px-6 py-4">Nama Guru</th><th className="px-6 py-4">Username</th><th className="px-6 py-4">Peran</th><th className="px-6 py-4">Kelas</th><th className="px-6 py-4 text-right">Aksi</th></tr></thead><tbody className="divide-y divide-slate-100">{teachers.map(t => (<tr key={t.id} className="hover:bg-slate-50 transition-colors"><td className="px-6 py-4 font-bold text-slate-800">{t.name}</td><td className="px-6 py-4 text-slate-500">{t.username}</td><td className="px-6 py-4"><span className={`px-2 py-1 rounded text-[10px] font-black uppercase ${t.role === UserRole.HOMEROOM ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-blue-600'}`}>{t.role === UserRole.HOMEROOM ? 'Wali Kelas' : 'Guru Mapel'}</span></td><td className="px-6 py-4">{t.role === UserRole.HOMEROOM ? <span className="bg-indigo-50 text-indigo-700 px-2 py-1 rounded text-xs font-bold">{t.className || '-'}</span> : <span className="text-slate-300">-</span>}</td><td className="px-6 py-4 text-right space-x-3"><button onClick={() => handleEditTeacher(t)} className="text-indigo-600 font-bold text-xs uppercase hover:underline">Edit</button><button onClick={() => handleDelete(t.id, 'teacher', t.name)} className="text-rose-500 font-bold text-xs uppercase hover:underline">Hapus</button></td></tr>))}</tbody></table></div>
      </div>
    );
  }

  if (activeTab === 'subjects') {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center"><h2 className="text-2xl font-bold text-slate-800">Master Data Mapel & Ekskul</h2><button onClick={() => { setShowForm(!showForm); setEditingId(null); }} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700">Tambah Master Mapel</button></div>
        {showForm && (<form onSubmit={(e) => { e.preventDefault(); db.addSubject(subjectForm); refreshData(); setShowForm(false); }} className="bg-white p-6 rounded-2xl border-2 border-indigo-50 shadow-xl grid grid-cols-1 md:grid-cols-3 gap-4"><div className="space-y-1"><label className="text-[10px] font-bold text-slate-400 uppercase">Kode Mapel</label><input required placeholder="MTK-10" className="w-full border rounded-xl px-4 py-2.5 outline-none text-sm" value={subjectForm.code} onChange={e => setSubjectForm({...subjectForm, code: e.target.value})} /></div><div className="space-y-1"><label className="text-[10px] font-bold text-slate-400 uppercase">Nama Mapel/Ekskul</label><input required placeholder="Matematika" className="w-full border rounded-xl px-4 py-2.5 outline-none text-sm" value={subjectForm.name} onChange={e => setSubjectForm({...subjectForm, name: e.target.value})} /></div><div className="space-y-1"><label className="text-[10px] font-bold text-slate-400 uppercase">Jenis</label><select className="w-full border rounded-xl px-4 py-2.5 outline-none text-sm font-medium" value={subjectForm.type} onChange={e => setSubjectForm({...subjectForm, type: e.target.value as any})}><option value="MAPEL">Mata Pelajaran</option><option value="EKSKUL">Ekstrakurikuler</option></select></div><button type="submit" className="md:col-span-3 bg-indigo-600 text-white py-3 rounded-xl font-black text-sm hover:bg-indigo-700">Simpan Master Data</button></form>)}
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">{subjects.map(s => (<div key={s.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex justify-between items-center group hover:border-indigo-200 transition-all"><div><span className="text-[9px] font-black text-indigo-500 uppercase tracking-widest bg-indigo-50 px-2 py-0.5 rounded mb-2 block w-fit">{s.code}</span><p className="font-bold text-slate-800">{s.name}</p><span className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded ${s.type === 'MAPEL' ? 'text-slate-400' : 'text-emerald-500'}`}>{s.type}</span></div><button onClick={() => handleDelete(s.id, 'subject', s.name)} className="text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity"><Icons.LogOut /></button></div>))}</div>
      </div>
    );
  }

  if (activeTab === 'learnings') {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center"><h2 className="text-2xl font-bold text-slate-800">Data Pembelajaran</h2><button onClick={() => { setShowForm(!showForm); setEditingId(null); }} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700">Buat Penugasan Baru</button></div>
        {showForm && (<form onSubmit={(e) => { e.preventDefault(); db.addLearning(learningForm); refreshData(); setShowForm(false); }} className="bg-white p-6 rounded-2xl border-2 border-indigo-50 shadow-xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4"><div className="space-y-1"><label className="text-[10px] font-bold text-slate-400 uppercase">Pilih Mata Pelajaran</label><select required className="w-full border rounded-xl px-4 py-2 text-sm" value={learningForm.subjectId} onChange={e => setLearningForm({...learningForm, subjectId: e.target.value})}><option value="">Pilih...</option>{subjects.map(s => <option key={s.id} value={s.id}>[{s.code}] {s.name}</option>)}</select></div><div className="space-y-1"><label className="text-[10px] font-bold text-slate-400 uppercase">Pilih Kelas</label><select required className="w-full border rounded-xl px-4 py-2 text-sm" value={learningForm.className} onChange={e => setLearningForm({...learningForm, className: e.target.value})}><option value="">Pilih...</option>{uniqueClasses.map(c => <option key={c} value={c}>{c}</option>)}</select></div><div className="space-y-1"><label className="text-[10px] font-bold text-slate-400 uppercase">Guru Pengampu</label><select required className="w-full border rounded-xl px-4 py-2 text-sm" value={learningForm.teacherId} onChange={e => setLearningForm({...learningForm, teacherId: e.target.value})}><option value="">Pilih...</option>{teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div><div className="space-y-1"><label className="text-[10px] font-bold text-slate-400 uppercase">KKM</label><input type="number" required className="w-full border rounded-xl px-4 py-2 text-sm" value={learningForm.kkm} onChange={e => setLearningForm({...learningForm, kkm: parseInt(e.target.value)})} /></div><button type="submit" className="lg:col-span-4 bg-indigo-600 text-white py-3 rounded-xl font-black text-sm hover:bg-indigo-700">Simpan Data Pembelajaran</button></form>)}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm"><table className="w-full text-left text-sm"><thead className="bg-slate-50 border-b border-slate-200"><tr><th className="px-6 py-4 font-bold text-slate-500 uppercase text-[10px]">Mata Pelajaran</th><th className="px-6 py-4 font-bold text-slate-500 uppercase text-[10px]">Kelas</th><th className="px-6 py-4 font-bold text-slate-500 uppercase text-[10px]">Guru</th><th className="px-6 py-4 text-center font-bold text-slate-500 uppercase text-[10px]">KKM</th><th className="px-6 py-4 text-right font-bold text-slate-500 uppercase text-[10px]">Aksi</th></tr></thead><tbody className="divide-y divide-slate-100">{learnings.map(l => { const sub = subjects.find(s => s.id === l.subjectId); const tea = teachers.find(t => t.id === l.teacherId); return (<tr key={l.id} className="hover:bg-slate-50"><td className="px-6 py-4"><div className="font-bold text-slate-800">{sub?.name}</div><div className="text-[9px] font-black text-slate-400 uppercase">{sub?.code}</div></td><td className="px-6 py-4 text-slate-600"><span className="bg-slate-100 px-2 py-1 rounded text-xs font-bold">{l.className}</span></td><td className="px-6 py-4 text-slate-500 font-medium">{tea?.name}</td><td className="px-6 py-4 text-center font-bold text-indigo-600">{l.kkm}</td><td className="px-6 py-4 text-right"><button onClick={() => handleDelete(l.id, 'learning', sub?.name)} className="text-rose-500 font-bold text-[10px] uppercase hover:underline">Hapus</button></td></tr>); })}</tbody></table></div>
      </div>
    );
  }

  if (activeTab === 'reports') {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
           <h2 className="text-2xl font-black text-slate-800">Pusat Laporan & Cetak Rapor</h2>
           {selectedReportClass && (
             <div className="flex gap-2">
                <button 
                  onClick={handleExportAllReportsPDF} 
                  className="bg-indigo-600 text-white px-6 py-2 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all"
                >
                   <Icons.FileText /> Cetak Semua Rapor (PDF)
                </button>
                <button 
                  onClick={handleExportLegerExcel} 
                  className="bg-emerald-600 text-white px-6 py-2 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-emerald-100 hover:bg-emerald-700 transition-all"
                >
                   <Icons.FileText /> Leger (Excel)
                </button>
             </div>
           )}
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
           <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Pilih Kelas</label>
           <div className="flex flex-wrap gap-2">
              {uniqueClasses.map(c => (
                <button key={c} onClick={()=>setSelectedReportClass(c)} className={`px-6 py-2 rounded-xl font-black transition-all ${selectedReportClass === c ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-100 scale-105' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}>Kelas {c}</button>
              ))}
           </div>
        </div>

        {selectedReportClass ? (
          <div className="bg-white border rounded-2xl overflow-hidden shadow-sm animate-in slide-in-from-bottom-4">
             <div className="p-6 border-b bg-slate-50 flex justify-between items-center">
                <h3 className="font-bold text-slate-700">Daftar Siswa Kelas {selectedReportClass}</h3>
                <span className="text-xs font-bold text-slate-400">{reportStudents.length} Siswa</span>
             </div>
             <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b">
                   <tr><th className="px-6 py-4">NIS</th><th className="px-6 py-4">Nama Siswa</th><th className="px-6 py-4 text-right">Aksi</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                   {reportStudents.map(s=>(
                     <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-6 py-4 text-slate-500">{s.nis}</td>
                        <td className="px-6 py-4 font-bold text-slate-800">{s.name}</td>
                        <td className="px-6 py-4 text-right">
                           <button 
                             onClick={() => generateReportPDF(s)} 
                             className="bg-indigo-50 text-indigo-600 px-4 py-1.5 rounded-lg text-xs font-black hover:bg-indigo-600 hover:text-white transition-all inline-flex items-center gap-2"
                           >
                              <Icons.FileText /> Cetak PDF
                           </button>
                        </td>
                     </tr>
                   ))}
                </tbody>
             </table>
          </div>
        ) : (
          <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-20 text-center">
            <div className="mb-4 text-slate-300 flex justify-center"><Icons.FileText /></div>
            <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">Silakan pilih kelas terlebih dahulu untuk mengelola laporan</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-xl overflow-hidden relative">
         <div className="relative z-10"><h2 className="text-3xl font-black text-slate-800 tracking-tight">Selamat Datang, Admin!</h2><p className="text-slate-500 mt-2 font-medium">Kelola seluruh data akademik dan administratif sekolah dalam satu panel.</p></div>
         <div className="absolute top-0 right-0 p-8 opacity-10"><Icons.Dashboard /></div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {[{ label: 'Total Siswa', value: students.length, color: 'bg-indigo-500', icon: <Icons.Users /> }, { label: 'Total Guru', value: teachers.length, color: 'bg-emerald-500', icon: <Icons.Users /> }, { label: 'Mata Pelajaran', value: subjects.length, color: 'bg-amber-500', icon: <Icons.Book /> }, { label: 'Penugasan Belajar', value: learnings.length, color: 'bg-purple-500', icon: <Icons.Settings /> },].map((stat, i) => (
          <div key={i} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4"><div className={`${stat.color} p-3 rounded-2xl text-white`}>{stat.icon}</div><div><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{stat.label}</p><h3 className="text-2xl font-black text-slate-800">{stat.value}</h3></div></div>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
         <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm"><h3 className="font-bold text-slate-800 mb-4">Informasi Sekolah</h3><p className="text-sm text-slate-500"><strong>Nama:</strong> {SCHOOL_NAME}</p><p className="text-sm text-slate-500"><strong>Alamat:</strong> {SCHOOL_ADDRESS}</p></div>
         <div className="bg-slate-900 p-8 rounded-3xl shadow-xl text-white relative overflow-hidden"><h3 className="text-xl font-bold mb-2">Pusat Bantuan</h3><p className="text-slate-400 text-sm leading-relaxed">Gunakan menu navigasi untuk mengelola data. Fitur cetak rapor individu tersedia di panel Wali Kelas atau tab Laporan ini.</p></div>
      </div>
      {deleteTarget && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in"><div className="bg-white max-w-sm w-full rounded-3xl p-8 shadow-2xl animate-in zoom-in-95"><div className="w-16 h-16 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center mx-auto mb-6"><Icons.LogOut /></div><h3 className="text-xl font-black text-slate-800 text-center mb-2">Hapus Data Ini?</h3><p className="text-slate-500 text-center text-sm mb-8">Data <span className="font-bold text-slate-700">{deleteTarget.name || deleteTarget.type}</span> akan dihapus secara permanen.</p><div className="flex gap-3"><button onClick={() => setDeleteTarget(null)} className="flex-1 py-3 font-bold text-slate-500 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors">Batal</button><button onClick={executeDelete} className="flex-1 py-3 font-black text-white bg-rose-500 rounded-xl hover:bg-rose-600 shadow-lg shadow-rose-100 transition-all active:scale-95">Ya, Hapus</button></div></div></div>
      )}
    </div>
  );
};

export default AdminDashboard;
