# MeyGM · Superior Herbs (versión del 18 de diciembre de 2026)

App privada de gestión de la General Manager. Funciona en el iPhone y en la computadora.

- **Abrir la app:** https://martinezangel155-code.github.io/MeyGM/
- **Código (copia principal):** repositorio de GitHub `martinezangel155-code/MeyGM` (ramas `main` y `gh-pages`).
- **Datos:** se guardan en tu cuenta privada de Supabase (proyecto `centro-control-gm`) y en el dispositivo. Descarga un respaldo con frecuencia en Más › Datos.
- **IA:** Claude Haiku 5.5 a través de la función `assistant` de Supabase, con tu clave `ANTHROPIC_API_KEY` guardada como secreto.

## Qué incluye
Mi día, guía del primer mes, tareas, acuerdos y decisiones de los socios, asistente con IA y búsqueda en internet, buscador general, botón “+” de acciones rápidas,
registros (temperaturas °C/°F, recorridos, capacitaciones), preparación de auditoría (PrimusGFS v4.0, FDA y OSHA), productos y estándares de calidad,
cargos y manual de 17 procedimientos, estructura y organigrama, camiones (inspecciones, mantenimiento y enlace al GPS), conductores (expediente DOT),
trazabilidad por lote (FSMA 204) con simulacros, 42 KPI por departamento e informes semanales, mensuales y trimestrales con gráficos, sugerencias y análisis de la IA.

## Archivos
- `index.html`, `styles.css`, `app.js`: la app.
- `content.js`: plan, productos, estándares y catálogo de KPI.
- `library.js`: cargos y procedimientos.
- `audit.js`: listas de PrimusGFS, OSHA, recorridos y capacitaciones.
- `transport.js`: camiones, conductores y trazabilidad.
- `supabase/schema.sql`: estructura de la base de datos.
- `supabase/functions/assistant/index.ts`: función del asistente de IA.

## Para publicar una versión nueva
Sube los archivos a la rama `main` y a `gh-pages` del repositorio. Cambia el número `?v=` en `index.html` para que el iPhone cargue la versión nueva.
