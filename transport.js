/* Transporte (FMCSA/DOT, transporte sanitario FDA) y trazabilidad por lote (FSMA 204).
   Listas de trabajo con la norma citada; no sustituyen la asesoría de un especialista en cumplimiento DOT. */
window.SH_TR = {
  fleetNote: "Basado en las reglas federales de seguridad de autotransporte (FMCSA, 49 CFR 390–396), que Florida adopta, y en la regla de transporte sanitario de la FDA (21 CFR 1, subparte O). Qué aplica depende del peso del camión (GVWR) y de si cruzan a otro estado: desde 10,001 lb en viajes interestatales aplican las reglas federales; en Florida, los camiones de menos de 26,001 lb que solo operan dentro del estado tienen excepciones, pero igual deben cumplir partes 382, 392, 393 y la inspección y mantenimiento de la 396. Confírmalo con un asesor DOT o con la Patrulla de Carreteras de Florida (unidad de vehículos comerciales). El rastreo GPS en tiempo real necesita un proveedor de telemetría, que es un servicio pagado: requiere aprobación de los socios.",
  truckCheck: [
    { id: "frenos", t: "Frenos de servicio y de estacionamiento", crit: true },
    { id: "direccion", t: "Dirección", crit: true },
    { id: "luces", t: "Luces, direccionales, luces de freno y reflectores", crit: true },
    { id: "llantas", t: "Llantas y rines: presión, desgaste y daños", crit: true },
    { id: "espejos", t: "Espejos y limpiaparabrisas", crit: false },
    { id: "bocina", t: "Bocina", crit: false },
    { id: "fugas", t: "Sin fugas de aceite, combustible ni refrigerante", crit: true },
    { id: "emergencia", t: "Extintor cargado y triángulos de emergencia", crit: false },
    { id: "acople", t: "Acoplamiento del remolque (si aplica)", crit: true },
    { id: "reefer", t: "Equipo de refrigeración funcionando y caja pre-enfriada a la temperatura requerida", crit: true },
    { id: "termometro", t: "Termómetro o registrador de temperatura de la caja funcionando", crit: false },
    { id: "caja", t: "Caja limpia, seca, sin olores, residuos ni plagas (transporte sanitario FDA)", crit: true },
    { id: "puertas", t: "Puertas, sellos y empaques de la caja en buen estado", crit: false },
    { id: "docs", t: "Registro, seguro y documentos del conductor en el camión", crit: false }
  ],
  driverNote: "Expediente del conductor según las reglas de la FMCSA (49 CFR 391 y, para conductores con CDL, pruebas de drogas y alcohol de la parte 382) y la regla de transporte sanitario de la FDA. La regla FSMA 204 de trazabilidad no pide registros al transportista: la empresa que despacha y la que recibe guardan los datos del lote. No guardes en la app números de seguro social, resultados médicos ni resultados de pruebas: anota solo fechas y dónde está el original. Contratar a un conductor requiere la aprobación de los socios.",
  driverItems: [
    { id: "app", t: "Solicitud de empleo para conductor (formato DOT)", ref: "49 CFR 391.21", when: "Antes de manejar" },
    { id: "lic", t: "Licencia vigente de la clase correcta (copia en el expediente)", ref: "49 CFR 391.11", when: "Antes de manejar" },
    { id: "mvr", t: "Historial de manejo (MVR) de cada estado donde tuvo licencia en los últimos 3 años, pedido dentro de los 30 días de la contratación", ref: "49 CFR 391.23", when: "Al contratar" },
    { id: "hist", t: "Historial de seguridad de empleadores DOT de los últimos 3 años, o registro del intento de obtenerlo", ref: "49 CFR 391.23", when: "Al contratar" },
    { id: "road", t: "Prueba de manejo y su certificado, o copia de la CDL aceptada en su lugar", ref: "49 CFR 391.31 y 391.33", when: "Antes de manejar" },
    { id: "med", t: "Certificado médico DOT vigente (máximo 24 meses) y verificación del examinador en el Registro Nacional", ref: "49 CFR 391.43 y 391.51", when: "Antes de manejar" },
    { id: "chq", t: "Consulta completa en el Clearinghouse de drogas y alcohol", ref: "49 CFR 382.701", when: "Antes de manejar", cdl: true },
    { id: "drug", t: "Prueba de drogas pre-empleo con resultado negativo", ref: "49 CFR 382.301", when: "Antes de manejar", cdl: true },
    { id: "prev", t: "Pregunta escrita sobre pruebas pre-empleo fallidas o rechazadas", ref: "49 CFR 40.25", when: "Antes de manejar", cdl: true },
    { id: "pol", t: "Recibo firmado de la política de drogas y alcohol", ref: "49 CFR 382.601", when: "Antes de manejar", cdl: true },
    { id: "random", t: "Inscrito en el programa de pruebas aleatorias", ref: "49 CFR 382.305", when: "Al contratar", cdl: true },
    { id: "eldt", t: "Certificado de entrenamiento de nivel de entrada (ELDT), si obtuvo la CDL después del 7 de febrero de 2022", ref: "49 CFR 380", when: "Antes de manejar", cdl: true },
    { id: "hos", t: "Instrucción sobre horas de servicio y cómo registrarlas", ref: "49 CFR 395", when: "Antes de manejar" },
    { id: "sanit", t: "Capacitación en transporte sanitario de alimentos (temperatura, limpieza de la caja, separación)", ref: "21 CFR 1.910", when: "Antes de manejar" },
    { id: "bpm", t: "Capacitación en higiene, inocuidad y cadena de frío de la empresa", ref: "PrimusGFS", when: "Primera semana" },
    { id: "seguro", t: "Conductor agregado a la póliza de seguro de la flota", ref: "Póliza", when: "Antes de manejar" },
    { id: "rrhh", t: "Documentos de empleo (I-9, W-4) y políticas de la empresa firmadas", ref: "Recursos humanos", when: "Primer día" }
  ],
  maintTypes: ["Mantenimiento preventivo", "Reparación", "Inspección anual DOT", "Servicio de refrigeración", "Lavado y sanitización", "Llantas", "Otro"],
  lotNote: "Basado en la regla de trazabilidad de la FDA (FSMA 204, 21 CFR 1 subparte S). Las hierbas frescas (excepto el eneldo, que está exento) y las hojas verdes están en la lista de trazabilidad. Al recibir y al despachar se guardan los datos clave del lote, se conservan 2 años y, si la FDA los pide, se entregan en una hoja de cálculo ordenable en 24 horas. El código de lote lo asigna quien empaca por primera vez o quien transforma o reempaca el producto; despachar no crea un código nuevo. La FDA no exigirá esta regla antes del 20 de julio de 2028, pero empezar ahora sirve para los simulacros de retiro de PrimusGFS.",
  units: ["cajas", "lb", "kg", "manojos", "bolsas", "pallets"],
  docTypes: ["Factura", "Conocimiento de embarque (BOL)", "Orden de compra", "Guía de despacho", "Otro"]
};
