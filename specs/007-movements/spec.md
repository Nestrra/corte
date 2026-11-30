# Feature Specification: Movimientos e ingresos

**Feature Branch**: `007-movements`

**Created**: 2026-11-29

**Status**: Draft

**Reference**: `docs/design-system.md` → "Movimientos e ingresos (spec 007)", "Pantallas", TabBar y
hoja "Marcar pagado"; lienzo de diseño, fila "v2 · Movimientos e ingresos"; `docs/mvp-spec.md` →
"Fuera del MVP" (saldo del bolsillo); `specs/002-cards/spec.md` → carrusel, archivadas y "hoy" del
servidor; `specs/003-purchases/spec.md` → registrar compra, extractos, "Marcar como pagado" (FR-019)
y deuda total; `specs/004-home-simulator/spec.md` → resumen del ciclo de la tarjeta al frente;
`specs/005-recurring-payments/spec.md` → pestaña Pagos, ocurrencias y hoja "Marcar pagado";
`specs/001-auth/spec.md` → eliminación de la cuenta y zona horaria.

**Input**: User description: "El diseño está en docs/design-system.md (sección "Movimientos e
ingresos (spec 007)")."

## Clarifications

### Session 2026-11-29

- Q: Al marcar un extracto de tarjeta como pagado, ¿se descuenta del saldo disponible? → A: Sí, con
  el mismo interruptor "Descontar de mi saldo" de los pagos recurrentes, activado por defecto;
  encendido crea un gasto con origen "Tarjeta" por el monto pagado. Deshacer el pago lo borra.
- Q: ¿Cómo registra el usuario su saldo inicial? → A: Sin movimientos, el saldo muestra $0 y la
  invitación "Registra tu saldo inicial", que abre un ingreso con concepto "Saldo inicial" y
  etiqueta "Ajuste" ya llenos. "Ajuste" es una etiqueta del sistema (no se puede borrar ni
  renombrar) que suma o resta al saldo pero NO cuenta en los ingresos ni en los gastos del mes.
  Los ajustes posteriores también usan "Ajuste" y pueden ser positivos (ingreso) o negativos
  (gasto).
- Q: ¿Las etiquetas son una lista por tipo o una sola compartida? → A: Por tipo: etiquetas de
  gasto y de ingreso separadas, con "Ajuste" en ambas; "+ Nueva" crea en el tipo actual. El filtro
  del inicio muestra todas las etiquetas usadas.
- Q: ¿Se pueden renombrar o eliminar etiquetas? → A: Las propias se pueden crear siempre; renombrar y
  eliminar solo si la etiqueta no tiene movimientos (si está en uso la app no ofrece esas acciones y
  el API responde 409 `TAG_IN_USE`). Las del sistema ("Ajuste", "Tarjetas" y "Pagos recurrentes")
  no se renombran ni se eliminan. La etiqueta de los gastos de pagos recurrentes se llama "Pagos
  recurrentes".
- Q (plan, 2026-11-29): ¿Dónde se renombran y eliminan las etiquetas? → A: En Perfil → Etiquetas,
  una lista por tipo; las acciones solo aparecen en etiquetas propias sin movimientos. Mantener
  presionado un chip del selector es un atajo opcional a las mismas acciones, también expuesto como
  acciones de accesibilidad.

## User Scenarios & Testing *(mandatory)*

Actor: **usuario** con sesión iniciada (spec 001). "Hoy" es la fecha en su zona horaria según el
servidor (spec 002), no la del teléfono.

Términos usados en esta spec:

- **Movimiento**: un gasto o un ingreso de dinero propio (efectivo, cuenta de ahorros), con valor,
  concepto, fecha y etiqueta. No es una compra con tarjeta: esas siguen en sus extractos (spec 003).
- **Saldo disponible**: suma de todos los ingresos menos todos los gastos del usuario, de cualquier
  fecha y etiqueta (los ajustes incluidos). Puede ser negativo.
- **Etiqueta**: clasifica un movimiento. Cada una pertenece a un tipo (gasto o ingreso). Las
  **del sistema** ("Ajuste", "Tarjetas" y "Pagos recurrentes") no se pueden borrar ni renombrar; las
  **propias** son las iniciales que trae la cuenta y las que crea el usuario, y se pueden renombrar
  o eliminar mientras no tengan movimientos.
