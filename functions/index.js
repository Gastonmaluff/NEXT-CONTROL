import { randomBytes, randomUUID } from "node:crypto";
import admin from "firebase-admin";
import { HttpsError, onCall } from "firebase-functions/v2/https";

admin.initializeApp();

const db = admin.firestore();
const auth = admin.auth();

const roles = new Set([
  "admin",
  "gerencia",
  "administracion",
  "supervisor",
  "fiscalizador",
  "encargado",
  "produccion",
  "taller",
  "instalador",
  "equipo_campo",
  "campo",
  "solo_lectura"
]);

async function requireAdmin(request) {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesion.");
  }

  const profile = await db.doc(`users/${request.auth.uid}`).get();
  if (!profile.exists || profile.data()?.active !== true || profile.data()?.role !== "admin") {
    throw new HttpsError("permission-denied", "Solo admin puede administrar usuarios.");
  }

  return profile.data();
}

function validateRole(role) {
  if (!roles.has(role)) {
    throw new HttpsError("invalid-argument", "Rol invalido.");
  }
}

function roleToOperationalPath(role) {
  if (role === "fiscalizador" || role === "supervisor") return "/fiscalizador";
  if (role === "campo" || role === "equipo_campo" || role === "instalador") return "/campo";
  if (role === "taller" || role === "produccion") return "/taller";
  return "/control";
}

function sanitizeArray(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string" && item.trim()) : [];
}

function sanitizeObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : undefined;
}

function cleanUserPayload(data) {
  validateRole(data.role);
  if (typeof data.nombre !== "string" || !data.nombre.trim() || typeof data.email !== "string") {
    throw new HttpsError("invalid-argument", "Nombre y correo son obligatorios.");
  }

  const email = String(data.email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new HttpsError("invalid-argument", "Correo invalido.");
  }

  const payload = {
    nombre: String(data.nombre).trim(),
    email,
    role: data.role,
    active: data.active !== false,
    phone: data.phone ? String(data.phone).trim() : "",
    assignedWorkIds: sanitizeArray(data.assignedWorkIds),
    assignedTeamIds: sanitizeArray(data.assignedTeamIds),
    operationalPath: data.operationalPath || roleToOperationalPath(data.role)
  };

  if (data.cargo) payload.cargo = String(data.cargo).trim();
  if (data.teamName) payload.teamName = String(data.teamName).trim();
  if (data.teamType) payload.teamType = String(data.teamType).trim();
  if (data.membersDescription) payload.membersDescription = String(data.membersDescription).trim();
  if (sanitizeObject(data.modules)) payload.modules = data.modules;
  if (sanitizeObject(data.permissions)) payload.permissions = data.permissions;

  return payload;
}

function passwordForSetup() {
  return "Aa1!" + randomBytes(32).toString("base64url");
}

function targetUid(data) {
  const uid = data?.uid;
  if (typeof uid !== "string" || !uid.trim() || uid.includes("/") || uid.length > 128) {
    throw new HttpsError("invalid-argument", "Usuario inválido.");
  }
  return uid;
}

const accountCallable = handler => onCall({ timeoutSeconds: 60 }, async request => {
  try {
    await requireAdmin(request);
    return await handler(request);
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    if (error?.code === "auth/email-already-exists") {
      throw new HttpsError("already-exists", "Ese correo ya tiene una cuenta en Firebase.");
    }
    if (error?.code === "auth/user-not-found") {
      throw new HttpsError("not-found", "La cuenta de acceso ya no existe. Podés eliminar su perfil del listado.");
    }
    if (error?.code === "auth/invalid-email") throw new HttpsError("invalid-argument", "Revisá el correo ingresado.");
    console.error("Error en administración de cuentas", { code: error?.code });
    throw new HttpsError("internal", "No se pudo completar el cambio. Actualizá el listado y volvé a intentar.");
  }
});

// Coordinate changes spanning Firebase Auth and Firestore. The lease outlives the function timeout.
async function withAccountMutation(request, uid, action) {
  const actorUid = request.auth.uid;
  const users = db.collection("users");
  const locks = db.collection("userAccountMutations");
  const target = users.doc(uid);
  const lock = locks.doc(uid);
  const token = randomUUID();
  const current = await db.runTransaction(async tx => {
    const [actorState, actorLock] = await tx.getAll(users.doc(actorUid), locks.doc(actorUid));
    const [targetState, targetLock] = actorUid === uid ? [actorState, actorLock] : await tx.getAll(target, lock);
    if (actorState.data()?.active !== true || actorState.data()?.role !== "admin") {
      throw new HttpsError("permission-denied", "Solo un administrador activo puede administrar usuarios.");
    }
    if (actorLock.data()?.until > Date.now() || targetLock.data()?.until > Date.now()) {
      throw new HttpsError("aborted", "Hay otro cambio en curso para esta cuenta. Volvé a intentar en un momento.");
    }
    tx.set(lock, { token, until: Date.now() + 120_000 });
    return targetState.data();
  });

  try {
    return await action(target, current);
  } finally {
    await db.runTransaction(async tx => {
      if ((await tx.get(lock)).data()?.token === token) tx.delete(lock);
    }).catch(error => console.error("No se pudo liberar la cuenta", { code: error?.code }));
  }
}

