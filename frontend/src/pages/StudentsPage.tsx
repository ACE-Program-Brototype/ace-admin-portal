import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, UserPlus } from 'lucide-react';
import { fetchStudents, type Student } from '../api/students';
import { Pagination } from '../components/Pagination';
import { StudentCard } from '../components/StudentCard';
import { StudentForm } from '../components/StudentForm';

export function StudentsPage() {
  const [input, setInput] = useState('');
  const [filters, setFilters] = useState({ search: '', incomplete: false, page: 1, limit: 20 });
  const [editor, setEditor] = useState<Student | 'new' | null>(null);
  const [notice, setNotice] = useState('');
  const { data, isError, refetch } = useQuery({
    queryKey: ['students', filters],
    queryFn: () => fetchStudents(filters)
  });

  useEffect(() => {
    if (input.trim() === filters.search) return;
    const timer = setTimeout(() => setFilters(old => ({ ...old, search: input.trim(), page: 1 })), 300);
    return () => clearTimeout(timer);
  }, [input, filters.search]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <section className="mx-auto max-w-7xl space-y-5 p-4 text-sm sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight">Students
          <span className="ml-3 text-sm font-normal text-zinc-400">{data?.total}</span>
        </h1>
        <button onClick={() => setEditor('new')}
          className="flex min-h-11 items-center gap-2 rounded-lg bg-amber-400 px-3 py-2 font-semibold text-black hover:bg-amber-300">
          <UserPlus size={16} /> Add student
        </button>
      </div>
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
        <label className="flex min-w-0 flex-auto items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 focus-within:border-amber-400">
          <Search size={16} className="text-zinc-400" />
          <input type="search" aria-label="Search students" maxLength={100} value={input}
            onChange={event => setInput(event.target.value)} placeholder="Search students…"
            className="w-full min-w-0 py-2.5 text-base sm:text-sm outline-none placeholder:text-zinc-500" />
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-zinc-300">
          <input type="checkbox" className="size-4 accent-amber-400" checked={filters.incomplete}
            onChange={event => setFilters({ ...filters, incomplete: event.target.checked, page: 1 })} />
          Incomplete profiles only
        </label>
      </div>
      {notice && <p role="status" className="text-emerald-400">{notice}</p>}
      {isError ? <p role="alert" className="p-8 text-center">Unable to load students. <button className="underline" onClick={() => refetch()}>Retry</button></p>
          : !data ? <p className="p-8 text-center">Loading students…</p>
          : !data.total ? <p className="p-8 text-center text-zinc-400">No students found.</p>
          : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-4">
              {data.data.map(student => (
                <StudentCard key={student._id} student={student} onEdit={() => setEditor(student)} />
              ))}
            </div>
          )}
      {data && <Pagination page={data.page} pages={data.pages} total={data.total} count={data.data.length}
        limit={filters.limit} onPageChange={page => setFilters({ ...filters, page })}
        onLimitChange={limit => setFilters({ ...filters, limit, page: 1 })} />}
      {editor && <StudentForm student={editor === 'new' ? null : editor} onClose={() => setEditor(null)}
        onSaved={() => {
          if (editor === 'new') {
            setInput('');
            setFilters({ ...filters, search: '', incomplete: false, page: 1 });
          }
          setNotice(editor === 'new' ? 'Student added.' : 'Student updated.');
          setEditor(null);
        }} />}
    </section>
  );
}