- **Ajuste**: etiqueta del sistema presente en los dos tipos. Un movimiento con "Ajuste" cambia el
  saldo pero no cuenta en los ingresos, los gastos ni la diferencia del mes.
- **Origen**: un movimiento creado automáticamente al marcar pagado un extracto ("Tarjeta") o una
  ocurrencia de un pago recurrente ("Pago recurrente"). Los movimientos registrados a mano no
  tienen origen.
- **Resumen del mes**: para un mes calendario, Ingresos (suma de los ingresos sin "Ajuste"),
  Gastos (suma de los gastos sin "Ajuste") y Diferencia (Ingresos − Gastos).

### User Story 1 - Registrar un gasto o un ingreso (Priority: P1)

Como usuario quiero anotar en segundos un gasto o un ingreso con su valor, concepto, fecha y
etiqueta, para saber en qué se va mi dinero.

**Why this priority**: sin movimientos no hay saldo, resumen ni lista; es la base de toda la spec.

**Independent Test**: registrar un gasto de $250.000 "Mercado de la semana" con etiqueta Mercado y
un ingreso de $3.500.000 "Salario" con etiqueta Salario, y verlos en la lista del mes con su signo.

**Acceptance Scenarios**:

1. **Given** el inicio, **When** el usuario toca "Gasto" en el saldo, **Then** se abre "Nuevo
   gasto" con Gasto elegido, el valor vacío, la fecha de hoy y ninguna etiqueta elegida. Con
   "Ingreso" se abre "Nuevo ingreso".
2. **Given** "Nuevo gasto", **When** escribe $250.000, concepto "Mercado de la semana", elige la
   etiqueta Mercado y toca "Guardar gasto", **Then** el movimiento se guarda, la pantalla se
   cierra y aparece en la lista del mes como "−$250.000", y el saldo y el resumen se actualizan sin
   recargar.
3. **Given** "Nuevo gasto", **When** cambia a Ingreso en el selector de tipo, **Then** el título y el
   botón dicen "Nuevo ingreso" y "Guardar ingreso", las etiquetas son las de ingreso y la etiqueta
   elegida se quita si no es de ese tipo (el valor, el concepto y la fecha se conservan).
4. **Given** el formulario, **When** intenta guardar con valor vacío o en cero, concepto vacío, sin
   etiqueta o con una fecha posterior a hoy, **Then** no se guarda y cada campo dice qué falta.
5. **Given** el formulario, **When** toca "+ Nueva", escribe "Mascotas" y confirma, **Then** la
   etiqueta se crea en el tipo actual, queda elegida y aparece en las próximas veces.
6. **Given** que ya existe la etiqueta de gasto "Mascotas", **When** intenta crear "mascotas" como
   gasto, **Then** se le avisa que ya existe y se elige la existente.

---

### User Story 2 - Ver mi saldo y el resumen del mes en el inicio (Priority: P1)

Como usuario quiero abrir la app y ver de inmediato cuánto dinero tengo y cuánto entró y salió este
mes.

**Why this priority**: es la pregunta que responde la nueva pantalla de inicio.

**Independent Test**: con saldo inicial $2.000.000 (Ajuste) el 1 nov, salario $3.500.000 el 25
nov, gasolina $80.000 el 27 nov y mercado $250.000 el 29 nov, el inicio de noviembre muestra
saldo $5.170.000, Ingresos +$3.500.000, Gastos −$330.000 y Diferencia +$3.170.000.

**Acceptance Scenarios**:

1. **Given** los movimientos del Independent Test y hoy 29 nov 2026, **When** el usuario abre el
   inicio, **Then** ve "Saldo disponible $5.170.000", el mes "Noviembre 2026", Ingresos
   "+$3.500.000" en verde, Gastos "−$330.000" y Diferencia "+$3.170.000".
2. **Given** el inicio en noviembre, **When** toca "Mes anterior", **Then** ve el resumen y los
   movimientos de octubre; el saldo no cambia (siempre es el total a hoy).
3. **Given** el inicio en el mes actual, **When** mira "Mes siguiente", **Then** está deshabilitado.
   "Mes anterior" se deshabilita en el mes del movimiento más antiguo (o en el actual si no hay).
