export type UserRole =
  | "admin"
  | "gerencia"
  | "supervisor"
  | "fiscalizador"
  | "encargado"
  | "administracion"
  | "produccion"
  | "instalador"
  | "equipo_campo"
  | "campo"
  | "taller"
  | "solo_lectura";

export type WorkStatus =
  | "Prospecto"
  | "Presupuesto enviado"
  | "Seguimiento"
  | "Aprobado"
  | "Produccion"
  | "Instalacion"
  | "Facturacion"
  | "Cobrado"
  | "Finalizada"
  | "Pausada"
  | "Atrasada";

export type PipelineStatus =
  | "Prospecto"
  | "Presupuesto enviado"
  | "Seguimiento"
  | "Aprobado"
  | "Perdido";

export type ProductionStageStatus = "Pendiente" | "En proceso" | "Completado";
export type ProductionItemStatus = "pendiente" | "en_proceso" | "parcial" | "completado";
export type ProductionOrderPriority = "urgente" | "alta" | "normal" | "baja";
export type ProductionOrderStatus = "recibida" | "en_produccion" | "parcial" | "terminada" | "bloqueada";
export type InstallationItemStatus = "pendiente" | "en_proceso" | "parcial" | "completado";
export type MaterialStatus = "Pendiente" | "Resuelto";
export type ProgressMaterialStatus = "Pendiente" | "Solicitado" | "Recibido" | "Resuelto";
export type ProgressCalculationMode = "cantidad" | "manual";
export type WorkBreakdownLoadMode = "simple" | "detalle";
export type WorkBreakdownUnit = "m2" | "unidad";
export type PaymentMethod = "Efectivo" | "Transferencia" | "Cheque" | "Otro";
export type FinancialPaymentMethod = PaymentMethod | "Credito";
export type InstallationTaskStatus = "Pendiente" | "Completada";
export type FinancialStatus =
  | "Saludable"
  | "Atencion"
  | "Margen bajo"
  | "Pendiente de cobro";

export type Cliente = {
  id: string;
  nombre: string;
  ruc?: string;
  telefono?: string;
  whatsapp?: string;
  email?: string;
  direccion?: string;
  ciudad?: string;
  contactoPrincipal?: string;
  observaciones?: string;
  createdAt: string;
  updatedAt?: string;
  createdBy?: string;
  updatedBy?: string;
};

export type SupplierCategory = "Vidrio" | "Aluminio" | "Accesorios" | "Transporte" | "Mano de obra" | "Otros";

export type Proveedor = {
  id: string;
  nombre: string;
  ruc?: string;
  telefono?: string;
  whatsapp?: string;
  email?: string;
  direccion?: string;
  categoriaPrincipal: SupplierCategory;
  contactoPrincipal?: string;
  observaciones?: string;
  createdAt: string;
  updatedAt?: string;
  createdBy?: string;
  updatedBy?: string;
};

export type SystemUser = {
  deletionPending?: boolean;
  uid: string;
  nombre: string;
  email: string;
  role: UserRole;
  active: boolean;
  phone?: string;
  assignedWorkIds: string[];
  assignedTeamIds?: string[];
  teamName?: string;
  teamType?: "cuadrilla" | "equipo_campo";
  membersDescription?: string;
  cargo?: string;
  operationalPath?: string;
  operationalUrl?: string;
  modules?: Partial<Record<SystemModuleName, ModuleAccess>>;
  permissions?: Partial<Record<SystemPermissionName, boolean>>;
  lastLoginAt?: string;
  createdAt: string;
  createdBy: string;
  updatedAt?: string;
};

export type ModuleAccess = {
  view?: boolean;
  create?: boolean;
  edit?: boolean;
  delete?: boolean;
};

export type SystemModuleName =
  | "control"
  | "avance_obras"
  | "finanzas_obras"
  | "clientes"
  | "proveedores"
  | "cheques"
  | "tareas"
  | "instalaciones"
  | "presupuestos"
  | "produccion"
  | "taller"
  | "inventario"
  | "reportes"
  | "configuracion"
  | "usuarios";

export type SystemPermissionName =
  | "canAssignFieldWork"
  | "canCreateTasks"
  | "canValidateProgress"
  | "canEditProgress"
  | "canViewFinancials"
  | "canManageUsers"
  | "canUpdateProduction";

