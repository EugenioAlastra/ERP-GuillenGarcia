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
  src/lib/cloud.ts   Sincronización con Supabase + copia diaria
  src/pages/         Pantallas
supabase/schema.sql  Tablas y seguridad para la nube
netlify.toml         Publicación en Netlify
```

## Correr en la computadora

```bash
cd app && npm install && npm run dev
```

Sin configurar la nube, los datos se guardan en el navegador. Arranca con **datos de ejemplo** para mostrar el sistema, y desde *Configuración → Empezar con mis datos reales* se borran.

## Activar la nube (datos guardados + copia de seguridad automática)

1. Crear un proyecto en [Supabase](https://supabase.com).
2. En *SQL Editor*, ejecutar `supabase/schema.sql`.
3. En *Authentication → Providers → Email*, dejar habilitado el registro. Para la demo, cualquiera puede crearse una cuenta con su email y cada cuenta ve solo sus datos.
4. Configurar las variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`, en `app/.env.local` o en el hosting.

Con la nube activa, la app pide usuario y contraseña, sincroniza sola entre la PC y el celular y guarda una copia por día, que se puede restaurar desde *Configuración*.

## Publicar

El archivo `netlify.toml` ya está listo: se conecta el repositorio en Netlify, se cargan las dos variables de entorno y queda publicado.