4. **Given** un mes sin ingresos ni gastos (solo ajustes o nada), **When** lo ve, **Then** Ingresos,
   Gastos y Diferencia muestran $0 sin signo.
5. **Given** gastos mayores que los ingresos del mes, **When** ve el resumen, **Then** la Diferencia
   lleva "−" (p. ej. "−$120.000").
6. **Given** un saldo negativo, **When** ve el inicio, **Then** el saldo lleva "−" (p. ej.
   "−$45.000").

---

### User Story 3 - Saldo inicial y ajustes (Priority: P1)

Como usuario nuevo quiero cargar el dinero que ya tengo, y más adelante corregir el saldo si no
cuadra, sin que eso cuente como ingreso o gasto del mes.

**Why this priority**: sin saldo inicial el "Saldo disponible" no refleja la realidad desde el
primer día.

**Independent Test**: con una cuenta sin movimientos, registrar el saldo inicial desde la
invitación y comprobar que el saldo cambia pero los Ingresos del mes no.

**Acceptance Scenarios**:

1. **Given** un usuario sin movimientos, **When** abre el inicio, **Then** el saldo muestra $0 y la
   invitación "Registra tu saldo inicial".
2. **Given** la invitación, **When** la toca, **Then** se abre "Nuevo ingreso" con concepto "Saldo
   inicial", etiqueta "Ajuste" y la fecha de hoy ya llenos; solo falta el valor.
3. **Given** que guarda un saldo inicial de $2.000.000, **When** vuelve al inicio, **Then** el saldo
   es $2.000.000, Ingresos sigue en $0 y la invitación desaparece; el movimiento aparece en la
   lista con "+$2.000.000" y la etiqueta Ajuste.
4. **Given** un saldo que no cuadra por $50.000 de más, **When** registra un gasto de $50.000 con
   etiqueta "Ajuste", **Then** el saldo baja $50.000 y los Gastos del mes no cambian.
5. **Given** cualquier formulario de etiquetas, **When** el usuario intenta borrar o renombrar
   "Ajuste", **Then** no puede (no hay esa opción para las etiquetas del sistema).
6. **Given** la etiqueta propia "Mascotas" sin movimientos, **When** el usuario abre Perfil →
   Etiquetas, **Then** la ve en la lista de su tipo con las acciones "Renombrar" y "Eliminar" (esta
   con confirmación). Mantener presionado su chip en el selector de etiquetas ofrece las mismas
   acciones (atajo opcional, también disponible para lectores de pantalla).
7. **Given** una etiqueta propia con al menos un movimiento, **When** la ve en Perfil → Etiquetas o
   mantiene presionado su chip, **Then** no se ofrecen renombrar ni eliminar y la fila dice "En
   uso"; las del sistema dicen "Del sistema". Si de todos modos se pide al servidor, responde 409
   `TAG_IN_USE` y nada cambia.

---

### User Story 4 - Lista de movimientos por día y filtro por etiqueta (Priority: P1)

Como usuario quiero ver los movimientos del mes agrupados por día y filtrar por etiqueta para
entender en qué gasto.

**Why this priority**: es el detalle que explica el resumen.

**Independent Test**: con los movimientos del User Story 2, ver cuatro grupos (Hoy · 29 nov, 27
nov, 25 nov, 1 nov) y, al filtrar por Transporte, solo "Gasolina".

**Acceptance Scenarios**:

1. **Given** movimientos en varios días del mes, **When** el usuario ve la lista, **Then** están
   agrupados por día del más reciente al más antiguo, con encabezados "Hoy · 29 nov", "Ayer · 28
   nov" o "27 nov"; dentro de un día, el último registrado va primero.
2. **Given** la lista, **When** mira una fila, **Then** ve el concepto, la etiqueta, el origen si lo
   tiene ("Tarjeta" o "Pago recurrente") y el monto con "+" en verde si es ingreso o "−" si es
   gasto.
3. **Given** los chips de filtro, **When** toca "Transporte", **Then** solo ve los movimientos del
   mes con esa etiqueta y el chip queda activo; con "Todas" vuelve a verlos todos. El resumen del
   mes y el saldo no cambian con el filtro.
