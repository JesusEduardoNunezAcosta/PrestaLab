import React, { useState } from 'react';
import { Clock, CheckCircle2, XCircle, RotateCcw, Star, Calendar, FileText, User, Camera, Image as ImageIcon } from 'lucide-react';
import { loanService } from '../api';

export default function LoanHistory({ loans, user, onOpenReturnModal, refreshData }) {
  const [filter, setFilter] = useState('TODOS');
  const [selectedPhoto, setSelectedPhoto] = useState(null);

  const isAdmin = user?.role === 'admin';

  const filteredLoans = loans.filter((loan) => {
    if (filter === 'TODOS') return true;
    return loan.status === filter;
  });

  const handleStatusChange = async (loanId, newStatus) => {
    try {
      await loanService.updateStatus(loanId, newStatus);
      refreshData();
    } catch (err) {
      alert(err.response?.data?.detail || 'Error al actualizar el estado del préstamo');
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'PENDIENTE':
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
            <Clock className="w-3 h-3 mr-1" />
            Pendiente de Aprobación
          </span>
        );
      case 'APROBADO':
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Aprobado / En Préstamo
          </span>
        );
      case 'RECHAZADO':
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200">
            <XCircle className="w-3 h-3 mr-1" />
            Solicitud Rechazada
          </span>
        );
      case 'DEVUELTO':
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <RotateCcw className="w-3 h-3 mr-1" />
            Equipo Devuelto
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {isAdmin ? 'Gestión Global de Solicitudes y Préstamos' : 'Historial de mis Solicitudes'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isAdmin
              ? 'Revisa, aprueba, rechaza y registra la devolución de equipos con evidencias fotográficas.'
              : 'Sigue el estado de tus solicitudes de equipo y tus fechas de devolución.'}
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 sm:pb-0">
          {['TODOS', 'PENDIENTE', 'APROBADO', 'DEVUELTO', 'RECHAZADO'].map((st) => (
            <button
              key={st}
              onClick={() => setFilter(st)}
              className={`px-3.5 py-1.5 rounded-2xl text-xs font-medium transition-all ${
                filter === st
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Loans List */}
      <div className="space-y-4">
        {filteredLoans.map((loan) => (
          <div
            key={loan.id}
            className="apple-card bg-white rounded-3xl p-6 border border-slate-200/80 shadow-apple-card transition-all"
          >
            <div className="flex flex-col lg:flex-row justify-between gap-6">
              {/* Left Column: Equipment & Student Info */}
              <div className="flex items-start space-x-4 flex-1">
                <div className="w-20 h-20 rounded-2xl bg-slate-100 overflow-hidden flex-shrink-0 border border-slate-200">
                  <img
                    src={loan.equipment.initial_photo_url || 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80'}
                    alt={loan.equipment.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-blue-600 uppercase">
                      {loan.equipment.category}
                    </span>
                    {getStatusBadge(loan.status)}
                  </div>

                  <h3 className="text-lg font-bold text-slate-900">
                    {loan.equipment.name}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      ({loan.quantity} unidad(es))
                    </span>
                  </h3>

                  {isAdmin && (
                    <div className="flex items-center space-x-2 text-xs text-slate-600 bg-slate-50 px-3 py-1.5 rounded-xl w-fit border border-slate-200/60">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-semibold text-slate-800">{loan.student.full_name}</span>
                      <span className="text-slate-400">({loan.student.email})</span>
                      {loan.student.student_id_number && (
                        <span className="text-slate-500 font-mono">| Matrícula: {loan.student.student_id_number}</span>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 text-xs text-slate-600">
                    <div>
                      <span className="text-slate-400 block">Fecha Inicio:</span>
                      <span className="font-semibold text-slate-800">{loan.start_date}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Devolución Estimada:</span>
                      <span className="font-semibold text-slate-800">{loan.expected_return_date}</span>
                    </div>
                    {loan.actual_return_date && (
                      <div>
                        <span className="text-slate-400 block">Devuelto El:</span>
                        <span className="font-semibold text-emerald-700">
                          {new Date(loan.actual_return_date).toLocaleDateString()}
                        </span>
                      </div>
                    )}
                  </div>

                  {loan.request_reason && (
                    <div className="pt-2 text-xs text-slate-600">
                      <span className="font-semibold text-slate-700">Motivo de Solicitud:</span>{' '}
                      <span className="italic">{loan.request_reason}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Actions / Evidence */}
              <div className="flex flex-col justify-between items-end border-t lg:border-t-0 lg:border-l border-slate-100 pt-4 lg:pt-0 lg:pl-6 space-y-4 min-w-[220px]">
                {/* Return Evidence Section if RETURNED */}
                {loan.status === 'DEVUELTO' && (
                  <div className="w-full bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 space-y-2">
                    <span className="text-[11px] font-bold text-slate-700 block uppercase tracking-wider">
                      Evidencia de Devolución
                    </span>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-3.5 h-3.5 ${
                              star <= (loan.return_rating || 5)
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600">
                        {loan.return_rating}/5
                      </span>
                    </div>

                    {loan.return_comments && (
                      <p className="text-xs text-slate-600 italic line-clamp-2">
                        "{loan.return_comments}"
                      </p>
                    )}

                    {loan.return_photo_url && (
                      <button
                        onClick={() => setSelectedPhoto(loan.return_photo_url)}
                        className="w-full flex items-center justify-center space-x-1.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-medium transition-colors"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                        <span>Ver Foto Evidencia</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Admin Action Buttons */}
                {isAdmin && (
                  <div className="w-full space-y-2">
                    {loan.status === 'PENDIENTE' && (
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleStatusChange(loan.id, 'APROBADO')}
                          className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs rounded-2xl shadow-sm transition-all"
                        >
                          Aprobar
                        </button>
                        <button
                          onClick={() => handleStatusChange(loan.id, 'RECHAZADO')}
                          className="flex-1 py-2 px-3 bg-red-600 hover:bg-red-700 text-white font-medium text-xs rounded-2xl shadow-sm transition-all"
                        >
                          Rechazar
                        </button>
                      </div>
                    )}

                    {loan.status === 'APROBADO' && (
                      <button
                        onClick={() => onOpenReturnModal(loan)}
                        className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-2xl shadow-md transition-all flex items-center justify-center space-x-1.5"
                      >
                        <Camera className="w-4 h-4" />
                        <span>Registrar Devolución</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

        {filteredLoans.length === 0 && (
          <div className="text-center py-16 bg-white rounded-3xl border border-slate-200">
            <p className="text-slate-500 text-sm font-medium">No hay registros de préstamos en esta categoría.</p>
          </div>
        )}
      </div>

      {/* Lightbox for return evidence photo */}
      {selectedPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md">
          <div className="relative max-w-3xl w-full bg-white rounded-3xl overflow-hidden p-4 shadow-2xl">
            <button
              onClick={() => setSelectedPhoto(null)}
              className="absolute top-4 right-4 bg-slate-900/80 text-white rounded-full p-2 hover:bg-slate-900 z-10"
            >
              ✕
            </button>
            <h4 className="text-sm font-bold text-slate-800 mb-3 px-2">Fotografía de Evidencia de Devolución</h4>
            <div className="rounded-2xl overflow-hidden max-h-[75vh] bg-slate-100 flex items-center justify-center">
              <img src={selectedPhoto} alt="Evidencia" className="max-h-[75vh] w-auto object-contain" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
