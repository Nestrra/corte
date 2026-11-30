# Corte · Sistema de diseño

Referencia visual de la app. Las specs citan este documento en lugar de repetirlo.
Diseño de referencia: https://claude.ai/artifact/9ipVusGjR4hUvszf7tMRy7 (la fila "v2 · Movimientos e
ingresos" es el diseño aprobado de la spec 007: inicio con movimientos, registrar gasto o ingreso, botón
central y pestaña Tarjetas).

## Reglas

1. Toda la UI usa tokens del tema. No se escriben colores, tamaños ni espaciados sueltos en los componentes.
2. El texto cumple contraste WCAG AA (4.5:1; 3:1 desde 24 px).
3. Las áreas táctiles miden mínimo 44 × 44 px.
4. Los montos usan números tabulares (`fontVariant: ['tabular-nums']`).
5. Los estados nunca se comunican solo con color: siempre llevan texto (Pagado, Pendiente, Vencido).
6. Modo oscuro: pendiente de diseño; los tokens se nombran por rol para poder agregarlo sin tocar componentes.
7. En los montos de movimientos el signo siempre acompaña al color: ingresos con "+" en `success`, gastos con "−" (signo menos, U+2212) en `text`. Nunca se usa el color sin el signo ni el signo sin su color.

## Colores

| Token | Valor | Uso |
| --- | --- | --- |
| `bg` | `#F6F7F9` | Fondo de pantalla |
| `surface` | `#FFFFFF` | Paneles, listas, tab bar |
| `border` | `#E4E7EC` | Bordes de paneles |
| `divider` | `#F2F4F7` | Separadores dentro de listas |
| `text` | `#101828` | Texto principal |
| `textSecondary` | `#475467` | Etiquetas y texto secundario |
| `textTertiary` | `#667085` | Fechas, tabs inactivos |
| `primary` | `#4F46E5` | Acento: botón principal, barras de progreso |
| `primaryStrong` | `#3730A3` | Texto sobre `primarySoft`, tab activo |
| `primarySoft` | `#EEF0FF` | Botones secundarios, fondo de barras |
| `success` / `successSoft` | `#067647` / `#ECFDF3` | Pagado |
| `warning` / `warningSoft` | `#B54708` / `#FFFAEB` | Pendiente, próximo pago, tope ≥ 70% |
| `danger` / `dangerSoft` | `#B42318` / `#FEF3F2` | Vencido, tope ≥ 100% |
| `onPrimary` | `#FFFFFF` | Texto sobre `primary` (botón principal) |

### Degradado del saldo (spec 007)

`balanceGradient`: `#312E81` → `#4F46E5`, diagonal como las tarjetas (`cardGradient`). Solo lo usa
BalanceCard. Texto `onPrimary` (11,42 sobre `#312E81`, 6,29 sobre `#4F46E5`); la etiqueta "Saldo
disponible" va en `onPrimary` al 85% (5,00 en el extremo claro).

### Colores de tarjeta

El usuario elige uno al crear la tarjeta. Se guarda la clave, no los valores. Cada tarjeta es un
degradado diagonal (`expo-linear-gradient`) del primer color, arriba a la izquierda, al segundo,
abajo a la derecha. Cada color define su texto principal (`text`) y secundario (`textSecondary`).

| Clave | Nombre | Degradado | `text` | `textSecondary` |
| --- | --- | --- | --- | --- |
| `negro` | Negro | `#111827` → `#4B5563` | `#FFFFFF` | `rgba(255,255,255,0.8)` |
| `morado` | Morado | `#4C1D95` → `#7E22CE` | `#FFFFFF` | `rgba(255,255,255,0.8)` |
| `amarillo` | Amarillo | `#F59E0B` → `#FDE047` | `#1F1300` | `rgba(31,19,0,0.8)` |
| `naranja` | Naranja | `#9A3412` → `#C2410C` | `#FFFFFF` | `rgba(255,255,255,0.95)` |
| `verde` | Verde | `#14532D` → `#15803D` | `#FFFFFF` | `rgba(255,255,255,0.95)` |
| `marron` | Marrón | `#451A03` → `#78350F` | `#FFFFFF` | `rgba(255,255,255,0.8)` |

Contraste calculado (WCAG) en el peor extremo de cada degradado: principal ≥ 5,02 y secundario
≥ 4,70 (AA). Con 80% de opacidad el secundario no alcanza 4,5 sobre el extremo claro de `naranja`
(3,85) ni de `verde` (3,82); por eso esos dos usan 95%.