4. **Given** los chips, **When** los mira, **Then** aparecen "Todas" y las etiquetas que tienen al
   menos un movimiento en el mes visible; si existe la misma etiqueta en los dos tipos (p. ej.
   "Ajuste"), aparece una sola vez y filtra los dos.
5. **Given** un filtro activo, **When** cambia de mes y esa etiqueta no tiene movimientos allí,
   **Then** el filtro vuelve a "Todas".
6. **Given** un mes sin movimientos, **When** lo ve, **Then** la lista dice "Sin movimientos".

---

### User Story 5 - Editar y borrar un movimiento (Priority: P2)

Como usuario quiero corregir o borrar un movimiento que anoté mal.

**Why this priority**: los errores de digitación son frecuentes, pero no bloquean el uso básico.

**Independent Test**: editar el valor de un gasto de $80.000 a $85.000 y ver el saldo y el resumen
actualizados; borrarlo y ver que desaparece.

**Acceptance Scenarios**:

1. **Given** un movimiento registrado a mano, **When** el usuario lo toca, **Then** se abre
   "Editar gasto" (o "Editar ingreso") con sus datos, incluido el tipo, y la acción "Eliminar".
2. **Given** la edición, **When** cambia el valor y guarda, **Then** la lista, el resumen y el saldo
   se actualizan; si cambió la fecha a otro mes, el movimiento pasa a ese mes.
3. **Given** la edición, **When** toca "Eliminar" y confirma, **Then** el movimiento se borra y el
   saldo y el resumen se actualizan. Si cancela, no pasa nada.
4. **Given** un movimiento con origen, **When** lo toca, **Then** ve su detalle de solo lectura con
   "Se creó al marcar pagado <extracto o pago>" y un acceso a ese extracto u ocurrencia; para
   quitarlo, el usuario deshace el pago allí.

---

### User Story 6 - Pagos que descuentan del saldo (Priority: P1)

Como usuario quiero que, al marcar pagado un pago recurrente o el extracto de una tarjeta, ese
dinero salga de mi saldo sin tener que anotarlo dos veces.

**Why this priority**: las compras con tarjeta y los pagos fijos son la mayor salida de dinero; sin
esto el saldo queda inflado.

**Independent Test**: marcar pagada la ocurrencia "Gimnasio $120.000" con el interruptor encendido
y ver en la lista un gasto "Gimnasio" de −$120.000 con el origen "Pago recurrente"; deshacer el pago
y ver que el gasto desaparece.

**Acceptance Scenarios**:

1. **Given** la hoja "Marcar pagado" de una ocurrencia, **When** el usuario la abre, **Then** ve el
   interruptor "Descontar de mi saldo" encendido.
2. **Given** la hoja con monto pagado $125.000 y el interruptor encendido, **When** confirma,
   **Then** la ocurrencia queda pagada y se crea un gasto de $125.000 con fecha de hoy, concepto el
   nombre del pago, etiqueta "Pagos recurrentes" y origen "Pago recurrente".
3. **Given** la hoja con el interruptor apagado, **When** confirma, **Then** la ocurrencia queda
   pagada y no se crea ningún movimiento.
4. **Given** la confirmación "Marcar como pagado" de un extracto Por pagar o Vencido, **When** el
   usuario la abre, **Then** ve el mismo interruptor encendido; al confirmar se crea un gasto por el
   monto pagado (su "A pagar"), con fecha de hoy, concepto "Pago <nombre de la tarjeta>", etiqueta
   "Tarjetas" y origen "Tarjeta".
5. **Given** una ocurrencia o un extracto pagado que creó un gasto, **When** el usuario deshace el
   pago, **Then** el gasto se borra y el saldo y el resumen se actualizan.
6. **Given** una compra con tarjeta, **When** el usuario la registra, **Then** el saldo no cambia
   (solo cambia al pagar el extracto).

---

### User Story 7 - Nueva navegación: inicio, Tarjetas, botón central y Pagos (Priority: P1)

Como usuario quiero que el inicio muestre mi dinero y que las tarjetas y los pagos fijos tengan sus
propias pestañas, con un solo botón para registrar cualquier cosa.

**Why this priority**: sin la nueva navegación las funciones de tarjetas quedarían inaccesibles al
sacarlas del inicio.

