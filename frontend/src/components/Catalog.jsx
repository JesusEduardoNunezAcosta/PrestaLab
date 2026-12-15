import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Search, MapPin, Plus, X, ArrowRight, ShieldAlert } from 'lucide-react';

const FALLBACK_IMAGE = '/media/equipment/osciloscopio-tektronix.jpg';

function parseSpecifications(specsText) {
  if (!specsText || !specsText.trim()) {
    return { mode: 'empty', rows: [], notes: [], raw: '' };
  }
  const parts = specsText
    .split(/\s*\|\s*|\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const pairs = [];
  const notes = [];
  for (const part of parts) {
    const colonIdx = part.indexOf(':');
    if (colonIdx > 0 && colonIdx < part.length - 1) {
      pairs.push({
        label: part.slice(0, colonIdx).trim(),
        value: part.slice(colonIdx + 1).trim(),
      });
    } else {
      notes.push(part);
    }
  }

  if (pairs.length >= 2) {
    return { mode: 'table', rows: pairs, notes, raw: specsText };
  }

  return { mode: 'text', rows: [], notes: [], raw: specsText };
}

export default function Catalog({
  equipmentList,
  loading = false,
  onRequestLoan,
  user,
  onAddNewEquipment,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [sortBy, setSortBy] = useState('name');
  const [selectedEquipment, setSelectedEquipment] = useState(null);
  const isAdmin = user?.role === 'admin';
  const searchInputRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && selectedEquipment) {
        setSelectedEquipment(null);
        return;
      }
      if (
        e.key === '/' &&
        !selectedEquipment &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedEquipment]);

  const categories = useMemo(() => {
    return ['Todas', ...new Set(equipmentList.map((e) => e.category).filter(Boolean))];
  }, [equipmentList]);

  const totalItems = equipmentList.length;
  const availableItemsCount = equipmentList.filter((e) => e.available_quantity > 0).length;
  const totalStock = equipmentList.reduce((acc, curr) => acc + (curr.total_quantity || 0), 0);
  const availableStock = equipmentList.reduce(
    (acc, curr) => acc + (curr.available_quantity || 0),
    0
  );

  const filteredEquipment = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return equipmentList
      .filter((eq) => {
        const matchesSearch =
          !query ||
          eq.name.toLowerCase().includes(query) ||
          (eq.description && eq.description.toLowerCase().includes(query)) ||
          (eq.serial_number && eq.serial_number.toLowerCase().includes(query)) ||
          (eq.location && eq.location.toLowerCase().includes(query)) ||
          (eq.category && eq.category.toLowerCase().includes(query));

        const matchesCategory = selectedCategory === 'Todas' || eq.category === selectedCategory;
        const matchesAvailability = !onlyAvailable || eq.available_quantity > 0;

        return matchesSearch && matchesCategory && matchesAvailability;
      })
      .sort((a, b) => {
        if (sortBy === 'availability') {
          return b.available_quantity - a.available_quantity;
        }
        return a.name.localeCompare(b.name);
      });
  }, [equipmentList, searchTerm, selectedCategory, onlyAvailable, sortBy]);

  const parsedSpecs = useMemo(
    () => parseSpecifications(selectedEquipment?.specifications),
    [selectedEquipment]
  );

  const getStatusMeta = (item) => {
    const isAvailable = item.available_quantity > 0;
    const isLowStock = isAvailable && item.available_quantity <= 2 && item.total_quantity > 2;
    if (!isAvailable) {
      return {
        label: 'Agotado',
        dotClass: 'bg-[#d70015] dark:bg-[#ff453a]',
        textClass: 'text-[#d70015] dark:text-[#ff6961]',
        barClass: 'bg-[#d70015] dark:bg-[#ff453a]',
      };
    }
    if (isLowStock) {
      return {
        label: `Quedan ${item.available_quantity}`,
        dotClass: 'bg-[#d97706] dark:bg-[#ff9f0a]',
        textClass: 'text-[#b25000] dark:text-[#ffb340]',
        barClass: 'bg-[#d97706] dark:bg-[#ff9f0a]',
      };
    }
    return {
      label: `${item.available_quantity} disponibles`,
      dotClass: 'bg-[#248a3d] dark:bg-[#30d158]',
      textClass: 'text-[#1d7a36] dark:text-[#30d158]',
      barClass: 'bg-[#248a3d] dark:bg-[#30d158]',
    };
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Operate Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-display text-[#1d1d1f] dark:text-[#f5f5f7]">
            Catálogo de equipos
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
            Consulta la disponibilidad en tiempo real y solicita instrumental para tus prácticas.
          </p>
        </div>

        {user?.role === 'admin' && (
          <button
            type="button"
            onClick={onAddNewEquipment}
            className="h-10 px-4 bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] text-white text-[13px] font-medium rounded-[10px] inline-flex items-center justify-center gap-1.5 pressable shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Agregar equipo</span>
          </button>
        )}
      </div>

      {user?.role !== 'admin' && user?.status === 'blocked' && (
        <div
          role="alert"
          className="rounded-2xl border border-[#d70015]/25 dark:border-[#ff453a]/30 bg-[#ffebea] dark:bg-[#ff453a]/14 px-5 py-4 flex items-start gap-3"
        >
          <ShieldAlert className="w-5 h-5 text-[#d70015] dark:text-[#ff6961] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1 text-[13px]">
            <p className="font-semibold text-[#d70015] dark:text-[#ff6961]">
              Tu cuenta se encuentra sancionada temporalmente
            </p>
            <p className="text-[#1d1d1f] dark:text-[#f5f5f7] leading-relaxed">
              No puedes solicitar nuevos préstamos mientras exista una incidencia activa.
              {user.suspension_reason ? ` Motivo registrado: ${user.suspension_reason}.` : ''}{' '}
              Contacta a la administración del laboratorio para reactivar tu cuenta.
            </p>
          </div>
        </div>
      )}

      {/* Hairline Summary Strip */}
      <div className="apple-surface rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">Modelos</p>
          <p className="text-[20px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums mt-0.5">
            {totalItems}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">Disponibles</p>
          <p className="text-[20px] font-semibold text-[#1d7a36] dark:text-[#30d158] tabular-nums mt-0.5">
            {availableItemsCount}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">
            Unidades en stock
          </p>
          <p className="text-[20px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums mt-0.5">
            {availableStock}
            <span className="text-[14px] font-normal text-[#86868b] dark:text-[#8e8e93]">
              {' '}
              / {totalStock}
            </span>
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">Categorías</p>
          <p className="text-[20px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums mt-0.5">
            {Math.max(0, categories.length - 1)}
          </p>
        </div>
      </div>

      {/* Unified Filter & Search Toolbar */}
      <div className="apple-surface rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#86868b] dark:text-[#8e8e93] absolute left-3.5 top-3 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              aria-label="Buscar equipo por nombre, serie, categoría o ubicación"
              placeholder="Buscar por nombre, serie, categoría o ubicación..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-10 pl-10 pr-10 text-[13px] bg-[#f2f2f7] hover:bg-[#ebebef] focus:bg-white dark:bg-[#23252a] dark:hover:bg-[#2a2c32] dark:focus:bg-[#1c1e22] rounded-[10px] border border-transparent focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93] transition-colors"
            />
            {searchTerm ? (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-2 p-1 text-[#86868b] dark:text-[#8e8e93] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] rounded-[6px] pressable"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <kbd className="hidden sm:inline-flex items-center justify-center px-1.5 h-5 text-[11px] font-medium text-[#86868b] dark:text-[#8e8e93] bg-white dark:bg-[#16171a] border border-black/[0.08] dark:border-white/[0.12] rounded-[5px] absolute right-3 top-2.5 pointer-events-none">
                /
              </kbd>
            )}
          </div>

          {/* Availability Toggle + Segmented Sort */}
          <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
            <button
              type="button"
              role="switch"
              aria-checked={onlyAvailable}
              onClick={() => setOnlyAvailable((prev) => !prev)}
              className="h-10 px-3 rounded-[10px] bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#23252a] dark:hover:bg-[#2c2e35] inline-flex items-center gap-2.5 text-[13px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] pressable"
            >
              <span
                aria-hidden="true"
                className={`relative inline-flex h-[20px] w-[36px] shrink-0 rounded-full transition-colors duration-200 ${
                  onlyAvailable
                    ? 'bg-[#248a3d] dark:bg-[#30d158]'
                    : 'bg-black/[0.18] dark:bg-white/[0.22]'
                }`}
              >
                <span
                  className={`inline-block h-[16px] w-[16px] rounded-full bg-white shadow-sm transform transition-transform duration-200 mt-[2px] ${
                    onlyAvailable ? 'translate-x-[18px]' : 'translate-x-[2px]'
                  }`}
                />
              </span>
              <span>Solo disponibles</span>
            </button>

            <div
              role="group"
              aria-label="Ordenar catálogo"
              className="h-10 p-1 rounded-[10px] bg-[#f2f2f7] dark:bg-[#23252a] inline-flex items-center shrink-0"
            >
              {[
                { id: 'name', label: 'A–Z' },
                { id: 'availability', label: 'Mayor stock' },
              ].map((opt) => {
                const isSelected = sortBy === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSortBy(opt.id)}
                    className={`relative h-8 px-3 rounded-[8px] text-[12px] font-medium whitespace-nowrap pressable ${
                      isSelected
                        ? 'text-[#1d1d1f] dark:text-[#f5f5f7]'
                        : 'text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7]'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="catalog-sort-pill"
                        transition={{ type: 'spring', bounce: 0, duration: 0.26 }}
                        className="absolute inset-0 bg-white dark:bg-[#32343c] rounded-[8px] shadow-[0_1px_2px_rgba(0,0,0,0.08)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
                      />
                    )}
                    <span className="relative z-10">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Category Pills */}
        <div
          role="tablist"
          aria-label="Filtrar por categoría"
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
        >
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedCategory(cat)}
                className={`relative px-3.5 h-8 rounded-full text-[12px] font-medium whitespace-nowrap shrink-0 pressable ${
                  isSelected
                    ? 'text-white dark:text-[#111214]'
                    : 'bg-[#f2f2f7] dark:bg-[#23252a] text-[#1d1d1f] dark:text-[#f5f5f7] hover:bg-[#e5e5ea] dark:hover:bg-[#2c2e35]'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="catalog-category-pill"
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

      {/* Results Count */}
      {!loading && (
        <div className="flex items-center justify-between px-0.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6] tabular-nums">
            Mostrando{' '}
            <span className="text-[#1d1d1f] dark:text-[#f5f5f7] font-semibold">
              {filteredEquipment.length}
            </span>{' '}
            {filteredEquipment.length === 1 ? 'equipo' : 'equipos'}
            {selectedCategory !== 'Todas' ? ` en ${selectedCategory}` : ''}
          </p>
        </div>
      )}

      {/* Loading Skeleton Grid */}
      {loading && equipmentList.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {[0, 1, 2, 3].map((slot) => (
            <div key={slot} className="apple-surface rounded-2xl overflow-hidden">
              <div className="aspect-[16/10] skeleton" />
              <div className="p-4 space-y-3">
                <div className="h-4 w-3/4 rounded skeleton" />
                <div className="h-3 w-1/2 rounded skeleton" />
                <div className="h-3 w-full rounded skeleton" />
                <div className="pt-2 flex gap-2">
                  <div className="h-9 flex-1 rounded-[10px] skeleton" />
                  <div className="h-9 flex-1 rounded-[10px] skeleton" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Equipment Cards Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredEquipment.map((item) => {
            const isAvailable = item.available_quantity > 0;
            const statusMeta = getStatusMeta(item);
            const stockRatio =
              item.total_quantity > 0
                ? Math.min(100, Math.round((item.available_quantity / item.total_quantity) * 100))
                : 0;

            return (
              <article
                key={item.id}
                className="group apple-surface apple-card-interactive rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div className="flex-1 flex flex-col">
                  {/* Photo Frame */}
                  <div
                    onClick={() => setSelectedEquipment(item)}
                    className="relative aspect-[16/10] bg-[#efeff4] dark:bg-[#23252a] overflow-hidden cursor-pointer"
                  >
                    <img
                      src={item.initial_photo_url || FALLBACK_IMAGE}
                      alt={item.name}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 ease-out"
                      loading="lazy"
                    />

                    {/* Single Compact Availability Pill */}
                    <div className="absolute top-3 right-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/92 dark:bg-[#16171a]/90 backdrop-blur-md border border-black/[0.08] dark:border-white/[0.12] shadow-xs tabular-nums ${statusMeta.textClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                        {statusMeta.label}
                      </span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-4 flex-1 flex flex-col">
                    <h3
                      onClick={() => setSelectedEquipment(item)}
                      className="text-[15px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] leading-snug line-clamp-2 cursor-pointer group-hover:text-[#0071e3] dark:group-hover:text-[#0a84ff] transition-colors"
                    >
                      {item.name}
                    </h3>

                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[#6e6e73] dark:text-[#a1a1a6]">
                      <span className="truncate font-medium">{item.category}</span>
                      {item.serial_number && (
                        <span className="font-mono text-[#86868b] dark:text-[#8e8e93] shrink-0">
                          {item.serial_number}
                        </span>
                      )}
                    </div>

                    <p className="mt-2 text-[13px] text-[#6e6e73] dark:text-[#a1a1a6] line-clamp-2 leading-relaxed flex-1">
                      {item.description ||
                        'Disponible para prácticas de laboratorio e investigación.'}
                    </p>

                    {/* Location & Precision Stock Meter */}
                    <div className="mt-3.5 pt-3 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="flex items-center gap-1 text-[#6e6e73] dark:text-[#a1a1a6] min-w-0">
                          <MapPin className="w-3.5 h-3.5 text-[#86868b] dark:text-[#8e8e93] shrink-0" />
                          <span className="truncate">
                            {item.location || 'Laboratorio central'}
                          </span>
                        </span>
                        <span className="font-medium text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums shrink-0">
                          {item.available_quantity}
                          <span className="text-[#86868b] dark:text-[#8e8e93]">
                            {' '}
                            / {item.total_quantity}
                          </span>
                        </span>
                      </div>

                      <div className="h-[3px] w-full rounded-full bg-black/[0.07] dark:bg-white/[0.10] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${statusMeta.barClass}`}
                          style={{ width: `${stockRatio}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action Bar */}
                <div className="px-4 pb-4 pt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedEquipment(item)}
                    className="flex-1 h-9 px-3 bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#23252a] dark:hover:bg-[#2c2e35] text-[#1d1d1f] dark:text-[#f5f5f7] font-medium text-[13px] rounded-[10px] pressable"
                  >
                    {isAdmin ? 'Ver ficha técnica' : 'Detalles'}
                  </button>

                  {!isAdmin && (
                    <button
                      type="button"
                      disabled={!isAvailable || user?.status === 'blocked'}
                      onClick={() => onRequestLoan(item)}
                      className="flex-1 h-9 px-3 bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] disabled:bg-[#e5e5ea] dark:disabled:bg-[#23252a] disabled:text-[#86868b] dark:disabled:text-[#6e6e73] text-white font-medium text-[13px] rounded-[10px] pressable inline-flex items-center justify-center gap-1"
                    >
                      <span>Solicitar</span>
                      {isAvailable && user?.status !== 'blocked' && (
                        <ArrowRight className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Empty State */}
      {!loading && filteredEquipment.length === 0 && (
        <div className="apple-surface rounded-2xl py-16 px-6 text-center max-w-md mx-auto space-y-3">
          <div className="w-11 h-11 rounded-full bg-[#f2f2f7] dark:bg-[#23252a] text-[#6e6e73] dark:text-[#a1a1a6] mx-auto flex items-center justify-center">
            <Search className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-[16px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
              Sin equipos coincidentes
            </h3>
            <p className="text-[13px] text-[#6e6e73] dark:text-[#a1a1a6]">
              Ajusta los términos de búsqueda o limpia los filtros activos para ver todo el
              inventario.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              setSelectedCategory('Todas');
              setOnlyAvailable(false);
            }}
            className="h-9 px-4 bg-[#1d1d1f] hover:bg-[#3a3a3c] dark:bg-[#f5f5f7] dark:hover:bg-white text-white dark:text-[#111214] text-[13px] font-medium rounded-[10px] pressable"
          >
            Restablecer filtros
          </button>
        </div>
      )}

      {/* Slide-Over Equipment Inspector Sheet */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {selectedEquipment && (
              <motion.div
                key="inspector-scrim"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
                onClick={() => setSelectedEquipment(null)}
                className="fixed inset-0 z-50 flex justify-end bg-black/30 dark:bg-black/60 backdrop-blur-[6px] apple-scrim"
                role="dialog"
                aria-modal="true"
                aria-labelledby="inspector-title"
              >
                <motion.aside
                  key={`inspector-panel-${selectedEquipment.id}`}
                  initial={{ x: '100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '100%' }}
                  transition={{ type: 'spring', bounce: 0, duration: 0.36 }}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={{ left: 0.04, right: 0.45 }}
                  onDragEnd={(_, info) => {
                    if (info.offset.x > 120 || info.velocity.x > 400) {
                      setSelectedEquipment(null);
                    }
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-[480px] h-full bg-white dark:bg-[#16171a] shadow-2xl border-l border-black/[0.08] dark:border-white/[0.10] flex flex-col"
                >
                  {/* Sticky Header */}
                  <div className="px-6 py-5 border-b border-black/[0.08] dark:border-white/[0.09] flex items-start justify-between gap-4 shrink-0">
                    <div className="min-w-0">
                      <h2
                        id="inspector-title"
                        className="text-[19px] font-bold tracking-[-0.02em] text-[#1d1d1f] dark:text-[#f5f5f7] leading-snug"
                      >
                        {selectedEquipment.name}
                      </h2>
                      <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] mt-1">
                        {selectedEquipment.category}
                        {selectedEquipment.serial_number
                          ? ` · SN ${selectedEquipment.serial_number}`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedEquipment(null)}
                      aria-label="Cerrar inspector"
                      className="w-8 h-8 rounded-full bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#23252a] dark:hover:bg-[#2c2e35] text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] flex items-center justify-center shrink-0 pressable"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Scrollable Body */}
                  <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    {/* Photo */}
                    <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-[#efeff4] dark:bg-[#23252a] border border-black/[0.06] dark:border-white/[0.08]">
                      <img
                        src={selectedEquipment.initial_photo_url || FALLBACK_IMAGE}
                        alt={selectedEquipment.name}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-3 right-3">
                        {(() => {
                          const meta = getStatusMeta(selectedEquipment);
                          return (
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/92 dark:bg-[#16171a]/90 backdrop-blur-md border border-black/[0.08] dark:border-white/[0.12] shadow-xs tabular-nums ${meta.textClass}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                              {meta.label}
                            </span>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Description */}
                    <div className="space-y-1.5">
                      <h3 className="text-[12px] font-semibold uppercase tracking-[0.03em] text-[#6e6e73] dark:text-[#a1a1a6]">
                        Descripción
                      </h3>
                      <p className="text-[14px] text-[#1d1d1f] dark:text-[#f5f5f7] leading-relaxed">
                        {selectedEquipment.description || 'Sin descripción registrada.'}
                      </p>
                    </div>

                    {/* Key Metadata Grouped List */}
                    <div className="space-y-1.5">
                      <h3 className="text-[12px] font-semibold uppercase tracking-[0.03em] text-[#6e6e73] dark:text-[#a1a1a6]">
                        Registro e inventario
                      </h3>
                      <div className="bg-[#f5f5f7] dark:bg-[#23252a] rounded-xl divide-y divide-black/[0.06] dark:divide-white/[0.08] text-[13px]">
                        <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                          <span className="text-[#6e6e73] dark:text-[#a1a1a6]">Ubicación</span>
                          <span className="font-medium text-[#1d1d1f] dark:text-[#f5f5f7] text-right">
                            {selectedEquipment.location || 'Laboratorio central'}
                          </span>
                        </div>
                        <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                          <span className="text-[#6e6e73] dark:text-[#a1a1a6]">
                            Número de serie
                          </span>
                          <span className="font-mono font-medium text-[#1d1d1f] dark:text-[#f5f5f7] text-right">
                            {selectedEquipment.serial_number || 'No registrado'}
                          </span>
                        </div>
                        <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                          <span className="text-[#6e6e73] dark:text-[#a1a1a6]">Disponibilidad</span>
                          <span className="font-medium text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums text-right">
                            {selectedEquipment.available_quantity} de{' '}
                            {selectedEquipment.total_quantity} unidades
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Technical Specifications */}
                    {parsedSpecs.mode !== 'empty' && (
                      <div className="space-y-1.5">
                        <h3 className="text-[12px] font-semibold uppercase tracking-[0.03em] text-[#6e6e73] dark:text-[#a1a1a6]">
                          Especificaciones técnicas
                        </h3>
                        {parsedSpecs.mode === 'table' ? (
                          <div className="bg-[#f5f5f7] dark:bg-[#23252a] rounded-xl divide-y divide-black/[0.06] dark:divide-white/[0.08] text-[13px]">
                            {parsedSpecs.rows.map((row, idx) => (
                              <div
                                key={`${row.label}-${idx}`}
                                className="px-4 py-2.5 flex items-start justify-between gap-4"
                              >
                                <span className="text-[#6e6e73] dark:text-[#a1a1a6] shrink-0">
                                  {row.label}
                                </span>
                                <span className="font-medium text-[#1d1d1f] dark:text-[#f5f5f7] text-right">
                                  {row.value}
                                </span>
                              </div>
                            ))}
                            {parsedSpecs.notes.map((note, idx) => (
                              <div
                                key={`note-${idx}`}
                                className="px-4 py-2.5 flex items-start justify-between gap-4"
                              >
                                <span className="text-[#6e6e73] dark:text-[#a1a1a6] shrink-0">
                                  Detalle
                                </span>
                                <span className="font-medium text-[#1d1d1f] dark:text-[#f5f5f7] text-right">
                                  {note}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="bg-[#f5f5f7] dark:bg-[#23252a] rounded-xl p-4 font-mono text-[12px] text-[#1d1d1f] dark:text-[#f5f5f7] whitespace-pre-wrap leading-relaxed">
                            {parsedSpecs.raw}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Sticky Footer */}
                  <div className="px-6 py-4 border-t border-black/[0.08] dark:border-white/[0.09] bg-white dark:bg-[#16171a] flex items-center justify-end gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedEquipment(null)}
                      className="h-10 px-4 rounded-[10px] bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#23252a] dark:hover:bg-[#2c2e35] text-[#1d1d1f] dark:text-[#f5f5f7] text-[13px] font-medium pressable"
                    >
                      Cerrar
                    </button>
                    {isAdmin ? (
                      onAddNewEquipment && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedEquipment(null);
                            onAddNewEquipment();
                          }}
                          className="h-10 px-5 rounded-[10px] bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] text-white text-[13px] font-medium pressable inline-flex items-center gap-1.5"
                        >
                          <span>Gestionar en inventario</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        disabled={selectedEquipment.available_quantity <= 0 || user?.status === 'blocked'}
                        onClick={() => {
                          const eq = selectedEquipment;
                          setSelectedEquipment(null);
                          onRequestLoan(eq);
                        }}
                        className="h-10 px-5 rounded-[10px] bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] disabled:bg-[#e5e5ea] dark:disabled:bg-[#23252a] disabled:text-[#86868b] dark:disabled:text-[#6e6e73] text-white text-[13px] font-medium pressable inline-flex items-center gap-1.5"
                      >
                        <span>Solicitar préstamo</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </motion.aside>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
