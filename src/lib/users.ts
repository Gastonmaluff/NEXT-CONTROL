import { sendPasswordReset } from "./auth";
import { httpsCallable } from "firebase/functions";
import { arrayUnion, collection, doc, getDocs, runTransaction, updateDoc } from "firebase/firestore";
import type { Obra, SystemUser, UserRole } from "../types";
import { sanitizeForFirestore } from "../utils/firestore";
import { firebaseAuth, firebaseFunctions, firestoreDb, isFirebaseConfigured } from "./firebase";
import { generateId, getStoredData, isDemoSession, saveStoredData } from "./storage";

export type CreateSystemUserInput = {
  nombre: string;
  email: string;
  role: UserRole;
  phone?: string;
  active: boolean;
  assignedWorkIds: string[];
  assignedTeamIds?: string[];
  teamName?: string;
  teamType?: SystemUser["teamType"];
  membersDescription?: string;
  cargo?: string;
  modules?: SystemUser["modules"];
  permissions?: SystemUser["permissions"];
};

export type UpdateSystemUserInput = Partial<Pick<SystemUser, "nombre" | "email" | "role" | "phone" | "active" | "assignedWorkIds" | "assignedTeamIds" | "teamName" | "teamType" | "membersDescription" | "cargo" | "modules" | "permissions" | "operationalPath">>;

function shouldUseFirebaseUsers() {
  return isFirebaseConfigured() && Boolean(firebaseFunctions) && Boolean(firestoreDb) && !isDemoSession();
}

export async function getSystemUsers(): Promise<SystemUser[]> {
  if (!isFirebaseConfigured() || !firestoreDb || isDemoSession()) {
    return getStoredData().users;
  }

  const snapshot = await getDocs(collection(firestoreDb, "users"));
  return snapshot.docs.map((item) => ({ uid: item.id, ...item.data() }) as SystemUser);
}

export async function createSystemUser(data: CreateSystemUserInput): Promise<SystemUser> {
  if (shouldUseFirebaseUsers() && firebaseFunctions) {
    const callable = httpsCallable<CreateSystemUserInput, SystemUser>(firebaseFunctions, "createSystemUser");
    const result = await callable(data);
    return result.data;
  }

  const stored = getStoredData();
  const email = data.email.trim().toLowerCase();
  if (stored.users.some(user => user.email.trim().toLowerCase() === email)) {
    throw new Error("Ese correo ya tiene una cuenta.");
  }
  const now = new Date().toISOString();
  const user: SystemUser = {
    uid: generateId("demo-user"),
    nombre: data.nombre,
    email,
    role: data.role,
    active: data.active,
    phone: data.phone,
    assignedWorkIds: data.assignedWorkIds,
    assignedTeamIds: data.assignedTeamIds ?? [],
    teamName: data.teamName,
    teamType: data.teamType,
    membersDescription: data.membersDescription,
    cargo: data.cargo,
    modules: data.modules,
    permissions: data.permissions,
    operationalPath: roleToOperationalPath(data.role),
    createdAt: now,
    createdBy: "demo-admin",
    updatedAt: now
  };
  stored.users.unshift(user);
  saveStoredData(stored);
  return user;
}

function roleToOperationalPath(role: UserRole) {
  if (role === "fiscalizador" || role === "supervisor") return "/fiscalizador";
  if (role === "campo" || role === "equipo_campo" || role === "instalador") return "/campo";
  if (role === "taller" || role === "produccion") return "/taller";
  return "/control";
}

export async function updateSystemUser(uid: string, data: UpdateSystemUserInput): Promise<SystemUser & { needsSetupEmail?: boolean }> {
  const normalizedData = data.role && !data.operationalPath
    ? { ...data, operationalPath: roleToOperationalPath(data.role) }
    : data;
  if (shouldUseFirebaseUsers() && firebaseFunctions) {
    const callable = httpsCallable<{ uid: string; data: UpdateSystemUserInput }, SystemUser & { needsSetupEmail: boolean }>(firebaseFunctions, "updateSystemUser");
    const result = await callable({ uid, data: normalizedData });
    return result.data;
  }

  const stored = getStoredData();
  const index = stored.users.findIndex((user) => user.uid === uid);
  if (index === -1) throw new Error("No se encontro el usuario.");
  const email = normalizedData.email?.trim().toLowerCase();
  if (email && stored.users.some(user => user.uid !== uid && user.email.trim().toLowerCase() === email)) {
    throw new Error("Ese correo ya tiene una cuenta.");
  }
  stored.users[index] = { ...stored.users[index], ...normalizedData, ...(email ? { email } : {}), updatedAt: new Date().toISOString() };
  saveStoredData(stored);
  return stored.users[index];
}

export async function disableSystemUser(uid: string): Promise<SystemUser> {
  if (shouldUseFirebaseUsers() && firebaseFunctions) {
    const callable = httpsCallable<{ uid: string }, SystemUser>(firebaseFunctions, "disableSystemUser");
    const result = await callable({ uid });
    return result.data;
  }
  return updateSystemUser(uid, { active: false });
}

