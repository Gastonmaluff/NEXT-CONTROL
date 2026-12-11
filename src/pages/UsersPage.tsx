import InstallationDialog from "../components/installations/InstallationDialog";
import { installationWorks, type InstallationWork } from "../utils/installationWorks";
import { loadInstallationUnits } from "../lib/installationRepository";
import { KeyRound, Link2, Save, UserPlus } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import DataCard from "../components/ui/DataCard";
import StatusBadge from "../components/ui/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { getObras, getProductionOrders } from "../lib/firestore";
import { canManageUsers, getOperationalUrlForUser } from "../lib/roles";
import {
  countAssignedWorks,
  createSystemUser,
  deleteSystemUser,
  disableSystemUser,
  enableSystemUser,
  getSystemUsers,
  linkExistingFirebaseUser,
  sendUserPasswordReset,
  updateSystemUser
} from "../lib/users";
import type { SystemUser, UserRole } from "../types";
import { formatDateTime } from "../utils/formatters";

const roles: UserRole[] = [
  "admin",
  "gerencia",
  "administracion",
  "supervisor",
  "fiscalizador",
  "encargado",
  "equipo_campo",
  "campo",
  "produccion",
  "taller",
  "instalador",
  "solo_lectura"
];

const roleLabels: Record<UserRole, string> = {
  admin: "Administrador",
  gerencia: "Gerencia",
  administracion: "Administración",
  supervisor: "Supervisor",
  fiscalizador: "Fiscalizador",
  encargado: "Encargado",
  equipo_campo: "Equipo de campo",
  campo: "Campo",
  produccion: "Producción",
  taller: "Taller / operario",
  instalador: "Instalador",
  solo_lectura: "Solo lectura"
};

const roleDescriptions: Partial<Record<UserRole, string>> = {
  admin: "Acceso total, creación de usuarios y administración de órdenes.",
  gerencia: "Visualiza y administra la operación, sin crear cuentas de usuario.",
  produccion: "Recibe órdenes asignadas y registra el avance de fabricación.",
  taller: "Vista simple de taller para avanzar las órdenes que se le asignen."
};

const emptyForm = {
  uid: "",
  nombre: "",
  email: "",
  role: "supervisor" as UserRole,
  phone: "",
  active: true,
  assignedWorkIds: [] as string[],
  assignedTeamIds: [] as string[],
  teamName: "",
  teamType: "equipo_campo" as SystemUser["teamType"],
  membersDescription: ""
};

