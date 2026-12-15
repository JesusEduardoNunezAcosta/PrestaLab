import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion } from 'motion/react';
import { CheckCircle, AlertCircle, Search, Mail, Phone, X } from 'lucide-react';
import { userService } from '../api';
import ConfirmDialog from './ConfirmDialog';

export default function AdminUsers({ user, showToast }) {
  const [users, setUsers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [suspensionReason, setSuspensionReason] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const reloadUsers = useCallback(async () => {
    try {
      const data = await userService.getAll();
      setUsers(data);
    } catch (err) {
      console.error('Error al cargar usuarios:', err);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialUsers() {
      try {
        const data = await userService.getAll();
        if (!cancelled) {
          setUsers(data);
        }
      } catch (err) {
        console.error('Error al cargar usuarios:', err);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadInitialUsers();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleConfirmStatusToggle = async () => {
    if (!confirmTarget) return;
    const newStatus = confirmTarget.status === 'active' ? 'blocked' : 'active';
    const cleanReason = suspensionReason.trim();
    setUpdatingStatus(true);

    try {
      await userService.updateStatus(
        confirmTarget.id,
        newStatus,
        newStatus === 'blocked' ? cleanReason || 'Sanción administrativa' : null
      );
      setConfirmTarget(null);
      setSuspensionReason('');
      await reloadUsers();
      if (showToast) {
        showToast(
          'success',
          newStatus === 'blocked' ? 'Usuario sancionado' : 'Usuario rehabilitado',
          `La cuenta de ${confirmTarget.full_name} fue actualizada.`
        );
      }
    } catch (err) {
      const msg = err.response?.data?.detail || 'No pudimos actualizar el estado del usuario.';
      if (showToast) {
        showToast('error', 'Error al actualizar', msg);
      }
    } finally {
      setUpdatingStatus(false);
    }
  };

  const totalUsers = users.length;
  const activeStudents = users.filter((u) => u.role !== 'admin' && u.status === 'active').length;
  const adminsCount = users.filter((u) => u.role === 'admin').length;
  const blockedCount = users.filter((u) => u.status === 'blocked').length;

  const filteredUsers = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return users.filter((u) => {
      const matchesSearch =
        !query ||
        u.full_name.toLowerCase().includes(query) ||
        u.email.toLowerCase().includes(query) ||
        (u.student_id_number && u.student_id_number.toLowerCase().includes(query));

      const matchesStatus = statusFilter === 'ALL' || u.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [users, searchTerm, statusFilter]);

  const statusTabs = [
    { id: 'ALL', label: 'Todos' },
    { id: 'active', label: 'Activos' },
    { id: 'blocked', label: 'Sancionados' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Operate Header */}
      <div>
        <h1 className="text-display text-[#1d1d1f] dark:text-[#f5f5f7]">Usuarios</h1>
        <p className="text-[14px] text-[#6e6e73] dark:text-[#a1a1a6] mt-1">
          {user?.career_name ? (
            <>
              <span className="font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">
                {user.career_name}
              </span>
              {' · '}
            </>
          ) : null}
          Consulta cuentas registradas, datos de contacto y estado de habilitación para préstamos.
        </p>
      </div>

      {/* Hairline KPI Strip */}
      <div className="apple-surface rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">Registrados</p>
          <p className="text-[20px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums mt-0.5">
            {totalUsers}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">
            Estudiantes activos
          </p>
          <p className="text-[20px] font-semibold text-[#1d7a36] dark:text-[#30d158] tabular-nums mt-0.5">
            {activeStudents}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">
            Administradores
          </p>
          <p className="text-[20px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums mt-0.5">
            {adminsCount}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">Sancionados</p>
          <p className="text-[20px] font-semibold text-[#d70015] dark:text-[#ff453a] tabular-nums mt-0.5">
            {blockedCount}
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="apple-surface rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#86868b] dark:text-[#8e8e93] absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            aria-label="Buscar usuario por nombre, correo o matrícula"
            placeholder="Buscar por nombre, correo o matrícula..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-10 pl-10 pr-9 text-[13px] bg-[#f2f2f7] hover:bg-[#ebebef] focus:bg-white dark:bg-[#23252a] dark:hover:bg-[#2a2c32] dark:focus:bg-[#1c1e22] rounded-[10px] border border-transparent focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93] transition-colors"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 top-2 p-1 text-[#86868b] dark:text-[#8e8e93] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] rounded-[6px] pressable"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Sliding Segmented Filter */}
        <div
          role="tablist"
          aria-label="Filtrar por estado de cuenta"
          className="flex items-center bg-black/[0.05] dark:bg-white/[0.08] p-1 rounded-[12px]"
        >
          {statusTabs.map((tab) => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setStatusFilter(tab.id)}
                className={`relative px-3.5 py-1.5 rounded-[9px] text-[12px] font-medium whitespace-nowrap pressable ${
                  isActive
                    ? 'text-[#1d1d1f] dark:text-[#f5f5f7]'
                    : 'text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="users-filter-pill"
                    transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
                    className="absolute inset-0 bg-white dark:bg-[#2c2e35] rounded-[9px] shadow-[0_1px_3px_rgba(0,0,0,0.08)] dark:shadow-[0_1px_3px_rgba(0,0,0,0.35)]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Users Table */}
      <div className="apple-surface rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f9f9fb] dark:bg-[#1c1e22] border-b border-black/[0.08] dark:border-white/[0.08] text-[11px] font-semibold text-[#6e6e73] dark:text-[#a1a1a6] uppercase tracking-[0.04em]">
                <th className="py-3.5 px-5">Usuario</th>
                <th className="py-3.5 px-4">Rol</th>
                <th className="py-3.5 px-4">Contacto</th>
                <th className="py-3.5 px-4">Estado</th>
                <th className="py-3.5 px-5 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.07] text-[13px] text-[#1d1d1f] dark:text-[#f5f5f7]">
              {loading ? (
                [0, 1, 2].map((slot) => (
                  <tr key={slot}>
                    <td className="py-4 px-5" colSpan={5}>
                      <div className="h-10 rounded-[10px] skeleton" />
                    </td>
                  </tr>
                ))
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-12 px-5 text-center text-[13px] text-[#6e6e73] dark:text-[#a1a1a6]"
                  >
                    No se encontraron usuarios con los criterios actuales.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isAdminUser = u.role === 'admin';
                  const isActive = u.status === 'active';

                  return (
                    <tr
                      key={u.id}
                      className="hover:bg-[#f5f5f7]/70 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-[13px] shrink-0 ${
                              isAdminUser
                                ? 'bg-[#1d1d1f] dark:bg-[#f5f5f7] text-white dark:text-[#111214]'
                                : 'bg-[#e8e8ed] dark:bg-[#2c2e35] text-[#1d1d1f] dark:text-[#f5f5f7]'
                            }`}
                          >
                            {u.full_name?.charAt(0)?.toUpperCase() || 'U'}
                          </div>
                          <div>
                            <p className="font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
                              {u.full_name}
                            </p>
                            {u.student_id_number && (
                              <p className="text-[11px] text-[#6e6e73] dark:text-[#a1a1a6] font-mono mt-0.5">
                                {u.student_id_number}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                            isAdminUser
                              ? 'bg-[#1d1d1f] dark:bg-[#f5f5f7] text-white dark:text-[#111214]'
                              : 'bg-[#f2f2f7] dark:bg-[#23252a] text-[#1d1d1f] dark:text-[#f5f5f7]'
                          }`}
                        >
                          {isAdminUser ? 'Administrador' : 'Estudiante'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 space-y-0.5">
                        <a
                          href={`mailto:${u.email}`}
                          className="flex items-center gap-1.5 text-[#1d1d1f] dark:text-[#f5f5f7] hover:text-[#0071e3] dark:hover:text-[#0a84ff] transition-colors"
                        >
                          <Mail className="w-3.5 h-3.5 text-[#86868b] dark:text-[#8e8e93]" />
                          <span>{u.email}</span>
                        </a>
                        {u.phone && (
                          <a
                            href={`tel:${u.phone}`}
                            className="flex items-center gap-1.5 text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#0071e3] dark:hover:text-[#0a84ff] transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5 text-[#86868b] dark:text-[#8e8e93]" />
                            <span>{u.phone}</span>
                          </a>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              isActive
                                ? 'bg-[#eaf7ee] dark:bg-[#30d158]/15 text-[#1d7a36] dark:text-[#30d158]'
                                : 'bg-[#ffebea] dark:bg-[#ff453a]/15 text-[#d70015] dark:text-[#ff6961]'
                            }`}
                          >
                            {isActive ? (
                              <>
                                <CheckCircle className="w-3 h-3" />
                                <span>Activo</span>
                              </>
                            ) : (
                              <>
                                <AlertCircle className="w-3 h-3" />
                                <span>Sancionado</span>
                              </>
                            )}
                          </span>
                          {!isActive && u.suspension_reason && (
                            <p className="text-[11px] text-[#6e6e73] dark:text-[#a1a1a6] max-w-[220px] leading-snug">
                              {u.suspension_reason}
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-5 text-right">
                        {!isAdminUser ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSuspensionReason('');
                              setConfirmTarget(u);
                            }}
                            className={`h-8 px-3 rounded-[8px] text-[12px] font-medium pressable ${
                              isActive
                                ? 'bg-[#ffebea] hover:bg-[#ffd8d6] dark:bg-[#ff453a]/16 dark:hover:bg-[#ff453a]/24 text-[#d70015] dark:text-[#ff6961]'
                                : 'bg-[#eaf7ee] hover:bg-[#d5f0de] dark:bg-[#30d158]/16 dark:hover:bg-[#30d158]/24 text-[#1d7a36] dark:text-[#30d158]'
                            }`}
                          >
                            {isActive ? 'Sancionar' : 'Rehabilitar'}
                          </button>
                        ) : (
                          <span className="text-[12px] text-[#86868b] dark:text-[#8e8e93]">
                            Sistema
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirm Status Toggle Dialog */}
      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={
          confirmTarget?.status === 'active' ? 'Sancionar cuenta' : 'Rehabilitar cuenta'
        }
        description={
          confirmTarget
            ? confirmTarget.status === 'active'
              ? `¿Bloquear los préstamos para ${confirmTarget.full_name}? No podrá solicitar nuevos equipos hasta que sea rehabilitado.`
              : `¿Habilitar nuevamente la cuenta de ${confirmTarget.full_name} para solicitar préstamos?`
            : ''
        }
        confirmLabel={confirmTarget?.status === 'active' ? 'Sancionar' : 'Rehabilitar'}
        destructive={confirmTarget?.status === 'active'}
        loading={updatingStatus}
        onConfirm={handleConfirmStatusToggle}
        onCancel={() => {
          if (!updatingStatus) {
            setConfirmTarget(null);
            setSuspensionReason('');
          }
        }}
      >
        {confirmTarget?.status === 'active' && (
          <div>
            <label
              htmlFor="user-suspension-reason"
              className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
            >
              Motivo de la sanción
            </label>
            <input
              id="user-suspension-reason"
              type="text"
              placeholder="Ej. Daño en equipo o devolución vencida"
              value={suspensionReason}
              onChange={(e) => setSuspensionReason(e.target.value)}
              className="w-full h-10 px-3 text-[13px] bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#16171a] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93]"
            />
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
