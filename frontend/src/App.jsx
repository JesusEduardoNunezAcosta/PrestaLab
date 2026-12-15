import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { MotionConfig } from 'motion/react';
import Navbar from './components/Navbar';
import AuthModal from './components/AuthModal';
import Catalog from './components/Catalog';
import LoanModal from './components/LoanModal';
import LoanHistory from './components/LoanHistory';
import ReturnModal from './components/ReturnModal';
import AdminInventory from './components/AdminInventory';
import AdminUsers from './components/AdminUsers';
import AdminAnalytics from './components/AdminAnalytics';
import RealtimeFeed from './components/RealtimeFeed';
import NotificationCenter from './components/NotificationCenter';
import ExportReportModal from './components/ExportReportModal';
import QrPassModal from './components/QrPassModal';
import AdminQrScannerModal from './components/AdminQrScannerModal';
import Toast from './components/Toast';
import {
  activityService,
  authService,
  equipmentService,
  loanService,
  settingsService,
  userService,
} from './api';
import { useTheme } from './hooks/useTheme';
import { useRealtimeSync } from './hooks/useRealtimeSync';
import { activityToToast, buildSystemNotifications } from './utils/notifications';
import prestalabHorizontalLogo from './assets/brand/prestalab-horizontal-color.svg';
import prestalabHorizontalLogoWhite from './assets/brand/prestalab-horizontal-white.svg';

const READ_NOTIFS_KEY = 'prestalab-read-notifs';

