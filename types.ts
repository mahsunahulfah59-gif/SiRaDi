
export enum UserRole {
  ADMIN = 'ADMIN',
  TEACHER = 'TEACHER',
  HOMEROOM = 'HOMEROOM',
  STUDENT = 'STUDENT'
}

export interface User {
  id: string;
  username: string;
  password?: string;
  role: UserRole;
  name: string;
  className?: string;
}

export interface Student {
  id: string;
  nis: string;
  name: string;
  password?: string;
  gender: 'L' | 'P';
  className: string;
}

export type SubjectType = 'MAPEL' | 'EKSKUL';

export interface Subject {
  id: string;
  code: string;
  name: string;
  type: SubjectType;
}

export interface Activity {
  code: string;
  name: string;
}

export interface ActivityMetadata {
  assignmentId: string; // ID dari TeachingAssignment
  harian: Activity[];
  tugas: Activity[];
}

export interface TeachingAssignment {
  id: string;
  subjectId: string;
  className: string;
  teacherId: string;
  kkm: number;
}

export interface Grade {
  studentId: string;
  assignmentId: string;
  daily: number;
  assignment: number;
  report: number;
  dailyDetail?: number[];
  assignmentDetail?: number[];
  attendance?: {
    absent: number;
    sick: number;
    excused: number;
  };
  notes?: string;
  extracurricular?: {
    name: string;
    grade: string;
  }[];
}

export interface Assignment {
  id: string;
  title: string;
  assignmentId: string;
  dueDate: string;
  status: 'submitted' | 'pending' | 'graded';
  score?: number;
}