| Clave | Principal (mín.) | Secundario (mín.) |
| --- | --- | --- |
| `negro` | 7,56 | 5,55 |
| `morado` | 6,98 | 4,98 |
| `amarillo` | 8,49 | 5,76 |
| `naranja` | 5,18 | 4,84 |
| `verde` | 5,02 | 4,70 |
| `marron` | 9,07 | 6,45 |

## Tipografía

Plus Jakarta Sans (600, 700) para títulos y montos; Inter (400, 500, 600) para el resto.

| Token | Fuente | Tamaño / línea | Peso |
| --- | --- | --- | --- |
| `amount` | Plus Jakarta Sans | 32 / 40 | 700 |
| `title` | Plus Jakarta Sans | 24 / 32 | 700 |
| `section` | Plus Jakarta Sans | 20 / 28 | 700 |
| `body` | Inter | 16 / 24 | 400 |
| `bodyStrong` | Inter | 15 / 22 | 600 |
| `secondary` | Inter | 14 / 20 | 400 |
| `caption` | Inter | 12 / 16 | 500 |
| `tab` | Inter | 11 / 14 | 500 (600 activo) |
| `amountLarge` (spec 007) | Plus Jakarta Sans | 40 / 48 | 700 |
| `amountCompact` (spec 007) | Plus Jakarta Sans | 15 / 22 | 700 |

## Espaciado y radios

- Escala de espaciado: `4, 8, 12, 16, 20, 24, 32, 48`. Margen lateral de pantalla: 20. Separación entre secciones: 28.
- Radios: `8` chips · `12` botones e inputs · `16` paneles · `24` tarjetas · `full` botones redondos.

## Interacción

| Token | Valor | Uso |
| --- | --- | --- |
| `interaction.pressedOpacity` | `0.7` | Opacidad de un control pulsado o deshabilitado (p. ej. `Button`) |
| `interaction.staleOpacity` | `0.85` | Valores de una simulación que se recalcula; solo sobre `text`, `textSecondary` y `primaryStrong` (siguen en AA: 5,17 el peor par). No se usa en avisos ni StatusChip |

## Componentes base

