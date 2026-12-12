# Carga histórica de cheques emitidos
En **Cheques → Registrar cheque**, seleccionar **Carga histórica desde Excel**
únicamente para los cheques emitidos antes del 12/12/2026 de la planilla
anterior. Dejar el número y el banco en blanco cuando no consten; registrar
el beneficiario, el monto y las dos fechas tal como aparecen en la planilla.
Usar «Emitido» para los pendientes; no dar por pagado ningún cheque por fecha.

El registro muestra «Sin número» y se puede completar luego desde su ficha.
La carga comprueba si ya existe otro cheque con el mismo beneficiario, monto y
fechas de emisión y vencimiento. Si alerta de un posible duplicado, revisar
la ficha antes de continuar. Una carga normal sigue exigiendo el número.

## Prueba en un entorno de prueba
1. Crear un cheque emitido de ejemplo anterior al corte, sin número; sin marcar
   la casilla, no debe guardar.
2. Marcar la casilla y guardar. Debe figurar «Sin número», pendiente, con el
   monto y vencimiento originales. Repetir los datos y verificar que avise del
   posible duplicado y que no aparezca un segundo registro.
3. Probar una emisión del 12/12/2026 y un cheque recibido sin número: la
   excepción no se aplica. Verificar que una carga normal con número funciona.
4. En la ficha de un registro de ejemplo sin número, cargar su número de prueba
   y verificar que aparece en el listado y en la exportación.

`node --test scripts/legacy-cheques.test.mjs` (Node 22.18+).
No requiere cambiar las reglas de Firestore ni publicar datos del Excel.
Una vez terminada la migración, se puede retirar la opción de carga histórica.