**Independent Test**: recorrer las cinco pestañas y el botón central y llegar a registrar un gasto,
un ingreso y una compra con tarjeta, ver los extractos y abrir "Archivadas".

**Acceptance Scenarios**:

1. **Given** cualquier pestaña, **When** el usuario toca el botón central, **Then** se abre la hoja
   "¿Qué quieres registrar?" con Gasto, Ingreso y Compra con tarjeta, y "Cancelar"; se cierra con
   el gesto o tocando fuera.
2. **Given** la hoja, **When** elige Gasto o Ingreso, **Then** se abre el registro con ese tipo;
   con Compra con tarjeta, se abre "Registrar compra" (spec 003) con la tarjeta al frente de la
   pestaña Tarjetas (la primera activa si nunca la abrió).
3. **Given** la hoja sin tarjetas activas, **When** elige Compra con tarjeta, **Then** ve "Agrega tu
   primera tarjeta" (EmptyCards).
4. **Given** la pestaña Tarjetas con tarjetas activas, **When** la abre, **Then** ve "Tarjetas" con
   "Agregar", el carrusel, el resumen del ciclo de la tarjeta al frente (próximo pago, próximo
   corte, tope del ciclo y "Deuda total"), los botones "Registrar compra" y "Ver extractos", y
   "Archivadas (n)" si hay archivadas.
5. **Given** la pestaña Tarjetas, **When** desliza el carrusel, **Then** el resumen, "Registrar
   compra" y "Ver extractos" pasan a la nueva tarjeta al frente.
6. **Given** la pestaña Pagos, **When** la abre, **Then** ve los pagos recurrentes con la sección
   del mes (spec 005), sin cambios de comportamiento.
7. **Given** el inicio, **When** lo abre, **Then** ya no ve el carrusel de tarjetas ni los pagos del
   mes; ve el saludo con la campana, el saldo, el mes con su resumen, los filtros y la lista.

---

### User Story 8 - Mis movimientos son solo míos (Priority: P1)

Como usuario quiero que nadie más vea, cambie ni borre mis movimientos ni mis etiquetas.

**Why this priority**: la app maneja finanzas de varias personas de una familia (constitución III).

**Independent Test**: con dos cuentas, comprobar que una no puede listar, ver, editar ni borrar
movimientos o etiquetas de la otra, ni usar una etiqueta ajena.

**Acceptance Scenarios**:

1. **Given** dos usuarios con movimientos, **When** cada uno abre el inicio, **Then** solo ve los
   suyos, su saldo y su resumen.
2. **Given** el identificador de un movimiento de otro usuario, **When** un usuario intenta verlo,
   editarlo o borrarlo, **Then** recibe "no encontrado" y nada cambia.
3. **Given** una etiqueta propia de otro usuario, **When** un usuario intenta usarla en un
   movimiento, **Then** se rechaza.
4. **Given** un usuario que elimina su cuenta, **When** se completa, **Then** se borran todos sus
   movimientos y etiquetas propias.

### Edge Cases

- **Movimiento de un mes anterior**: se puede registrar con cualquier fecha pasada; cambia el saldo
  de hoy y el resumen de su mes, y amplía hasta ese mes el límite de "Mes anterior".
- **Fecha futura**: no se permite; los gastos o ingresos programados son de v2.
- **Cambio de tipo al editar**: un gasto puede pasar a ingreso; su etiqueta debe ser del nuevo tipo
  (se pide elegir una si la anterior no lo es).
- **Etiqueta propia con movimientos**: no se renombra ni se elimina mientras tenga al menos un
  movimiento (incluidos los de otros meses); al borrar o mover su último movimiento vuelve a
  permitirlo.
- **Renombrar a un nombre existente**: se rechaza si ya hay otra etiqueta del mismo tipo con ese
  nombre (sin distinguir mayúsculas ni tildes).
- **Nombre de etiqueta**: 1–20 caracteres tras recortar espacios, única por tipo sin distinguir
  mayúsculas ni tildes; un nombre igual al de una etiqueta del sistema del mismo tipo se trata como
  esa etiqueta.
- **Origen de una ocurrencia o un extracto pagados antes de esta spec**: no crean movimientos
  retroactivos; si el usuario deshace y vuelve a marcar el pago, sí.
