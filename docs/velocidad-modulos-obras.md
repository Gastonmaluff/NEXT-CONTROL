# Carga de módulos y fichas de obra

- Cada pantalla administrativa se carga cuando se abre. El menú sigue
  disponible mientras carga el módulo; las rutas y sus permisos no cambian.
- Control muestra las secciones disponibles sin esperar el resultado más
  lento. El listado de Finanzas agrupa consultas por ID de obra, en tandas
  de hasta 30, y arranca en paralelo las lecturas de proveedores, clientes
  y cheques. La ficha sigue actualizando sus movimientos en segundo plano.
- Avance inicia las lecturas independientes de cuadrillas, tareas y
  jornadas a la vez que carga las obras. En una ficha, consulta la actividad
  en paralelo con los rubros y partes. Finanzas carga la herramienta de
  Excel al pedir una exportación, no al abrir la ficha.
- No cambia los cálculos, las rutas, las reglas de Firebase ni los datos.
  Esta rama no incorpora las mejoras de formato o de enlaces directos.

## Comprobaciones antes de publicar

1. Con cuenta administradora, navegar a Control, Avance y Finanzas, abrir
   una ficha de cada módulo y volver al listado. Comparar montos, movimientos,
   partes y filtros con el original. Exportar el Excel de la ficha.
2. Comprobar que el perfil instalador no pueda abrir Finanzas o Cheques
   mediante la navegación ni accediendo a su ruta.
3. `npm run build`, `node --test scripts/facility.test.mjs`, y el benchmark
   local de Control descrito en `docs/control-carga.md`.

En tres pruebas locales de Control, con 14 obras y latencias simuladas,
la mediana del título al entrar bajó de 1.087 ms a 46 ms y la del bloque
financiero de 1.473 ms a 727 ms, con los mismos resultados. Estos tiempos
no incluyen la red ni los datos de producción.