function requireEditableProfile(profile) {
  if (!profile) throw new HttpsError("not-found", "No se encontró el usuario.");
  if (profile.deletionPending) {
    throw new HttpsError("failed-precondition", "Esta cuenta tiene una eliminación pendiente.");
  }
}

async function writeUserProfile(ref, payload, actorUid, current) {
  const now = new Date().toISOString();
  const profile = {
    uid: ref.id,
    ...payload,
    createdAt: current?.createdAt ?? now,
    createdBy: current?.createdBy ?? actorUid,
    updatedAt: now
  };
  await ref.set(profile, { merge: true });
  return profile;
}

export const createSystemUser = accountCallable(async request => {
  const payload = cleanUserPayload(request.data ?? {});
  const user = await auth.createUser({
    email: payload.email,
    password: passwordForSetup(),
    displayName: payload.nombre,
    disabled: !payload.active
  });
  const ref = db.collection("users").doc(user.uid);
  try {
    await auth.setCustomUserClaims(user.uid, { role: payload.role });
    return await writeUserProfile(ref, payload, request.auth.uid);
  } catch (error) {
    const exists = await ref.get().then(snapshot => snapshot.exists).catch(() => null);
    if (exists === false) await auth.deleteUser(user.uid).catch(cleanupError => {
      console.error("No se pudo limpiar la cuenta recién creada", { code: cleanupError?.code });
    });
    throw error;
  }
});

async function editAccount(request, changes) {
  const uid = targetUid(request.data);
  return withAccountMutation(request, uid, async (ref, current) => {
    requireEditableProfile(current);
    const account = await auth.getUser(uid);
    const payload = cleanUserPayload({
      ...current,
      email: account.email ?? current.email,
      ...changes,
      operationalPath: changes.role ? roleToOperationalPath(changes.role) : current.operationalPath
    });
    const changedEmail = account.email?.toLowerCase() !== payload.email;
    if (uid === request.auth.uid && (!payload.active || payload.role !== "admin" || changedEmail)) {
      throw new HttpsError("failed-precondition", "Pedile a otro administrador que cambie tu correo, rol o estado.");
    }

    if (!payload.active) await ref.update({ active: false, updatedAt: new Date().toISOString() });
    await auth.updateUser(uid, {
      displayName: payload.nombre,
      disabled: !payload.active,
      ...(changedEmail ? { email: payload.email, emailVerified: false, password: passwordForSetup() } : {})
    });
    if (!payload.active || changedEmail) await auth.revokeRefreshTokens(uid);
    if (account.customClaims?.role !== payload.role) {
      await auth.setCustomUserClaims(uid, { ...account.customClaims, role: payload.role });
    }
    const profile = await writeUserProfile(ref, payload, request.auth.uid, current);
    return { ...profile, needsSetupEmail: changedEmail && payload.active };
  });
}

export const updateSystemUser = accountCallable(request => editAccount(request, request.data?.data ?? {}));
export const disableSystemUser = accountCallable(request => editAccount(request, { active: false }));
export const enableSystemUser = accountCallable(request => editAccount(request, { active: true }));
export const setSystemUserRole = accountCallable(request => editAccount(request, { role: request.data?.role }));
export const assignWorksToUser = accountCallable(request => editAccount(request, { assignedWorkIds: request.data?.assignedWorkIds }));

export const deleteSystemUser = accountCallable(async request => {
  const uid = targetUid(request.data);
  if (uid === request.auth.uid) throw new HttpsError("failed-precondition", "No podés eliminar tu propia cuenta.");
  return withAccountMutation(request, uid, async (ref, current) => {
    if (!current) return { ok: true };
    const confirmation = String(request.data?.confirmation ?? "").trim().toLowerCase();
    if (!confirmation || confirmation !== current.email?.trim().toLowerCase()) {
      throw new HttpsError("failed-precondition", "El correo de confirmación no coincide. Actualizá el listado.");
    }
    // Keep a retryable, inactive profile if either service fails.
    await ref.update({ active: false, deletionPending: true, updatedAt: new Date().toISOString() });
    try {
      await auth.updateUser(uid, { disabled: true });
      await auth.deleteUser(uid);
    } catch (error) {
      if (error?.code !== "auth/user-not-found") throw error;
    }
    await ref.delete();
    return { ok: true };
  });
});

export const sendUserPasswordReset = accountCallable(async request => {
  const uid = targetUid(request.data);
  const profile = (await db.collection("users").doc(uid).get()).data();
  requireEditableProfile(profile);
  const user = await auth.getUser(uid);
  if (!profile.active || user.disabled || !user.email) {
    throw new HttpsError("failed-precondition", "Activá la cuenta antes de enviar el correo.");
  }
  return { email: user.email };
});

export const linkExistingFirebaseUser = accountCallable(async request => {
  const uid = targetUid(request.data);
  const payload = cleanUserPayload(request.data ?? {});
  return withAccountMutation(request, uid, async (ref, current) => {
    if (current) throw new HttpsError("already-exists", "Este usuario ya está en el listado. Usá Editar.");
    const account = await auth.getUser(uid);
    if (account.email?.toLowerCase() !== payload.email) {
      throw new HttpsError("failed-precondition", "El correo no coincide con el usuario de Firebase.");
    }
    await auth.updateUser(uid, { displayName: payload.nombre, disabled: !payload.active });
    await auth.setCustomUserClaims(uid, { ...account.customClaims, role: payload.role });
    return writeUserProfile(ref, payload, request.auth.uid);
  });
});
