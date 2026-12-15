import React, { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Bell,
  Clock,
  LogOut,
  Menu,
  Moon,
  Package,
  QrCode,
  Radio,
  Shield,
  Sun,
  User,
  X,
} from 'lucide-react';
import prestalabHorizontalLogo from '../assets/brand/prestalab-horizontal-color.svg';
import prestalabHorizontalLogoWhite from '../assets/brand/prestalab-horizontal-white.svg';

export default function Navbar({
  user,
  onLogout,
  activeTab,
  setActiveTab,
  pendingCount = 0,
  unreadNotificationsCount = 0,
  onOpenNotifications,
  onOpenQrScanner,
  wsStatus = 'connecting',
  isDark = false,
  toggleTheme,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navItems = [
    {
      id: 'catalog',
      label: 'Catálogo',
      icon: Package,
    },
    {
      id: 'my-loans',
      label: isAdmin ? 'Préstamos' : 'Mis solicitudes',
      icon: Clock,
      badge: isAdmin && pendingCount > 0 ? pendingCount : null,
    },
    ...(isAdmin
      ? [
          {
            id: 'admin-inventory',
            label: 'Inventario',
            icon: Shield,
          },
          {
            id: 'admin-users',
            label: 'Usuarios',
            icon: User,
          },
          {
            id: 'admin-analytics',
            label: 'Analíticas',
            icon: BarChart3,
          },
        ]
      : []),
    {
      id: 'realtime',
      label: 'En vivo',
      icon: Radio,
      liveDot: true,
    },
  ];

  const handleTabClick = (tabId) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  return (
    <header
      className={`sticky top-0 z-40 apple-chrome border-b transition-shadow duration-200 ${
        scrolled
          ? 'border-black/[0.10] dark:border-white/[0.12] shadow-[0_1px_12px_rgba(0,0,0,0.06)] dark:shadow-[0_1px_12px_rgba(0,0,0,0.4)]'
          : 'border-black/[0.08] dark:border-white/[0.08]'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => handleTabClick('catalog')}
            aria-label="PrestaLab — Ir al catálogo"
            className="flex items-center pressable rounded-[10px] px-1 py-1 shrink-0"
          >
            <img
              src={isDark ? prestalabHorizontalLogoWhite : prestalabHorizontalLogo}
              alt="PrestaLab"
              className="h-9 sm:h-10 w-auto select-none"
            />
          </button>

          {/* Desktop Segmented Navigation */}
          <nav
            aria-label="Navegación principal"
            className="hidden lg:flex items-center bg-black/[0.05] dark:bg-white/[0.08] p-1 rounded-[12px]"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabClick(item.id)}
                  className={`relative px-2.5 xl:px-3.5 py-1.5 rounded-[9px] text-[12.5px] xl:text-[13px] font-medium flex items-center gap-1.5 whitespace-nowrap pressable ${
                    isActive
                      ? 'text-[#1d1d1f] dark:text-[#f5f5f7]'
                      : 'text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
                      className="absolute inset-0 bg-white dark:bg-[#2c2e35] rounded-[9px] shadow-[0_1px_3px_rgba(0,0,0,0.08),0_0_0_0.5px_rgba(0,0,0,0.04)] dark:shadow-[0_1px_3px_rgba(0,0,0,0.35)]"
                    />
                  )}
                  <Icon
                    className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                      isActive
                        ? 'text-[#0071e3] dark:text-[#0a84ff]'
                        : 'text-[#86868b] dark:text-[#8e8e93]'
                    }`}
                  />
                  <span className="relative z-10">{item.label}</span>
                  {item.liveDot && (
                    <span
                      className={`relative z-10 w-1.5 h-1.5 rounded-full ${
                        wsStatus === 'connected'
                          ? 'bg-[#1d7a36] dark:bg-[#30d158]'
                          : 'bg-[#d97706] dark:bg-[#ff9f0a]'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  {item.badge !== null && item.badge !== undefined && (
                    <span className="relative z-10 ml-0.5 px-1.5 py-0.5 rounded-full text-[11px] font-semibold leading-none bg-[#b25000] dark:bg-[#ff9f0a] text-white dark:text-[#111214] tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* User Controls */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-2 pr-1">
              <div className="w-8 h-8 rounded-full bg-black/[0.07] dark:bg-white/[0.12] text-[#1d1d1f] dark:text-[#f5f5f7] flex items-center justify-center font-semibold text-[12px] shrink-0">
                {user?.full_name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="hidden xl:block text-left leading-tight">
                <p className="text-[13px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] max-w-[165px] truncate">
                  {user?.full_name}
                </p>
                <p className="text-[11px] text-[#6e6e73] dark:text-[#a1a1a6] max-w-[165px] truncate">
                  {isAdmin ? 'Admin' : 'Estudiante'}
                  {user?.career_short_name ? ` · ${user.career_short_name}` : ''}
                </p>
              </div>
            </div>

            {isAdmin && onOpenQrScanner && (
              <button
                type="button"
                onClick={onOpenQrScanner}
                aria-label="Escanear código QR"
                title="Escanear código QR o ingresar código de pedido"
                className="h-9 px-2.5 xl:px-3.5 rounded-[10px] bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap pressable shrink-0"
              >
                <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline">Escanear QR</span>
              </button>
            )}

            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label="Abrir notificaciones"
                title="Notificaciones"
                className="relative w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] rounded-[10px] pressable"
              >
                <Bell className="w-[18px] h-[18px]" aria-hidden="true" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#0071e3] dark:bg-[#0a84ff] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                  </span>
                )}
              </button>
            )}

            {toggleTheme && (
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
                title={isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
                className="w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] rounded-[10px] pressable"
              >
                {isDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
              </button>
            )}

            <button
              type="button"
              onClick={onLogout}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#d70015] dark:hover:text-[#ff453a] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] rounded-[10px] pressable"
            >
              <LogOut className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden w-10 h-10 flex items-center justify-center text-[#1d1d1f] dark:text-[#f5f5f7] bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.08] dark:hover:bg-white/[0.14] rounded-[10px] pressable"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            key="mobile-drawer"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
            className="lg:hidden overflow-hidden border-t border-black/[0.08] dark:border-white/[0.09] bg-white/95 dark:bg-[#16171a]/95 backdrop-blur-xl"
          >
            <div className="px-4 pt-3 pb-5 space-y-2">
              <div className="p-3 mb-2 bg-[#f5f5f7] dark:bg-[#23252a] rounded-[12px] flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-black/[0.08] dark:bg-white/[0.12] text-[#1d1d1f] dark:text-[#f5f5f7] flex items-center justify-center font-semibold text-[13px] shrink-0">
                  {user?.full_name?.charAt(0)?.toUpperCase() || 'U'}
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] truncate">
                    {user?.full_name}
                  </p>
                  <p className="text-[11px] text-[#6e6e73] dark:text-[#a1a1a6] truncate">
                    {user?.career_name
                      ? `${isAdmin ? 'Admin' : 'Estudiante'} · ${user.career_name}`
                      : user?.email}
                  </p>
                </div>
              </div>

              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTabClick(item.id)}
                    className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-[10px] text-[14px] font-medium pressable ${
                      isActive
                        ? 'bg-[#0071e3]/10 dark:bg-[#0a84ff]/18 text-[#0071e3] dark:text-[#0a84ff]'
                        : 'text-[#1d1d1f] dark:text-[#f5f5f7] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.liveDot && (
                      <span
                        className={`w-2 h-2 rounded-full ${
                          wsStatus === 'connected'
                            ? 'bg-[#1d7a36] dark:bg-[#30d158]'
                            : 'bg-[#d97706] dark:bg-[#ff9f0a]'
                        }`}
                      />
                    )}
                    {item.badge !== null && item.badge !== undefined && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#b25000] dark:bg-[#ff9f0a] text-white dark:text-[#111214] tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}

              {isAdmin && onOpenQrScanner && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenQrScanner();
                  }}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-[10px] bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] text-white text-[14px] font-medium pressable"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Escanear QR / Código</span>
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
