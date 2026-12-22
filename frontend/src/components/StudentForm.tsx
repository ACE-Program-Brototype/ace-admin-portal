import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { X } from 'lucide-react';
import { saveStudent, type Student } from '../api/students';

const fields = [
  ['name', 'Full name', 'text', 120],
  ['aceId', 'ACE ID', 'text', 6],
  ['batch', 'Batch', 'text', 40],
  ['stack', 'Stack / Domain', 'text', 100],
  ['email', 'Email', 'email', 254],
  ['github', 'GitHub URL', 'url', 2048],
  ['linkedin', 'LinkedIn URL', 'url', 2048]
] as const;

interface Props {
  student: Student | null;
  onClose: () => void;
  onSaved: () => void;
}

export function StudentForm({ student, onClose, onSaved }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState('');
  const [photoError, setPhotoError] = useState('');
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: (changes: FormData) => saveStudent(changes, student?._id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['students'] });
      onSaved();
    }
  });

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby="student-title"
      onCancel={event => { event.preventDefault(); if (!save.isPending) onClose(); }}
      className="m-auto max-h-[90dvh] w-[min(94vw,36rem)] overflow-y-auto overscroll-contain rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-zinc-100 backdrop:bg-black/75 sm:p-6">
      <div className="flex items-center justify-between">
        <h2 id="student-title" className="text-lg font-semibold">{student ? 'Edit student' : 'Add student'}</h2>
        <button className="grid size-11 place-items-center" disabled={save.isPending} aria-label="Close" onClick={onClose}><X size={18} /></button>
      </div>
      <p className="mt-1 text-xs text-zinc-400">* Required fields. Use an assigned ID from ACE100 to ACE999.</p>
      <form onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const changes = new FormData();
        for (const [key] of fields) {
          const value = String(data.get(key)).trim();
          if (value !== (student?.[key] ?? '')) changes.set(key, value);
        }
        const photo = data.get('photo');
        if (photo instanceof File && photo.size) changes.set('photo', photo);
        if (changes.keys().next().done) return onClose();
        save.mutate(changes);
      }}>
        <fieldset disabled={save.isPending} className="my-6 grid gap-4 sm:grid-cols-2">
          <div className="flex min-w-0 items-center gap-3 sm:col-span-2">
            {(preview || student?.photoUrl) && (
              <img src={preview || student?.photoUrl} alt="Student preview" referrerPolicy="no-referrer"
                className="size-16 shrink-0 rounded-xl object-cover object-top" />
            )}
            <label className="min-w-0 flex-1 text-xs text-zinc-300">
              Profile photo
              <input type="file" name="photo" accept="image/jpeg,image/png,image/webp"
                className="my-2 block w-full truncate file:mr-3 file:cursor-pointer file:rounded-lg file:bg-zinc-800 file:px-3 file:py-2 file:text-white"
                onChange={event => {
                  const file = event.target.files?.[0];
                  const invalid = file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
                    || !file.size || file.size > 5 * 1024 * 1024);
                  if (invalid) event.target.value = '';
                  setPhotoError(invalid ? 'Select a valid JPEG, PNG or WebP up to 5 MB.' : '');
                  setPreview(file && !invalid ? URL.createObjectURL(file) : '');
                }} />
              {photoError ? <span role="alert" className="text-red-400">{photoError}</span>
                : <span className="text-zinc-400">JPEG, PNG or WebP · Up to 5 MB</span>}
            </label>
          </div>
          {fields.map(([key, label, type, maxLength]) => {
            const required = key === 'aceId' ? !student || !!student.aceId : ['name', 'batch', 'stack'].includes(key);
            return (
              <label key={key} className="min-w-0 text-xs font-medium text-zinc-300">
                {label}{required && ' *'}
                <input name={key} type={type} required={required} maxLength={maxLength}
                  defaultValue={student?.[key]} placeholder={key === 'aceId' ? 'ACE123' : undefined}
                  pattern={key === 'aceId' ? 'ACE[1-9][0-9]{2}' : type === 'text' ? '.*[^ ].*' : undefined}
                  className="mt-2 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-base outline-none focus:border-amber-400 sm:text-sm" />
              </label>
            );
          })}
        </fieldset>
        {save.error && <p role="alert" className="mb-4 text-sm text-red-400">
          {(isAxiosError(save.error) && save.error.response?.data?.message) || 'Unable to save student. Try again.'}
        </p>}
        <div className="flex min-h-11 justify-end gap-4 text-sm">
          <button type="button" disabled={save.isPending} onClick={onClose}>Cancel</button>
          <button disabled={save.isPending || !!photoError} className="rounded-lg bg-amber-400 px-4 py-2 font-semibold text-black disabled:opacity-50">
            {save.isPending ? 'Saving…' : student ? 'Save changes' : 'Add student'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
