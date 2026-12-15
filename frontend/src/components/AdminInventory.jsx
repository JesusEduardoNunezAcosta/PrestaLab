import React, { useState } from 'react';
import { Plus, Edit2, Trash2, Camera, MapPin, Tag, Check, AlertCircle } from 'lucide-react';
import { equipmentService, uploadService } from '../api';

export default function AdminInventory({ equipmentList, refreshData }) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    category: 'Electrónica y Mediciones',
    serial_number: '',
    location: '',
    total_quantity: 1,
    available_quantity: 1,
    status: 'Disponible',
    description: '',
    specifications: '',
    initial_photo_url: '',
  });

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({
      name: '',
      category: 'Electrónica y Mediciones',
      serial_number: '',
      location: '',
      total_quantity: 1,
      available_quantity: 1,
      status: 'Disponible',
      description: '',
      specifications: '',
      initial_photo_url: '',
    });
    setError('');
    setIsModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormData({ ...item });
    setError('');
    setIsModalOpen(true);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    setError('');
    try {
      const result = await uploadService.uploadFile(file);
      setFormData((prev) => ({ ...prev, initial_photo_url: result.url }));
    } catch (err) {
      setError('Error al cargar la foto inicial del equipo.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('¿Estás seguro de que deseas eliminar este equipo?')) return;
    try {
      await equipmentService.delete(id);
      refreshData();
    } catch (err) {
      alert(err.response?.data?.detail || 'Error al eliminar equipo');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      if (editingItem) {
        await equipmentService.update(editingItem.id, formData);
      } else {
        await equipmentService.create(formData);
      }
      setIsModalOpen(false);
      refreshData();
    } catch (err) {
      setError(err.response?.data?.detail || 'Error al guardar el equipo.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Gestión de Equipos e Inventario
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Administra los equipos de laboratorio, registra fotos de estado inicial y controla stock.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="flex items-center justify-center space-x-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-semibold shadow-md transition-all w-fit"
        >
          <Plus className="w-4 h-4" />
          <span>Registrar Nuevo Equipo</span>
        </button>
      </div>

      {/* Equipment Table / Cards */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-apple-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-4 px-6">Equipo / Foto</th>
                <th className="py-4 px-4">Categoría</th>
                <th className="py-4 px-4">Ubicación / Serie</th>
                <th className="py-4 px-4 text-center">Stock Tot / Disp</th>
                <th className="py-4 px-4">Estado</th>
                <th className="py-4 px-6 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {equipmentList.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-4 px-6">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 rounded-xl bg-slate-100 overflow-hidden flex-shrink-0 border border-slate-200">
                        <img
                          src={item.initial_photo_url || 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80'}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div>
                        <p className="font-bold text-slate-900">{item.name}</p>
                        <p className="text-[11px] text-slate-500 line-clamp-1 max-w-xs">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="py-4 px-4 font-medium text-slate-800">
                    {item.category}
                  </td>

                  <td className="py-4 px-4 space-y-0.5">
                    <p className="font-medium text-slate-800">{item.location}</p>
                    <p className="text-[10px] text-slate-400 font-mono">SN: {item.serial_number || 'N/A'}</p>
                  </td>

                  <td className="py-4 px-4 text-center font-semibold">
                    <span className="text-slate-900">{item.total_quantity}</span> /{' '}
                    <span className={item.available_quantity > 0 ? 'text-emerald-600 font-bold' : 'text-red-500 font-bold'}>
                      {item.available_quantity}
                    </span>
                  </td>

                  <td className="py-4 px-4">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        item.status === 'Disponible'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>

                  <td className="py-4 px-6 text-right">
                    <div className="flex items-center justify-end space-x-2">
                      <button
                        onClick={() => openEditModal(item)}
                        className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-colors"
                        title="Editar equipo"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(item.id)}
                        className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                        title="Eliminar equipo"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal for Create/Edit */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 md:p-8 space-y-6 shadow-apple-card border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-4 border-b border-slate-100">
              <h3 className="text-xl font-bold text-slate-900">
                {editingItem ? 'Editar Equipo' : 'Registrar Nuevo Equipo'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1 rounded-full"
              >
                ✕
              </button>
            </div>

            {error && (
              <div className="p-4 rounded-2xl bg-red-50 border border-red-100 flex items-start space-x-3 text-red-600 text-xs font-medium">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nombre del Equipo</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Osciloscopio Tektronix 50MHz"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full p-2.5 text-sm bg-slate-50 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Categoría</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Electrónica"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full p-2.5 text-sm bg-slate-50 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Número de Serie</label>
                  <input
                    type="text"
                    placeholder="Ej. SN-9988-ABC"
                    value={formData.serial_number}
                    onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
                    className="w-full p-2.5 text-sm bg-slate-50 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Ubicación</label>
                  <input
                    type="text"
                    required
                    placeholder="Mesa A-1"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    className="w-full p-2.5 text-sm bg-slate-50 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Cantidad Total</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={formData.total_quantity}
                    onChange={(e) => {
                      const val = parseInt(e.target.value) || 1;
                      setFormData({
                        ...formData,
                        total_quantity: val,
                        available_quantity: editingItem ? formData.available_quantity : val
                      });
                    }}
                    className="w-full p-2.5 text-sm bg-slate-50 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Disponible</label>
                  <input
                    type="number"
                    min="0"
                    max={formData.total_quantity}
                    required
                    value={formData.available_quantity}
                    onChange={(e) => setFormData({ ...formData, available_quantity: parseInt(e.target.value) || 0 })}
                    className="w-full p-2.5 text-sm bg-slate-50 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Foto Inicial del Equipo</label>
                <div className="flex items-center space-x-3">
                  {formData.initial_photo_url && (
                    <img
                      src={formData.initial_photo_url}
                      alt="Inicial"
                      className="w-16 h-16 rounded-xl object-cover border border-slate-200"
                    />
                  )}
                  <label className="cursor-pointer py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-2xl transition-colors inline-flex items-center space-x-2">
                    <Camera className="w-4 h-4 text-blue-600" />
                    <span>{uploading ? 'Subiendo...' : 'Subir Imagen Inicial'}</span>
                    <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Descripción</label>
                <textarea
                  rows="2"
                  required
                  placeholder="Descripción del equipo..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full p-2.5 text-sm bg-slate-50 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                ></textarea>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Especificaciones Técnicas</label>
                <textarea
                  rows="2"
                  placeholder="Detalles de voltaje, frecuencia, accesorios incluidos..."
                  value={formData.specifications}
                  onChange={(e) => setFormData({ ...formData, specifications: e.target.value })}
                  className="w-full p-2.5 text-sm bg-slate-50 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                ></textarea>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-2xl bg-slate-100 text-slate-700 font-medium hover:bg-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-md transition-all disabled:opacity-50"
                >
                  {submitting ? 'Guardando...' : 'Guardar Equipo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
