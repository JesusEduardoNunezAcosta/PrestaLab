import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, Edit2, Trash2, AlertCircle, X, Search, Download } from 'lucide-react';
import { equipmentService } from '../api';
import ConfirmDialog from './ConfirmDialog';
import PhotoCaptureField from './PhotoCaptureField';

const FALLBACK_IMAGE = '/media/equipment/osciloscopio-tektronix.jpg';

const CAREER_CATEGORY_PRESETS = {
  software: [
    'Proyección y Audiovisual',
    'Conectividad y Accesorios',
    'Microcontroladores e IoT',
    'Cómputo Embebido',
    'Redes y Conectividad',
  ],
  electronica: [
    'Instrumentación y Medición',
    'Potencia y Circuitos',
    'Ensamble y Prototipado',
    'Robótica y Control',
  ],
  quimica: [
    'Separación y Análisis',
    'Pesaje y Metrología',
    'Análisis Instrumental',
    'Preparación de Muestras',
  ],
  medicina: [
    'Microscopía Óptica',
    'Manejo de Muestras',
    'Diagnóstico Clínico',
    'Anatomía y Simulación',
  ],
  audiovisual: [
    'Fotografía y Video',
    'Estabilización y Soporte',
    'Audio y Grabación',
    'Diseño e Ilustración',
  ],
};

const DEFAULT_CATEGORY_PRESETS = [
  'Proyección y Audiovisual',
  'Conectividad y Accesorios',
  'Microcontroladores e IoT',
  'Instrumentación y Medición',
  'Análisis Instrumental',
  'Microscopía Óptica',
];