export type CostCategoryName =
  | "Vidrios"
  | "Aluminio"
  | "Accesorios"
  | "Mano de obra fabrica"
  | "Mano de obra instalacion"
  | "Cielorrasos"
  | "ACM"
  | "WPC"
  | "Transporte"
  | "Equipos y alquileres"
  | "Otros";

export type CostBudgetItem = {
  id: string;
  categoria: CostCategoryName;
  estimado: number;
  real: number;
};

export type FinancialMovementKind = "ingreso" | "compra" | "egreso";

export type FinancialMovement = {
  id: string;
  obraId: string;
  fecha: string;
  tipo: FinancialMovementKind;
  concepto: string;
  categoria: string;
  detalle?: string;
  cantidad?: number;
  unidad?: string;
  metodoPago?: FinancialPaymentMethod;
  numeroCheque?: string;
  fechaEmisionCheque?: string;
  fechaCobroCheque?: string;
  bancoCheque?: string;
  monto: number;
  tercero?: string;
  proveedorId?: string;
  proveedorNombre?: string;
  pagadorId?: string;
  pagadorNombre?: string;
  clienteId?: string;
  clienteNombre?: string;
  observacion?: string;
  createdAt: string;
  updatedAt?: string;
};

export type ChequeKind = "recibido" | "emitido";
export type ChequeOrigin = "ingreso" | "compra" | "egreso" | "manual";
export type ChequeThirdPartyType = "cliente" | "proveedor" | "persona";
export type ReceivedChequeStatus = "recibido" | "depositado" | "cobrado" | "rechazado" | "anulado";
export type IssuedChequeStatus = "emitido" | "entregado" | "debitado" | "rechazado" | "anulado";
export type ChequeStatus = ReceivedChequeStatus | IssuedChequeStatus;

export type ChequeStatusChange = {
  estado: ChequeStatus;
  fecha: string;
  fechaEfectiva?: string;
  usuario?: string;
  observacion?: string;
};

export type Cheque = {
  id: string;
  tipo: ChequeKind;
  estado: ChequeStatus;
  obraId: string;
  obraNombre: string;
  movimientoId: string;
  origen: ChequeOrigin;
  terceroId?: string;
  terceroNombre: string;
  terceroTipo: ChequeThirdPartyType;
  clienteId?: string;
  clienteNombre?: string;
  pagadorId?: string;
  pagadorNombre?: string;
  proveedorId?: string;
  proveedorNombre?: string;
  beneficiarioId?: string;
  beneficiarioNombre?: string;
  monto: number;
  numeroCheque: string;
  bancoCheque?: string;
  fechaEmisionCheque: string;
  fechaCobroCheque: string;
  fechaVencimientoCheque?: string;
  fechaRealCobro?: string;
  fechaRealPago?: string;
  observacion?: string;
  historial?: ChequeStatusChange[];
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
};

export type ProgressItem = {
  id: string;
  nombre: string;
  peso: number;
  avance: number;
};

export type WorkBreakdownItem = {
  id: string;
  descripcion: string;
  ancho?: number;
  alto?: number;
  cantidad: number;
  unidad: WorkBreakdownUnit;
  m2Unitario?: number;
  m2Total?: number;
  cantidadTotal?: number;
  unidadProduccion?: WorkBreakdownUnit;
  metrosCuadradosPorUnidad?: number;
  metrosCuadradosTotales?: number;
  fabricarEnTaller: boolean;
  estadoProduccion: ProductionItemStatus;
  cantidadProducida: number;
  producidoCantidad?: number;
  instaladoCantidad?: number;
  disponibleParaInstalar?: number;
  pendienteDeProducir?: number;
  pendienteDeInstalar?: number;
  estadoInstalacion?: InstallationItemStatus;
  cantidadPendiente?: number;
  metrosCuadradosProducidos?: number;
  metrosCuadradosInstalados?: number;
  metrosCuadradosDisponibles?: number;
  metrosCuadradosPendientes?: number;
  observacion?: string;
  updatedAt?: string;
  updatedBy?: string;
};

