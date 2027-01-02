// Only explicit rejection permits deletion of a newly uploaded asset.
export class StudentWriteError extends Error {
  constructor(duplicate, field, cause) {
    super('Student write rejected', { cause });
    this.duplicate = duplicate;
    this.field = field;
  }
}
