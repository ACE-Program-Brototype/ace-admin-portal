import { apiClient } from './client';

export interface StudentFields {
  name: string;
  batch: string;
  stack: string;
  aceId?: string;
  email?: string;
  github?: string;
  linkedin?: string;
  photoUrl?: string;
}

export interface Student extends StudentFields {
  _id: string;
}

interface StudentList {
  data: Student[];
  page: number;
  pages: number;
  total: number;
}

export async function fetchStudents(params: {
  page: number;
  limit: number;
  search: string;
  incomplete: boolean;
}) {
  return (await apiClient.get<StudentList>('/students', { params })).data;
}

export async function saveStudent(fields: FormData, id?: string) {
  const config = { headers: { 'Content-Type': 'multipart/form-data' } };
  if (id) await apiClient.patch('/students/' + id, fields, config);
  else await apiClient.post('/students', fields, config);
}
