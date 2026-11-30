# Quickstart / Guía de validación: spec 007

Valida la spec de punta a punta. Contratos en [contracts/](./contracts/), modelo en
[data-model.md](./data-model.md), decisiones en [research.md](./research.md). Los bloques A son
automáticos (CI); los B, manuales.

## Preparación

```bash
pnpm install
pnpm db:up
pnpm --filter api db:migrate         # aplica la migración movements
pnpm --filter api dev
```

```bash
API=http://localhost:3000/api/v1
TOKEN=$(curl -s -X POST $API/auth/register -H 'Content-Type: application/json' \
  -d '{"name":"Ana","email":"ana7@ejemplo.com","password":"clave-segura-1"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).accessToken')
AUTH="Authorization: Bearer $TOKEN"
JSON='Content-Type: application/json'
tag() { curl -s $API/tags -H "$AUTH" | node -pe "JSON.parse(require('fs').readFileSync(0)).find(t=>t.type==='$1'&&t.name==='$2').id"; }
```

## A1. Dominio (R1, R2, R10)

```bash
pnpm --filter @corte/domain test:cov   # cobertura ≥ 95%
```

Esperado: `movements.test.ts` cubre el criterio de la spec (saldo inicial 2.000.000 como ajuste,
salario 3.500.000, gasolina 80.000, mercado 250.000 → saldo 5.170.000, ingresos 3.500.000, gastos
330.000, diferencia +3.170.000), ajustes negativos, saldo negativo, cero sin signo, "Hoy" / "Ayer"
/ fecha y cambio de mes y de año, orden dentro del día, `tagNameKey("  Mascótas ") ===
"mascotas"` y fecha futura rechazada.

## A2. E2e del API

```bash
pnpm --filter api test:e2e -- movements tags movement-payments movements-isolation summary
```

Cubren: criterios de la spec, `TAG_IN_USE`, `TAG_SYSTEM`, `TAG_NAME_TAKEN`, `MOVEMENT_HAS_ORIGIN`,
reintento con el mismo `id`, un solo gasto por pago (pagar dos veces, carrera de dos `POST`
concurrentes), deshacer borra el gasto, `deductFromBalance: false`, pago sin cuerpo que no crea gasto, aislamiento con dos usuarios en
movimientos y etiquetas, borrado de la cuenta y que `/summary` conserva `cards` y `recurring`.

## B1. Etiquetas (FR-009, FR-010, FR-010a; R3–R5)

1. `curl -s $API/tags -H "$AUTH"` → 14 etiquetas: de gasto Ajuste, Tarjetas, Pagos recurrentes
   (`system` no nulo) y Mercado … Otros; de ingreso Ajuste, Salario, Otros. Repetir la llamada no
   crea más.
2. `POST /tags {"type":"expense","name":"Mascotas"}` → 201; repetir con `"mascotas"` → 200 con el
   mismo id.
3. `PATCH /tags/<Mascotas> {"name":"Perros"}` → 200. `DELETE` de una etiqueta del sistema → 409
   `TAG_SYSTEM`.

## B2. Saldo y resumen (historias 1–3; criterio SC-002)

Con hoy 29 nov 2026 (o ajustando las fechas al mes actual):

```bash
curl -s -X POST $API/movements -H "$AUTH" -H "$JSON" -d "{\"type\":\"income\",\"amount\":2000000,\"concept\":\"Saldo inicial\",\"date\":\"2026-11-01\",\"tagId\":\"$(tag income Ajuste)\"}"
curl -s -X POST $API/movements -H "$AUTH" -H "$JSON" -d "{\"type\":\"income\",\"amount\":3500000,\"concept\":\"Salario\",\"date\":\"2026-11-25\",\"tagId\":\"$(tag income Salario)\"}"
curl -s -X POST $API/movements -H "$AUTH" -H "$JSON" -d "{\"type\":\"expense\",\"amount\":80000,\"concept\":\"Gasolina\",\"date\":\"2026-11-27\",\"tagId\":\"$(tag expense Transporte)\"}"
curl -s -X POST $API/movements -H "$AUTH" -H "$JSON" -d "{\"type\":\"expense\",\"amount\":250000,\"concept\":\"Mercado de la semana\",\"date\":\"2026-11-29\",\"tagId\":\"$(tag expense Mercado)\"}"
curl -s "$API/summary" -H "$AUTH"          # balance 5170000, month.totals 3500000 / 330000 / 3170000
curl -s "$API/movements?month=2026-11" -H "$AUTH"   # 4 movimientos, mismos totals, chips Ajuste, Salario, Transporte, Mercado
```

