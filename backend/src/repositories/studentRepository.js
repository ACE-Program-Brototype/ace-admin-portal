import { StudentWriteError } from '../utils/studentWriteError.js';
import { Student } from '../models/Student.js';

function buildStudentFilter({ incomplete, search }) {
  const filter = {};
  if (incomplete) filter.aceId = null;
  if (search.trim()) {
    const pattern = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = ['name', 'aceId', 'batch', 'stack', 'email'].map(key => ({ [key]: pattern }));
  }
  return filter;
}

function translate(error) {
  if (error.code === 11000 || error.name === 'ValidationError') {
    const duplicate = error.code === 11000;
    const field = Object.keys(duplicate ? error.keyPattern ?? {} : error.errors)[0];
    throw new StudentWriteError(duplicate, field, error);
  }
  throw error;
}

function prepare(document, changes) {
  if (!document) return null;
  document.set(changes);
  return {
    validate: () => document.validate().catch(translate),
    async commit(photo) {
      if (photo) document.set(photo);
      await document.save().catch(translate);
      return document.id;
    }
  };
}

export const studentRepository = {
  countMatching: criteria => Student.countDocuments(buildStudentFilter(criteria)).exec(),
  async findPage(criteria, skip) {
    const students = await Student.find(buildStudentFilter(criteria))
      .select('aceId name batch stack email github linkedin photoUrl resumeUrl createdAt updatedAt')
      .sort({ createdAt: -1, _id: -1 }).skip(skip).limit(criteria.limit);
    return students.map(student => student.toJSON());
  },
  prepareCreate: changes => prepare(new Student(), changes),
  async prepareUpdate(id, changes) {
    return prepare(await Student.findById(id), changes);
  },
  async findById(id) {
    const student = await Student.findById(id);
    return student ? student.toJSON() : null;
  },
  findByEmail: email => Student.findOne({ email }).select('+password').lean(),
  findByAceIdOrEmail: ({ aceId, email }) => Student.findOne({ $or: [{ aceId }, { email }] }).lean(),
  create: studentData => Student.create(studentData),
  async prepareProfileUpdate(id, updates) {
    const document = await Student.findById(id);
    if (!document) return null;
    const previousPhotoPublicId = document.photoPublicId;
    const previousResumePublicId = document.resumePublicId;
    document.set(updates);
    return {
      previousPhotoPublicId,
      previousResumePublicId,
      validate: () => document.validate(),
      async commit(uploaded) {
        if (uploaded) document.set(uploaded);
        await document.save();
        return document.toJSON();
      }
    };
  },
  async prepareResumeDelete(id) {
    const document = await Student.findById(id);
    if (!document) return null;
    const { resumeUrl, resumePublicId } = document;
    return {
      resumeUrl,
      resumePublicId,
      async commit() {
        document.set({ resumeUrl: undefined, resumePublicId: undefined });
        await document.save();
        return document.toJSON();
      }
    };
  }
};
