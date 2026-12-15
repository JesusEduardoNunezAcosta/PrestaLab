import React, { useState } from 'react';
import { Upload, Star, AlertCircle, Check, Camera, UserX, ShieldAlert } from 'lucide-react';
import { loanService, uploadService } from '../api';

export default function ReturnModal({ loan, onClose, onSuccess }) {
  const [returnPhotoUrl, setReturnPhotoUrl] = useState('');
  const [returnRating, setReturnRating] = useState(5);
  const [returnComments, setReturnComments] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [shouldBlockStudent, setShouldBlockStudent] = useState(false);
  
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    setError('');
    try {
      const result = await uploadService.uploadFile(file);
      setReturnPhotoUrl(result.url);
    } catch (err) {
      setError('Error al subir la imagen de evidencia.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!returnComments.trim()) {
      setError('Por favor añade comentarios sobre la evaluación de la devolución.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      await loanService.processReturn(loan.id, {
        return_photo_url: returnPhotoUrl,
        return_rating: parseInt(returnRating),
        return_comments: returnComments,
        admin_notes: adminNotes,
        update_student_status: shouldBlockStudent ? 'blocked' : 'active',
      });
      onSuccess();
    } catch (err) {
      setError(
        err.response?.data?.detail || 'Error al procesar la devolución del equipo.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md">
      <div className="bg-white rounded-3xl max-w-xl w-full p-6 md:p-8 space-y-6 shadow-apple-card border border-slate-100 max-h-[90vh] overflow-y-auto">
        {/* Modal Header */}
        <div className="flex justify-between items-center pb-4 border-b border-slate-100">
          <div>
            <span className="text-xs font-semibold text-blue-600 uppercase">
              Recepción y Evidencia de Devolución
            </span>
            <h3 className="text-xl font-bold text-slate-900 mt-0.5">
              {loan.equipment.name}
            </h3>
            <p className="text-xs text-slate-500">
              Solicitante: <span className="font-semibold text-slate-700">{loan.student.full_name}</span> ({loan.student.email})
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1 rounded-full"
          >
            ✕
          </button>
        </div>

        {/* Initial Condition Preview */}
        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">Estado Inicial (Entregado al estudiante):</span>
          </div>
          <div className="flex items-center space-x-3">
            <div className="w-16 h-16 rounded-xl bg-slate-200 overflow-hidden flex-shrink-0">
              <img
                src={loan.equipment.initial_photo_url || 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80'}
                alt="Foto inicial"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="text-xs text-slate-600 space-y-0.5">
              <p><span className="font-semibold">Nº Serie:</span> {loan.equipment.serial_number || 'N/A'}</p>
              <p><span className="font-semibold">Ubicación:</span> {loan.equipment.location}</p>
              <p className="text-slate-500 italic">Comparar el estado actual con la foto de entrega inicial.</p>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-100 flex items-start space-x-3 text-red-600 text-xs font-medium">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* File Upload for Return Evidence */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Foto de Evidencia de Devolución (Estado del Equipo)
            </label>
            <div className="border-2 border-dashed border-slate-200 rounded-2xl p-4 text-center hover:bg-slate-50/50 transition-colors">
              {returnPhotoUrl ? (
                <div className="relative max-w-xs mx-auto">
                  <img
                    src={returnPhotoUrl}
                    alt="Evidencia devolución"
                    className="h-36 w-full object-cover rounded-xl shadow-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setReturnPhotoUrl('')}
                    className="absolute top-2 right-2 bg-slate-900/80 text-white rounded-full p-1 text-xs hover:bg-slate-900"
                  >
                    Cambiar
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <Camera className="w-8 h-8 text-slate-400 mx-auto" />
                  <div className="text-xs text-slate-600">
                    <label className="cursor-pointer font-semibold text-blue-600 hover:underline">
                      Subir foto de evidencia
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <p className="text-[10px] text-slate-400">PNG, JPG, WEBP hasta 10MB</p>
                </div>
              )}
              {uploading && <p className="text-xs text-blue-600 mt-2 font-medium">Cargando imagen...</p>}
            </div>
          </div>

          {/* Rating */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Calificación del Estado de Entrega (1 a 5)
            </label>
            <div className="flex items-center space-x-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  type="button"
                  key={star}
                  onClick={() => setReturnRating(star)}
                  className="p-1 focus:outline-none transition-transform active:scale-125"
                >
                  <Star
                    className={`w-7 h-7 ${
                      star <= returnRating
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-200'
                    }`}
                  />
                </button>
              ))}
              <span className="text-xs font-semibold text-slate-600 ml-2">
                {returnRating === 5 && 'Excelentes condiciones'}
                {returnRating === 4 && 'Buen estado'}
                {returnRating === 3 && 'Detalles menores / Sucio'}
                {returnRating === 2 && 'Daño leve o incompleto'}
                {returnRating === 1 && 'Daño grave / Inoperativo'}
              </span>
            </div>
          </div>

          {/* Comments */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Observaciones y Comentarios de Devolución
            </label>
            <textarea
              rows="3"
              required
              placeholder="Indique las condiciones exactas en que regresa el equipo, accesorios completos, funcionalidad..."
              value={returnComments}
              onChange={(e) => setReturnComments(e.target.value)}
              className="w-full p-3 text-sm bg-slate-50 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            ></textarea>
          </div>

          {/* Block Student Option */}
          <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 flex items-start space-x-3">
            <input
              type="checkbox"
              id="blockStudent"
              checked={shouldBlockStudent}
              onChange={(e) => setShouldBlockStudent(e.target.checked)}
              className="mt-1 h-4 h-4 text-red-600 rounded border-amber-300 focus:ring-red-500"
            />
            <label htmlFor="blockStudent" className="text-xs text-amber-900 cursor-pointer select-none">
              <span className="font-bold block flex items-center gap-1 text-red-700">
                <ShieldAlert className="w-3.5 h-3.5" /> Sancionar / Bloquear Estudiante
              </span>
              Marcar al estudiante como sancionado para evitar futuros préstamos automáticamente debido a mal manejo, entrega fuera de tiempo o daños.
            </label>
          </div>

          {/* Submit Actions */}
          <div className="flex justify-end space-x-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-2xl bg-slate-100 text-slate-700 text-xs font-medium hover:bg-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-md transition-all disabled:opacity-50"
            >
              {submitting ? 'Procesando...' : 'Completar Devolución'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
