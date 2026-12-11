// firebase emulators:exec --config firebase.users-test.json --project demo-next-control-users --only auth,firestore,functions "node --test scripts/users.emulator.test.mjs"
import assert from "node:assert/strict";
import test from "node:test";
import { deleteApp as deleteAdminApp, initializeApp as initializeAdminApp } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { getFirestore as getAdminFirestore } from "firebase-admin/firestore";
import { deleteApp, initializeApp } from "firebase/app";
import { confirmPasswordReset, connectAuthEmulator, getAuth, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { connectFirestoreEmulator, deleteDoc, doc, getFirestore, updateDoc } from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";

const projectId = "demo-next-control-users";
const expected = { FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099", FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080" };
for (const [key, value] of Object.entries(expected)) {
  if (process.env[key] !== value) throw new Error("Run only against the local Auth and Firestore emulators.");
}

test("admin can invite, edit, suspend, reset and delete without losing the ability to reuse the email", async () => {
  const server = initializeAdminApp({ projectId });
  const accounts = getAdminAuth(server);
  const db = getAdminFirestore(server);
  const apps = [];
  function client(name) {
    const app = initializeApp({ projectId, apiKey: "demo-key" }, name);
    apps.push(app);
    const auth = getAuth(app);
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    const functions = getFunctions(app);
    connectFunctionsEmulator(functions, "127.0.0.1", 5001);
    const firestore = getFirestore(app);
    connectFirestoreEmulator(firestore, "127.0.0.1", 8080);
    return { auth, firestore, call: async (name, data) => (await httpsCallable(functions, name)(data)).data };
  }
  const manager = client("manager");
  const employee = client("employee");
  const adminEmail = "admin@example.test";
  const employeeEmail = "empleado@example.test";
  const data = { nombre: "Prueba", email: employeeEmail, role: "taller", active: true };
  const adminPassword = "admin-local-test";
  const userPassword = "first-own-test-password";
  async function choosePassword(email, password) {
    await sendPasswordResetEmail(manager.auth, email);
    const response = await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${projectId}/oobCodes`);
    const { oobCodes } = await response.json();
    const code = oobCodes.filter(item => item.email === email && item.requestType === "PASSWORD_RESET").at(-1)?.oobCode;
    assert.ok(code, "the link must be sent through the Auth emulator");
    await confirmPasswordReset(employee.auth, code, password);
  }
  try {
    const owner = await accounts.createUser({ email: adminEmail, password: adminPassword });
    await db.doc(`users/${owner.uid}`).set({ uid: owner.uid, nombre: "Admin", email: adminEmail, active: true, role: "admin" });
    await signInWithEmailAndPassword(manager.auth, adminEmail, adminPassword);
    const invited = await manager.call("createSystemUser", { ...data, password: "12345678" });
    assert.equal(invited.email, employeeEmail);
    await assert.rejects(signInWithEmailAndPassword(employee.auth, employeeEmail, "12345678"));
    const { email } = await manager.call("sendUserPasswordReset", { uid: invited.uid });
    await choosePassword(email, userPassword);
    await signInWithEmailAndPassword(employee.auth, email, userPassword);
    await assert.rejects(employee.call("deleteSystemUser", { uid: owner.uid, confirmation: adminEmail }), { code: "functions/permission-denied" });
    await assert.rejects(manager.call("deleteSystemUser", { uid: owner.uid, confirmation: adminEmail }), { code: "functions/failed-precondition" });
    await assert.rejects(deleteDoc(doc(manager.firestore, "users", invited.uid)), { code: "permission-denied" });
    await updateDoc(doc(manager.firestore, "users", invited.uid), { assignedWorkIds: ["test-work"] });

    await signOut(employee.auth);
    await manager.call("disableSystemUser", { uid: invited.uid });
    assert.equal((await accounts.getUser(invited.uid)).disabled, true);
    assert.equal((await db.doc(`users/${invited.uid}`).get()).data().active, false);
    await assert.rejects(signInWithEmailAndPassword(employee.auth, email, userPassword));
    await manager.call("enableSystemUser", { uid: invited.uid });

    const newEmail = "nuevo@example.test";
    const edited = await manager.call("updateSystemUser", { uid: invited.uid, data: { email: newEmail, nombre: "Editado" } });
    assert.equal(edited.needsSetupEmail, true);
    assert.equal((await accounts.getUser(invited.uid)).email, newEmail);
    assert.equal((await db.doc(`users/${invited.uid}`).get()).data().email, newEmail);
    await assert.rejects(signInWithEmailAndPassword(employee.auth, newEmail, userPassword));
    await choosePassword(newEmail, "second-own-test-password");
    await signInWithEmailAndPassword(employee.auth, newEmail, "second-own-test-password");
    await signOut(employee.auth);

    await assert.rejects(manager.call("deleteSystemUser", { uid: invited.uid, confirmation: employeeEmail }), { code: "functions/failed-precondition" });
    await manager.call("deleteSystemUser", { uid: invited.uid, confirmation: newEmail.toUpperCase() });
    assert.equal((await db.doc(`users/${invited.uid}`).get()).exists, false);
    await assert.rejects(accounts.getUser(invited.uid), { code: "auth/user-not-found" });
    const recreated = await manager.call("createSystemUser", { ...data, email: newEmail });
    assert.notEqual(recreated.uid, invited.uid);

    await accounts.deleteUser(recreated.uid);
    await manager.call("deleteSystemUser", { uid: recreated.uid, confirmation: newEmail });
    assert.equal((await db.doc(`users/${recreated.uid}`).get()).exists, false);
  } finally {
    await Promise.all(apps.map(deleteApp));
    await deleteAdminApp(server);
  }
});
