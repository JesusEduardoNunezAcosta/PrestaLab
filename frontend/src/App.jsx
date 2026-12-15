import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import AuthModal from './components/AuthModal';
import Catalog from './components/Catalog';
import LoanModal from './components/LoanModal';
import LoanHistory from './components/LoanHistory';
import ReturnModal from './components/ReturnModal';
import AdminInventory from './components/AdminInventory';
import AdminUsers from './components/AdminUsers';
import { authService, equipmentService, loanService } from './api';

export default function App() {
  const [user, setUser] = useState(authService.getCurrentUser());
  const [activeTab, setActiveTab] = useState('catalog');

  const [equipmentList, setEquipmentList] = useState([]);
  const [loans, setLoans] = useState([]);

  // Modals state
  const [selectedForLoan, setSelectedForLoan] = useState(null);
  const [selectedForReturn, setSelectedForReturn] = useState(null);

  const loadData = async () => {
    try {
      const eqData = await equipmentService.getAll();
      setEquipmentList(eqData);

      if (user) {
        const loansData = await loanService.getLoans();
        setLoans(loansData);
      }
    } catch (err) {
      console.error('Error cargando datos:', err);
    }
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const handleLoginSuccess = (userData) => {
    setUser(userData);
    setActiveTab('catalog');
  };

  const handleLogout = () => {
    authService.logout();
    setUser(null);
    setLoans([]);
  };

  return (
    <div className="min-h-screen bg-[#f5f5f7] flex flex-col font-sans">
      {!user ? (
        <AuthModal onLoginSuccess={handleLoginSuccess} />
      ) : (
        <>
          <Navbar
            user={user}
            onLogout={handleLogout}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
          />

          <main className="flex-1 pb-16">
            {activeTab === 'catalog' && (
              <Catalog
                equipmentList={equipmentList}
                onRequestLoan={(item) => setSelectedForLoan(item)}
                user={user}
                onAddNewEquipment={() => setActiveTab('admin-inventory')}
              />
            )}

            {activeTab === 'my-loans' && (
              <LoanHistory
                loans={loans}
                user={user}
                onOpenReturnModal={(loan) => setSelectedForReturn(loan)}
                refreshData={loadData}
              />
            )}

            {activeTab === 'admin-inventory' && user.role === 'admin' && (
              <AdminInventory
                equipmentList={equipmentList}
                refreshData={loadData}
              />
            )}

            {activeTab === 'admin-users' && user.role === 'admin' && (
              <AdminUsers />
            )}
          </main>

          {/* Footer */}
          <footer className="py-6 border-t border-slate-200/80 bg-white/50 text-center text-xs text-slate-400">
            <p>Laboratorio de Préstamos - FastAPI & React Apple UI Style © 2025</p>
          </footer>

          {/* Request Loan Modal */}
          {selectedForLoan && (
            <LoanModal
              equipment={selectedForLoan}
              onClose={() => setSelectedForLoan(null)}
              onSuccess={() => {
                setSelectedForLoan(null);
                loadData();
                setActiveTab('my-loans');
              }}
            />
          )}

          {/* Process Return Modal */}
          {selectedForReturn && (
            <ReturnModal
              loan={selectedForReturn}
              onClose={() => setSelectedForReturn(null)}
              onSuccess={() => {
                setSelectedForReturn(null);
                loadData();
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
