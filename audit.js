/* Lista de preparación para auditoría PrimusGFS (empacadora / distribuidora).
   Referencia de trabajo basada en la estructura pública del esquema (módulos de sistema de gestión,
   buenas prácticas en instalaciones y HACCP) y en requisitos de la FDA. No sustituye el checklist
   oficial vigente que entrega el organismo certificador: se compara contra él antes de la auditoría. */
window.SH_AUDIT = { lists: { primus: {
  title: "PrimusGFS (inocuidad)",
  note: "Lista de trabajo basada en la estructura pública de PrimusGFS para empacadoras y centros de distribución, más requisitos de la FDA. No es el checklist oficial: pídelo al organismo certificador y compáralo con esta lista. Marca “No aplica” solo con una justificación escrita. Versión 4.0: módulos 1 Sistema de gestión, 2 Finca, 3 Agricultura bajo techo, 4 Cuadrilla de cosecha, 5 Instalaciones, 6 HACCP y 7 Controles preventivos; a una empacadora o centro de distribución le aplican normalmente el 1, el 5, el 6 y, si su plan lo requiere, el 7. La certificación obligatoria con v4.0 empieza en 2027; confirma con el certificador con qué versión te auditan.",
  modules: [
    { id: "m1", name: "Módulo 1 · Sistema de gestión de inocuidad", items: [
      { id: "m1-cultura", text: "Plan de cultura de inocuidad: comunicación, capacitación, opinión de los empleados y medición (nuevo en v4.0)", evidence: "Plan escrito; encuestas o reuniones con el personal; indicadores" },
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
      { id: "m5-quimicos", text: "Químicos: inventario, fichas de seguridad (SDS) accesibles con índice y almacenamiento separado", evidence: "Lista de químicos aprobados; carpeta de SDS con índice; bodega rotulada y cerrada", sop: "sop-limpieza" },
      { id: "m5-ambiental", text: "Monitoreo ambiental (por ejemplo Listeria) en superficies de contacto y zonas cercanas", evidence: "Plan de muestreo; mapa de zonas; resultados de laboratorio y acciones" },
      { id: "m5-higiene", text: "Higiene del personal: lavado de manos, ropa, joyería, comida y enfermedades", evidence: "Política firmada por cada empleado; señalización; inspecciones", sop: "sop-higiene" },
      { id: "m5-banos", text: "Baños y estaciones de lavado de manos completas y limpias", evidence: "Registro de limpieza; jabón, papel y agua disponibles", sop: "sop-higiene" },
      { id: "m5-vidrio", text: "Control de vidrio y plástico quebradizo", evidence: "Inventario de vidrio y plástico duro; inspecciones; procedimiento si se rompe" },
      { id: "m5-extranos", text: "Control de materias extrañas (metal, madera, plástico)", evidence: "Evaluación de riesgo; inspecciones; registro de hallazgos" },
      { id: "m5-agua", text: "Evaluación de riesgo de todas las fuentes de agua y su distribución, con análisis de agua y hielo (reforzado en v4.0)", evidence: "Evaluación de riesgo escrita; resultados de laboratorio vigentes; frecuencia definida", sop: "sop-agua" },
      { id: "m5-temperatura", text: "Control y registro de temperatura de cámaras", evidence: "Registros diarios o del registrador continuo; acciones cuando sale de rango", sop: "sop-temperatura" },
      { id: "m5-calibracion", text: "Calibración de termómetros y básculas", evidence: "Lista de equipos; registros de verificación y calibración", sop: "sop-calibracion" },
      { id: "m5-mantenimiento", text: "Mantenimiento preventivo y control de reparaciones", evidence: "Programa; órdenes de trabajo; liberación del área después de reparar" },
      { id: "m5-recepcion", text: "Inspección en la recepción de producto (temperatura, calidad, camión)", evidence: "Registros de recepción por lote", sop: "sop-recepcion" },
      { id: "m5-almacen", text: "Almacenamiento: separado del piso y paredes, rotulado, FIFO", evidence: "Inspección visual; registros de rotación", sop: "sop-inventario" },
      { id: "m5-transporte", text: "Inspección de camiones de despacho (limpieza, temperatura, olores)", evidence: "Registros de inspección antes de cargar", sop: "sop-despacho" },
      { id: "m5-empaque", text: "Etiquetado correcto y almacenamiento de material de empaque protegido", evidence: "Muestras de etiquetas; bodega de empaque limpia y cubierta", sop: "sop-empaque" },
      { id: "m5-desechos", text: "Manejo de desechos y basura", evidence: "Contenedores tapados; frecuencia de retiro; limpieza del área" },
      { id: "m5-alergenos", text: "Programa de control de alérgenos documentado (v4.0 lo pide aunque en hierbas frescas el riesgo sea bajo)", evidence: "Evaluación y programa escritos; qué alérgenos entran a la instalación (comida del personal, otros productos)" },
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
    { id: "m7", name: "Módulo 7 · Controles preventivos (si aplica)", items: [
      { id: "m7-plan", text: "Plan de inocuidad (food safety plan) preparado o supervisado por una persona calificada (PCQI)", evidence: "Plan escrito; certificado PCQI" },
      { id: "m7-peligros", text: "Análisis de peligros y controles preventivos identificados", evidence: "Tabla de análisis con justificación" },
      { id: "m7-cadena", text: "Programa de cadena de suministro cuando el control lo hace el proveedor", evidence: "Lista de proveedores con control; verificaciones" },
      { id: "m7-recall", text: "Plan de retiro de producto cuando hay un control preventivo identificado", evidence: "Plan de recall escrito" },
      { id: "m7-verificacion", text: "Verificación en sitio del plan y reanálisis al menos cada 3 años o ante cambios importantes", evidence: "Registro de verificación; fecha del último reanálisis" }
    ] },
    { id: "fda", name: "Regulatorio FDA (aparte de PrimusGFS)", items: [
      { id: "fda-registro", text: "Registro de la instalación ante la FDA vigente (se renueva en años pares)", evidence: "Número de registro y confirmación de renovación" },
      { id: "fda-fsma", text: "Evaluación de qué reglas de FSMA aplican (controles preventivos, inocuidad de produce, verificación de proveedores extranjeros)", evidence: "Evaluación escrita revisada por un asesor si hace falta" },
      { id: "fda-fsvp", text: "Si se importa: programa de verificación de proveedores extranjeros (FSVP)", evidence: "Lista de proveedores extranjeros; evaluaciones; persona calificada" },
      { id: "fda-204", text: "Plan de trazabilidad FSMA 204 para productos de la lista (cumplimiento: 20 de julio de 2028)", evidence: "Plan escrito; registros de eventos y datos clave por lote", sop: "sop-trazabilidad" }
    ] }
  ] },
  osha: {
    title: "Seguridad laboral (OSHA)",
    note: "Lista de trabajo para un warehouse con cámaras frías y montacargas, basada en las normas de OSHA para almacenes (29 CFR 1910) y registros (29 CFR 1904). En Florida, las empresas privadas están bajo OSHA federal. No sustituye una inspección de un consultor de seguridad; OSHA ofrece una consulta gratuita y confidencial para pequeñas empresas (en Florida la presta la Universidad del Sur de Florida, USF SafetyFlorida). Marca “No aplica” solo con una justificación escrita.",
    modules: [
    { id: "o1", name: "Programas escritos y registros", items: [
      { id: "o1-cartel", text: "Cartel oficial de OSHA “Job Safety and Health: It’s the Law” visible para todos", evidence: "Cartel colocado en un lugar visible (inglés y español)" },
      { id: "o1-300", text: "Registro de lesiones y enfermedades (formularios OSHA 300, 300A y 301) al día", evidence: "Registros de 5 años; resumen 300A publicado del 1 de febrero al 30 de abril. Verificar si la empresa debe enviarlo electrónicamente (1904)" },
      { id: "o1-reporte", text: "Procedimiento para reportar a OSHA: muerte en 8 horas; hospitalización, amputación o pérdida de un ojo en 24 horas", evidence: "Procedimiento escrito con el teléfono de OSHA (1-800-321-6742) y responsables (1904.39)" },
      { id: "o1-emergencia", text: "Plan de acción de emergencia (evacuación, alarma, punto de reunión, a quién llamar)", evidence: "Plan escrito si hay más de 10 empleados; simulacro documentado (1910.38)" },
      { id: "o1-incendio", text: "Plan de prevención de incendios", evidence: "Plan escrito si hay más de 10 empleados: riesgos, fuentes de ignición, responsables (1910.39)" },
      { id: "o1-hazcom", text: "Comunicación de peligros químicos: programa escrito, SDS, etiquetas y capacitación", evidence: "Programa escrito; inventario de químicos; SDS accesibles; registro de capacitación (1910.1200)" },
      { id: "o1-epp", text: "Evaluación de peligros para equipo de protección personal (EPP), certificada por escrito", evidence: "Evaluación firmada y fechada por área y tarea (1910.132)" },
      { id: "o1-loto", text: "Bloqueo y etiquetado (lockout/tagout) para mantenimiento de equipos", evidence: "Programa escrito; procedimientos por equipo; candados; capacitación; inspección anual (1910.147)" },
      { id: "o1-comp", text: "Seguro de compensación laboral (workers’ comp) vigente", evidence: "Póliza vigente. Ley de Florida: obligatorio con 4 o más empleados en empresas que no son de construcción" }
    ] },
    { id: "o2", name: "Montacargas y equipos de carga", items: [
      { id: "o2-capacitacion", text: "Cada operador de montacargas capacitado, evaluado en práctica y certificado por la empresa", evidence: "Certificado por operador con fecha y evaluador; reevaluación al menos cada 3 años (1910.178(l))" },
      { id: "o2-inspeccion", text: "Inspección del montacargas antes de cada turno; equipos defectuosos fuera de servicio", evidence: "Checklists diarios firmados (1910.178(q))" },
      { id: "o2-baterias", text: "Área de carga de baterías ventilada, con lavaojos y protección contra derrames", evidence: "Inspección del área; lavaojos funcionando (1910.178(g))" },
      { id: "o2-camiones", text: "Ruedas del camión bloqueadas o camión asegurado antes de entrar con montacargas", evidence: "Calzas o sistema de retención; procedimiento de muelle (1910.178(k))" },
      { id: "o2-rampas", text: "Rampas y planchas de muelle (dockboards) aseguradas y con capacidad adecuada", evidence: "Inspección de rampas (1910.26)" },
      { id: "o2-peatones", text: "Separación entre peatones y montacargas: pasillos marcados, espejos, límite de velocidad", evidence: "Plano del warehouse con rutas; señalización" }
    ] },
    { id: "o3", name: "Pasillos, almacenamiento y caídas", items: [
      { id: "o3-pasillos", text: "Pasillos marcados, libres y en buen estado", evidence: "Inspección mensual (1910.176, 1910.22)" },
      { id: "o3-estibas", text: "Estibas estables y racks anclados, sin daños, con capacidad de carga indicada", evidence: "Inspección de racks; reparación de racks dañados (1910.176(b))" },
      { id: "o3-muelles", text: "Protección contra caídas en bordes de muelle de 4 pies o más", evidence: "Barandas, cadenas o puertas en muelles abiertos (1910.28)" },
      { id: "o3-pisos", text: "Pisos secos y sin obstáculos; control del agua y hielo en cámaras y zona de lavado", evidence: "Limpieza; tapetes o pisos antideslizantes (1910.22)" },
      { id: "o3-escaleras", text: "Escaleras portátiles en buen estado y usadas correctamente", evidence: "Inspección de escaleras (1910.23)" }
    ] },
    { id: "o4", name: "Salidas, incendio y emergencias", items: [
      { id: "o4-salidas", text: "Rutas de salida libres, señalizadas e iluminadas; puertas de salida sin llave por dentro", evidence: "Inspección mensual; letreros EXIT (1910.37)" },
      { id: "o4-extintores", text: "Extintores accesibles, inspeccionados cada mes, con mantenimiento anual y personal capacitado", evidence: "Etiquetas de inspección; registro de capacitación (1910.157)" },
      { id: "o4-botiquin", text: "Primeros auxilios: botiquín y persona capacitada si no hay clínica cerca", evidence: "Botiquín revisado; certificado de primeros auxilios/RCP (1910.151)" },
      { id: "o4-lavaojos", text: "Lavaojos o ducha donde se manejan químicos corrosivos (limpieza, baterías)", evidence: "Lavaojos probado semanalmente (1910.151(c))" }
    ] },
    { id: "o5", name: "Cámaras frías y refrigeración", items: [
      { id: "o5-puertas", text: "Puertas de cámaras que se abren desde adentro y alarma o botón de emergencia", evidence: "Prueba de la apertura interior; alarma funcionando" },
      { id: "o5-frio", text: "Ropa y EPP para frío, y pausas para calentarse en turnos largos dentro de cámaras", evidence: "Política escrita; entrega de ropa térmica (1910.132 y cláusula de deber general)" },
      { id: "o5-amoniaco", text: "Si la refrigeración usa amoníaco: programa de seguridad de procesos, detectores y plan de respuesta", evidence: "Determinar la cantidad; más de 10,000 libras exige gestión de seguridad de procesos (1910.119) y plan de riesgo de la EPA" }
    ] },
    { id: "o6", name: "Equipos, electricidad y salud", items: [
      { id: "o6-electrico", text: "Paneles eléctricos accesibles (3 pies libres), cerrados, sin cables dañados ni extensiones permanentes", evidence: "Inspección eléctrica (1910.303, 1910.305)" },
      { id: "o6-maquinas", text: "Guardas en partes móviles de máquinas (bandas, cortadoras, selladoras)", evidence: "Inspección de guardas (1910.212, 1910.219)" },
      { id: "o6-epp", text: "EPP entregado y usado: botas, guantes, protección ocular según la evaluación", evidence: "Registro de entrega de EPP (1910.132 a 1910.138)" },
      { id: "o6-ergonomia", text: "Prevención de lesiones por levantar cajas: técnica, ayudas mecánicas, rotación de tareas", evidence: "Capacitación registrada; análisis de tareas pesadas (cláusula de deber general)" },
      { id: "o6-ruido", text: "Evaluación de ruido si hay compresores o equipos ruidosos", evidence: "Medición; programa de conservación auditiva si pasa de 85 dB promedio (1910.95)" },
      { id: "o6-calor", text: "Calor en muelles y zonas sin aire acondicionado: agua, sombra y descanso", evidence: "Plan escrito de prevención de enfermedades por calor (cláusula de deber general)" },
      { id: "o6-capacitacion", text: "Capacitación de seguridad en un idioma que el personal entienda, con registro", evidence: "Listas de asistencia firmadas; temas y fechas" }
    ] }
    ] }
  },
  statuses: ["Pendiente", "En proceso", "Listo", "No aplica"],
  inspections: [
    { id: "bpm", name: "Recorrido de buenas prácticas e inocuidad", items: [
      "Personal con ropa limpia, redecilla, sin joyería y sin comer en áreas de producto",
      "Estaciones de lavado de manos con jabón, papel toalla y agua",
      "Baños limpios y abastecidos",
      "Superficies de contacto y equipos limpios",
      "Pisos y desagües limpios, sin agua estancada",
      "Sin evidencia de plagas; trampas en su lugar e intactas",
      "Sin vidrio ni plástico quebrado en áreas de producto",
      "Químicos rotulados y guardados fuera de las áreas de producto",
      "Producto separado del piso y de las paredes, rotulado y en orden FIFO",
      "Sin condensación goteando sobre producto o empaque",
      "Material de empaque protegido y cubierto",
      "Termómetros de cámaras funcionando y lecturas registradas",
      "Basura en contenedores tapados y retirada a tiempo",
      "Puertas y cortinas cerradas; sin aberturas al exterior"
    ] },
    { id: "seg", name: "Recorrido de seguridad (OSHA)", items: [
      "Rutas de salida libres y letreros de salida encendidos",
      "Extintores accesibles, cargados y con inspección del mes",
      "Botiquín completo y lavaojos funcionando",
      "Pasillos marcados y libres de obstáculos",
      "Racks sin daños y estibas estables",
      "Montacargas con checklist del turno firmado",
      "Muelles con protección contra caídas y camiones asegurados",
      "Paneles eléctricos accesibles, sin cables dañados",
      "Guardas puestas en máquinas con partes móviles",
      "Personal usando el EPP requerido (botas, guantes, ropa para frío)",
      "Puertas de cámaras frías abren desde adentro",
      "Pisos secos y sin riesgo de resbalones",
      "Químicos con etiqueta y fichas SDS disponibles",
      "Agua y descanso disponibles en zonas calientes"
    ] }
  ],
  trainings: [
    { name: "Higiene y buenas prácticas (BPM)", months: 12 },
    { name: "Inocuidad y cultura de inocuidad", months: 12 },
    { name: "Comunicación de peligros químicos (HazCom)", months: "" },
    { name: "Operación de montacargas", months: 36 },
    { name: "Plan de emergencia y evacuación", months: "" },
    { name: "Uso de extintores", months: 12 },
    { name: "Primeros auxilios y RCP", months: 24 },
    { name: "Bloqueo y etiquetado (lockout/tagout)", months: "" },
    { name: "Equipo de protección personal (EPP)", months: "" },
    { name: "Trabajo en cámaras frías", months: "" },
    { name: "Levantamiento seguro de cargas", months: "" },
    { name: "Defensa alimentaria", months: "" },
    { name: "Trazabilidad y retiro de producto", months: "" },
    { name: "HACCP", months: "" },
    { name: "Limpieza y sanitización", months: "" }
  ]
};