- **CreditCardView**: proporción 1,586:1 (formato de tarjeta bancaria), radio 24, degradado del color de tarjeta con su `text` y `textSecondary`. Muestra nombre, últimos 4 dígitos, cupo disponible y "Corte día X · Pago día Y". Toque → detalle de la tarjeta.
- **CardCarousel**: con una sola tarjeta, ancho = pantalla − 40, centrada. Con varias, ancho = pantalla − 56 y separación de 20, de modo que asoman 16 px de la siguiente; snap alineado al margen izquierdo de 20 (la última descansa en el margen derecho). Indicador de puntos (el activo más ancho).
- **CycleSummary** (spec 004): panel del ciclo de la tarjeta al frente: próximo pago (monto, "Paga hasta 25 nov", días restantes), próximo corte y "Tope del ciclo (estimado)" con su barra. El próximo pago con 5 días o menos lleva fondo `warningSoft` y chip "Pronto" (`warning` sobre `surface`, 5,43); vencido, fondo `dangerSoft` y chip "Vencido" (`danger` sobre `surface`, 6,57); los textos sobre esos fondos pasan 7,07 o más. Desde 100% dice "Superaste el tope". El encabezado "Resumen de <tarjeta>" se anuncia al deslizar. Filas tocables ≥ 44.
- **ProgressBar**: alto 8, fondo `primarySoft`, relleno `primary`; `warning` desde 70% y `danger` desde 100% (`budgetLevel` de `@corte/domain`). Rol `progressbar` con el porcentaje real en la etiqueta; el porcentaje siempre va escrito junto a la barra.
- **SimulationPanel** (spec 004): "Si la registras": primera cuota, tope del ciclo antes → después con su barra, cupo disponible después, intereses estimados y el plan (InstallmentRow con StatusChip). Avisos de tope y cupo superados en `danger` sobre `dangerSoft`. Mientras recalcula muestra los últimos valores atenuados con `interaction.staleOpacity` y "Actualizando…", sin spinner; la atenuación solo se aplica a cifras, fechas y barra (`text`, `textSecondary`, `primaryStrong`: 5,17 el peor par a 0,85), nunca a avisos ni StatusChip.
- **CardPicker** (spec 004): fila con la tarjeta elegida ("Visa ·· 1234") y "Cambiar", que despliega las tarjetas activas como opciones de radio. Filas ≥ 44.
- **EmptyCards** (spec 004): "Agrega tu primera tarjeta", texto y botón "Agregar tarjeta"; en el inicio y en "Registrar compra" sin tarjetas.
- **StatTile** (spec 005): panel `surface` con etiqueta (`textSecondary`), monto (`amount`, tabular, se achica para caber en una línea) y línea secundaria opcional; se lee como una frase ("Total del mes, $1.480.000"). En el mes van dos lado a lado: Total del mes y Pagado.
- **ListRow**: nombre y fecha a la izquierda; monto y StatusChip a la derecha, ambos alineados al borde derecho (el chip debajo del monto, para que los chips queden en columna sin importar el ancho del monto). En pagos recurrentes (spec 005, RecurringRow) la fecha es corta ("10 nov"), el monto es el pagado si la ocurrencia está pagada o el esperado si no, y se lee "Gimnasio, 10 de noviembre, $120.000, vencido". Fila ≥ 44.
- **MonthOverview** (spec 005): los pagos de un mes: StatTiles de total y pagado, "Faltan $185.000" (o "Todo pagado" en `success` sobre `successSoft`, 5,40, cuando el mes tiene pagos y no falta nada) y la lista de ListRow en el orden del API (vencidos, pendientes, pagados); sin pagos en el mes, "Sin pagos este mes". La usan el inicio y la pestaña Pagos.
- **MonthNavigator** (spec 005): botones "Mes anterior" y "Mes siguiente" de 44 × 44 (`chevron-back` / `chevron-forward` en `primaryStrong`; `textTertiary` y deshabilitados en los límites) y el mes ("noviembre de 2026") como encabezado en una región `polite`.
- **RecurringSection** (spec 005): SectionHeader "Pagos de <mes>" + "Nuevo" y MonthOverview; sin pagos recurrentes, "Agrega tus pagos fijos" con su texto.
- **StatusChip**: Pagado (`success`), Pendiente (`warning`), Vencido (`danger`). Los extractos
  (spec 003) agregan Abierto (neutral: `textSecondary` sobre `surface`, borde `border`) y Por pagar
  (`warning`); el estado siempre va escrito. Contraste del texto sobre su fondo: Abierto 7,69;
  Por pagar y Pendiente 5,20; Vencido 6,05; Pagado 5,40. En "Mis pagos" el estado del pago va
  como texto: "Activo" (`textSecondary`) o "Pausado" (`warning` sobre `surface`, 5,43).
- **SectionHeader**: título de sección y botón secundario con ícono + ("Agregar", "Nuevo"), de alto 44, con etiqueta accesible que dice qué agrega ("Agregar tarjeta", "Nuevo pago recurrente").
- **Button**: primario (`primary`, texto blanco) y secundario (`primarySoft`, texto `primaryStrong`), alto 44.
- **TabBar**: Inicio, Tarjetas, botón central "Registrar compra" (56 px, `primary`), Pagos, Perfil.
  Se construye por partes: la spec 002 trae Inicio, Tarjetas y Perfil; la spec 004, el botón
  central (`layout.tabCenterButton`, ícono `add` en `onPrimary`, 6,29; etiqueta accesible
  "Registrar compra"), que abre el registro con la tarjeta al frente del inicio; la spec 005, Pagos
  (ícono `calendar` / `calendar-outline`), sin cambiar los tokens. Desde la spec 007 el botón central
  tiene la etiqueta accesible "Registrar" y abre el ActionSheet del botón central en lugar del
  registro de compra.
