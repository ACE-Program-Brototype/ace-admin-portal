import { InvitationStatus } from './InvitationStatus';
import React, { useState, useEffect, useRef } from 'react';
import { AdminUser } from '../../types';
import {
  Briefcase,
  Users,
  Phone,
  Mail,
  Calendar,
  Eye,
  Edit2,
  Ban,
  CheckCircle2,
  ShieldAlert,
  Trash2,
  MoreVertical
} from 'lucide-react';

interface AdminsTableProps {
  admins: AdminUser[];
  isLoading: boolean;
  onViewAdmin: (admin: AdminUser) => void;
  onEditAdmin: (admin: AdminUser) => void;
  onToggleBlockAdmin: (admin: AdminUser) => void;
  onDeleteAdmin: (admin: AdminUser) => void;
}

export const AdminsTable: React.FC<AdminsTableProps> = ({
  admins,
  isLoading,
  onViewAdmin,
  onEditAdmin,
  onToggleBlockAdmin,
  onDeleteAdmin
}) => {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenuId) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setOpenMenuId(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenuId(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuId]);

  const getInitials = (name?: string, email?: string) => {
    if (name) {
      return name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);
    }
    if (email) return email.slice(0, 2).toUpperCase();
    return 'AD';
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return '—';
    try {
      const date = new Date(dateString);
      return new Intl.DateTimeFormat('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }).format(date);
    } catch {
      return dateString;
    }
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(6)].map((_, i) => (
          <div
            key={i}
            className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-4 space-y-4 animate-pulse"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-lg bg-zinc-800" />
                <div className="space-y-1.5">
                  <div className="h-4 w-28 bg-zinc-800 rounded" />
                  <div className="h-3 w-36 bg-zinc-800 rounded" />
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="h-5 w-16 bg-zinc-800 rounded-full" />
                <div className="h-7 w-7 bg-zinc-800 rounded-lg" />
              </div>
            </div>
            <div className="space-y-2">
              <div className="h-3.5 w-24 bg-zinc-800 rounded" />
              <div className="h-3.5 w-32 bg-zinc-800 rounded" />
              <div className="h-3.5 w-28 bg-zinc-800 rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (admins.length === 0) {
    return (
      <div className="bg-zinc-900/40 border border-zinc-800 rounded-xl p-12 text-center">
        <div className="w-10 h-10 rounded-lg bg-zinc-800 text-zinc-400 flex items-center justify-center mx-auto mb-3">
          <Users className="w-5 h-5" />
        </div>
        <h3 className="text-sm font-medium text-zinc-200">No administrators found</h3>
        <p className="text-xs text-zinc-500 max-w-sm mx-auto mt-1">
          No organizational administrator accounts matched your search.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {admins.map((admin) => {
        const key = admin.id || admin._id || admin.email;
        const isBlocked = !!admin.isBlocked;
        const isMenuOpen = openMenuId === key;

        return (
          <div
            key={key}
            onClick={() => onViewAdmin(admin)}
            className={`rounded-xl p-4 border flex flex-col justify-between gap-4 transition-colors shadow-sm cursor-pointer ${
              isBlocked
                ? 'bg-red-500/[0.03] border-red-500/20 hover:border-red-500/40'
                : 'bg-zinc-900/50 border-zinc-800 hover:border-zinc-700/80'
            }`}
          >
            {/* Card Header: Avatar, Name, Email, Status & 3-Dot Menu */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center space-x-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-zinc-800 border border-zinc-700/70 text-zinc-200 flex items-center justify-center font-semibold text-xs flex-shrink-0">
                  {getInitials(admin.name, admin.email)}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-zinc-100 truncate" title={admin.name}>
                    {admin.name}
                  </h3>
                  <div
                    className="mt-0.5 flex items-center space-x-1.5 text-zinc-400 font-mono text-[11px] min-w-0"
                    title={admin.email}
                  >
                    <Mail className="w-3 h-3 text-zinc-500 flex-shrink-0" />
                    <span className="truncate">{admin.email}</span>
                  </div>
                </div>
              </div>

              <div
                className="flex items-center gap-1.5 flex-shrink-0 relative"
                ref={isMenuOpen ? menuContainerRef : undefined}
                onClick={(e) => e.stopPropagation()}
              >
                {isBlocked ? (
                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-500/10 text-red-400 border border-red-500/25">
                    <ShieldAlert className="w-3 h-3 text-red-400" />
                    <span>Blocked</span>
                  </span>
                ) : admin.accountStatus === 'pending' ? (
                  <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                    Pending setup
                  </span>
                ) : (
                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    <span>Active</span>
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => setOpenMenuId((prev) => (prev === key ? null : key))}
                  className={`p-1.5 rounded-lg transition cursor-pointer ${
                    isMenuOpen
                      ? 'bg-zinc-800 text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80'
                  }`}
                  title="Actions"
                  aria-label={`Actions for ${admin.name}`}
                  aria-expanded={isMenuOpen}
                  aria-haspopup="menu"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>

                {isMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-1.5 w-44 rounded-xl bg-zinc-900 border border-zinc-800 shadow-2xl py-1 z-30 text-xs"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenuId(null);
                        onViewAdmin(admin);
                      }}
                      className="w-full px-3 py-2 text-left text-zinc-200 hover:bg-zinc-800/80 flex items-center space-x-2 transition cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-zinc-400" />
                      <span>View Details</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenuId(null);
                        onEditAdmin(admin);
                      }}
                      className="w-full px-3 py-2 text-left text-zinc-200 hover:bg-zinc-800/80 flex items-center space-x-2 transition cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-amber-400" />
                      <span>Edit Admin</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenuId(null);
                        onToggleBlockAdmin(admin);
                      }}
                      className={`w-full px-3 py-2 text-left hover:bg-zinc-800/80 flex items-center space-x-2 transition cursor-pointer ${
                        isBlocked ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {isBlocked ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Unblock Admin</span>
                        </>
                      ) : (
                        <>
                          <Ban className="w-3.5 h-3.5" />
                          <span>Block Admin</span>
                        </>
                      )}
                    </button>

                    <div className="my-1 border-t border-zinc-800" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenuId(null);
                        onDeleteAdmin(admin);
                      }}
                      className="w-full px-3 py-2 text-left text-rose-400 hover:bg-rose-500/10 flex items-center space-x-2 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Admin</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {!isBlocked && admin.accountStatus === 'pending' && <InvitationStatus admin={admin} />}

            {/* Card Body: Role, Phone & Joined Date */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-[11px] text-zinc-500">Role</span>
                <span className="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-zinc-800/90 text-zinc-200 border border-zinc-700/60">
                  <Briefcase className="w-3 h-3 text-zinc-400" />
                  <span>{admin.role || 'Admin'}</span>
                </span>
              </div>

              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-[11px] text-zinc-500 flex items-center space-x-1">
                  <Phone className="w-3 h-3 text-zinc-500" />
                  <span>Phone</span>
                </span>
                <span className="font-mono text-[11px] text-zinc-300">
                  {admin.phone || '—'}
                </span>
              </div>

              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-[11px] text-zinc-500 flex items-center space-x-1">
                  <Calendar className="w-3 h-3 text-zinc-500" />
                  <span>Joined</span>
                </span>
                <span className="font-mono text-[11px] text-zinc-300">
                  {formatDate(admin.createdAt)}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