- **Deshacer un pago cuyo gasto ya no existe**: no puede pasar (los movimientos con origen no se
  borran a mano); deshacer siempre borra exactamente el gasto que creó.
- **Pago recurrente eliminado o tarjeta archivada**: los gastos con origen ya creados se conservan;
  su detalle sigue mostrando el origen aunque el acceso lleve a una pantalla de solo lectura.
- **Monto pagado editado en la ocurrencia** (spec 005): el gasto creado usa el monto pagado
  confirmado.
- **Extracto pagado cuyo "A pagar" cambia después** (spec 003 FR-019 y siguientes): el gasto
  conserva el monto pagado registrado al confirmar.
- **Saldo o montos muy grandes**: el saldo y los montos del resumen se achican para caber en una
  línea, sin cortar cifras.
- **Sin conexión o error al guardar**: el formulario conserva lo escrito, muestra el error y deja
  reintentar; no se crean movimientos duplicados por tocar "Guardar" dos veces.
- **Pagos desde versiones anteriores de la app**: los teléfonos con una versión anterior a esta
  spec no muestran el interruptor; sus pagos de extractos y ocurrencias no descuentan del saldo (no
  crean gastos que el usuario no ve).
- **Cambio de día con la app abierta**: "Hoy" y "Ayer" en los encabezados y el límite de fecha se
  calculan con el "hoy" del servidor al cargar.

## Requirements *(mandatory)*

### Functional Requirements

**Movimientos**

- **FR-001**: El usuario MUST poder registrar un movimiento con tipo (gasto o ingreso), valor
  (entero en pesos, mayor que 0 y hasta $9.999.999.999), concepto (1–60 caracteres tras recortar
  espacios), fecha (por defecto hoy, MUST NOT ser posterior a hoy) y una etiqueta de ese tipo
  (obligatoria).
- **FR-002**: El usuario MUST poder editar tipo, valor, concepto, fecha y etiqueta de un movimiento
  registrado a mano, y eliminarlo con confirmación.
- **FR-003**: Los movimientos con origen MUST NOT poder editarse ni eliminarse directamente; su
  detalle MUST mostrar el origen y llevar al extracto u ocurrencia que los creó.
- **FR-004**: Guardar un movimiento MUST ser seguro ante envíos repetidos del mismo formulario (un
  doble toque no crea dos movimientos).

**Saldo y resumen**

- **FR-005**: El sistema MUST calcular el saldo disponible como la suma de todos los ingresos menos
  todos los gastos del usuario, incluidos los de "Ajuste" y los que tienen origen. Puede ser
  negativo.
- **FR-006**: El sistema MUST calcular, para un mes calendario en la zona del usuario, Ingresos y
  Gastos (sumas de los movimientos de ese tipo y mes, excluyendo los de la etiqueta "Ajuste") y
  Diferencia = Ingresos − Gastos.
- **FR-007**: Sin movimientos, el inicio MUST mostrar saldo $0 y la invitación "Registra tu saldo
  inicial", que abre un ingreso con concepto "Saldo inicial", etiqueta "Ajuste" y fecha de hoy
  prellenados. La invitación MUST desaparecer cuando exista al menos un movimiento.
- **FR-008**: Los montos de movimientos, del resumen y del saldo MUST mostrar el signo junto al
  color: "+" en verde para ingresos y valores positivos del resumen, "−" para gastos y valores
  negativos; cero sin signo (design-system, regla 7).

**Etiquetas**

- **FR-009**: Cada cuenta MUST tener las etiquetas del sistema "Tarjetas" y "Pagos recurrentes" (de
  gasto) y "Ajuste" (en los dos tipos), que MUST NOT poder borrarse ni renombrarse, y las etiquetas
  propias iniciales: de gasto Mercado, Transporte, Servicios, Restaurantes, Salud, Hogar,
  Entretenimiento y Otros; de ingreso Salario y Otros.
- **FR-010**: El usuario MUST poder crear etiquetas propias en el tipo actual desde "+ Nueva", con
  nombre de 1–20 caracteres, único por tipo sin distinguir mayúsculas ni tildes; si el nombre ya
  existe, se usa la existente. Crear MUST estar permitido siempre.
