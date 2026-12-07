# Guía para la demo con la dueña del estudio

**Link de la demo:** https://finanzas-estudio-demo.netlify.app

> Por ahora los datos se guardan en el navegador de cada dispositivo (la computadora y el celular no se sincronizan todavía). Cuando se active la nube, se sincronizan y se hace una copia diaria.

Tiempo estimado: 20 a 30 minutos. Conviene mostrarlo primero en la computadora y después en el celular. El sistema arranca con **datos de ejemplo** (clientes y montos inventados) para que se entienda sin cargar nada.

## Parte 1: Recorrido (cada paso responde a algo que ella pidió)

| # | Dónde | Qué mostrar | Qué pidió ella |
|---|---|---|---|
| 1 | **Inicio** | Los 4 cuadros de colores: *Tengo hoy*, *Me deben*, *Me falta pagar este mes*, *Me quedaría a fin de mes*. | "un proyectado de cuánto tenés… cuánto te queda" |
| 2 | **Inicio → Para atender** | El semáforo: 🔴 urgente/vencido, 🟡 atención, 🔵 se acerca. Tocar un aviso lleva directo a resolverlo. | "que salte" |
| 3 | **Cuentas** | Saldo por cuenta (efectivo, bancos, Mercado Pago, dólares) y el total en pesos con el dólar del día. | Plata en varios lugares + dólares |
| 4 | **Botón "+" → Pagué por un cliente** | Cargar en vivo: cliente, "VEP de prueba", $ 20.000, desde Banco Nación. Mostrar que baja el saldo del banco y aparece en *Me deben*. | "pago muchas cosas a los clientes y después no me las pagan" |
| 5 | **Me deben** | Agrupado por cliente, con días transcurridos. Botón **WhatsApp** (abre el mensaje ya escrito) y **PDF** (estado de cuenta). | "algo donde salte que lo tengo que cobrar" |
| 6 | **Me deben → Cobrar** | Registrar un **pago parcial** (botón "La mitad"): el resto sigue pendiente. | Pagos parciales |
| 7 | **Gastos fijos** | Pestaña *Por pagar* (vencidos / este mes / próximo) y botón *Pagado*. Pestaña *Mis gastos fijos*: cada uno muestra cómo aumenta y el próximo aumento. | "que no se me vayan los meses" |
| 8 | **Nuevo gasto fijo** | Crear uno con *Aumento propio* (ej: 10% cada 2 meses) y mostrar la vista previa: hoy, en 3, 6 y 12 meses. | "unas cosas aumentan, otras siguen igual" |
| 9 | **Ingresos y abonos** | Los abonos se generan solos cada mes. Si no se cobran, pasan solos a *Me deben*. | Ingresos de distintas formas |
| 10 | **Proyección** | Cambiar entre 3 meses, 1 año y 3 años y entre mensual y anual. Mover la barra de inflación. Ver *Tabla* y *Por categoría*. | "proyectar para el futuro" |
| 11 | **Proyección → Escenarios** | Activar "Contratar un/a asistente" y después "Perder el cliente más grande": la línea gris muestra cómo sería sin el escenario. | Escenarios |
| 12 | **Reportes** | Descargar la "Planilla completa" en Excel y el "Resumen mensual" en PDF. | "alguna planilla armada" |
| 13 | **Importar planilla** | Subir el Excel de "Mis Comprobantes" de ARCA y la grilla de gastos: crea clientes, facturas pendientes de cobro, abonos y gastos fijos con sus aumentos ya conocidos. | "alguna planilla armada" |
| 14 | **Facturación** | Comprobantes por mes con neto, IVA débito y estado de cobro. La emisión desde el sistema es la próxima etapa. | ARCA/AFIP |
| 15 | **Configuración → Avisos** | Activar los avisos en el dispositivo y tocar "Probar un aviso". | "que salte" |
| 16 | **Celular** | Abrir el link en su celular: barra inferior, botón "+" grande y *Agregar a pantalla de inicio* para usarlo como app. | Uso en PC y celular |

## Parte 2: Qué pedirle (solo lo que necesitamos para desarrollar)

Los datos del estudio (cuentas, saldos, clientes, abonos, gastos y deudas) y las preferencias (alertas, dólar, inflación, mensaje de WhatsApp, categorías) los carga y los configura ella desde el sistema. No los pedimos: son privados del estudio.

1. **Email para entrar al sistema**: para crearle el usuario en la nube.
2. **Planilla actual**: si tiene una y quiere pasarla al sistema, solo necesitamos saber qué columnas tiene (sin datos), para armar un importador que use ella.
3. **Avisos fuera de la app**: ¿quiere que le lleguen al email o al celular cuando algo pasa a rojo?
4. **Facturación**: ¿qué tipo de facturas emite (A, B o C)? ¿Quiere facturar desde el sistema?
5. **Imagen**: logo y colores del estudio (opcional).
6. **Su opinión después de la demo**: qué le resultó confuso, qué le falta y qué le sobra.
