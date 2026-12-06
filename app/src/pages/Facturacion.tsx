import { FileSpreadsheet, FileText, Link2, Mail, ReceiptText, ShieldCheck } from 'lucide-react'
import { Card, PageHeader } from '../components/ui'

const FEATURES = [
  { icon: ReceiptText, title: 'Emitir facturas electrónicas', text: 'Facturas A, B y C directamente con ARCA (ex AFIP), sin entrar a la web.' },
  { icon: Link2, title: 'Vinculado a los abonos', text: 'Al facturar un abono, queda pendiente de cobro automáticamente en “Me deben”.' },
  { icon: Mail, title: 'Envío al cliente', text: 'Mandar la factura en PDF por WhatsApp o email con un botón.' },
  { icon: FileText, title: 'Libro IVA ventas', text: 'Resumen mensual de lo facturado para la liquidación.' },
  { icon: ShieldCheck, title: 'Certificado digital', text: 'Configuración del certificado y punto de venta del estudio.' },
]

export const Facturacion = () => (
  <div>
    <PageHeader title="Facturación" subtitle="Facturación electrónica con ARCA (AFIP)" icon={FileSpreadsheet} />
    <div className="mb-6 rounded-3xl border-2 border-dashed border-orange-300 bg-orange-50 p-6 text-center">
      <span className="mb-2 inline-block rounded-full bg-orange-500 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white">Próximamente</span>
      <h2 className="text-xl font-bold text-slate-900">Esta sección está en preparación</h2>
      <p className="mx-auto mt-1 max-w-xl text-slate-600">Así se va a ver. Por ahora el sistema registra lo que cobrás; en una próxima etapa vas a poder facturar desde acá.</p>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {FEATURES.map((f) => (
        <Card key={f.title} className="p-5 opacity-90">
          <f.icon className="mb-3 text-orange-500" size={28} />
          <p className="font-bold text-slate-900">{f.title}</p>
          <p className="mt-1 text-sm text-slate-500">{f.text}</p>
        </Card>
      ))}
    </div>
    <Card className="mt-6 overflow-hidden opacity-60">
      <div className="border-b border-slate-100 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-600">Vista previa · Últimas facturas</div>
      <table className="w-full text-sm">
        <tbody className="divide-y divide-slate-100">
          {['Factura C 0001-00000123', 'Factura C 0001-00000122', 'Factura C 0001-00000121'].map((f, i) => (
            <tr key={f}>
              <td className="px-4 py-3 font-medium">{f}</td>
              <td className="px-4 py-3 text-slate-500">Cliente de ejemplo {i + 1}</td>
              <td className="px-4 py-3 text-right font-semibold">$ ——</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  </div>
)
