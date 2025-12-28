
import React, { useState, useEffect } from 'react';
import { exportTemplate, parseExcel } from '../services/excelService';
import { db } from '../services/mockDb';
import { Grade, User, Subject, TeachingAssignment, ActivityMetadata, Activity } from '../types';
import { Icons, SCHOOL_NAME, SCHOOL_ADDRESS } from '../constants';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

interface TeacherDashboardProps {
  user: User;
  activeTab: string;
}

const TeacherDashboard: React.FC<TeacherDashboardProps> = ({ user, activeTab }) => {
  const [importedData, setImportedData] = useState<any[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [myLearnings, setMyLearnings] = useState<TeachingAssignment[]>([]);
  const [selectedLearningId, setSelectedLearningId] = useState<string>('');
  const [metadata, setMetadata] = useState<ActivityMetadata | null>(null);
  
  // Local states for management
  const [newHarian, setNewHarian] = useState<Activity>({ code: '', name: '' });
  const [newTugas, setNewTugas] = useState<Activity>({ code: '', name: '' });

  useEffect(() => {
    const learnings = db.getLearnings().filter(l => l.teacherId === user.id);
    setMyLearnings(learnings);
    if (learnings.length > 0) {
      setSelectedLearningId(learnings[0].id);
      loadMetadata(learnings[0].id);
    }
  }, [user.id]);

  const loadMetadata = (id: string) => {
    const meta = db.getActivity(id);
    setMetadata(meta || { assignmentId: id, harian: [], tugas: [] });
  };

  const handleSelectLearning = (id: string) => {
    setSelectedLearningId(id);
    loadMetadata(id);
  };

  const currentLearning = myLearnings.find(l => l.id === selectedLearningId);
  const currentSubject = db.getSubjects().find(s => s.id === currentLearning?.subjectId);

  const addHarian = () => {
    if (!metadata || !newHarian.code || !newHarian.name) return;
    const updated = { ...metadata, harian: [...metadata.harian, newHarian] };
    setMetadata(updated);
    db.saveActivity(updated);
    setNewHarian({ code: '', name: '' });
  };

  const addTugas = () => {
    if (!metadata || !newTugas.code || !newTugas.name) return;
    const updated = { ...metadata, tugas: [...metadata.tugas, newTugas] };
    setMetadata(updated);
    db.saveActivity(updated);
    setNewTugas({ code: '', name: '' });
  };

  const removeActivity = (type: 'harian' | 'tugas', index: number) => {
    if (!metadata) return;
    const updated = { ...metadata };
    updated[type].splice(index, 1);
    setMetadata({ ...updated });
    db.saveActivity(updated);
  };

  const handleDownloadTemplate = () => {
    if (!currentLearning || !metadata) return;
    const allStudents = db.getStudents().filter(s => s.className === currentLearning.className);
    
    // Header dinamis berdasarkan metadata
    const harianHeaders = metadata.harian.map(h => `${h.code} (${h.name})`);
    const tugasHeaders = metadata.tugas.map(t => `${t.code} (${t.name})`);
    
    const headers = [
      'NIS', 'NAMA', 
      ...harianHeaders,
      ...tugasHeaders,
      'NILAI RAPOR'
    ];
    
    const subjectName = currentSubject?.name || 'Mapel';
    const fileName = `Template_${subjectName}_${currentLearning.className}.xlsx`.replace(/\s+/g, '_');
    
    const preFilledData = allStudents.map(s => {
      const row = [s.nis, s.name];
      metadata.harian.forEach(() => row.push(''));
      metadata.tugas.forEach(() => row.push(''));
      row.push(''); // Nilai Rapor
      return row;
    });

    exportTemplate('GRADE', preFilledData, fileName, headers);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const data = await parseExcel(file);
      setImportedData(data);
    } catch (err) { alert("Gagal membaca file Excel."); }
    finally { setIsUploading(false); e.target.value = ''; }
  };

  const handleSaveImport = () => {
    if (!currentLearning || !metadata || importedData.length === 0) return;
    const students = db.getStudents();
    const currentGrades = [...db.getGrades()];
    
    importedData.forEach(row => {
      const nis = String(row['NIS'] || '');
      const student = students.find(s => s.nis === nis);
      if (student) {
        const hDetail: number[] = [];
        const tDetail: number[] = [];
        
        metadata.harian.forEach(h => {
          const key = `${h.code} (${h.name})`;
          hDetail.push(Number(row[key] || 0));
        });
        
        metadata.tugas.forEach(t => {
          const key = `${t.code} (${t.name})`;
          tDetail.push(Number(row[key] || 0));
        });

        const newGrade: Grade = {
          studentId: student.id,
          assignmentId: currentLearning.id,
          dailyDetail: hDetail,
          assignmentDetail: tDetail,
          daily: hDetail.length ? Math.round(hDetail.reduce((a,b)=>a+b,0)/hDetail.length) : 0,
          assignment: tDetail.length ? Math.round(tDetail.reduce((a,b)=>a+b,0)/tDetail.length) : 0,
          report: Number(row['NILAI RAPOR'] || 0)
        };
        
        const idx = currentGrades.findIndex(g => g.studentId === student.id && g.assignmentId === currentLearning.id);
        if (idx !== -1) currentGrades[idx] = newGrade;
        else currentGrades.push(newGrade);
      }
    });
    
    db.saveGrades(currentGrades);
    alert("Data berhasil diimpor!");
    setImportedData([]);
  };

  // UI rendering starts here
  if (activeTab === 'dashboard') {
    return (
      <div className="space-y-8 animate-in fade-in duration-500">
        {/* Selector & Setup */}
        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-xl">
           <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
              <div>
                <h2 className="text-2xl font-black text-slate-800">Kelola Nama Aktivitas</h2>
                <p className="text-sm text-slate-500">Definisikan nama ulangan dan tugas agar muncul di rapor & dashboard siswa.</p>
              </div>
              <select 
                value={selectedLearningId} 
                onChange={e => handleSelectLearning(e.target.value)}
                className="border-2 border-indigo-600 rounded-xl px-4 py-2 font-bold text-indigo-600 outline-none"
              >
                {myLearnings.map(l => (
                  <option key={l.id} value={l.id}>{db.getSubjects().find(s=>s.id===l.subjectId)?.name} ({l.className})</option>
                ))}
              </select>
           </div>

           <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Ulangan Harian Section */}
              <div className="space-y-4">
                <h3 className="font-bold text-slate-700 flex items-center gap-2">
                  <div className="w-2 h-6 bg-emerald-500 rounded-full"></div>
                  Daftar Ulangan Harian (UH)
                </h3>
                <div className="flex gap-2">
                   <input placeholder="Kode (PH1)" className="w-24 border rounded-lg p-2 text-sm" value={newHarian.code} onChange={e=>setNewHarian({...newHarian, code: e.target.value})}/>
                   <input placeholder="Nama Ulangan (Eksponen)" className="flex-1 border rounded-lg p-2 text-sm" value={newHarian.name} onChange={e=>setNewHarian({...newHarian, name: e.target.value})}/>
                   <button onClick={addHarian} className="bg-emerald-600 text-white px-4 rounded-lg font-bold">+</button>
                </div>
                <div className="bg-slate-50 rounded-xl p-4 min-h-[100px] space-y-2">
                   {metadata?.harian.map((h, i) => (
                     <div key={i} className="bg-white border rounded-lg p-2 flex justify-between items-center shadow-sm">
                        <span className="text-xs font-black text-emerald-600">[{h.code}] <span className="text-slate-700 font-bold">{h.name}</span></span>
                        <button onClick={()=>removeActivity('harian', i)} className="text-rose-400 hover:text-rose-600 font-bold">×</button>
                     </div>
                   ))}
                </div>
              </div>

              {/* Tugas Section */}
              <div className="space-y-4">
                <h3 className="font-bold text-slate-700 flex items-center gap-2">
                  <div className="w-2 h-6 bg-indigo-500 rounded-full"></div>
                  Daftar Penugasan (Tugas)
                </h3>
                <div className="flex gap-2">
                   <input placeholder="Kode (T1)" className="w-24 border rounded-lg p-2 text-sm" value={newTugas.code} onChange={e=>setNewTugas({...newTugas, code: e.target.value})}/>
                   <input placeholder="Nama Tugas (Resume)" className="flex-1 border rounded-lg p-2 text-sm" value={newTugas.name} onChange={e=>setNewTugas({...newTugas, name: e.target.value})}/>
                   <button onClick={addTugas} className="bg-indigo-600 text-white px-4 rounded-lg font-bold">+</button>
                </div>
                <div className="bg-slate-50 rounded-xl p-4 min-h-[100px] space-y-2">
                   {metadata?.tugas.map((t, i) => (
                     <div key={i} className="bg-white border rounded-lg p-2 flex justify-between items-center shadow-sm">
                        <span className="text-xs font-black text-indigo-600">[{t.code}] <span className="text-slate-700 font-bold">{t.name}</span></span>
                        <button onClick={()=>removeActivity('tugas', i)} className="text-rose-400 hover:text-rose-600 font-bold">×</button>
                     </div>
                   ))}
                </div>
              </div>
           </div>

           <div className="mt-10 pt-10 border-t border-slate-100 flex flex-col md:flex-row items-center justify-center gap-4">
              <button onClick={handleDownloadTemplate} className="w-full md:w-auto bg-slate-100 text-slate-700 px-8 py-3 rounded-xl font-bold hover:bg-slate-200 flex items-center gap-2">
                 <Icons.Upload /> Unduh Template Excel Dinamis
              </button>
              <label className="w-full md:w-auto bg-indigo-600 text-white px-8 py-3 rounded-xl font-bold cursor-pointer hover:bg-indigo-700 flex items-center justify-center gap-2 shadow-lg shadow-indigo-100">
                 <Icons.Upload /> Upload & Proses Nilai
                 <input type="file" className="hidden" accept=".xlsx, .xls" onChange={handleFileUpload} />
              </label>
           </div>
        </div>

        {importedData.length > 0 && (
          <div className="bg-white border-2 border-emerald-100 rounded-3xl overflow-hidden shadow-2xl animate-in zoom-in-95">
             <div className="p-6 border-b flex justify-between items-center bg-emerald-50">
                <h3 className="font-bold text-emerald-800">Preview Data Excel Terbaca</h3>
                <div className="flex gap-2">
                   <button onClick={()=>setImportedData([])} className="px-4 py-2 text-slate-400 font-bold">Batal</button>
                   <button onClick={handleSaveImport} className="bg-emerald-600 text-white px-6 py-2 rounded-xl font-black">Simpan {importedData.length} Baris Data</button>
                </div>
             </div>
             <div className="max-h-[400px] overflow-auto">
                <table className="w-full text-[10px]">
                   <thead className="bg-white sticky top-0 border-b">
                      <tr>{Object.keys(importedData[0]).map(k=><th key={k} className="px-4 py-3 font-black text-slate-400 uppercase">{k}</th>)}</tr>
                   </thead>
                   <tbody>
                      {importedData.map((row, i)=>(
                        <tr key={i} className="border-b hover:bg-slate-50">
                           {Object.values(row).map((v:any, j)=><td key={j} className="px-4 py-2 text-slate-700">{v}</td>)}
                        </tr>
                      ))}
                   </tbody>
                </table>
             </div>
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'preview') {
    const grades = db.getGrades().filter(g => g.assignmentId === selectedLearningId);
    return (
      <div className="space-y-6">
         <div className="flex justify-between items-center">
            <h2 className="text-2xl font-black">Preview Daftar Nilai</h2>
            <select value={selectedLearningId} onChange={e=>handleSelectLearning(e.target.value)} className="border rounded-lg p-2">
               {myLearnings.map(l=><option key={l.id} value={l.id}>{db.getSubjects().find(s=>s.id===l.subjectId)?.name}</option>)}
            </select>
         </div>
         <div className="bg-white rounded-2xl border shadow-sm overflow-x-auto">
            <table className="w-full text-[11px] text-left">
               <thead className="bg-slate-50 border-b">
                  <tr>
                    <th className="px-4 py-3">Nama Siswa</th>
                    {metadata?.harian.map(h=><th key={h.code} className="px-2 py-3 text-emerald-600">UH:{h.code}</th>)}
                    {metadata?.tugas.map(t=><th key={t.code} className="px-2 py-3 text-indigo-600">T:{t.code}</th>)}
                    <th className="px-4 py-3 bg-indigo-600 text-white">Rapor</th>
                  </tr>
               </thead>
               <tbody>
                  {db.getStudents().filter(s=>s.className===currentLearning?.className).map(s=>{
                    const g = grades.find(gr=>gr.studentId===s.id);
                    return (
                      <tr key={s.id} className="border-b">
                         <td className="px-4 py-2 font-bold">{s.name}</td>
                         {metadata?.harian.map((_, idx)=><td key={idx} className="px-2 py-2 text-center">{g?.dailyDetail?.[idx] || '-'}</td>)}
                         {metadata?.tugas.map((_, idx)=><td key={idx} className="px-2 py-2 text-center">{g?.assignmentDetail?.[idx] || '-'}</td>)}
                         <td className="px-4 py-2 text-center font-black bg-indigo-50">{g?.report || 0}</td>
                      </tr>
                    );
                  })}
               </tbody>
            </table>
         </div>
      </div>
    );
  }

  return null;
};

export default TeacherDashboard;