- Con `&tagId=<Transporte>` solo llega "Gasolina" y los `totals` no cambian.
- `PATCH /tags/<Mercado>` → 409 `TAG_IN_USE`.
- Un movimiento con fecha de mañana → 422 `date` `FUTURE`.

## B3. Pagos que descuentan (historia 6; FR-016 – FR-018, SC-003)

1. Con un pago recurrente "Gimnasio" de $120.000 y su ocurrencia del mes:
   `POST /occurrences/<id>/payment {"amount":125000,"deductFromBalance":true}` → en `/movements` aparece "Gimnasio" −125.000
   con `origin.kind = recurring` y etiqueta Pagos recurrentes; el saldo baja 125.000.
2. Repetir el `POST` → no aparece un segundo gasto.
3. `PATCH` o `DELETE /movements/<ese id>` → 409 `MOVEMENT_HAS_ORIGIN`.
4. `DELETE /occurrences/<id>/payment` → el gasto desaparece y el saldo vuelve.
5. `{"deductFromBalance":false}`, o solo `{"amount":125000}` como las apps anteriores → pagada sin
   gasto.
6. Con una tarjeta y un extracto Por pagar: `POST /statements/<id>/payment` sin cuerpo → pagado sin
   gasto (compatibilidad). Deshacer y repetir con `{"deductFromBalance":true}` → gasto
   "Pago <tarjeta>" con etiqueta Tarjetas por el "A pagar"; deshacer lo borra. Registrar una compra
   no cambia el saldo.

## B4. App en iOS y Android (manual; historias 1–8)

Con la app de esta rama en el development build 0.1.0 (sin cambios nativos):

1. Cuenta nueva: el inicio muestra $0 y "Registra tu saldo inicial"; tocarla abre "Nuevo ingreso"
   con "Saldo inicial" y Ajuste. Guardar → saldo cambia, Ingresos sigue en $0.
2. Registrar gasto e ingreso desde BalanceCard y desde el botón central; cambiar de tipo en el
   SegmentedControl conserva valor, concepto y fecha y quita la etiqueta si no aplica. "+ Nueva"
   crea y elige la etiqueta. Un doble toque en "Guardar" crea un solo movimiento.
3. Lista agrupada por día con "Hoy" / "Ayer", signos y colores; filtro por chip y "Todas"; cambiar
   de mes (límites deshabilitados).
4. Editar y borrar un movimiento a mano; abrir uno con origen (solo lectura y enlace al pago).
5. Marcar pagado un recurrente y un extracto con el interruptor encendido y apagado; deshacer.
6. Pestaña Tarjetas: carrusel, resumen con Deuda total, "Registrar compra", "Ver extractos",
   "Archivadas (n)". Compra con tarjeta desde el botón central usa la tarjeta al frente; sin
   tarjetas, EmptyCards.
7. Perfil → Etiquetas: "Del sistema", "En uso", renombrar y eliminar una propia sin uso;
   mantener presionado un chip propio sin uso en el formulario ofrece lo mismo (y VoiceOver /
   TalkBack lo anuncia como acciones).
8. Accesibilidad: lectura de MovementRow ("Mercado de la semana, Mercado, gasto de $250.000"),
   áreas de 44, contraste de BalanceCard.
