
import * as XLSX from 'xlsx';

export const exportTemplate = (
  type: 'STUDENT' | 'GRADE', 
  preFilledData?: any[][], 
  customFileName?: string, 
  customHeaders?: string[]
) => {
  const defaultHeaders = type === 'STUDENT' 
    ? ['NIS', 'NAMA', 'JENIS KELAMIN (L/P)', 'KELAS'] 
    : ['NIS', 'NAMA', 'MATA PELAJARAN', 'NILAI HARIAN', 'NILAI TUGAS', 'NILAI RAPOR'];
  
  const defaultFileName = type === 'STUDENT' ? "template_siswa.xlsx" : "template_nilai.xlsx";

  const headers = customHeaders || defaultHeaders;
  const fileName = customFileName || defaultFileName;

  const finalData = preFilledData && preFilledData.length > 0 
    ? [headers, ...preFilledData] 
    : [headers];

  const worksheet = XLSX.utils.aoa_to_sheet(finalData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Template");
  XLSX.writeFile(workbook, fileName);
};

export const exportToExcel = (data: any[][], fileName: string) => {
  const worksheet = XLSX.utils.aoa_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Data");
  XLSX.writeFile(workbook, fileName);
};

export const parseExcel = async (file: File): Promise<any[]> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
        resolve(json);
      } catch (err) {
        console.error("Excel Parse Error:", err);
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsArrayBuffer(file);
  });
};
