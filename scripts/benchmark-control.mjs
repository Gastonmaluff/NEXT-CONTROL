import fs from "node:fs/promises";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../", import.meta.url));
const ref = process.argv[2] ?? "01af0a36b0b88a19d16400d92655e68bcfa469c9";
const { Window } = process.env.CONTROL_BENCH_DOM
  ? await import(pathToFileURL(process.env.CONTROL_BENCH_DOM))
  : await import("happy-dom");
const route = root + "src/pages/DashboardPage.tsx";
const baseline = execFileSync("git", ["show",ref+":src/pages/DashboardPage.tsx"], {cwd:root,encoding:"utf8"});
const candidate = await fs.readFile(route,"utf8");
const shared = `
const date=() => new Intl.DateTimeFormat("en-CA",{timeZone:"America/Asuncion",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const addReq = (kind, ms, output) => {
  (window.calls[kind] ??= []).push(performance.now());
  return new Promise(resolve=>setTimeout(()=>resolve(output),ms));
};
const fixtureWorks = Array.from({length:14}, (_,i)=>({
  id:"demo-"+i, nombre:"Obra prueba "+i, cliente:"Cliente de prueba", estado: i===0?"Atrasada":"Produccion", fechaEntrega:date(),
  fechaInicio:date(), createdAt:date(), montoAprobado: 20000000+i, saldoPendienteCobro:5000000,
  etapasProduccion:[{estado:"Pendiente"}], rubrosAvance:[], presupuestoAprobado:20000000+i
}));
const legacy = id => ({id:"r-"+id, obraId:id, fecha:date(), monto:100000});
const movement=id=>({id:"m-"+id, obraId:id, fecha:date(), tipo:"compra", monto:200000, metodoPago:"Efectivo"});
`;
const mocks = {
  auth: `export function useAuth(){return {profile:{uid:"demo", role:"admin", active:true, permissions:{canViewFinancials:true}}}}`,
  firestore: shared+`
    export function getObras(){return addReq("works",280,fixtureWorks)}
    export function getCuadrillas(){return addReq("crews",250,[{id:"c1",estado:"Ocupada",nombre:"Cuadrilla prueba",obraId:"demo-0"}])}
    export function getCobrosByObra(id){return addReq("profile",200,null).then(()=>addReq("receipts",290,[legacy(id)]))}
    export function getMovementsByWork(id){return addReq("movements",380,[movement(id)])}
    export function getControlCobros(ids){return addReq("profile",200,null).then(()=>addReq("receipts",290,ids.map(legacy)))}
    export function getControlMovements(ids){return addReq("movements",380,ids.map(movement))}
    export function getCheques(){return addReq("cheques",260,[])}
  `,
  installations: shared+`export function loadInstallationUnits(){return addReq("installs",340,[])}
  export function loadInstallationGoals(){return addReq("goals",200,{weekStartsOn:1})}`,
  cash: shared+`export function loadCashForecast(){return addReq("forecasts",250,[])}
  export function createCashForecast(){throw Error("read-only test");}
  export function retireCashForecast(){throw Error("read-only test");}`,
  unused: `export default function Dialog(){return null;}`,
};
async function bundle(page) {
  const result = await build({ bundle:true, write:false, minify:true, jsx:"automatic",
    stdin:{contents:`import React from "react";import {createRoot} from "react-dom/client";import {MemoryRouter} from "react-router-dom";import DashboardPage from "${route}";createRoot(document.getElementById("root")).render(<MemoryRouter initialEntries={["/control"]}><DashboardPage/></MemoryRouter>);`,resolveDir:root,loader:"tsx"},
    define:{"process.env.NODE_ENV":'"production"', "import.meta.env.BASE_URL":'"/NEXT-CONTROL/"'},
    plugins:[{name:"fixture",setup(b){
      b.onLoad({filter:/DashboardPage\.tsx$/}, ()=>({contents:page,loader:"tsx",resolveDir:root+"src/pages"}));
      b.onResolve({filter:/context\/AuthContext$/},()=>({path:"auth",namespace:"fixture"}));
      b.onResolve({filter:/lib\/firestore$/},()=>({path:"firestore",namespace:"fixture"}));
      b.onResolve({filter:/lib\/installationRepository$/},()=>({path:"installations",namespace:"fixture"}));
      b.onResolve({filter:/lib\/cashForecast$/},()=>({path:"cash",namespace:"fixture"}));
      b.onResolve({filter:/components\/(dashboard\/|work\/NewWorkWizard)/},()=>({path:"unused",namespace:"fixture"}));
      b.onLoad({filter:/.*/,namespace:"fixture"}, a=>({contents:mocks[a.path],loader:"js"}));
    }}]});
  return result.outputFiles[0].text;
}
const built = {before:await bundle(baseline),after:await bundle(candidate)};
async function time(label){
  const w=new Window({url:"https://control.test/NEXT-CONTROL/control", settings:{enableJavaScriptEvaluation:true, suppressInsecureJavaScriptEnvironmentWarning:true}});
  w.document.body.innerHTML='<main id="root"></main>';w.calls={};
  const t=performance.now();w.eval(built[label]);
  const found={}; const values={};
  const getCard=(label)=>[...w.document.querySelectorAll("section button,section article")].find(x=>x.querySelector("p")?.textContent===label)?.querySelectorAll("p")[1]?.textContent;
  while(performance.now()-t<4500){
    if(!found.shell&&w.document.querySelector("h1")?.textContent.trim()==="CONTROL") found.shell=performance.now()-t;
    const probes={sales:"Ventas del mes", installs:"m² instalados esta semana", finance:"Resultado parcial por obra"};
    for(const [field, card] of Object.entries(probes)){
      const v=getCard(card)||"";
      if(!found[field] && (field==="installs"?v.endsWith("m²"):/Gs/.test(v))) {found[field]=performance.now()-t;values[field]=v;}
    }
    if(!found.legacy&&w.document.body.textContent.includes("Algunos datos requieren revisión")) found.legacy=performance.now()-t;
    if(Object.keys(found).length===5 && performance.now()-t>=Math.max(...Object.values(found))+500) break;
    await new Promise(r=>setTimeout(r,8));
  }
  assert.equal(Object.keys(found).length,5, label+JSON.stringify(found));
  const counts=Object.fromEntries(Object.entries(w.calls).map(([k,v])=>[k,v.length]));
  await w.happyDOM.abort();w.close();
  return {found:Object.fromEntries(Object.entries(found).map(([k,v])=>[k,Math.round(v)])), values, counts};
}
const runs={before:[],after:[]};
for(let i=0;i<3;i++){
  for(const phase of i%2?["after","before"]:["before","after"]) runs[phase].push(await time(phase));
}
for(const row of [...runs.before,...runs.after])assert.deepEqual(row.values,runs.before[0].values);
function summary(rows){return Object.fromEntries(Object.keys(rows[0].found).map(k=>[k,rows.map(r=>r.found[k]).sort((a,b)=>a-b)[1]]));}
console.log(JSON.stringify({fixture:"14 synthetic works, active admin, fixed mocked repository delays, no Firebase calls",median:{before:summary(runs.before),after:summary(runs.after)},counts:{before:runs.before[0].counts,after:runs.after[0].counts},values:runs.after[0].values,runs},null,2));