export type WorkProgressRubric = {
  id: string;
  obraId: string;
  nombre: string;
  unidad: string;
  unidadPrincipal?: WorkBreakdownUnit;
  modoCarga?: WorkBreakdownLoadMode;
  cantidadTotalPrevista: number;
  equivalenciaM2PorUnidad?: number;
  totalEquivalenteM2?: number;
  pesoOperativo: number;
  modoCalculo: ProgressCalculationMode;
  avanceManual?: boolean;
  avanceManualPermitido: boolean;
  requiereProduccion?: boolean;
  items?: WorkBreakdownItem[];
  cantidadProducida?: number;
  cantidadEjecutadaAcumulada?: number;
  estadoProduccion?: ProductionItemStatus;
  observacionProduccion?: string;
  fechaProduccionActualizada?: string;
  responsableProduccion?: string;
  orden: number;
  createdAt: string;
  updatedAt?: string;
};

export type ProgressReportEntry = {
  id: string;
  rubroId: string;
  rubroNombre: string;
  cantidadAnterior?: number;
  cantidadEjecutadaHoy?: number;
  cantidadAcumuladaNueva?: number;
  porcentajeAnterior: number;
  porcentajeNuevo: number;
  modo: ProgressCalculationMode;
  justificacionManual?: string;
  observacion?: string;
};

export type ProgressMaterialReport = {
  id: string;
  obraId: string;
  material: string;
  cantidad: number;
  unidad: string;
  observacion?: string;
  estado: ProgressMaterialStatus;
  reportadoPor: string;
  fechaReporte: string;
  urgencia?: "Baja" | "Media" | "Alta";
};

export type ProgressReport = {
  id: string;
  obraId: string;
  fecha: string;
  hora: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  cuadrillaId?: string;
  cuadrillaNombre?: string;
  seTrabajoHoy: boolean;
  observacionGeneral?: string;
  incidentes?: string;
  proximoTrabajo?: string;
  photos?: string[];
  entries: ProgressReportEntry[];
  materialsReported?: ProgressMaterialReport[];
  createdAt: string;
  updatedAt?: string;
};

export type ProgressActivityLog = {
  id: string;
  obraId: string;
  tipo: string;
  descripcion: string;
  userId: string;
  userName: string;
  fechaHora: string;
  previousValue?: unknown;
  newValue?: unknown;
  reportId?: string;
};

export type ProductionStage = {
  id: string;
  nombre: string;
  estado: ProductionStageStatus;
  updatedAt?: string;
  updatedBy?: string;
};

export type MissingMaterial = {
  id: string;
  material: string;
  cantidad: number;
  unidad: string;
  observacion: string;
  estado: MaterialStatus;
  createdAt: string;
};

export type Obra = {
  id: string;
  nombre: string;
  cliente: string;
  clienteId?: string;
  clienteNombre?: string;
  arquitecto: string;
  ubicacion: string;
  direccion?: string;
  montoAprobado: number;
  fechaInicio: string;
  fechaEntrega: string;
  fechaComprometida?: string;
  imageUrl?: string;
  renderUrl?: string;
  renderStoragePath?: string;
  renderFileName?: string;
  renderUploadedAt?: string;
  renderUploadedBy?: string;
  responsable: string;
  encargado?: string;
  supervisor?: string;
  fiscalizador?: string;
  cuadrillaAsignadaId?: string;
  estado: WorkStatus;
  saldoPendienteCobro: number;
  rubrosAvance: ProgressItem[];
  etapasProduccion: ProductionStage[];
  materialesFaltantes: MissingMaterial[];
  presupuestoAprobado?: number;
  adicionalesAprobados?: number;
  descuentos?: number;
  valorFinalContratado?: number;
  totalContratado?: number;
  observacionInicial?: string;
  costosEstimados?: CostBudgetItem[];
  movimientosFinancieros?: FinancialMovement[];
  assignedUserIds?: string[];
  progressConfigured?: boolean;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
};

export type Cobro = {
  id: string;
  obraId: string;
  fecha: string;
  monto: number;
  medio: PaymentMethod;
  observacion: string;
  createdAt: string;
};

export type Actividad = {
  id: string;
  obraId: string;
  tipo: string;
  descripcion: string;
  usuario: string;
  fecha: string;
  imagenUrl?: string;
};

