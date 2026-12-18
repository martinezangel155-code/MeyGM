/* Lista de preparación para auditoría PrimusGFS (empacadora / distribuidora).
   Referencia de trabajo basada en la estructura pública del esquema (módulos de sistema de gestión,
   buenas prácticas en instalaciones y HACCP) y en requisitos de la FDA. No sustituye el checklist
   oficial vigente que entrega el organismo certificador: se compara contra él antes de la auditoría. */
window.SH_AUDIT = {
  note: "Lista de trabajo basada en la estructura pública de PrimusGFS para empacadoras y centros de distribución, más requisitos de la FDA. No es el checklist oficial: pídelo al organismo certificador y compáralo con esta lista. Marca “No aplica” solo con una justificación escrita.",
  modules: [
    { id: "m1", name: "Módulo 1 · Sistema de gestión de inocuidad", items: [
      { id: "m1-politica", text: "Política de inocuidad escrita, firmada por la dirección y comunicada al personal", evidence: "Política firmada y fechada; evidencia de que se comunicó" },
      { id: "m1-responsable", text: "Responsable de inocuidad designado, con suplente y autoridad definida", evidence: "Nombramiento por escrito; descripción de cargo; organigrama" },
      { id: "m1-organigrama", text: "Organigrama con responsabilidades de inocuidad", evidence: "Organigrama vigente con fecha" },
      { id: "m1-docs", text: "Control de documentos: versiones, fecha, quién aprueba", evidence: "Lista maestra de documentos con versión vigente" },
      { id: "m1-registros", text: "Control de registros: firmados, legibles y guardados el tiempo requerido", evidence: "Procedimiento de registros; archivo ordenado" },
      { id: "m1-revision", text: "Revisión del sistema por la dirección", evidence: "Acta de revisión con fecha, temas y acuerdos" },
      { id: "m1-interna", text: "Auditoría interna (autoevaluación) completa y acciones correctivas cerradas", evidence: "Informe de auditoría interna; registro de acciones correctivas", sop: "sop-calidad" },
      { id: "m1-correctivas", text: "Procedimiento de acciones correctivas y preventivas", evidence: "Procedimiento y registros con causa, acción y verificación" },
      { id: "m1-proveedores", text: "Programa de proveedores aprobados (producto, empaque, químicos, servicios)", evidence: "Lista de proveedores aprobados; certificados o auditorías vigentes; evaluaciones", sop: "sop-proveedores" },
      { id: "m1-especificaciones", text: "Especificaciones de producto y de materiales de empaque", evidence: "Fichas de especificación; cartas de grado alimenticio del empaque" },
      { id: "m1-trazabilidad", text: "Sistema de trazabilidad (un paso atrás, un paso adelante)", evidence: "Procedimiento; ejemplo de lote rastreado", sop: "sop-trazabilidad" },
      { id: "m1-simulacro", text: "Simulacro de retiro (mock recall) hecho y documentado", evidence: "Registro del simulacro con tiempo y porcentaje recuperado", sop: "sop-trazabilidad" },
      { id: "m1-recall", text: "Plan de retiro de producto con equipo y contactos actualizados", evidence: "Plan de recall; lista de contactos (FDA, clientes, aseguradora)", sop: "sop-trazabilidad" },
      { id: "m1-quejas", text: "Manejo de quejas de clientes con análisis de causa", evidence: "Registro de quejas y acciones", sop: "sop-reclamos" },
      { id: "m1-noconforme", text: "Control de producto no conforme o retenido", evidence: "Procedimiento; registro de retenciones y su destino" },
      { id: "m1-defensa", text: "Defensa alimentaria (food defense): evaluación y medidas de seguridad", evidence: "Evaluación de vulnerabilidad; control de accesos y visitantes" },
      { id: "m1-fraude", text: "Evaluación de fraude alimentario (food fraud)", evidence: "Evaluación de vulnerabilidad del producto y materiales" },
      { id: "m1-capacitacion", text: "Plan y registros de capacitación en inocuidad", evidence: "Plan anual; listas de asistencia firmadas; evaluaciones" },
      { id: "m1-crisis", text: "Plan de manejo de crisis (cortes de energía, desastres, contaminación)", evidence: "Plan con responsables y contactos; prueba documentada" }
    ] },
    { id: "m5", name: "Módulo 5 · Buenas prácticas en instalaciones (GMP)", items: [
      { id: "m5-plagas", text: "Programa de control de plagas con proveedor licenciado", evidence: "Contrato; licencia; mapa de trampas; informes de servicio; lista de químicos", sop: "sop-plagas" },
      { id: "m5-limpieza", text: "Programa maestro de limpieza y sanitización", evidence: "Calendario; procedimientos por área; registros firmados", sop: "sop-limpieza" },
      { id: "m5-quimicos", text: "Químicos: inventario, fichas de seguridad (SDS) y almacenamiento separado", evidence: "Lista de químicos aprobados; SDS; bodega rotulada y cerrada", sop: "sop-limpieza" },
      { id: "m5-ambiental", text: "Monitoreo ambiental (por ejemplo Listeria) en superficies de contacto y zonas cercanas", evidence: "Plan de muestreo; mapa de zonas; resultados de laboratorio y acciones" },
      { id: "m5-higiene", text: "Higiene del personal: lavado de manos, ropa, joyería, comida y enfermedades", evidence: "Política firmada por cada empleado; señalización; inspecciones", sop: "sop-higiene" },
      { id: "m5-banos", text: "Baños y estaciones de lavado de manos completas y limpias", evidence: "Registro de limpieza; jabón, papel y agua disponibles", sop: "sop-higiene" },
      { id: "m5-vidrio", text: "Control de vidrio y plástico quebradizo", evidence: "Inventario de vidrio y plástico duro; inspecciones; procedimiento si se rompe" },
      { id: "m5-extranos", text: "Control de materias extrañas (metal, madera, plástico)", evidence: "Evaluación de riesgo; inspecciones; registro de hallazgos" },
      { id: "m5-agua", text: "Análisis de agua potable y de hielo", evidence: "Resultados de laboratorio vigentes; frecuencia definida", sop: "sop-agua" },
      { id: "m5-temperatura", text: "Control y registro de temperatura de cámaras", evidence: "Registros diarios o del registrador continuo; acciones cuando sale de rango", sop: "sop-temperatura" },
      { id: "m5-calibracion", text: "Calibración de termómetros y básculas", evidence: "Lista de equipos; registros de verificación y calibración", sop: "sop-calibracion" },
      { id: "m5-mantenimiento", text: "Mantenimiento preventivo y control de reparaciones", evidence: "Programa; órdenes de trabajo; liberación del área después de reparar" },
      { id: "m5-recepcion", text: "Inspección en la recepción de producto (temperatura, calidad, camión)", evidence: "Registros de recepción por lote", sop: "sop-recepcion" },
      { id: "m5-almacen", text: "Almacenamiento: separado del piso y paredes, rotulado, FIFO", evidence: "Inspección visual; registros de rotación", sop: "sop-inventario" },
      { id: "m5-transporte", text: "Inspección de camiones de despacho (limpieza, temperatura, olores)", evidence: "Registros de inspección antes de cargar", sop: "sop-despacho" },
      { id: "m5-empaque", text: "Etiquetado correcto y almacenamiento de material de empaque protegido", evidence: "Muestras de etiquetas; bodega de empaque limpia y cubierta", sop: "sop-empaque" },
      { id: "m5-desechos", text: "Manejo de desechos y basura", evidence: "Contenedores tapados; frecuencia de retiro; limpieza del área" },
      { id: "m5-alergenos", text: "Evaluación de alérgenos (aunque en hierbas frescas suele no aplicar)", evidence: "Evaluación escrita que justifica si aplica o no" },
      { id: "m5-visitantes", text: "Control de visitantes y contratistas", evidence: "Registro de visitantes; reglas de higiene firmadas" },
      { id: "m5-instalaciones", text: "Instalaciones en buen estado: techos, pisos, desagües, iluminación protegida", evidence: "Inspección mensual de instalaciones con acciones" }
    ] },
    { id: "m6", name: "Módulo 6 · HACCP", items: [
      { id: "m6-equipo", text: "Equipo HACCP con capacitación documentada", evidence: "Lista del equipo; certificados de capacitación" },
      { id: "m6-flujo", text: "Descripción del producto y diagrama de flujo verificado en sitio", evidence: "Diagrama firmado y fechado tras la verificación" },
      { id: "m6-peligros", text: "Análisis de peligros (biológicos, químicos, físicos) por etapa", evidence: "Tabla de análisis con justificación" },
      { id: "m6-pcc", text: "Puntos críticos de control con límites, monitoreo y acción correctiva (si los hay)", evidence: "Plan HACCP; registros de monitoreo" },
      { id: "m6-verificacion", text: "Verificación y revisión anual del plan HACCP", evidence: "Registro de verificación y revisión" }
    ] },
    { id: "fda", name: "Regulatorio FDA (aparte de PrimusGFS)", items: [
      { id: "fda-registro", text: "Registro de la instalación ante la FDA vigente (se renueva en años pares)", evidence: "Número de registro y confirmación de renovación" },
      { id: "fda-fsma", text: "Evaluación de qué reglas de FSMA aplican (controles preventivos, inocuidad de produce, verificación de proveedores extranjeros)", evidence: "Evaluación escrita revisada por un asesor si hace falta" },
      { id: "fda-fsvp", text: "Si se importa: programa de verificación de proveedores extranjeros (FSVP)", evidence: "Lista de proveedores extranjeros; evaluaciones; persona calificada" },
      { id: "fda-204", text: "Plan de trazabilidad FSMA 204 para productos de la lista (cumplimiento: 20 de julio de 2028)", evidence: "Plan escrito; registros de eventos y datos clave por lote", sop: "sop-trazabilidad" }
    ] }
  ],
  statuses: ["Pendiente", "En proceso", "Listo", "No aplica"]
};
