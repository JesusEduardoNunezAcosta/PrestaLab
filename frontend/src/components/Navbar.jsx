import React from 'react';
import { Microscope, LogOut, User, Shield, Package, Clock, CheckCircle } from 'lucide-react';

export default function Navbar({ user, onLogout, activeTab, setActiveTab }) {
  const isAdmin = user?.role === 'admin';

  return (
    <header className="sticky top-0 z-40 glass-nav transition-all duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Title */}
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setActiveTab('catalog')}>
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white shadow-md">
              <Microscope className="w-6 h-6" />
            </div>
            <div>
              <span className="text-lg font-semibold tracking-tight text-slate-900 block leading-none">
                LabLoans
              </span>
              <span className="text-xs text-slate-500 font-medium">
                Gestión de Préstamos
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="hidden md:flex items-center space-x-1 bg-slate-100/80 p-1 rounded-full border border-slate-200/60">
            <button
              onClick={() => setActiveTab('catalog')}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
                activeTab === 'catalog'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center space-x-1.5">
                <Package className="w-3.5 h-3.5" />
                <span>Catálogo</span>
              </span>
            </button>

            <button
              onClick={() => setActiveTab('my-loans')}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
                activeTab === 'my-loans'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center space-x-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>{isAdmin ? 'Todos los Préstamos' : 'Mis Solicitudes'}</span>
              </span>
            </button>

            {isAdmin && (
              <>
                <button
                  onClick={() => setActiveTab('admin-inventory')}
                  className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
                    activeTab === 'admin-inventory'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center space-x-1.5">
                    <Shield className="w-3.5 h-3.5" />
                    <span>Gestión de Equipos</span>
                  </span>
                </button>

                <button
                  onClick={() => setActiveTab('admin-users')}
                  className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
                    activeTab === 'admin-users'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center space-x-1.5">
                    <User className="w-3.5 h-3.5" />
                    <span>Usuarios</span>
                  </span>
                </button>
              </>
            )}
          </div>

          {/* User Profile & Logout */}
          <div className="flex items-center space-x-4">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-medium text-slate-900 leading-tight">
                {user?.full_name}
              </p>
              <p className="text-xs text-slate-500 font-normal capitalize">
                {isAdmin ? 'Administrador de Lab' : 'Estudiante'}
              </p>
            </div>

            <button
              onClick={onLogout}
              className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
              title="Cerrar sesión"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