function EquipmentFormModal({ editingItem, careerSlug, onClose, onSaved }) {
  const categoryPresets = CAREER_CATEGORY_PRESETS[careerSlug] || DEFAULT_CATEGORY_PRESETS;
  const [formData, setFormData] = useState(() =>
    editingItem
      ? { ...editingItem }
      : {
          name: '',
          category: categoryPresets[0],
          serial_number: '',
          location: '',
          total_quantity: 1,
          available_quantity: 1,
          status: 'Disponible',
          description: '',
          specifications: '',
          initial_photo_url: '',
        }
  );
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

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
      onSaved();
    } catch (err) {
      setError(err.response?.data?.detail || 'No pudimos guardar el equipo.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      key={`equipment-panel-${editingItem?.id || 'create'}`}
      initial={{ opacity: 0, scale: 0.96, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: 12 }}
      transition={{ type: 'spring', bounce: 0, duration: 0.32 }}
      onClick={(e) => e.stopPropagation()}
      className="bg-white dark:bg-[#1e2024] rounded-[20px] max-w-xl w-full p-6 sm:p-7 space-y-5 shadow-2xl border border-black/[0.08] dark:border-white/[0.10] max-h-[92vh] overflow-y-auto my-auto"
    >
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-black/[0.08] dark:border-white/[0.09]">
        <div>
          <h3
            id="equipment-modal-title"
            className="text-[19px] font-bold tracking-[-0.02em] text-[#1d1d1f] dark:text-[#f5f5f7]"
          >
            {editingItem ? 'Editar equipo' : 'Registrar nuevo equipo'}
          </h3>
          <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] mt-0.5">
            {editingItem
              ? 'Actualiza los datos, disponibilidad o fotografía de referencia.'
              : 'Completa la ficha técnica del equipo para habilitarlo en el catálogo.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar formulario"
          className="w-8 h-8 rounded-full bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#2c2e35] dark:hover:bg-[#363840] text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] flex items-center justify-center shrink-0 pressable"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            role="alert"
            className="p-3.5 rounded-[12px] bg-[#ffebea] dark:bg-[#ff453a]/15 border border-[#d70015]/20 dark:border-[#ff453a]/30 flex items-start gap-2.5 text-[#d70015] dark:text-[#ff6961] text-[12px] font-medium"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="eq-name"
            className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
          >
            Nombre del equipo
          </label>
          <input
            id="eq-name"
            type="text"
            required
            placeholder="Osciloscopio Digital Tektronix TBS1052B"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full h-10 px-3 text-[13px] bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#16171a] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93] transition-colors"
          />
        </div>

        <div>
          <label
            htmlFor="eq-category"
            className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
          >
            Categoría
          </label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {categoryPresets.map((preset) => (
              <button
                type="button"
                key={preset}
                onClick={() => setFormData({ ...formData, category: preset })}
                className={`text-[11px] font-medium px-2.5 py-1 rounded-full pressable ${
                  formData.category === preset
                    ? 'bg-[#1d1d1f] dark:bg-[#f5f5f7] text-white dark:text-[#111214]'
                    : 'bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#23252a] dark:hover:bg-[#2c2e35] text-[#1d1d1f] dark:text-[#f5f5f7]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
          <input
            id="eq-category"
            type="text"
            required
            placeholder="Escribe una categoría..."
            value={formData.category}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            className="w-full h-10 px-3 text-[13px] bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#16171a] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93] transition-colors"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="eq-serial"
              className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
            >
              Número de serie
            </label>
            <input
              id="eq-serial"
              type="text"
              placeholder="TEK-2024-8839"
              value={formData.serial_number}
              onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
              className="w-full h-10 px-3 text-[13px] font-mono bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#16171a] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93] transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="eq-location"
              className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
            >
              Ubicación
            </label>
            <input
              id="eq-location"
              type="text"
              required
              placeholder="Mesa de Pruebas A-1"
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              className="w-full h-10 px-3 text-[13px] bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#16171a] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93] transition-colors"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="eq-total"
              className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
            >
              Cantidad total
            </label>
            <input
              id="eq-total"
              type="number"
              min="1"
              required
              value={formData.total_quantity}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10) || 1;
                setFormData((prev) => ({
                  ...prev,
                  total_quantity: val,
                  available_quantity: editingItem
                    ? Math.min(prev.available_quantity, val)
                    : val,
                }));
              }}
              className="w-full h-10 px-3 text-[13px] font-semibold tabular-nums bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#16171a] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="eq-available"
              className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
            >
              Disponibles
            </label>
            <input
              id="eq-available"
              type="number"
              min="0"
              max={formData.total_quantity}
              required
              value={formData.available_quantity}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  available_quantity: parseInt(e.target.value, 10) || 0,
                })
              }
              className="w-full h-10 px-3 text-[13px] font-semibold tabular-nums bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#16171a] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] transition-colors"
            />
          </div>
        </div>

        {/* Initial Photo */}
        <div className="p-3.5 rounded-2xl bg-[#f5f5f7] dark:bg-[#23252a] border border-black/[0.06] dark:border-white/[0.08]">
          <PhotoCaptureField
            id="eq-initial-photo"
            label="Fotografía inicial de referencia"
            hint="Cámara o archivo"
            readyText="Fotografía de referencia cargada"
            value={formData.initial_photo_url}
            onChange={(url) =>
              setFormData((prev) => ({ ...prev, initial_photo_url: url || '' }))
            }
            onUploadingChange={setUploading}
            disabled={submitting}
          />
        </div>

        <div>
          <label
            htmlFor="eq-desc"
            className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
          >
            Descripción
          </label>
          <textarea
            id="eq-desc"
            rows="2"
            required
            placeholder="Describe las características principales del equipo..."
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            className="w-full p-3 text-[13px] bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#16171a] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93] transition-colors"
          />
        </div>

        <div>
          <label
            htmlFor="eq-specs"
            className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
          >
            Especificaciones técnicas
          </label>
          <textarea
            id="eq-specs"
            rows="2"
            placeholder="Ancho de banda: 50 MHz | Canales: 2 | Voltaje: 120V"
            value={formData.specifications}
            onChange={(e) => setFormData({ ...formData, specifications: e.target.value })}
            className="w-full p-3 text-[12px] font-mono bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#16171a] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93] transition-colors"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-black/[0.08] dark:border-white/[0.09]">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-[10px] bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#2c2e35] dark:hover:bg-[#363840] text-[#1d1d1f] dark:text-[#f5f5f7] text-[13px] font-medium pressable"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting || uploading}
            className="h-10 px-5 rounded-[10px] bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] text-white text-[13px] font-medium pressable disabled:opacity-50"
          >
            {submitting ? 'Guardando...' : editingItem ? 'Guardar cambios' : 'Registrar equipo'}
          </button>
        </div>
      </form>
    </motion.div>
  );
}

export default function AdminInventory({
  equipmentList,
  loading = false,
  user,
  onOpenExport,
  refreshData,
  showToast,
}) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen]);

  const totalModels = equipmentList.length;
  const totalStock = equipmentList.reduce((acc, c) => acc + (c.total_quantity || 0), 0);
  const availableStock = equipmentList.reduce(
    (acc, c) => acc + (c.available_quantity || 0),
    0
  );
  const lowStockCount = equipmentList.filter((c) => c.available_quantity <= 1).length;

  const categories = useMemo(() => {
    return ['Todas', ...new Set(equipmentList.map((e) => e.category).filter(Boolean))];
  }, [equipmentList]);

  const filteredEquipment = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return equipmentList.filter((eq) => {
      const matchesSearch =
        !query ||
        eq.name.toLowerCase().includes(query) ||
        (eq.serial_number && eq.serial_number.toLowerCase().includes(query)) ||
        (eq.location && eq.location.toLowerCase().includes(query));
      const matchesCategory = selectedCategory === 'Todas' || eq.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [equipmentList, searchTerm, selectedCategory]);

  const openCreateModal = () => {
    setEditingItem(null);
    setIsModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setIsModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await equipmentService.delete(deleteTarget.id);
      setDeleteTarget(null);
      refreshData();
    } catch (err) {
      const msg = err.response?.data?.detail || 'No pudimos eliminar el equipo.';
      if (showToast) {
        showToast('error', 'Error al eliminar', msg);
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Operate Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-display text-[#1d1d1f] dark:text-[#f5f5f7]">
            Inventario de equipos
          </h1>
          <p className="text-[14px] text-[#6e6e73] dark:text-[#a1a1a6] mt-1">
            {user?.career_name ? (
              <>
                <span className="font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">
                  {user.career_name}
                </span>
                {' · '}
              </>
            ) : null}
            Administra modelos, existencias y fotografías de referencia inicial.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onOpenExport && (
            <button
              type="button"
              onClick={onOpenExport}
              className="h-10 px-4 rounded-[10px] border border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#1e2024] hover:bg-[#fafafa] dark:hover:bg-[#2c2e35] text-[#1d1d1f] dark:text-[#f5f5f7] text-[13px] font-medium inline-flex items-center justify-center gap-2 pressable"
            >
              <Download className="w-4 h-4 text-[#0071e3] dark:text-[#0a84ff]" aria-hidden="true" />
              <span>Exportar CSV / PDF</span>
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="h-10 px-4 bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] text-white rounded-[10px] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 pressable"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo equipo</span>
          </button>
        </div>
      </div>

      {/* Hairline KPI Strip */}
      <div className="apple-surface rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">Modelos</p>
          <p className="text-[20px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums mt-0.5">
            {totalModels}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">Stock total</p>
          <p className="text-[20px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums mt-0.5">
            {totalStock}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">Disponibles</p>
          <p className="text-[20px] font-semibold text-[#1d7a36] dark:text-[#30d158] tabular-nums mt-0.5">
            {availableStock}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">
            Stock crítico
          </p>
          <p className="text-[20px] font-semibold text-[#b25000] dark:text-[#ff9f0a] tabular-nums mt-0.5">
            {lowStockCount}
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="apple-surface rounded-2xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#86868b] dark:text-[#8e8e93] absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            aria-label="Buscar en inventario"
            placeholder="Buscar por nombre, serie o ubicación..."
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

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 md:pb-0">
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`relative px-3.5 h-8 rounded-full text-[12px] font-medium whitespace-nowrap shrink-0 pressable ${
                  isSelected
                    ? 'text-white dark:text-[#111214]'
                    : 'bg-[#f2f2f7] dark:bg-[#23252a] text-[#1d1d1f] dark:text-[#f5f5f7] hover:bg-[#e5e5ea] dark:hover:bg-[#2c2e35]'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="inventory-cat-pill"
                    transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
                    className="absolute inset-0 bg-[#1d1d1f] dark:bg-[#f5f5f7] rounded-full"
                  />
                )}
                <span className="relative z-10">{cat}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Inventory Table */}
      <div className="apple-surface rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f9f9fb] dark:bg-[#1c1e22] border-b border-black/[0.08] dark:border-white/[0.08] text-[11px] font-semibold text-[#6e6e73] dark:text-[#a1a1a6] uppercase tracking-[0.04em]">
                <th className="py-3.5 px-5">Equipo</th>
                <th className="py-3.5 px-4">Categoría</th>
                <th className="py-3.5 px-4">Ubicación y serie</th>
                <th className="py-3.5 px-4">Disponibilidad</th>
                <th className="py-3.5 px-4 text-center">Estado</th>
                <th className="py-3.5 px-5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.07] text-[13px] text-[#1d1d1f] dark:text-[#f5f5f7]">
              {loading && equipmentList.length === 0 ? (
                [0, 1, 2].map((slot) => (
                  <tr key={slot}>
                    <td className="py-4 px-5" colSpan={6}>
                      <div className="h-10 rounded-[10px] skeleton" />
                    </td>
                  </tr>
                ))
              ) : filteredEquipment.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 px-5 text-center text-[13px] text-[#6e6e73] dark:text-[#a1a1a6]"
                  >
                    No se encontraron equipos con los criterios actuales.
                  </td>
                </tr>
              ) : (
                filteredEquipment.map((item) => {
                  const stockPercent =
                    item.total_quantity > 0
                      ? Math.round((item.available_quantity / item.total_quantity) * 100)
                      : 0;

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-[#f5f5f7]/70 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-[10px] bg-[#efeff4] dark:bg-[#23252a] overflow-hidden border border-black/[0.06] dark:border-white/[0.08] shrink-0">
                            <img
                              src={item.initial_photo_url || FALLBACK_IMAGE}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] truncate max-w-[260px]">
                              {item.name}
                            </p>
                            <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] line-clamp-1 max-w-xs">
                              {item.description}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#f2f2f7] dark:bg-[#23252a] text-[#1d1d1f] dark:text-[#f5f5f7]">
                          {item.category}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">
                          {item.location || 'Laboratorio central'}
                        </p>
                        <p className="text-[11px] text-[#6e6e73] dark:text-[#a1a1a6] font-mono mt-0.5">
                          {item.serial_number || 'Sin serie'}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 min-w-[140px]">
                        <div className="space-y-1.5">
                          <div className="flex justify-between text-[12px] tabular-nums">
                            <span
                              className={
                                item.available_quantity > 0
                                  ? 'text-[#1d7a36] dark:text-[#30d158] font-semibold'
                                  : 'text-[#d70015] dark:text-[#ff453a] font-semibold'
                              }
                            >
                              {item.available_quantity} disp
                            </span>
                            <span className="text-[#86868b] dark:text-[#8e8e93]">
                              de {item.total_quantity}
                            </span>
                          </div>
                          <div className="w-full bg-black/[0.07] dark:bg-white/[0.10] h-[3px] rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                stockPercent > 50
                                  ? 'bg-[#248a3d] dark:bg-[#30d158]'
                                  : stockPercent > 0
                                    ? 'bg-[#d97706] dark:bg-[#ff9f0a]'
                                    : 'bg-[#d70015] dark:bg-[#ff453a]'
                              }`}
                              style={{ width: `${Math.max(4, stockPercent)}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            item.available_quantity > 0
                              ? 'bg-[#eaf7ee] dark:bg-[#30d158]/15 text-[#1d7a36] dark:text-[#30d158]'
                              : 'bg-[#ffebea] dark:bg-[#ff453a]/15 text-[#d70015] dark:text-[#ff6961]'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.available_quantity > 0
                                ? 'bg-[#248a3d] dark:bg-[#30d158]'
                                : 'bg-[#d70015] dark:bg-[#ff453a]'
                            }`}
                          />
                          {item.available_quantity > 0 ? 'Disponible' : 'Agotado'}
                        </span>
                      </td>

                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            aria-label={`Editar ${item.name}`}
                            title="Editar equipo"
                            className="w-9 h-9 inline-flex items-center justify-center text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#0071e3] dark:hover:text-[#0a84ff] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] rounded-[8px] pressable"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            aria-label={`Eliminar ${item.name}`}
                            title="Eliminar equipo"
                            className="w-9 h-9 inline-flex items-center justify-center text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#d70015] dark:hover:text-[#ff453a] hover:bg-[#ffebea] dark:hover:bg-[#ff453a]/15 rounded-[8px] pressable"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isModalOpen && (
              <motion.div
                key="equipment-modal-scrim"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setIsModalOpen(false)}
                className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/35 dark:bg-black/60 backdrop-blur-sm apple-scrim overflow-y-auto"
                role="dialog"
                aria-modal="true"
                aria-labelledby="equipment-modal-title"
              >
                <EquipmentFormModal
                  key={editingItem?.id || 'create'}
                  editingItem={editingItem}
                  careerSlug={user?.career_slug}
                  onClose={() => setIsModalOpen(false)}
                  onSaved={() => {
                    setIsModalOpen(false);
                    refreshData();
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar equipo"
        description={
          deleteTarget
            ? `¿Eliminar "${deleteTarget.name}" del catálogo? Esta acción no se puede deshacer.`
            : ''
        }
        confirmLabel="Eliminar"
        destructive
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