export async function enableSystemUser(uid: string): Promise<SystemUser> {
  if (shouldUseFirebaseUsers() && firebaseFunctions) {
    const callable = httpsCallable<{ uid: string }, SystemUser>(firebaseFunctions, "enableSystemUser");
    const result = await callable({ uid });
    return result.data;
  }
  return updateSystemUser(uid, { active: true });
}

export async function setSystemUserRole(uid: string, role: UserRole): Promise<SystemUser> {
  if (shouldUseFirebaseUsers() && firebaseFunctions) {
    const callable = httpsCallable<{ uid: string; role: UserRole }, SystemUser>(firebaseFunctions, "setSystemUserRole");
    const result = await callable({ uid, role });
    return result.data;
  }
  return updateSystemUser(uid, { role });
}

export async function assignWorksToUser(uid: string, assignedWorkIds: string[]): Promise<SystemUser> {
  if (shouldUseFirebaseUsers() && firebaseFunctions) {
    const callable = httpsCallable<{ uid: string; assignedWorkIds: string[] }, SystemUser>(firebaseFunctions, "assignWorksToUser");
    const result = await callable({ uid, assignedWorkIds });
    return result.data;
  }
  return updateSystemUser(uid, { assignedWorkIds });
}

export async function sendUserPasswordReset(uid: string): Promise<void> {
  if (!shouldUseFirebaseUsers() || !firebaseFunctions) {
    throw new Error("El envío de correos está disponible con una sesión de Firebase.");
  }
  const resolveEmail = httpsCallable<{ uid: string }, { email: string }>(firebaseFunctions, "sendUserPasswordReset");
  const { data } = await resolveEmail({ uid });
  await sendPasswordReset(data.email);
}

export async function deleteSystemUser(uid: string, confirmation: string): Promise<void> {
  if (shouldUseFirebaseUsers() && firebaseFunctions) {
    const remove = httpsCallable<{ uid: string; confirmation: string }, { ok: true }>(firebaseFunctions, "deleteSystemUser");
    await remove({ uid, confirmation });
    return;
  }

  const stored = getStoredData();
  const target = stored.users.find(user => user.uid === uid);
  if (uid === "demo-admin") throw new Error("No podés eliminar tu propia cuenta.");
  if (!target) return;
  if (confirmation.trim().toLowerCase() !== target.email.trim().toLowerCase()) {
    throw new Error("El correo de confirmación no coincide.");
  }
  stored.users = stored.users.filter(user => user.uid !== uid);
  saveStoredData(stored);
}

export async function linkExistingFirebaseUser(data: Omit<SystemUser, "createdAt" | "createdBy">): Promise<SystemUser> {
  if (shouldUseFirebaseUsers() && firebaseFunctions) {
    const callable = httpsCallable<Omit<SystemUser, "createdAt" | "createdBy">, SystemUser>(firebaseFunctions, "linkExistingFirebaseUser");
    const result = await callable(data);
    return result.data;
  }

  const stored = getStoredData();
  const user: SystemUser = {
    ...data,
    createdAt: new Date().toISOString(),
    createdBy: "demo-admin"
  };
  stored.users.unshift(user);
  saveStoredData(stored);
  return user;
}

export async function setUserLastLogin(uid: string): Promise<void> {
  if (!isFirebaseConfigured() || !firestoreDb || isDemoSession()) return;
  await updateDoc(doc(firestoreDb, "users", uid), sanitizeForFirestore({
    lastLoginAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }));
}

export function countAssignedWorks(user: SystemUser, works: Pick<Obra, "id">[]) {
  if (!user.assignedWorkIds?.length) return "Todas";
  return `${works.filter((obra) => user.assignedWorkIds.includes(obra.id)).length}`;
}

// Grant this installer a personal team identity and the selected work without replacing existing assignments.
export async function grantInstallerWork(uid: string, workId: string): Promise<void> {
  if (!uid || !workId) throw new Error("Seleccioná un instalador y una obra.");
  const teamId = `instalador:${uid}`;
  const allowed = (user: SystemUser | undefined) => Boolean(user?.active && ["instalador", "equipo_campo", "campo"].includes(user.role));
  if (!isFirebaseConfigured() || !firestoreDb || isDemoSession()) {
    const stored = getStoredData();
    const user = stored.users.find(item => item.uid === uid);
    if (!allowed(user) || !user) throw new Error("El instalador no está activo o no tiene un rol de campo.");
    user.assignedWorkIds = [...new Set([...(user.assignedWorkIds ?? []), workId])];
    user.assignedTeamIds = [...new Set([...(user.assignedTeamIds ?? []), teamId])];
    user.updatedAt = new Date().toISOString();
    saveStoredData(stored); return;
  }
  const database = firestoreDb;
  if (!firebaseAuth?.currentUser) throw new Error("Iniciá sesión como administrador.");
  const reference = doc(database, "users", uid);
  await runTransaction(database, async tx => {
    const snapshot = await tx.get(reference);
    if (!snapshot.exists() || !allowed(snapshot.data() as SystemUser)) throw new Error("El instalador no está activo o no tiene un rol de campo.");
    tx.update(reference, { assignedWorkIds: arrayUnion(workId), assignedTeamIds: arrayUnion(teamId), updatedAt: new Date().toISOString() });
  });
}
