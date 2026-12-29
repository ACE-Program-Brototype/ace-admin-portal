import { Student } from '../models/Student.js';

export const findStudentById = async (id) => {
  return Student.findById(id);
};

export const findStudentByEmail = async (email) => {
  return Student.findOne({ email }).select('+password');
};

export const findStudentByAceIdOrEmail = async ({ aceId, email }) => {
  return Student.findOne({ $or: [{ aceId }, { email }] });
};

export const createStudent = async (studentData) => {
  return Student.create(studentData);
};