export type OportunidadCRM = {
  id: string;
  proyecto: string;
  cliente: string;
  arquitecto: string;
  montoEstimado: number;
  estado: PipelineStatus;
  prioridad: "Alta" | "Media" | "Baja";
  proximoSeguimiento: string;
  observacion: string;
  createdAt: string;
  updatedAt: string;
};

export type Cuadrilla = {
  id: string;
  nombre: string;
  responsable: string;
  personas: number;
  obraId: string;
  estado: string;
  horaInicio: string;
  horaFin: string;
};

export type TareaInstalacion = {
  id: string;
  obraId: string;
  cuadrillaId: string;
  titulo: string;
  estado: InstallationTaskStatus;
  createdAt: string;
  completedAt?: string;
};

export type FieldTaskStatus =
  | "pendiente"
  | "asignada"
  | "en_proceso"
  | "reportada"
  | "completada"
  | "observada"
  | "cancelada";

export type FieldTaskAssignmentType = "fiscalizador" | "equipo_campo" | "usuario";

export type TaskPhoto = {
  id: string;
  url: string;
  storagePath?: string;
  fileName?: string;
  uploadedBy?: string;
  uploadedAt: string;
  obraId: string;
  taskId?: string;
  jornadaId?: string;
  phase?: "inicio" | "avance" | "fin";
  observacion?: string;
};

export type FieldTask = {
  id: string;
  obraId: string;
  obraNombre: string;
  titulo: string;
  descripcion?: string;
  rubroId?: string;
  rubroNombre?: string;
  itemId?: string;
  itemDescripcion?: string;
  asignacionId?: string;
  cantidadPrevista?: number;
  unidad?: "m2" | "unidad";
  fechaAsignada?: string;
  fechaLimite?: string;
  asignadoAType: FieldTaskAssignmentType;
  asignadoAId?: string;
  asignadoANombre?: string;
  fiscalizadorId?: string;
  fiscalizadorNombre?: string;
  estado: FieldTaskStatus;
  requiereFotos: boolean;
  requiereValidacion: boolean;
  cantidadReportada?: number;
  observacionCampo?: string;
  observacionFiscalizador?: string;
  fotos?: TaskPhoto[];
  jornadaId?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
};

export type FieldAssignmentStatus = "planificada" | "activa" | "finalizada" | "cancelada";

export type FieldAssignment = {
  id: string;
  obraId: string;
  obraNombre: string;
  fecha: string;
  equipoId?: string;
  nombreEquipo: string;
  usuarioResponsableId?: string;
  usuarioResponsableNombre?: string;
  usuariosAsignados?: string[];
  tareasIds?: string[];
  items?: Array<{
    rubroId: string;
    rubroNombre: string;
    itemId?: string;
    itemDescripcion?: string;
    cantidadAsignada?: number;
    unidad?: WorkBreakdownUnit;
  }>;
  observacion?: string;
  estado: FieldAssignmentStatus;
  createdBy?: string;
  createdAt: string;
  updatedAt?: string;
  updatedBy?: string;
};

export type FieldLocation = {
  lat: number;
  lng: number;
  accuracy?: number;
};

export type FieldWorkday = {
  id: string;
  obraId: string;
  obraNombre: string;
  equipoId?: string;
  equipoNombre?: string;
  userId: string;
  userName: string;
  fecha: string;
  horaInicio: string;
  ubicacionInicio?: FieldLocation;
  ubicacionInicioDisponible?: boolean;
  horaFin?: string;
  ubicacionFin?: FieldLocation;
  ubicacionFinDisponible?: boolean;
  estado: "activa" | "finalizada";
  tareasIds: string[];
  fotoLlegada?: TaskPhoto;
  fotoCierre?: TaskPhoto;
  fotosInicio?: TaskPhoto[];
  fotosAvance?: TaskPhoto[];
  fotosFin?: TaskPhoto[];
  observacionInicio?: string;
  observacionFin?: string;
  createdAt: string;
  updatedAt?: string;
};

export type ProductionEvent = {
  id: string;
  obraId: string;
  obraNombre?: string;
  rubroId: string;
  rubroNombre?: string;
  itemId?: string;
  itemDescripcion?: string;
  usuarioId: string;
  usuarioNombre: string;
  cantidadAnterior: number;
  cantidadNueva: number;
  diferencia: number;
  observacion?: string;
  fotos?: TaskPhoto[];
  createdAt: string;
};

