import { useRef, useState } from 'react';
import { ArrowUpRight, Pencil } from 'lucide-react';
import type { Student } from '../api/students';

function Avatar({ student }: { student: Student }) {
  const [failed, setFailed] = useState('');
  const preview = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const { photoUrl, name } = student;
  if (photoUrl && failed !== photoUrl) {
    return (
      <>
        <button type="button" aria-label={'View photo of ' + name} aria-haspopup="dialog"
          className="size-16 shrink-0 cursor-zoom-in rounded-2xl ring-1 ring-white/10 focus-visible:outline-amber-400"
          onClick={() => {
            setOpen(true);
            preview.current?.showModal();
          }}>
          <img src={photoUrl} alt="" loading="lazy" referrerPolicy="no-referrer"
            onError={() => setFailed(photoUrl)} className="size-full rounded-2xl object-cover object-top" />
        </button>
        <dialog ref={preview} aria-label={'Photo of ' + name} onClose={() => setOpen(false)}
          onClick={() => preview.current?.close()}
          className="m-auto max-h-none max-w-none cursor-zoom-out rounded-xl bg-transparent p-0 backdrop:bg-black/85">
          {open && (
            <button type="button" aria-label="Close photo" className="block cursor-zoom-out focus-visible:outline-offset-[-3px]">
              <img src={photoUrl} alt={name} referrerPolicy="no-referrer" className="max-h-[90dvh] max-w-[92vw] object-contain" />
            </button>
          )}
        </dialog>
      </>
    );
  }
  return <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-zinc-800 text-xs font-semibold">
    {student.name.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()}
  </span>;
}

interface StudentCardProps {
  student: Student;
  onEdit: () => void;
}

export function StudentCard({ student, onEdit }: StudentCardProps) {
  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-zinc-800 bg-[#101012] p-4 transition-colors hover:border-zinc-700 sm:p-5">
      <div className="flex items-center gap-4">
        <Avatar student={student} />
        <div className="min-w-0 space-y-1.5">
          <h2 className="text-base font-semibold tracking-tight [overflow-wrap:anywhere]">{student.name}</h2>
          {student.aceId ? (
            <span className="font-mono text-xs text-zinc-300">{student.aceId}</span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/10 px-2 py-1 text-xs text-amber-300">
              <span className="size-1.5 rounded-full bg-amber-400" /> Incomplete
            </span>
          )}
        </div>
      </div>
      {student.email && <p className="mt-3 text-sm text-zinc-400 [overflow-wrap:anywhere]">{student.email}</p>}
      <dl className="my-5 grid grid-cols-[2fr_3fr] gap-3 [overflow-wrap:anywhere]">
        <div>
          <dt className="mb-1 text-xs text-zinc-400">Batch</dt>
          <dd className="font-mono">{student.batch}</dd>
        </div>
        <div>
          <dt className="mb-1 text-xs text-zinc-400">Stack / Domain</dt>
          <dd>{student.stack}</dd>
        </div>
      </dl>
      <footer className="mt-auto flex flex-wrap items-center gap-x-3 border-t border-zinc-800 pt-2 text-xs">
        {(['github', 'linkedin'] as const).map(key => student[key] && (
          <a key={key} href={student[key]} target="_blank" rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1 text-zinc-300 hover:text-amber-300">
            {key === 'github' ? 'GitHub' : 'LinkedIn'} <ArrowUpRight size={13} />
          </a>
        ))}
        <button type="button" aria-label={'Edit ' + student.name} onClick={onEdit}
          className="ml-auto inline-flex min-h-11 cursor-pointer items-center gap-1.5 px-2 font-medium text-zinc-200 hover:text-amber-300">
          <Pencil size={14} /> Edit
        </button>
      </footer>
    </article>
  );
}
