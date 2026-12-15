import React, { useState } from 'react';
import { Search, MapPin, Tag, CheckCircle2, AlertTriangle, Layers, Info, Plus } from 'lucide-react';

export default function Catalog({ equipmentList, onRequestLoan, user, onAddNewEquipment }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [selectedEquipment, setSelectedEquipment] = useState(null);

  const categories = ['Todas', ...new Set(equipmentList.map(e => e.category))];

  const filteredEquipment = equipmentList.filter(eq => {
    const matchesSearch = eq.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          eq.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (eq.serial_number && eq.serial_number.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesCategory = selectedCategory === 'Todas' || eq.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-slate-900 text-white p-8 md:p-12 shadow-2xl">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-300 border border-blue-400/30 mb-4">
            Laboratorio Central
          </span>
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight leading-tight">
            Equipos de Alta Precisión a tu Alcance.
          </h1>
          <p className="mt-4 text-slate-300 text-sm md:text-base leading-relaxed">
            Explora nuestro catálogo completo de instrumentos y dispositivos tecnológicos. Solicita préstamos fácilmente y lleva registro del estado de cada equipo.
          </p>
        </div>
        <div className="absolute -right-10 -bottom-10 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl pointer-events-none"></div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/70 backdrop-blur-md p-4 rounded-3xl border border-slate-200/80 shadow-sm">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-3.5" />
          <input
            type="text"
            placeholder="Buscar equipo, categoría o número de serie..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-4 py-2.5 text-sm bg-slate-100/80 rounded-2xl border-none focus:ring-2 focus:ring-blue-500/30 transition-all text-slate-900 placeholder-slate-400"
          />
        </div>

        {/* Categories Pills */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-2xl text-xs font-medium whitespace-nowrap transition-all ${
                selectedCategory === cat
                  ? 'bg-slate-900 text-white shadow-md'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Admin Add Button */}
        {user?.role === 'admin' && (
          <button
            onClick={onAddNewEquipment}
            className="flex items-center justify-center space-x-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-semibold shadow-md transition-all whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Equipo</span>
          </button>
        )}
      </div>

      {/* Equipment Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {filteredEquipment.map((item) => (
          <div
            key={item.id}
            className="apple-card bg-white rounded-3xl overflow-hidden border border-slate-200/60 shadow-apple-card flex flex-col justify-between group"
          >
            <div>
              {/* Image Container */}
              <div className="relative h-52 bg-slate-100 overflow-hidden">
                <img
                  src={item.initial_photo_url || 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80'}
                  alt={item.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute top-3 right-3">
                  <span
                    className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium backdrop-blur-md border ${
                      item.available_quantity > 0
                        ? 'bg-emerald-500/90 text-white border-emerald-400'
                        : 'bg-amber-500/90 text-white border-amber-400'
                    }`}
                  >
                    {item.available_quantity > 0 ? (
                      <CheckCircle2 className="w-3 h-3 mr-1" />
                    ) : (
                      <AlertTriangle className="w-3 h-3 mr-1" />
                    )}
                    {item.available_quantity > 0 ? `${item.available_quantity} Disponible(s)` : 'Agotado'}
                  </span>
                </div>
              </div>

              {/* Body */}
              <div className="p-5 space-y-3">
                <div className="flex items-center space-x-1.5 text-xs text-blue-600 font-semibold tracking-wide uppercase">
                  <Tag className="w-3 h-3" />
                  <span>{item.category}</span>
                </div>

                <h3 className="text-lg font-bold text-slate-900 leading-snug line-clamp-1">
                  {item.name}
                </h3>

                <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                  {item.description}
                </p>

                <div className="pt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100">
                  <div className="flex items-center space-x-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>{item.location}</span>
                  </div>
                  <div className="flex items-center space-x-1 font-medium">
                    <Layers className="w-3.5 h-3.5 text-slate-400" />
                    <span>Total: {item.total_quantity}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="p-5 pt-0 flex space-x-2">
              <button
                onClick={() => setSelectedEquipment(item)}
                className="flex-1 py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium text-xs rounded-2xl transition-colors flex items-center justify-center space-x-1"
              >
                <Info className="w-3.5 h-3.5" />
                <span>Detalles</span>
              </button>

              <button
                disabled={item.available_quantity <= 0}
                onClick={() => onRequestLoan(item)}
                className="flex-1 py-2.5 px-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-medium text-xs rounded-2xl shadow-sm transition-all"
              >
                Solicitar
              </button>
            </div>
          </div>
        ))}
      </div>

      {filteredEquipment.length === 0 && (
        <div className="text-center py-16 bg-white rounded-3xl border border-slate-200">
          <p className="text-slate-500 text-sm font-medium">No se encontraron equipos que coincidan con la búsqueda.</p>
        </div>
      )}

      {/* Detail Modal */}
      {selectedEquipment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 md:p-8 space-y-6 shadow-apple-card max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-xs font-semibold text-blue-600 uppercase tracking-wider">
                  {selectedEquipment.category}
                </span>
                <h2 className="text-2xl font-bold text-slate-900 mt-1">
                  {selectedEquipment.name}
                </h2>
              </div>
              <button
                onClick={() => setSelectedEquipment(null)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold p-1 rounded-full"
              >
                ✕
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden h-64 bg-slate-100 border border-slate-200">
              <img
                src={selectedEquipment.initial_photo_url}
                alt={selectedEquipment.name}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="space-y-4 text-xs md:text-sm text-slate-700">
              <div>
                <h4 className="font-semibold text-slate-900 mb-1">Descripción</h4>
                <p className="text-slate-600">{selectedEquipment.description}</p>
              </div>

              {selectedEquipment.specifications && (
                <div>
                  <h4 className="font-semibold text-slate-900 mb-1">Especificaciones Técnicas</h4>
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 font-mono text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
                    {selectedEquipment.specifications}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <span className="block text-xs text-slate-400">Ubicación</span>
                  <span className="font-medium text-slate-800">{selectedEquipment.location}</span>
                </div>
                <div>
                  <span className="block text-xs text-slate-400">Número de Serie</span>
                  <span className="font-medium text-slate-800">{selectedEquipment.serial_number || 'N/A'}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end space-x-3 pt-4 border-t border-slate-100">
              <button
                onClick={() => setSelectedEquipment(null)}
                className="px-5 py-2.5 rounded-2xl bg-slate-100 text-slate-700 text-xs font-medium hover:bg-slate-200"
              >
                Cerrar
              </button>
              <button
                disabled={selectedEquipment.available_quantity <= 0}
                onClick={() => {
                  const eq = selectedEquipment;
                  setSelectedEquipment(null);
                  onRequestLoan(eq);
                }}
                className="px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold shadow-md"
              >
                Solicitar Préstamo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