export type ProductionOrderPosition = {
  id: string;
  numero: string;
  tipo?: string;
  codigo?: string;
  descripcion: string;
  ancho?: number;
  alto?: number;
  areaM2Manual?: number;
  cantidadTotal: number;
  cantidadPendiente: number;
  cantidadEnProduccion: number;
  cantidadTerminada: number;
  estado: ProductionItemStatus;
  color?: string;
  linea?: string;
  vidrio?: string;
  detalles?: string;
  observaciones?: string;
  faltantes?: ProductionMissingItem[];
  imagenUrl?: string;
  imagenStoragePath?: string;
};

export type ProductionAreaMovement = {
  id: string;
  positionId: string;
  positionNumber: string;
  type: "finished" | "correction";
  areaM2: number;
  createdAt: string;
  createdBy: string;
  createdByName: string;
  revertsMovementId?: string;
};

export type ProductionAreaGoals = {
  dailyM2: number;
  weeklyM2: number;
  monthlyM2: number;
  updatedAt?: string;
  updatedBy?: string;
};

export type ProductionMissingItem = {
  id: string;
  descripcion: string;
  observacion?: string;
  reportadoPor: string;
  reportadoAt: string;
  estado: "pendiente" | "resuelto";
  resueltoPor?: string;
  resueltoAt?: string;
};

export type ProductionOrderAttachment = {
  id: string;
  tipo: "texto" | "archivo";
  titulo: string;
  descripcion?: string;
  fileName?: string;
  fileUrl?: string;
  storagePath?: string;
  mimeType?: string;
  size?: number;
  createdAt: string;
  createdBy: string;
  createdByName: string;
};

export type ProductionOrder = {
  id: string;
  origen?: "pdf" | "manual";
  numero?: string;
  obraId?: string;
  obraNombre: string;
  cliente?: string;
  ubicacion?: string;
  presupuestoNumero?: string;
  fechaCreacionDocumento?: string;
  fechaComprometida?: string;
  responsable?: string;
  assignedToUid?: string;
  assignedToName?: string;
  assignedAt?: string;
  observaciones?: string;
  prioridad: ProductionOrderPriority;
  estado: ProductionOrderStatus;
  pdfUrl?: string;
  pdfStoragePath?: string;
  pdfFileName?: string;
  pdfUploadedAt?: string;
  previewImageUrl?: string;
  previewImageStoragePath?: string;
  materialesApoyo?: ProductionOrderAttachment[];
  posiciones: ProductionOrderPosition[];
  movimientosM2?: ProductionAreaMovement[];
  createdAt: string;
  createdBy: string;
  updatedAt?: string;
  updatedBy?: string;
};

export type InstallationEvent = {
  id: string;
  obraId: string;
  obraNombre?: string;
  rubroId: string;
  rubroNombre?: string;
  itemId?: string;
  itemDescripcion?: string;
  usuarioId: string;
  usuarioNombre: string;
  cantidadAnterior: number;
  cantidadNueva: number;
  diferencia: number;
  fotos?: TaskPhoto[];
  ubicacion?: FieldLocation;
  observacion?: string;
  origen: "admin" | "campo" | "fiscalizador";
  createdAt: string;
};

export type StoredData = {
  obras: Obra[];
  oportunidades: OportunidadCRM[];
  cobros: Cobro[];
  actividades: Actividad[];
  cuadrillas: Cuadrilla[];
  tareasInstalacion: TareaInstalacion[];
  movimientosFinancieros: FinancialMovement[];
  rubrosAvanceConfigurados: WorkProgressRubric[];
  reportesAvance: ProgressReport[];
  materialesPendientes: ProgressMaterialReport[];
  actividadesAvance: ProgressActivityLog[];
  users: SystemUser[];
  clientes: Cliente[];
  proveedores: Proveedor[];
  cheques: Cheque[];
  tareas: FieldTask[];
  jornadasCampo: FieldWorkday[];
  asignacionesCampo: FieldAssignment[];
  produccionEventos: ProductionEvent[];
  instalacionEventos: InstallationEvent[];
  ordenesProduccion: ProductionOrder[];
};

export type DataSourceLabel = "Usando Firebase" | "Usando modo demo local";
