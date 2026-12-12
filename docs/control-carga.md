# Tiempo de carga de Control

Control es una página React/Vite con Firebase Firestore. No usa Supabase y este cambio no requiere SQL, índices compuestos ni cambios en las reglas de Firestore.

La carga inicial anterior encadenaba obras, cobros por obra y cuadrillas antes de mostrar el tablero. Además, instalación y caja podían solicitarse dos veces al cambiar las obras y luego terminar el indicador de carga. El cambio muestra el encabezado de inmediato e indica cuáles cifras todavía no están disponibles. Cuadrillas, obras, caja independiente e instalaciones empiezan sin esperar entre sí. Con los IDs de las obras visibles, los movimientos y cobros se consultan en grupos de hasta 30; los permisos, el orden previo por obra y los cálculos se conservan. No se descartan movimientos por fecha: los costos históricos siguen siendo necesarios para el resultado por obra.

## Medición local

Mediana de tres montajes por versión, alternando el orden, sobre 14 obras ficticias. Se abrió el componente real de Control en un DOM local con la ruta `/control`, administrador simulado y las mismas demoras fijas para los repositorios (200–380 ms). Se contó desde el montaje hasta el primer texto de cada indicador. No son tiempos de producción ni incluyen descarga del sitio o inicio de sesión.

| Elemento | Antes | Después |
| --- | ---: | ---: |
| Encabezado de Control | 1.060 ms | 30 ms |
| Ventas del mes | 1.061 ms | 319 ms |
| Instalaciones de la semana | 1.415 ms | 376 ms |
| Resultado parcial por obra | 1.448 ms | 709 ms |

En el escenario, las lecturas de cobros bajaron de 14 a 1 y las de movimientos, de 28 a 1 (incluye las solicitudes repetidas observadas en el montaje anterior). Los importes de ventas y resultado parcial y el valor de instalaciones coincidieron entre versiones.

Para repetir el escenario (sin Firebase de producción):

```sh
npm ci
npm install --prefix /tmp/next-control-bench --no-save happy-dom
CONTROL_BENCH_DOM=/tmp/next-control-bench/node_modules/happy-dom/lib/index.js npm exec -- node scripts/benchmark-control.mjs 01af0a36b0b88a19d16400d92655e68bcfa469c9
```

La referencia tiene que existir en el historial local. Para una comprobación manual, abrí Control con un administrador y recargá con caché desactivada o red ralentizada: el encabezado debe aparecer antes que los importes. Verificá ventas, obra y caja contra la versión anterior con el mismo mes y datos. Probá también un rol no financiero y una consulta que falle: el panel no debe simular que se recibió un cero por un error de red.