- **Hoja "Marcar pagado"** (spec 005): hoja nativa (`formSheet`) con "Monto pagado" prellenado con el esperado y editable, "Confirmar pago" y "Cancelar"; se cierra también con el gesto. La spec 007 agrega, debajo del monto, el interruptor "Descontar de mi saldo" (`Switch` nativo con su etiqueta a la izquierda, fila ≥ 44, la etiqueta es el nombre accesible), activado por defecto; encendido, el pago crea un gasto con origen "Pago recurrente". La confirmación de pago de un extracto (spec 007) reutiliza esta hoja sin el campo de monto (el monto es su "A pagar", en texto): mismo interruptor, "Confirmar pago" y "Cancelar"; encendido, el gasto tiene origen "Tarjeta".
- **RecurringForm** (spec 006): además de nombre, monto, frecuencia y fecha, el campo "Recordar con anticipación" (días de 0 a 15, ayuda "Días antes del vencimiento. 0 = el mismo día"), igual que "Recordar corte" en CardForm. El detalle del pago muestra "Recordatorio: 2 días antes" o "El mismo día".
- **BellButton** (spec 006): botón redondo de 44 × 44 (`surface` con borde `border`) con `notifications-outline` en `primaryStrong` (9,93 sobre `surface`), junto al saludo del inicio; etiqueta accesible "Notificaciones" y sin contador. Abre el historial.
- **NotificationRow** (spec 006): ícono por tipo (`alert-circle-outline` en `warning` para la alerta de tope, 5,43; `cut-outline`, `card-outline` y `calendar-outline` en `primaryStrong`), título `bodyStrong` (hasta 2 líneas), texto `secondary` en `textSecondary` (hasta 3 líneas, cifras tabulares, 7,69) y la hora a la derecha en `caption` `textTertiary` (4,97): "Hoy, 7:00", "Ayer, 15:42" o "23 nov, 7:00", en la zona del usuario. Alto ≥ 44; se lee como una frase: "Visa principal, llevas el 95% del tope de este ciclo, hoy a las 7:00". Van en un ListPanel; el historial vacío dice "Sin notificaciones en los últimos 30 días" y el aviso "Esto ya no está disponible" va en `warning` sobre `warningSoft` (5,20).
- **PermissionIntro** (spec 006): pantalla modal sin encabezado, una vez por dispositivo: círculo `primarySoft` con `notifications-outline` grande en `primary`, título `title` "Activa las notificaciones", texto `body` centrado y al pie los Button "Activar notificaciones" (primario) y "Ahora no" (secundario).
- **NotificationStatusRow** (spec 006): primera fila de un panel de Perfil: "Notificaciones" a la izquierda y el estado escrito a la derecha: "Activadas" (`success`, 5,69 sobre `surface`), "Desactivadas" (`warning`, 5,43) con la acción "Abrir ajustes", "Sin activar" (`textSecondary`, 7,69) con "Activar", "No disponibles en este dispositivo" o "Activando…" (`textSecondary`). La acción es texto `bodyStrong` en `primaryStrong` (9,93) con área de 44. Debajo, con estado Activadas, el Button secundario "Enviar notificación de prueba", que tras un 429 queda deshabilitado con "Espera <s> s" y muestra el resultado debajo, sobre `bg`: `success` (5,31) o `danger` (6,13).

## Movimientos e ingresos (spec 007)

