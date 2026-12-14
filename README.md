# ERP Finanzas · Estudio Guillén García

Sistema web para manejar las finanzas del estudio contable. Funciona en computadora (con menú lateral) y en celular (con barra inferior tipo app, y se puede instalar en la pantalla de inicio).

## Qué hace

| Sección | Para qué sirve |
|---|---|
| **Inicio** | Los 4 números clave: *Tengo hoy*, *Me deben*, *Me falta pagar este mes* y *Me quedaría a fin de mes*. También alertas con semáforo, la cotización del dólar, el gráfico de los próximos 6 meses y los próximos vencimientos. |
| **Me deben** | Lo que se pagó por los clientes (VEPs, tasas, sellados…) y los honorarios impagos, agrupados por cliente. Tiene semáforo configurable, cobros parciales, reclamo por WhatsApp con un botón y estado de cuenta en PDF. |
| **Gastos fijos** | Alquiler, sueldos, servicios, etc. Muestra vencimientos, avisos días antes y aumentos (sigue igual, con la inflación o con un % propio cada X meses). |
| **Ingresos y abonos** | Abonos mensuales de cada cliente (se generan solos cada mes), ingresos puntuales y lo que falta cobrar. Los abonos vencidos y no cobrados pasan solos a "Me deben". |
| **Proyección** | De 3 meses a 3 años, agrupada por mes, trimestre, semestre o año. Se ve como gráfico, tabla, por categoría o en detalle. Tiene control de inflación, avisa si la plata no alcanza e incluye escenarios del tipo "¿y si…?". |
| **Cuentas** | Efectivo, bancos, billeteras e inversiones, en pesos o dólares. Muestra el saldo de cada una y el total convertido con la cotización del día. |
| **Movimientos** | Todo lo que entró y salió, con filtros, búsqueda y exportación. |
| **Clientes** | Ficha de cada cliente con su cuenta corriente: abonos, lo que debe y su historial. |
| **Reportes** | Resumen mes a mes, deudas, gastos por categoría y planilla completa, en Excel o PDF. |
| **Comprobantes** | Comprobantes emitidos importados de ARCA: neto, IVA débito, total y estado de cobro por mes, exportable. No se factura desde el sistema: se sigue facturando en ARCA y se importa el Excel. |
| **Importar planilla** | Lee en el dispositivo el Excel de "Mis Comprobantes" de ARCA y las grillas de gastos/ingresos por mes. Crea clientes, facturas pendientes de cobro, abonos que se repiten y fijos con sus aumentos ya conocidos. |
| **Avisos** | Notificaciones en el celular o la computadora cuando algo vence o un cliente pasa a amarillo o rojo. |
| **Configuración** | Inflación, tipo de dólar, alertas por defecto, mensaje de WhatsApp, categorías y copias de seguridad. |

## Estructura

```
app/                 Aplicación web (React + TypeScript + Vite + Tailwind)
  src/lib/engine.ts  Motor de cálculo: saldos, vencimientos, deudas, proyección
  src/lib/types.ts   Modelo de datos
  src/lib/cloud.ts   Acceso y datos en la nube
  src/lib/sync.ts    Sincronización entre las personas del estudio (combina cambios)
  src/pages/         Pantallas
  netlify/functions/api.mts  Nube: cuentas, datos y copias (Netlify Blobs)
netlify.toml         Publicación en Netlify
```

## Correr en la computadora

```bash
cd app && npm install && npm run dev
```

Sin configurar la nube, los datos se guardan en el navegador. Arranca con **datos de ejemplo** para mostrar el sistema, y desde *Configuración → Empezar con mis datos reales* se borran.

## La nube (datos guardados + copia de seguridad automática)

La nube está dentro del mismo sitio de Netlify, sin servicios externos y sin costo en el plan gratuito:

- `app/netlify/functions/api.mts` maneja el acceso (solo emails autorizados), los datos compartidos del estudio y una copia de seguridad por día (se guardan las últimas 60).
- Los emails autorizados no están en el código (el repositorio es público): solo su huella SHA-256 en `ALLOWED_HASHES`. Para cambiarlos sin tocar el código, crear en Netlify la variable `ALLOWED_EMAILS` con los emails separados por coma (reemplaza a la lista del código).
- Todo se guarda en **Netlify Blobs**, privado del sitio.
- Se activa con `VITE_CLOUD=netlify`, que ya está en `netlify.toml`. En la computadora (`npm run dev`) la app funciona en modo local.

Con la nube activa, la app pide el email (sin contraseña) y todas las personas autorizadas trabajan sobre los mismos datos. Cada dispositivo trae los cambios de los demás cada 15 segundos y al volver a la app; si dos cambian cosas a la vez, se combinan. Las copias se restauran desde *Configuración*.

## Publicar

El archivo `netlify.toml` ya está listo: se conecta el repositorio en Netlify y queda publicado, con la nube incluida.
