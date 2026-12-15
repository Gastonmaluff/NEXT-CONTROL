import InstallationLogisticsPanel from "./components/installations/InstallationLogisticsPanel";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { lazy, Suspense, type ReactElement } from "react";
import AppLayout from "./components/layout/AppLayout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { canManageFinancesForUser, canManageProductionOrders, canManageUsers, canViewModule, getOperationalPathByRole } from "./lib/roles";
import AdminInstallationsPage from "./pages/AdminInstallationsPage";
import ChequesPage from "./pages/ChequesPage";
import CrmPage from "./pages/CrmPage";
import DashboardPage from "./pages/DashboardPage";
import FieldInstallationsPage from "./pages/FieldInstallationsPage";
import FinancesPage from "./pages/FinancesPage";
import LoginPage from "./pages/LoginPage";
import PlaceholderPage from "./pages/PlaceholderPage";
import ProductionPage from "./pages/ProductionPage";
import FactoryProductionPage from "./pages/FactoryProductionPage";
import ProjectControlPage from "./pages/ProjectControlPage";
import SettingsPage from "./pages/SettingsPage";
import SupervisorPage from "./pages/SupervisorPage";
import SuppliersPage from "./pages/SuppliersPage";
import TasksPage from "./pages/TasksPage";
import UsersPage from "./pages/UsersPage";

// Load the 3D view only when its guarded route is opened, including deployed builds.
const InteractiveFacilityView = lazy(() => import("./experimental/facility/InteractiveFacilityView"));

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

function AppRoutes() {
  const { authUser, isAuthenticated, loading, logout, profile } = useAuth();

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-next-bg px-4">
        <div className="rounded-lg border border-slate-200 bg-white px-5 py-4 text-sm font-bold text-next-muted shadow-soft">
          Cargando NEXT CONTROL...
        </div>
      </main>
    );
  }

  const authenticatedWithoutProfile = Boolean(authUser && !profile);
  const operationalHome = getOperationalPathByRole(profile?.role) ?? "/control";

  return (
    <Routes>
      <Route path="/login" element={isAuthenticated ? <Navigate to={operationalHome} replace /> : <LoginPage />} />
      <Route path="/fiscalizador" element={<SupervisorPage />} />
      <Route path="/fiscalizadores" element={<SupervisorPage />} />
      <Route path="/supervisor" element={<SupervisorPage />} />
      <Route path="/taller" element={<InternalAlias to="/produccion" />} />

      {!isAuthenticated ? (
        // Keep the protected deep link while signing in. After authentication
        // the same URL is matched again, with all existing role guards intact.
        <Route path="*" element={<LoginPage />} />
      ) : authenticatedWithoutProfile ? (
        <Route path="*" element={<MissingProfilePage onLogout={logout} />} />
      ) : (
        <>
          <Route path="/instalaciones/mobile" element={<FieldInstallationsPage />} />
          <Route path="/instalaciones/campo" element={<FieldInstallationsPage />} />
          <Route path="/instalaciones/logistica" element={<main className="min-h-screen bg-next-bg p-4"><InstallationLogisticsPanel /></main>} />
          <Route path="/campo" element={<FieldInstallationsPage />} />
          <Route element={<AppLayout />}>
            <Route index element={<Navigate to={operationalHome} replace />} />
            <Route path="/control" element={<ModuleGuard moduleName="control"><DashboardPage /></ModuleGuard>} />
            <Route path="/vista-interactiva" element={<ModuleGuard moduleName="control"><Suspense fallback={<p role="status" className="p-6 text-sm text-next-muted">Cargando Vista Interactiva…</p>}><InteractiveFacilityView /></Suspense></ModuleGuard>} />
            <Route path="/dashboard" element={<InternalAlias to="/control" />} />
            <Route path="/clientes" element={<ModuleGuard moduleName="clientes"><CrmPage /></ModuleGuard>} />
            <Route path="/crm" element={<InternalAlias to="/clientes" />} />
            <Route path="/crm-obras" element={<InternalAlias to="/clientes" />} />
            <Route path="/avance-obras" element={<ModuleGuard moduleName="avance_obras"><ProjectControlPage /></ModuleGuard>} />
            <Route path="/avance-obras/:obraId" element={<ModuleGuard moduleName="avance_obras"><ProjectControlPage /></ModuleGuard>} />
            <Route path="/obras" element={<InternalAlias to="/avance-obras" />} />
            <Route path="/finanzas-obras" element={<ModuleGuard moduleName="finanzas_obras"><FinancesPage /></ModuleGuard>} />
            <Route path="/finanzas-obras/:obraId" element={<ModuleGuard moduleName="finanzas_obras"><FinancesPage /></ModuleGuard>} />
            <Route path="/presupuestos" element={<ModuleGuard moduleName="presupuestos"><PlaceholderPage title="Presupuestos" /></ModuleGuard>} />
            <Route path="/produccion/panel" element={<ModuleGuard moduleName="produccion"><ProductionManagerRoute /></ModuleGuard>} />
            <Route path="/produccion" element={<ModuleGuard moduleName="produccion"><ProductionRoleRoute /></ModuleGuard>} />
            <Route
              path="/cheques"
              element={canManageFinancesForUser(profile) ? <ModuleGuard moduleName="cheques"><ChequesPage /></ModuleGuard> : <NoPermissionPage />}
            />
            <Route path="/cobros" element={<InternalAlias to="/cheques" />} />
            <Route path="/proveedores" element={<ModuleGuard moduleName="proveedores"><SuppliersPage /></ModuleGuard>} />
            <Route path="/tareas" element={<ModuleGuard moduleName="tareas"><TasksPage /></ModuleGuard>} />
            <Route path="/instalaciones" element={<ModuleGuard moduleName="instalaciones"><AdminInstallationsPage /></ModuleGuard>} />
            <Route path="/inventario" element={<ModuleGuard moduleName="inventario"><PlaceholderPage title="Inventario" /></ModuleGuard>} />
            <Route path="/reportes" element={<ModuleGuard moduleName="reportes"><PlaceholderPage title="Reportes" /></ModuleGuard>} />
            <Route path="/configuracion" element={<ModuleGuard moduleName="configuracion"><SettingsPage /></ModuleGuard>} />
            <Route
              path="/usuarios"
              element={canManageUsers(profile) ? <ModuleGuard moduleName="usuarios"><UsersPage /></ModuleGuard> : <NoPermissionPage />}
            />
          </Route>
          <Route path="*" element={<Navigate to={operationalHome} replace />} />
        </>
      )}
    </Routes>
  );
}