- **BalanceCard**: panel de radio 24 con `balanceGradient`, padding 24 / 20 / 20. Arriba "Saldo disponible" (`secondary`, `onPrimary` al 85%) y el saldo (`amount`, tabular, `onPrimary`; si es negativo lleva "−"). Debajo, dos botones de alto 48 en una fila de dos columnas con separación 12: "Gasto" (fondo `surface`, texto e ícono `remove` en `primaryStrong`, 9,93) e "Ingreso" (fondo `onPrimary` al 12% con borde `onPrimary` al 50%, texto e ícono `add` en `onPrimary`, 4,96 en el extremo claro). Cada botón abre el registro con ese tipo elegido. Se lee "Saldo disponible, $5.170.000".
- **MonthSwitcher**: mismo comportamiento que MonthNavigator (límites, región `polite`), con flechas de 44 × 44 sin fondo (`chevron-back` / `chevron-forward` en `textSecondary`; deshabilitadas al 35%) y el mes en tipografía `section` centrado ("Noviembre 2026"). Cambia el mes de StatTiles y lista.
- **StatTile en fila de tres**: variante compacta de StatTile, tres en una grilla de columnas iguales con separación 8; padding 12, radio 16, borde `border`. Etiqueta `caption` en `textSecondary` y monto `amountCompact` tabular: "Ingresos" en `success` con "+" (5,69), "Gastos" en `text` con "−" y "Diferencia" en `text` con su signo ("+$3.170.000" o "−$120.000"; sin signo si es cero). El monto se achica para caber en una línea.
- **TagFilterChips**: fila con scroll horizontal (margen 20, separación 8, sin barra). Chips de alto 36 (área táctil 44 con `hitSlop`), radio `full`, padding 14, texto `secondary`: activo con fondo `text` (`#101828`) y texto `onPrimary` 600 (17,75); inactivos `surface` con borde `border` y texto `textSecondary` 500. El primero es "Todas"; luego las etiquetas usadas. Rol `button` con `selected` en el activo.
- **MovementRow**: a la izquierda el concepto (`bodyStrong`, una línea con elipsis) y debajo, en fila con separación 6, el chip de etiqueta (`caption` en `textSecondary` sobre `divider`, radio 8, 6,98) y, cuando aplica, el indicador de origen: ícono pequeño (`card-outline` o `calendar-outline`) y "Tarjeta" o "Pago recurrente" en `caption` `textSecondary`. A la derecha el monto `bodyStrong` tabular con signo y color de la regla 7. Padding 12 / 16, alto ≥ 44. Se lee "Mercado de la semana, Mercado, gasto de $250.000" (con ", pago con tarjeta" o ", pago recurrente" si tiene origen). Toque → detalle o edición.
- **Lista agrupada por día**: un encabezado por día (`caption` 13/18 600 en `textSecondary`: "Hoy · 29 nov", "Ayer · 28 nov", "27 nov") y debajo un ListPanel (`surface`, borde `border`, radio 16) con sus MovementRow separados por `divider`. Separación 8 entre encabezado y panel, 16 entre días; los días van del más reciente al más antiguo. Sin movimientos en el mes o con el filtro: "Sin movimientos" con su texto.
- **SegmentedControl**: "Gasto" / "Ingreso" en una pista `divider` de radio 12 y padding 4; segmentos de alto 40 (la pista mide 48); el elegido es `surface` con sombra suave y texto `text` 600, el otro texto `textSecondary` 500 (6,98). Rol `radiogroup` "Tipo de movimiento" y cada segmento `radio`. Cambia el título ("Nuevo gasto" / "Nuevo ingreso") y el botón ("Guardar gasto" / "Guardar ingreso").
- **AmountInput**: "Valor" (`secondary` en `textSecondary`) centrado y debajo el monto en `amountLarge`, tabular, centrado, sin borde, teclado numérico y formato de pesos mientras se escribe.
- **TagPicker**: "Etiqueta" y chips que hacen salto de línea (separación 8), de alto 40 (área 44 con `hitSlop`), radio `full`: el elegido con borde 2 `primary`, fondo `primarySoft` y texto `primaryStrong` 600 (8,77); los demás `surface` con borde `border` y texto `textSecondary`. Al final "+ Nueva" con borde punteado `textTertiary`, que pide el nombre de la etiqueta. Cada chip tiene rol `button` con `selected`.
- **TagsScreen** (Perfil → Etiquetas): SegmentedControl Gasto / Ingreso y un ListPanel con una fila por etiqueta (alto ≥ 44): nombre en `body` a la izquierda y, a la derecha, "Del sistema" o "En uso" (`secondary` en `textSecondary`, 7,69) o los botones de texto "Renombrar" y "Eliminar" (`bodyStrong`; `primaryStrong` 9,93 y `danger` 6,57 sobre `surface`, área de 44). Renombrar abre una hoja con el campo de nombre; Eliminar pide confirmación. En TagPicker, mantener presionado un chip propio sin movimientos ofrece las mismas acciones, expuestas también como `accessibilityActions`.
- **ActionSheet del botón central**: hoja inferior (radio 24 arriba, padding 12 / 20 / 34) sobre un velo `text` al 45%, con asa de 40 × 5. Título `section` "¿Qué quieres registrar?" y tres filas separadas por `divider` (alto ≥ 44, chevron `textTertiary`), cada una con un ícono en un cuadro de 44 × 44 de radio 12: "Gasto" (`remove` en `danger` sobre `dangerSoft`, "Resta de tu saldo disponible"), "Ingreso" (`add` en `success` sobre `successSoft`, "Suma a tu saldo disponible") y "Compra con tarjeta" (`card-outline` en `primaryStrong` sobre `primarySoft`, "Va al extracto; no toca tu saldo hasta que pagues"). Título de fila `body` 600, descripción `secondary` en `textSecondary`. Al pie, botón "Cancelar" (fondo `divider`, texto `textSecondary`). Se cierra con el gesto o tocando el velo.