function loadReadNotifIds() {
  try {
    const raw = localStorage.getItem(READ_NOTIFS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

export default function App() {
  const [user, setUser] = useState(() => authService.getCurrentUser());
  const [activeTab, setActiveTab] = useState('catalog');
  const { isDark, toggleTheme } = useTheme();

  const [equipmentList, setEquipmentList] = useState([]);
  const [loans, setLoans] = useState([]);
  const [activities, setActivities] = useState([]);
  const [users, setUsers] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // Modals & Drawers state
  const [selectedForLoan, setSelectedForLoan] = useState(null);
  const [selectedForReturn, setSelectedForReturn] = useState(null);
  const [activeQrLoanData, setActiveQrLoanData] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [pickupSettings, setPickupSettings] = useState({
    qr_expire_minutes: 15,
    max_active_qr_per_student: 3,
  });
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState(() => loadReadNotifIds());

  const activeQrLoan = useMemo(() => {
    if (!activeQrLoanData) return null;
    return loans.find((l) => l.id === activeQrLoanData.id) || activeQrLoanData;
  }, [activeQrLoanData, loans]);

  const showToast = useCallback((type, title, message) => {
    setToast({ type, title, message });
  }, []);

  const userId = user?.user_id || user?.id || null;
  const userRole = user?.role || null;

  const refreshData = useCallback(async () => {
    if (!userId) return;
    try {
      const [eqData, loansData, actData, usersData, pickupCfg] = await Promise.all([
        equipmentService.getAll(),
        loanService.getLoans(),
        activityService.getAll(),
        userRole === 'admin' ? userService.getAll() : Promise.resolve([]),
        settingsService.getPickupSettings().catch(() => null),
      ]);
      setEquipmentList(eqData);
      setLoans(loansData);
      setActivities(actData);
      if (pickupCfg) {
        setPickupSettings(pickupCfg);
      }
      if (userRole === 'admin') {
        setUsers(usersData);
      }
    } catch (err) {
      console.error('Error cargando datos:', err);
    }
  }, [userId, userRole]);

  useEffect(() => {
    if (!userId) {
      setInitialLoading(false);
      return undefined;
    }
    let cancelled = false;

    async function fetchInitial() {
      setInitialLoading(true);
      try {
        const [eqData, loansData, actData, usersData, freshUser, pickupCfg] = await Promise.all([
          equipmentService.getAll(),
          loanService.getLoans(),
          activityService.getAll(),
          userRole === 'admin' ? userService.getAll() : Promise.resolve([]),
          authService.getMe().catch(() => null),
          settingsService.getPickupSettings().catch(() => null),
        ]);
        if (cancelled) return;
        setEquipmentList(eqData);
        setLoans(loansData);
        setActivities(actData);
        if (pickupCfg) {
          setPickupSettings(pickupCfg);
        }
        if (freshUser) {
          setUser((prev) =>
            prev &&
            (prev.status !== freshUser.status ||
              prev.suspension_reason !== freshUser.suspension_reason ||
              prev.career_id !== freshUser.career_id ||
              prev.career_name !== freshUser.career_name)
              ? {
                  ...prev,
                  status: freshUser.status,
                  suspension_reason: freshUser.suspension_reason,
                  career_id: freshUser.career_id,
                  career_slug: freshUser.career_slug,
                  career_name: freshUser.career_name,
                  career_short_name: freshUser.career_short_name,
                  career_code: freshUser.career_code,
                  career: freshUser.career,
                }
              : prev
          );
        }
        if (userRole === 'admin') {
          setUsers(usersData);
        }
      } catch (err) {
        console.error('Error cargando datos:', err);
      } finally {
        if (!cancelled) {
          setInitialLoading(false);
        }
      }
    }

    fetchInitial();
    return () => {
      cancelled = true;
    };
  }, [userId, userRole]);

  const handleRemoteEvent = useCallback(
    async (remoteEvent) => {
      await refreshData();
      if (userId) {
        try {
          const fresh = await authService.getMe();
          if (fresh) {
            setUser((prev) =>
              prev &&
              (prev.status !== fresh.status ||
                prev.suspension_reason !== fresh.suspension_reason)
                ? {
                    ...prev,
                    status: fresh.status,
                    suspension_reason: fresh.suspension_reason,
                  }
                : prev
            );
          }
        } catch {
          // ignore user sync error
        }
      }
      const mapped = activityToToast(remoteEvent, user);
      if (mapped) {
        showToast(mapped.type, mapped.title, mapped.message);
      }
    },
    [refreshData, userId, user, showToast]
  );

  const { wsStatus, presenceCount, connectedUsers } = useRealtimeSync(user, handleRemoteEvent);

  const notifications = useMemo(
    () => buildSystemNotifications({ equipment: equipmentList, loans, activities, user }),
    [equipmentList, loans, activities, user]
  );

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !readNotifIds.has(n.id)).length,
    [notifications, readNotifIds]
  );

  const markNotificationRead = useCallback((id) => {
    setReadNotifIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      try {
        localStorage.setItem(READ_NOTIFS_KEY, JSON.stringify(Array.from(next).slice(-120)));
      } catch {
        // ignore storage failure
      }
      return next;
    });
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setReadNotifIds((prev) => {
      const next = new Set(prev);
      for (const n of notifications) {
        next.add(n.id);
      }
      try {
        localStorage.setItem(READ_NOTIFS_KEY, JSON.stringify(Array.from(next).slice(-120)));
      } catch {
        // ignore storage failure
      }
      return next;
    });
  }, [notifications]);

  const handleSelectNotification = useCallback((notif) => {
    setNotificationsOpen(false);
    if (notif.tab) {
      setActiveTab(notif.tab);
    } else if (notif.loanId) {
      setActiveTab('my-loans');
    } else {
      setActiveTab('catalog');
    }
  }, []);

  const handleLoginSuccess = (userData) => {
    setUser(userData);
    setActiveTab('catalog');
    showToast(
      'success',
      'Sesión iniciada',
      `Bienvenido, ${userData.full_name || 'Usuario'}.`
    );
  };

  const handleLogout = () => {
    authService.logout();
    setUser(null);
    setEquipmentList([]);
    setLoans([]);
    setActivities([]);
    setUsers([]);
    setActiveQrLoanData(null);
    setScannerOpen(false);
    setNotificationsOpen(false);
    setExportModalOpen(false);
    showToast('info', 'Sesión cerrada', 'Has cerrado sesión correctamente.');
  };

  const pendingCount = loans.filter((l) => l.status === 'PENDIENTE').length;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#f5f5f7] dark:bg-[#0b0c0e] text-[#1d1d1f] dark:text-[#f5f5f7] flex flex-col transition-colors duration-200">
        {!user ? (
          <AuthModal
            onLoginSuccess={handleLoginSuccess}
            isDark={isDark}
            toggleTheme={toggleTheme}
          />
        ) : (
          <div className="flex flex-col min-h-screen">
            <Navbar
              user={user}
              onLogout={handleLogout}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              pendingCount={pendingCount}
              unreadNotificationsCount={unreadNotificationsCount}
              onOpenNotifications={() => setNotificationsOpen(true)}
              onOpenQrScanner={() => setScannerOpen(true)}
              wsStatus={wsStatus}
              isDark={isDark}
              toggleTheme={toggleTheme}
            />

            <main key={activeTab} className="flex-1 pb-16">
              {activeTab === 'catalog' && (
                <Catalog
                  equipmentList={equipmentList}
                  loading={initialLoading}
                  onRequestLoan={(item) => setSelectedForLoan(item)}
                  user={user}
                  onAddNewEquipment={() => setActiveTab('admin-inventory')}
                />
              )}

              {activeTab === 'my-loans' && (
                <LoanHistory
                  loans={loans}
                  loading={initialLoading}
                  user={user}
                  onOpenReturnModal={(loan) => setSelectedForReturn(loan)}
                  onOpenExport={() => setExportModalOpen(true)}
                  onOpenQrPass={(loan) => setActiveQrLoanData(loan)}
                  onOpenQrScanner={() => setScannerOpen(true)}
                  qrExpireMinutes={pickupSettings.qr_expire_minutes}
                  refreshData={() => {
                    refreshData();
                  }}
                  showToast={showToast}
                />
              )}

              {activeTab === 'admin-inventory' && user.role === 'admin' && (
                <AdminInventory
                  equipmentList={equipmentList}
                  loading={initialLoading}
                  user={user}
                  onOpenExport={() => setExportModalOpen(true)}
                  refreshData={() => {
                    refreshData();
                    showToast(
                      'success',
                      'Inventario actualizado',
                      'Los cambios en el catálogo se guardaron.'
                    );
                  }}
                  showToast={showToast}
                />
              )}

              {activeTab === 'admin-users' && user.role === 'admin' && (
                <AdminUsers user={user} showToast={showToast} />
              )}

              {activeTab === 'admin-analytics' && user.role === 'admin' && (
                <AdminAnalytics
                  equipmentList={equipmentList}
                  loans={loans}
                  user={user}
                  onOpenExport={() => setExportModalOpen(true)}
                  isDark={isDark}
                />
              )}

              {activeTab === 'realtime' && (
                <RealtimeFeed
                  wsStatus={wsStatus}
                  presenceCount={presenceCount}
                  connectedUsers={connectedUsers}
                  loans={loans}
                  activities={activities}
                  user={user}
                />
              )}
            </main>

            <footer className="border-t border-black/[0.08] dark:border-white/[0.09] py-5 text-[12px] text-[#6e6e73] dark:text-[#a1a1a6]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src={isDark ? prestalabHorizontalLogoWhite : prestalabHorizontalLogo}
                    alt="PrestaLab"
                    className="h-9 w-auto select-none"
                  />
                <span>
                  Gestión de Préstamos de Laboratorio
                  {user.career_name ? ` · ${user.career_name}` : ''}
                </span>
                </div>
                <span>
                  {user.role === 'admin' ? 'Modo Administrador' : 'Portal de Estudiante'}
                  {user.career_code ? ` · ${user.career_code}` : ''}
                </span>
              </div>
            </footer>

            {/* Request Loan Modal (students only) */}
            {user.role !== 'admin' && (
              <LoanModal
                equipment={selectedForLoan}
                qrExpireMinutes={pickupSettings.qr_expire_minutes}
                onClose={() => setSelectedForLoan(null)}
                onSuccess={(createdLoan) => {
                  setSelectedForLoan(null);
                  refreshData();
                  setActiveTab('my-loans');
                  if (createdLoan) {
                    setActiveQrLoanData(createdLoan);
                  }
                  showToast(
                    'success',
                    'Pase QR generado',
                    `Acude al laboratorio en los próximos ${pickupSettings.qr_expire_minutes} minutos para escanear tu código.`
                  );
                }}
              />
            )}

            {/* Student QR Pickup Pass Modal */}
            <QrPassModal
              loan={activeQrLoan}
              qrExpireMinutes={pickupSettings.qr_expire_minutes}
              onClose={() => setActiveQrLoanData(null)}
              onExpired={() => refreshData()}
            />

            {/* Admin QR Scanner Modal */}
            {user.role === 'admin' && (
              <AdminQrScannerModal
                open={scannerOpen}
                onClose={() => setScannerOpen(false)}
                onLoanUpdated={() => refreshData()}
                showToast={showToast}
                pickupSettings={pickupSettings}
                onSettingsUpdated={(next) => setPickupSettings(next)}
                user={user}
              />
            )}

            {/* Process Return Modal (portal + AnimatePresence inside) */}
            <ReturnModal
              loan={selectedForReturn}
              onClose={() => setSelectedForReturn(null)}
              onSuccess={() => {
                setSelectedForReturn(null);
                refreshData();
                showToast(
                  'success',
                  'Devolución registrada',
                  'El equipo ha sido evaluado e ingresado nuevamente al inventario.'
                );
              }}
            />

            {/* Notification Drawer */}
            <NotificationCenter
              open={notificationsOpen}
              notifications={notifications}
              readIds={readNotifIds}
              onClose={() => setNotificationsOpen(false)}
              onMarkRead={markNotificationRead}
              onMarkAllRead={markAllNotificationsRead}
              onSelectNotification={handleSelectNotification}
            />

            {/* Export Reports Modal (Admin) */}
            {user.role === 'admin' && (
              <ExportReportModal
                open={exportModalOpen}
                onClose={() => setExportModalOpen(false)}
                user={user}
                equipment={equipmentList}
                loans={loans}
                users={users}
              />
            )}
          </div>
        )}

        <Toast toast={toast} onClose={() => setToast(null)} />
      </div>
    </MotionConfig>
  );
}