function InternalAlias({ to }: { to: string }) {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: to, search, hash }} replace />;
}

function ModuleGuard({ children, moduleName }: { children: ReactElement; moduleName: Parameters<typeof canViewModule>[1] }) {
  const { profile } = useAuth();
  if (!canViewModule(profile, moduleName)) {
    return <NoPermissionPage />;
  }
  return children;
}

function ProductionRoleRoute() {
  const { profile } = useAuth();
  return canManageProductionOrders(profile) ? <ProductionPage /> : <FactoryProductionPage />;
}

function ProductionManagerRoute() {
  const { profile } = useAuth();
  return canManageProductionOrders(profile) ? <ProductionPage /> : <NoPermissionPage />;
}

function NoPermissionPage() {
  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4">
      <section className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 text-center shadow-soft">
        <p className="text-sm font-black uppercase text-next-orange">Sin permisos</p>
        <h1 className="mt-2 text-2xl font-black text-next-text">No podes acceder a este modulo</h1>
        <p className="mt-3 text-sm font-semibold leading-6 text-next-muted">
          Tu usuario no tiene permisos para ver esta informacion.
        </p>
      </section>
    </main>
  );
}

function MissingProfilePage({ onLogout }: { onLogout: () => Promise<void> }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-next-bg px-4">
      <section className="w-full max-w-lg rounded-lg border border-orange-100 bg-white p-6 text-center shadow-soft">
        <p className="text-sm font-black uppercase text-next-orange">Perfil pendiente</p>
        <h1 className="mt-2 text-2xl font-black text-next-text">Cuenta sin rol asignado</h1>
        <p className="mt-3 text-sm font-semibold leading-6 text-next-muted">
          Tu cuenta existe, pero todavia no tiene un perfil y rol asignados. Contacta al administrador.
        </p>
        <button
          className="mt-5 h-11 rounded-md bg-next-blue px-5 text-sm font-black text-white transition hover:bg-next-navy"
          type="button"
          onClick={() => void onLogout()}
        >
          Cerrar sesion
        </button>
      </section>
    </main>
  );
}