export default function UsersPage() {
  const { profile, isDemo } = useAuth();
  const [users, setUsers] = useState<SystemUser[]>([]);
  const [works, setWorks] = useState<InstallationWork[]>([]);
  const [mode, setMode] = useState<"create" | "link">("create");
  const [form, setForm] = useState(emptyForm);
  const [selectedUser, setSelectedUser] = useState<SystemUser | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyUid, setBusyUid] = useState("");
  const [query, setQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<SystemUser | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const matches = users.filter(user =>
    `${user.nombre} ${user.email}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  );
  const editingSelf = Boolean(selectedUser && selectedUser.uid === profile?.uid);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    setError("");
    try {
      setUsers(await getSystemUsers());
      const [loadedWorks, orders, units] = await Promise.all([ getObras(), getProductionOrders(), profile ? loadInstallationUnits(profile) : Promise.resolve([])]);
      setWorks(installationWorks(loadedWorks, orders, units));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los usuarios.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManageUsers(profile)) {
      setError("No tenes permisos para administrar usuarios.");
      return;
    }

    if (saving || busyUid) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      if (selectedUser) {
        const updated = await updateSystemUser(selectedUser.uid, {
          nombre: form.nombre,
          email: form.email,
          role: form.role,
          phone: form.phone.trim(),
          active: form.active,
          assignedWorkIds: form.assignedWorkIds,
          assignedTeamIds: form.assignedTeamIds,
          teamName: form.role === "equipo_campo" ? form.teamName || form.nombre : undefined,
          teamType: form.role === "equipo_campo" ? form.teamType : undefined,
          membersDescription: form.role === "equipo_campo" ? form.membersDescription || undefined : undefined
        });
        await reportSaved(updated, "Usuario actualizado.", updated.needsSetupEmail === true);
      } else if (mode === "link") {
        await linkExistingFirebaseUser({
          uid: form.uid,
          nombre: form.nombre,
          email: form.email,
          role: form.role,
          active: form.active,
          phone: form.phone.trim(),
          assignedWorkIds: form.assignedWorkIds,
          assignedTeamIds: form.assignedTeamIds,
          teamName: form.role === "equipo_campo" ? form.teamName || form.nombre : undefined,
          teamType: form.role === "equipo_campo" ? form.teamType : undefined,
          membersDescription: form.role === "equipo_campo" ? form.membersDescription || undefined : undefined,
          updatedAt: new Date().toISOString()
        });
        setMessage("Usuario existente vinculado.");
      } else {
        const created = await createSystemUser({
          nombre: form.nombre,
          email: form.email,
          role: form.role,
          phone: form.phone.trim(),
          active: form.active,
          assignedWorkIds: form.assignedWorkIds,
          assignedTeamIds: form.assignedTeamIds,
          teamName: form.role === "equipo_campo" ? form.teamName || form.nombre : undefined,
          teamType: form.role === "equipo_campo" ? form.teamType : undefined,
          membersDescription: form.role === "equipo_campo" ? form.membersDescription || undefined : undefined
        });
        await reportSaved(created, "Usuario creado.", created.active);
      }
      setForm(emptyForm);
      setSelectedUser(null);
      setUsers(await getSystemUsers());
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar el usuario.");
    } finally {
      setSaving(false);
    }
  }

  function editUser(user: SystemUser, bringIntoView = true) {
    if (bringIntoView) document.getElementById("user-form")?.scrollIntoView({ block: "start", behavior: "smooth" });
    setSelectedUser(user);
    setMode("create");
    setForm({
      uid: user.uid,
      nombre: user.nombre,
      email: user.email,
      role: user.role,
      phone: user.phone ?? "",
      active: user.active,
      assignedWorkIds: user.assignedWorkIds ?? [],
      assignedTeamIds: user.assignedTeamIds ?? [],
      teamName: user.teamName ?? "",
      teamType: user.teamType ?? "equipo_campo",
      membersDescription: user.membersDescription ?? ""
    });
  }

  async function reportSaved(user: SystemUser, text: string, sendSetup: boolean) {
    setMessage(text);
    if (!sendSetup || isDemo) return;
    try {
      await sendUserPasswordReset(user.uid);
      setMessage(`${text} Enviamos a ${user.email} el enlace para elegir su contraseña.`);
    } catch {
      setError("La cuenta se guardó, pero el correo no se pudo enviar. Reintentá desde Enviar enlace de contraseña.");
    }
  }

  async function runUserAction(user: SystemUser, action: () => Promise<void>) {
    if (busyUid || saving) return;
    setBusyUid(user.uid);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "No se pudo completar la acción.");
    } finally {
      setBusyUid("");
    }
  }

  async function toggleActive(user: SystemUser) {
    if (user.active && !window.confirm(`¿Desactivar a ${user.nombre}? Perderá acceso hasta que vuelvas a activar la cuenta.`)) return;
    await runUserAction(user, async () => {
      try {
        const changed = await (user.active ? disableSystemUser(user.uid) : enableSystemUser(user.uid));
        setUsers(current => current.map(item => item.uid === user.uid ? changed : item));
        if (selectedUser?.uid === user.uid) editUser(changed, false);
        setMessage(changed.active ? "Cuenta activada." : "Cuenta desactivada.");
      } catch (actionError) {
        await getSystemUsers().then(setUsers).catch(() => undefined);
        throw actionError;
      }
    });
  }

  async function resetPassword(user: SystemUser) {
    await runUserAction(user, async () => {
      await sendUserPasswordReset(user.uid);
      setMessage(`Enlace enviado a ${user.email} para elegir una contraseña nueva.`);
    });
  }

  async function confirmDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!deleteTarget || busyUid || saving) return;
    setBusyUid(deleteTarget.uid);
    setDeleteError("");
    setError("");
    setMessage("");
    try {
      await deleteSystemUser(deleteTarget.uid, confirmation);
      setUsers(current => current.filter(user => user.uid !== deleteTarget.uid));
      if (selectedUser?.uid === deleteTarget.uid) {
        setSelectedUser(null);
        setForm(emptyForm);
      }
      setMessage("Usuario eliminado. Su correo ya se puede volver a usar.");
      setDeleteTarget(null);
    } catch (deleteFailure) {
      setDeleteError(deleteFailure instanceof Error ? deleteFailure.message : "No se pudo eliminar la cuenta.");
      await getSystemUsers().then(setUsers).catch(() => undefined);
    } finally {
      setBusyUid("");
    }
  }

  async function copyOperationalLink(user: SystemUser) {
    const url = getOperationalUrlForUser(user);
    if (!url) {
      setError("El usuario no tiene un rol valido para generar link operativo.");
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage(`Link operativo copiado para ${user.nombre}.`);
    } catch (copyError) {
      console.error("No se pudo copiar link operativo.", copyError);
      setError("No se pudo copiar el link operativo.");
    }
  }

  if (loading) return <StateCard text="Cargando usuarios..." />;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-black uppercase text-next-blue">Administracion</p>
        <h1 className="mt-1 text-3xl font-black tracking-normal">USUARIOS</h1>
        <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-next-muted">
          Administrá las cuentas, sus permisos y su acceso a Next Control.
        </p>
      </div>

      {message ? <Notice tone="success" text={message} /> : null}
      {error ? <Notice tone="error" text={error} /> : null}

      <section className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <DataCard title={selectedUser ? "Editar usuario" : mode === "link" ? "Vincular usuario existente" : "Nuevo usuario"}>
          <div className="mb-4 flex flex-wrap gap-2">
            <button className={`h-9 rounded-md px-3 text-xs font-black ${mode === "create" ? "bg-next-blue text-white" : "border border-next-blue text-next-blue"}`} type="button" onClick={() => { setMode("create"); setSelectedUser(null); setForm(emptyForm); }}>
              <UserPlus className="mr-1 inline h-4 w-4" /> Crear
            </button>
            <button className={`h-9 rounded-md px-3 text-xs font-black ${mode === "link" ? "bg-next-blue text-white" : "border border-next-blue text-next-blue"}`} type="button" onClick={() => { setMode("link"); setSelectedUser(null); setForm(emptyForm); }}>
              <Link2 className="mr-1 inline h-4 w-4" /> Vincular UID
            </button>
          </div>

          <form id="user-form" className="grid scroll-mt-24 gap-3 sm:grid-cols-2" onSubmit={handleSubmit}>
            {(mode === "link" || selectedUser) ? (
              <input className="field sm:col-span-2" required={mode === "link"} placeholder="UID existente" value={form.uid} disabled={Boolean(selectedUser)} onChange={(event) => setForm({ ...form, uid: event.target.value })} />
            ) : null}
            <input className="field" required placeholder="Nombre completo" value={form.nombre} onChange={(event) => setForm({ ...form, nombre: event.target.value })} />
            <input className="field" required placeholder="Correo" type="email" value={form.email} disabled={editingSelf} onChange={(event) => setForm({ ...form, email: event.target.value })} />
            {!selectedUser && mode === "create" && <p className="text-sm text-next-muted sm:col-span-2">{isDemo ? "En modo demo las cuentas se guardan solo en este navegador." : "La persona recibirá un enlace por correo para elegir su contraseña cuando la cuenta esté activa."}</p>}
            <label>
              <span className="text-xs font-black uppercase text-next-muted">Rol y permisos</span>
              <select className="field mt-1" disabled={editingSelf} value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as UserRole })}>
                {roles.map((role) => <option key={role} value={role}>{roleLabels[role]}</option>)}
              </select>
              <span className="mt-1 block text-xs font-semibold leading-5 text-next-muted">{roleDescriptions[form.role] ?? "Acceso limitado según las tareas de este rol."}</span>
            </label>
            <input className="field" placeholder="Telefono opcional" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
            {form.role === "equipo_campo" ? (
              <>
                <input className="field" placeholder="Nombre del equipo o cuadrilla" value={form.teamName} onChange={(event) => setForm({ ...form, teamName: event.target.value })} />
                <select className="field" value={form.teamType} onChange={(event) => setForm({ ...form, teamType: event.target.value as SystemUser["teamType"] })}>
                  <option value="equipo_campo">Equipo de campo</option>
                  <option value="cuadrilla">Cuadrilla</option>
                </select>
                <textarea className="field min-h-20 sm:col-span-2" placeholder="Descripcion de integrantes o uso compartido" value={form.membersDescription} onChange={(event) => setForm({ ...form, membersDescription: event.target.value })} />
              </>
            ) : null}
            {form.role === "taller" || form.role === "produccion" ? (
              <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 sm:col-span-2">
                <p className="text-xs font-black uppercase text-next-blue">Acceso Producción / Taller</p>
                <ul className="mt-2 grid gap-1 text-sm font-semibold text-next-text sm:grid-cols-3">
                  <li>✓ Recibe solo órdenes asignadas</li>
                  <li>✓ Registra avances con botones</li>
                  <li>✓ No accede a finanzas ni usuarios</li>
                </ul>
                <p className="mt-2 text-xs font-semibold text-next-muted">Al iniciar sesión será dirigido automáticamente a su vista de taller.</p>
              </div>
            ) : null}
            <label className="flex h-11 items-center gap-2 rounded-md border border-slate-200 px-3 text-sm font-bold text-next-muted">
              <input disabled={editingSelf} checked={form.active} className="accent-next-blue" type="checkbox" onChange={(event) => setForm({ ...form, active: event.target.checked })} />
              Usuario activo
            </label>
            <label className="sm:col-span-2">
              <span className="text-xs font-black uppercase text-next-muted">Obras asignadas</span>
              <select
                className="field mt-1 min-h-32"
                multiple
                value={form.assignedWorkIds}
                onChange={(event) => setForm({
                  ...form,
                  assignedWorkIds: Array.from(event.target.selectedOptions).map((option) => option.value)
                })}
              >
                {works.map((work) => <option key={work.id} value={work.id}>{work.nombre}{work.production ? " · Producción" : ""}</option>)}
              </select>
            </label>
            <button className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-next-blue px-4 text-sm font-black text-white disabled:opacity-60 sm:col-span-2" type="submit" disabled={saving || Boolean(busyUid)}>
              <Save className="h-4 w-4" />
              {saving ? "Guardando…" : selectedUser ? "Guardar cambios" : mode === "link" ? "Vincular usuario" : "Crear usuario"}
            </button>
          </form>
        </DataCard>

        <DataCard title="Usuarios del sistema">
          <input className="field mb-4" type="search" aria-label="Buscar usuarios" placeholder="Buscar por nombre o correo" value={query} onChange={event => setQuery(event.target.value)} />
          <div className="space-y-3">
            {matches.length ? matches.map((user) => (
              <article key={user.uid} className="rounded-lg border border-slate-100 p-3">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-black text-next-text">{user.nombre}</h2>
                      <StatusBadge label={user.deletionPending ? "Eliminación pendiente" : user.active ? "Activo" : "Inactivo"} status={user.active ? "success" : "critical"} />
                      <StatusBadge label={roleLabels[user.role]} status="info" />
                    </div>
                    <p className="mt-1 text-sm font-semibold text-next-muted">{user.email}</p>
                    <p className="mt-2 rounded-md bg-next-bg px-3 py-2 text-xs font-semibold text-next-muted">
                      Link operativo: {getOperationalUrlForUser(user) ?? "Perfil pendiente"}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-next-muted">
                      {user.role === "taller" || user.role === "produccion" ? "Órdenes: por asignación directa" : `Obras asignadas: ${countAssignedWorks(user, works)}`} · Último acceso: {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "Sin dato"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!user.deletionPending && <>
                      <button className="h-9 rounded-md border border-next-blue px-3 text-xs font-black text-next-blue disabled:opacity-50" type="button" disabled={saving || Boolean(busyUid)} onClick={() => editUser(user)}>Editar</button>
                      <button className="h-9 rounded-md border border-next-blue px-3 text-xs font-black text-next-blue" type="button" onClick={() => void copyOperationalLink(user)}>Copiar link</button>
                      <a className="inline-flex h-9 items-center rounded-md bg-next-blue px-3 text-xs font-black text-white" href={getOperationalUrlForUser(user) ?? "#"} target="_blank" rel="noreferrer">Abrir vista</a>
                      {user.uid !== profile?.uid && <button className="h-9 rounded-md border border-slate-200 px-3 text-xs font-black text-next-muted disabled:opacity-50" type="button" disabled={saving || Boolean(busyUid)} onClick={() => void toggleActive(user)}>{user.active ? "Desactivar" : "Activar"}</button>}
                      {user.active && !isDemo && <button className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-200 px-3 text-xs font-black text-next-muted disabled:opacity-50" type="button" disabled={saving || Boolean(busyUid)} onClick={() => void resetPassword(user)}>
                        <KeyRound className="h-4 w-4" aria-hidden="true" /> Enviar enlace de contraseña
                      </button>}
                    </>}
                    {user.uid !== profile?.uid && <button className="h-9 rounded-md border border-red-200 px-3 text-xs font-black text-next-red disabled:opacity-50" type="button" disabled={saving || Boolean(busyUid)} onClick={() => { setDeleteError(""); setConfirmation(""); setDeleteTarget(user); }}>
                      {user.deletionPending ? "Completar eliminación" : "Eliminar"}
                    </button>}
                  </div>
                </div>
              </article>
            )) : <EmptyState text={query ? "No hay resultados para esa búsqueda." : "Todavía no hay usuarios."} />}
          </div>
        </DataCard>
      </section>

      {deleteTarget && <InstallationDialog
        title="Eliminar usuario"
        description={`Se eliminará el acceso de ${deleteTarget.nombre}. Su correo quedará disponible para crear otra cuenta.`}
        size="md"
        busy={Boolean(busyUid)}
        error={deleteError}
        onClose={() => setDeleteTarget(null)}
        footer={<>
          <button type="button" className="h-11 rounded-md border px-4 text-sm font-bold" disabled={Boolean(busyUid)} onClick={() => setDeleteTarget(null)}>Cancelar</button>
          <button type="submit" form="delete-user-form" className="h-11 rounded-md bg-next-red px-4 text-sm font-bold text-white disabled:opacity-50" disabled={Boolean(busyUid) || confirmation.trim().toLowerCase() !== deleteTarget.email.trim().toLowerCase()}>
            {busyUid ? "Eliminando…" : "Eliminar usuario"}
          </button>
        </>}
      >
        <form id="delete-user-form" onSubmit={confirmDelete} className="space-y-3">
          {deleteError && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-next-red">{deleteError}</p>}
          <label className="block text-sm font-semibold">Escribí <strong className="break-all">{deleteTarget.email}</strong> para confirmar.
            <input className="field mt-2" type="email" autoComplete="off" required value={confirmation} onChange={event => setConfirmation(event.target.value)} disabled={Boolean(busyUid)} />
          </label>
        </form>
      </InstallationDialog>}
    </div>
  );
}

function Notice({ tone, text }: { tone: "success" | "error"; text: string }) {
  const classes = tone === "success"
    ? "border-green-100 bg-green-50 text-next-green"
    : "border-red-100 bg-red-50 text-next-red";
  return <div className={`rounded-lg border px-4 py-3 text-sm font-semibold ${classes}`}>{text}</div>;
}

function StateCard({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-5 py-4 text-sm font-bold text-next-muted shadow-soft">
      {text}
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-200 bg-next-bg px-4 py-8 text-center text-sm font-semibold text-next-muted">
      {text}
    </div>
  );
}