## Pantallas

### Inicio (desde la spec 007)

1. Saludo y BellButton a la derecha (spec 006), que abre el historial de notificaciones.
2. BalanceCard.
3. MonthSwitcher y la fila de tres StatTile (Ingresos, Gastos, Diferencia) del mes.
4. TagFilterChips y la lista de movimientos del mes agrupada por día.
5. TabBar fija.

Las tarjetas y los pagos recurrentes ya no van en el inicio: pasan a las pestañas Tarjetas y Pagos.

### Tarjetas (desde la spec 007)

1. Título "Tarjetas" y botón secundario "Agregar".
2. CardCarousel con su indicador de puntos (o EmptyCards sin tarjetas).
3. CycleSummary de la tarjeta al frente: próximo pago, próximo corte, tope del ciclo con su barra y, al pie separado por `divider`, "Deuda total" con su monto.
4. Dos Button en fila: "Registrar compra" (primario, con la tarjeta al frente) y "Ver extractos" (secundario).
5. Enlace "Archivadas (n)" (`primaryStrong`, área de 44), solo si hay tarjetas archivadas.

### Pagos

RecurringSection con su MonthNavigator: "Pagos de <mes>" + Nuevo, StatTiles de total y pagado, lo que falta y la lista ordenada (vencidos, pendientes, pagados).

### Registrar gasto o ingreso (spec 007)

Pantalla modal sobre `surface`: título "Nuevo gasto" / "Nuevo ingreso" y botón Cerrar redondo de 44; SegmentedControl; AmountInput; "Concepto" (input de alto 48); "Fecha" (selector, "Hoy · 29 nov 2026" por defecto); TagPicker; al pie, separado por `divider`, el Button primario "Guardar gasto" / "Guardar ingreso" de alto 52.

### Navegación

TabBar: Inicio (movimientos) · Tarjetas · botón central (ActionSheet: Gasto, Ingreso, Compra con tarjeta) · Pagos · Perfil.

## Tokens (para `apps/mobile/src/theme`)

```ts
export const colors = {
  bg: '#F6F7F9', surface: '#FFFFFF', border: '#E4E7EC', divider: '#F2F4F7',
  text: '#101828', textSecondary: '#475467', textTertiary: '#667085',
  primary: '#4F46E5', primaryStrong: '#3730A3', primarySoft: '#EEF0FF',
  success: '#067647', successSoft: '#ECFDF3',
  warning: '#B54708', warningSoft: '#FFFAEB',
  danger: '#B42318', dangerSoft: '#FEF3F2',
  onPrimary: '#FFFFFF',
} as const;

export const cardColors = {
  negro: { gradient: ['#111827', '#4B5563'], text: '#FFFFFF', textSecondary: 'rgba(255,255,255,0.8)' },
  morado: { gradient: ['#4C1D95', '#7E22CE'], text: '#FFFFFF', textSecondary: 'rgba(255,255,255,0.8)' },
  amarillo: { gradient: ['#F59E0B', '#FDE047'], text: '#1F1300', textSecondary: 'rgba(31,19,0,0.8)' },
  naranja: { gradient: ['#9A3412', '#C2410C'], text: '#FFFFFF', textSecondary: 'rgba(255,255,255,0.95)' },
  verde: { gradient: ['#14532D', '#15803D'], text: '#FFFFFF', textSecondary: 'rgba(255,255,255,0.95)' },
  marron: { gradient: ['#451A03', '#78350F'], text: '#FFFFFF', textSecondary: 'rgba(255,255,255,0.8)' },
} as const;
export const cardGradient = { start: { x: 0, y: 0 }, end: { x: 1, y: 1 } } as const;
export const balanceGradient = ['#312E81', '#4F46E5'] as const; // spec 007, con cardGradient
export const onPrimaryAlpha = { label: 'rgba(255,255,255,0.85)', fill: 'rgba(255,255,255,0.12)', border: 'rgba(255,255,255,0.5)' } as const; // BalanceCard

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, '2xl': 24, '3xl': 32, '4xl': 48 } as const;
export const radius = { chip: 8, control: 12, panel: 16, card: 24, full: 999 } as const;
// en layout: cardAspectRatio: 1.586, cardPeek: 16, tabCenterButton: 56
export const interaction = { pressedOpacity: 0.7, staleOpacity: 0.85 } as const;
```
