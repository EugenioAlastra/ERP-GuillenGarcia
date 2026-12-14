import { useState } from 'react'
import clsx from 'clsx'
import { ChevronDown, LifeBuoy, PlayCircle } from 'lucide-react'
import { useStore } from '../store'
import { navigate } from '../router'
import { Button, Card, PageHeader } from '../components/ui'
import { ColorsLegend, HowToGrid } from '../components/Guia'

const FAQ = [
  { q: '¿Se guarda solo lo que cargo?', a: 'Sí. Cada cambio se guarda en la nube al instante y todos los días se hace una copia de seguridad. Abajo a la izquierda (o arriba a la derecha en el celular) ves la nubecita que lo confirma.' },
  { q: '¿Lo puedo usar en el celular?', a: 'Sí, entrando con tu email ves exactamente lo mismo. Abrí el link en el celular y elegí «Agregar a pantalla de inicio» para tenerla como una app.' },
  { q: '¿Los demás ven lo que yo cargo?', a: 'Sí. Las personas autorizadas del estudio ven y pueden cambiar exactamente lo mismo. Lo que carga una le aparece a las demás en unos segundos, y si dos cambian cosas a la vez se guardan los cambios de las dos.' },
  { q: '¿Y si me equivoco al cargar algo?', a: 'Todo se puede editar o borrar tocándolo. Si algo salió muy mal, en Configuración → Copias de seguridad podés volver a como estaba un día anterior.' },
  { q: '¿Qué pasa con los dólares?', a: 'Las cuentas en dólares se suman al total con la cotización del día (la elegís en Configuración: blue, oficial, MEP…). Se actualiza sola.' },
  { q: '¿Cómo cargo un aumento que ya sé?', a: 'En Gastos fijos (o en Ingresos y abonos) tocá el gasto o abono y, en «Aumentos que ya conozco», poné desde qué mes pasa a costar cuánto.' },
  { q: '¿Cómo le reclamo a un cliente?', a: 'En Me deben, en el cliente, tocá «WhatsApp»: se arma el mensaje con el detalle y el total. También podés descargar un PDF para mandarlo por mail.' },
  { q: '¿Qué hago si un cliente me paga una parte?', a: 'En Me deben tocá «Cobrar» y poné lo que te pagó. Queda anotado el resto como pendiente.' },
  { q: '¿Cada cuánto subo el Excel de ARCA?', a: 'Una vez por mes alcanza. Podés subir un período que se superpone con el anterior: las facturas que ya estaban no se repiten.' },
]

export const Ayuda = () => {
  const update = useStore((s) => s.update)
  const [open, setOpen] = useState<number | null>(0)
  const restart = () => {
    update((d) => {
      d.settings.onboardingDone = false
      d.settings.onboardingStep = 1
    })
    navigate('bienvenida')
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title="Ayuda"
        subtitle="Cómo se usa la app en el día a día"
        icon={LifeBuoy}
        actions={
          <Button icon={PlayCircle} onClick={restart}>
            Volver a hacer la guía de inicio
          </Button>
        }
      />
      <HowToGrid />
      <Card className="p-5">
        <h2 className="mb-3 text-lg font-bold">Los colores</h2>
        <ColorsLegend />
      </Card>
      <Card className="overflow-hidden">
        <h2 className="border-b border-slate-100 px-5 py-4 text-lg font-bold">Preguntas frecuentes</h2>
        <ul className="divide-y divide-slate-100">
          {FAQ.map((f, i) => (
            <li key={f.q}>
              <button onClick={() => setOpen(open === i ? null : i)} className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left font-semibold text-slate-800 hover:bg-slate-50">
                {f.q}
                <ChevronDown size={18} className={clsx('shrink-0 text-slate-400 transition', open === i && 'rotate-180')} />
              </button>
              {open === i && <p className="px-5 pb-4 text-slate-600">{f.a}</p>}
            </li>
          ))}
        </ul>
      </Card>
      <p className="text-center text-sm text-slate-500">La guía de inicio no borra nada: te lleva por los pasos con lo que ya tenés cargado.</p>
    </div>
  )
}
