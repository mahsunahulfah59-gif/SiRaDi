
import { User, UserRole, Student, Subject, Grade, ActivityMetadata, TeachingAssignment } from '../types';

const INITIAL_STUDENTS: Student[] = [
  { id: '1', nis: '1001', name: 'Budi Santoso', password: '1001', gender: 'L', className: '10-A' },
  { id: '2', nis: '1002', name: 'Siti Aminah', password: '1002', gender: 'P', className: '10-A' },
  { id: '3', nis: '1003', name: 'Ahmad Faisal', password: '1003', gender: 'L', className: '10-B' },
];

const INITIAL_TEACHERS: User[] = [
  { id: 't1', username: 'guru1', password: '123', name: 'Drs. Heru Prasetia', role: UserRole.TEACHER },
  { id: 't2', username: 'guru2', password: '123', name: 'Siti Rohmah, S.Pd', role: UserRole.TEACHER },
  { id: 'w1', username: 'wali1', password: '123', name: 'Ibu Wali Kelas', role: UserRole.HOMEROOM, className: '10-A' },
];

const INITIAL_ADMINS: User[] = [
  { id: 'admin', username: 'admin', password: 'admin123', name: 'Administrator', role: UserRole.ADMIN }
];

const INITIAL_SUBJECTS: Subject[] = [
  { id: 's1', code: 'MAT', name: 'Matematika', type: 'MAPEL' },
  { id: 's2', code: 'BIN', name: 'Bahasa Indonesia', type: 'MAPEL' },
  { id: 's3', code: 'IPA', name: 'Ilmu Pengetahuan Alam', type: 'MAPEL' },
];

const INITIAL_LEARNINGS: TeachingAssignment[] = [
  { id: 'l1', subjectId: 's1', className: '10-A', teacherId: 't1', kkm: 75 },
  { id: 'l2', subjectId: 's2', className: '10-A', teacherId: 't2', kkm: 75 },
  { id: 'l3', subjectId: 's3', className: '10-A', teacherId: 'w1', kkm: 70 },
];

class MockDb {
  private get(key: string) {
    const data = localStorage.getItem(`siradi_${key}`);
    return data ? JSON.parse(data) : null;
  }

  private set(key: string, value: any) {
    localStorage.setItem(`siradi_${key}`, JSON.stringify(value));
  }

  init() {
    if (this.get('students') === null) this.set('students', INITIAL_STUDENTS);
    if (this.get('teachers') === null) this.set('teachers', INITIAL_TEACHERS);
    if (this.get('admins') === null) this.set('admins', INITIAL_ADMINS);
    if (this.get('subjects') === null) this.set('subjects', INITIAL_SUBJECTS);
    if (this.get('learnings') === null) this.set('learnings', INITIAL_LEARNINGS);
    if (this.get('grades') === null) this.set('grades', []);
    if (this.get('activities') === null) this.set('activities', []);
  }

  authenticate(username: string, pass: string, role: UserRole): User | Student | null {
    if (role === UserRole.ADMIN) {
      const admins = this.get('admins') || INITIAL_ADMINS;
      return admins.find((a: User) => a.username === username && a.password === pass) || null;
    }
    if (role === UserRole.TEACHER || role === UserRole.HOMEROOM) {
      const teachers = this.getTeachers();
      return teachers.find(t => t.username === username && t.password === pass && t.role === role) || null;
    }
    if (role === UserRole.STUDENT) {
      const students = this.getStudents();
      return students.find(s => s.nis === username && s.password === pass) || null;
    }
    return null;
  }

  getStudents(): Student[] { return this.get('students') || []; }
  saveStudents(students: Student[]) { this.set('students', students); }
  addStudent(student: Omit<Student, 'id'>) {
    const students = this.getStudents();
    const newStudent = { ...student, id: Date.now().toString(), password: student.password || student.nis };
    this.saveStudents([...students, newStudent]);
    return newStudent;
  }
  deleteStudent(id: string) {
    this.saveStudents(this.getStudents().filter(s => String(s.id) !== String(id)));
  }

  getTeachers(): User[] { return this.get('teachers') || []; }
  saveTeachers(teachers: User[]) { this.set('teachers', teachers); }
  addTeacher(teacher: Omit<User, 'id'>) {
    const teachers = this.getTeachers();
    const newTeacher = { ...teacher, id: Date.now().toString(), password: teacher.password || '123' };
    this.saveTeachers([...teachers, newTeacher]);
    return newTeacher;
  }
  updateTeacher(id: string, data: Partial<User>) {
    const teachers = this.getTeachers();
    const index = teachers.findIndex(t => t.id === id);
    if (index !== -1) {
      teachers[index] = { ...teachers[index], ...data };
      this.saveTeachers(teachers);
    }
  }
  deleteTeacher(id: string) {
    this.saveTeachers(this.getTeachers().filter(t => String(t.id) !== String(id)));
  }

  getSubjects(): Subject[] { return this.get('subjects') || []; }
  saveSubjects(subjects: Subject[]) { this.set('subjects', subjects); }
  addSubject(subject: Omit<Subject, 'id'>) {
    const subjects = this.getSubjects();
    const newSubject = { ...subject, id: Date.now().toString() };
    this.saveSubjects([...subjects, newSubject]);
    return newSubject;
  }
  deleteSubject(id: string) {
    this.saveSubjects(this.getSubjects().filter(s => String(s.id) !== String(id)));
  }

  getLearnings(): TeachingAssignment[] { return this.get('learnings') || []; }
  saveLearnings(learnings: TeachingAssignment[]) { this.set('learnings', learnings); }
  addLearning(learning: Omit<TeachingAssignment, 'id'>) {
    const learnings = this.getLearnings();
    const newLearning = { ...learning, id: Date.now().toString() };
    this.saveLearnings([...learnings, newLearning]);
    return newLearning;
  }
  deleteLearning(id: string) {
    this.saveLearnings(this.getLearnings().filter(l => String(l.id) !== String(id)));
  }

  getGrades(): Grade[] { return this.get('grades') || []; }
  saveGrades(grades: Grade[]) { this.set('grades', grades); }

  getActivities(): ActivityMetadata[] { return this.get('activities') || []; }
  getActivity(assignmentId: string): ActivityMetadata | null {
    return this.getActivities().find(a => a.assignmentId === assignmentId) || null;
  }
  saveActivity(data: ActivityMetadata) {
    const activities = this.getActivities();
    const index = activities.findIndex(a => a.assignmentId === data.assignmentId);
    if (index !== -1) activities[index] = data;
    else activities.push(data);
    this.set('activities', activities);
  }

  getStudentGrades(studentId: string) {
    const grades = this.getGrades();
    const learnings = this.getLearnings();
    const subjects = this.getSubjects();
    const activities = this.getActivities();
    const student = this.getStudents().find(s => s.id === studentId);
    
    if (!student) return [];

    const myLearnings = learnings.filter(l => l.className === student.className);
    return myLearnings.map(l => {
      const subject = subjects.find(s => s.id === l.subjectId);
      const grade = grades.find(g => g.studentId === studentId && g.assignmentId === l.id);
      const metadata = activities.find(a => a.assignmentId === l.id);
      return { 
        ...l, 
        subjectName: subject?.name || 'Unknown', 
        grade,
        metadata
      };
    });
  }
}

export const db = new MockDb();
