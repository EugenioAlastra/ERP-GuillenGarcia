// Exportación de reportes a Excel y PDF (las librerías se cargan solo al exportar)

export interface SheetSpec {
  name: string
  rows: Record<string, string | number>[]
}

export const exportExcel = async (filename: string, sheets: SheetSpec[]) => {
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new()
  for (const s of sheets) {
    const ws = XLSX.utils.json_to_sheet(s.rows.length ? s.rows : [{ '': 'Sin datos' }])
    const cols = Object.keys(s.rows[0] ?? {})
    ws['!cols'] = cols.map((c) => ({
      wch: Math.min(50, Math.max(c.length, ...s.rows.map((r) => String(r[c] ?? '').length)) + 2),
    }))
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31))
  }
  XLSX.writeFile(wb, `${filename}.xlsx`)
}

export interface PdfSection {
  title?: string
  head: string[]
  body: (string | number)[][]
  foot?: (string | number)[]
}

export const exportPDF = async (
  filename: string,
  title: string,
  subtitle: string,
  sections: PdfSection[],
  opts: { landscape?: boolean } = {},
) => {
  const { jsPDF } = await import('jspdf')
  const { default: autoTable } = await import('jspdf-autotable')
  const doc = new jsPDF({ orientation: opts.landscape ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' })
  const w = doc.internal.pageSize.getWidth()
  doc.setFillColor(15, 118, 110)
  doc.rect(0, 0, w, 64, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(18)
  doc.text(title, 40, 32)
  doc.setFontSize(10)
  doc.text(subtitle, 40, 50)
  doc.setTextColor(30, 41, 59)
  let y = 88
  for (const s of sections) {
    if (s.title) {
      doc.setFontSize(12)
      doc.text(s.title, 40, y)
      y += 8
    }
    autoTable(doc, {
      startY: y,
      head: [s.head],
      body: s.body,
      foot: s.foot ? [s.foot] : undefined,
      theme: 'striped',
      headStyles: { fillColor: [15, 118, 110] },
      footStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontStyle: 'bold' },
      styles: { fontSize: 9 },
      margin: { left: 40, right: 40 },
    })
    // @ts-expect-error propiedad agregada por autotable
    y = (doc.lastAutoTable?.finalY ?? y) + 28
  }
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFontSize(8)
    doc.setTextColor(100, 116, 139)
    doc.text(`Generado el ${new Date().toLocaleString('es-AR')} · Página ${i} de ${pages}`, 40, doc.internal.pageSize.getHeight() - 20)
  }
  doc.save(`${filename}.pdf`)
}

export const downloadJSON = (filename: string, data: unknown) => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${filename}.json`
  a.click()
  URL.revokeObjectURL(a.href)
}