- **FR-010a**: El usuario MUST poder renombrar (mismas reglas de nombre) o eliminar una etiqueta
  propia solo si no tiene movimientos; si tiene, la app MUST NOT ofrecer esas acciones y el servidor
  MUST responder 409 con el código `TAG_IN_USE` sin cambiar nada. Las etiquetas del sistema MUST NOT
  poder renombrarse ni eliminarse.
- **FR-010b**: Perfil MUST tener la pantalla "Etiquetas", con las etiquetas de gasto y de ingreso por
  separado; cada fila muestra el nombre y, según el caso, "Del sistema", "En uso" o las acciones
  "Renombrar" y "Eliminar". Mantener presionado un chip del selector de etiquetas MAY ofrecer las
  mismas acciones, y entonces MUST exponerlas también como acciones de accesibilidad.
- **FR-011**: "Tarjetas" y "Pagos recurrentes" MUST poder usarse también en movimientos registrados a mano.

**Lista y filtro**

- **FR-012**: El inicio MUST listar los movimientos del mes visible agrupados por día, del más
  reciente al más antiguo (dentro del día, el último registrado primero), con encabezados "Hoy ·
  <d mmm>", "Ayer · <d mmm>" o "<d mmm>".
- **FR-013**: Cada fila MUST mostrar concepto, etiqueta, origen cuando aplica ("Tarjeta" o "Pago
  recurrente") y monto con signo.
- **FR-014**: El usuario MUST poder filtrar la lista por una etiqueta entre las que tienen
  movimientos en el mes visible, más "Todas"; las etiquetas con el mismo nombre en los dos tipos se
  muestran y filtran como una. El filtro MUST NOT cambiar el saldo ni el resumen. Al cambiar a un
  mes sin movimientos de la etiqueta activa, el filtro vuelve a "Todas".
- **FR-015**: El usuario MUST poder cambiar de mes entre el del movimiento más antiguo (o el actual
  si no hay) y el actual; los botones se deshabilitan en los límites.

**Pagos que descuentan del saldo**

- **FR-016**: La hoja "Marcar pagado" de una ocurrencia (spec 005) MUST incluir el interruptor
  "Descontar de mi saldo", encendido por defecto. Encendido, confirmar MUST crear, en la misma
  operación, un gasto por el monto pagado, con fecha de hoy, concepto el nombre del pago, etiqueta
  "Pagos recurrentes" y origen "Pago recurrente".
- **FR-017**: La confirmación "Marcar como pagado" de un extracto (spec 003 FR-019) MUST incluir el
  mismo interruptor, encendido por defecto. Encendido, confirmar MUST crear, en la misma operación,
  un gasto por el monto pagado, con fecha de hoy, concepto "Pago <nombre de la tarjeta>", etiqueta
  "Tarjetas" y origen "Tarjeta".
- **FR-018**: Deshacer el pago de una ocurrencia o de un extracto MUST borrar, en la misma
  operación, el gasto que ese pago creó, si lo creó.
- **FR-019**: Registrar, editar o borrar compras con tarjeta MUST NOT cambiar el saldo disponible.

**Navegación y pantallas**

- **FR-020**: La barra inferior MUST tener Inicio, Tarjetas, el botón central "Registrar", Pagos y
  Perfil. El botón central MUST abrir la hoja con Gasto, Ingreso y Compra con tarjeta.
- **FR-021**: El inicio MUST mostrar el saludo con la campana (spec 006), el saldo con los botones
  Gasto e Ingreso, el selector de mes con Ingresos, Gastos y Diferencia, los filtros y la lista. El
  carrusel, el resumen del ciclo y los pagos del mes MUST NOT aparecer en el inicio.
- **FR-022**: La pestaña Tarjetas MUST mostrar "Agregar", el carrusel (o EmptyCards), el resumen del
  ciclo de la tarjeta al frente con su "Deuda total" (spec 003), "Registrar compra" y "Ver
  extractos" de esa tarjeta, y "Archivadas (n)" solo si hay tarjetas archivadas.
- **FR-023**: "Compra con tarjeta" MUST abrir "Registrar compra" con la última tarjeta al frente de
  la pestaña Tarjetas, o la primera activa si no hay una recordada; sin tarjetas activas, MUST
  mostrar EmptyCards.
- **FR-024**: La pestaña Pagos MUST mostrar los pagos recurrentes con la sección del mes (spec 005).
- **FR-025**: Toda la UI de esta spec MUST seguir `docs/design-system.md` (constitución IX).

**Aislamiento y datos**

- **FR-026**: Toda lectura y escritura de movimientos y etiquetas MUST limitarse al usuario de la
  sesión; los de otro usuario MUST responder "no encontrado" y una etiqueta ajena MUST rechazarse
  al guardar un movimiento.
- **FR-027**: Eliminar la cuenta MUST borrar todos los movimientos y etiquetas propias del usuario.
- **FR-028**: Los montos MUST guardarse como enteros en pesos y las fechas de movimiento como fechas
  sin hora, calculadas en la zona del usuario (constitución IV).

### Key Entities

- **Movimiento (Movement)**: pertenece a un usuario. Tipo (gasto o ingreso), valor (entero en
  pesos), concepto, fecha, etiqueta, origen opcional (extracto u ocurrencia que lo creó) y fecha de
  creación (para ordenar dentro del día).
- **Etiqueta (Tag)**: pertenece a un usuario. Tipo (gasto o ingreso), nombre y si es del sistema
  (no se borra ni renombra). "Ajuste" está marcada como excluida del resumen del mes.
- **Ocurrencia de pago recurrente** (spec 005) y **Extracto** (spec 003): al pagarse pueden quedar
  ligados a un único gasto con origen.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un usuario registra un gasto desde el inicio (botón Gasto o botón central) en menos de
  15 segundos y con no más de 4 toques además de escribir valor y concepto.
- **SC-002**: Con los movimientos del User Story 2, el inicio muestra exactamente saldo $5.170.000,
  Ingresos +$3.500.000, Gastos −$330.000 y Diferencia +$3.170.000.
- **SC-003**: El 100% de los pagos marcados con el interruptor encendido crean exactamente un gasto,
  y el 100% de los pagos deshechos lo borran; el saldo vuelve al valor anterior al pago.
- **SC-004**: El saldo y el resumen reflejan un movimiento nuevo, editado o borrado en menos de 1
  segundo tras guardar, sin recargar a mano.
- **SC-005**: En las pruebas de aislamiento, un usuario no puede leer, listar, modificar ni borrar
  ningún movimiento ni etiqueta de otro (0 fugas).
- **SC-006**: Todas las funciones de tarjetas disponibles antes de esta spec (agregar, ver ciclo,
  registrar compra, ver extractos, archivadas) siguen alcanzables en 2 toques o menos desde la
  pestaña Tarjetas.
- **SC-007**: El 100% de los montos de movimientos, saldo y resumen muestran su signo junto al color.

## Assumptions

- Los movimientos son dinero propio de un solo "bolsillo" por usuario; varias cuentas o bolsillos,
  transferencias entre ellos y divisas son de v2.
- La etiqueta de los gastos con origen es fija ("Tarjetas" o "Pagos recurrentes"); elegir otra etiqueta
  por pago recurrente es de v2.
- Reordenar o poner color a las etiquetas, reasignar movimientos de una etiqueta a otra, buscar por concepto, adjuntar
  recibos, estadísticas por etiqueta y gastos programados son de v2.
- La lista muestra todos los movimientos del mes sin paginar; el uso familiar no supera unos cientos
  por mes.
- El saldo se calcula a partir de los movimientos; no hay conciliación con el banco.
- "Registrar compra", extractos, archivadas, el resumen del ciclo y la deuda total reutilizan las
  pantallas y reglas de las specs 002–004; solo cambia desde dónde se abren.
- La hoja "Marcar pagado" de ocurrencias y la confirmación de extractos conservan el resto de su
  comportamiento (spec 003 y 005).
- La "tarjeta al frente" recordada para "Compra con tarjeta" se guarda en el teléfono; no se
  sincroniza entre dispositivos.
- `docs/mvp-spec.md` incorpora esta funcionalidad como HU-09 (movimientos, saldo y resumen) y HU-10
  (pagos que descuentan del saldo y nueva navegación) al cerrar la spec, y saca el saldo del
  bolsillo de "Fuera del MVP".
