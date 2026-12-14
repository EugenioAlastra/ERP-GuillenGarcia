// Emblema del estudio (vectorizado del logo original)
export const Emblem = ({ className = '', title = 'Guillén García' }: { className?: string; title?: string }) => (
  <svg viewBox="0 0 816 768" className={className} role="img" aria-label={title} fill="currentColor">
    <g transform="translate(0.000000,768.000000) scale(0.100000,-0.100000)">
      <path d="M4070 5708 l0 -1891 -1134 6 c-999 6 -1138 5 -1170 -8 l-36 -15 0 -379 c0 -305 3 -381 13 -390 10 -8 227 -12 753 -13 l739 -3 3 -1110 c1 -610 0 -1115 -2 -1122 -7 -17 -220 42 -411 115 -1002 380 -1766 1236 -2004 2244 -61 260 -75 386 -75 688 1 373 36 602 142 925 328 998 1234 1834 2260 2085 l92 22 0 324 c0 178 -2 324 -5 324 -25 0 -272 -59 -382 -91 -1094 -320 -2042 -1148 -2488 -2174 -289 -663 -367 -1434 -220 -2161 406 -2007 2522 -3355 4676 -2979 1897 332 3259 1895 3259 3740 0 974 -365 1836 -1083 2560 -333 335 -626 548 -1044 758 -502 253 -1245 437 -1762 437 l-121 0 0 -1892z m968 1127 c446 -112 922 -369 1304 -702 1394 -1214 1436 -3271 92 -4542 -596 -564 -1446 -911 -2232 -911 l-132 0 2 1572 3 1573 1173 -3 1172 -4 0 396 0 396 -745 0 -745 0 0 1125 c0 619 3 1125 6 1125 3 0 49 -11 102 -25z M5101 3275 c-404 -76 -626 -399 -545 -793 84 -409 435 -641 836 -552 278 61 467 218 549 456 37 107 35 306 -4 420 -79 231 -253 396 -483 459 -84 22 -262 28 -353 10z M2523 5700 c-206 -54 -381 -197 -473 -385 -50 -102 -63 -158 -63 -275 -2 -606 781 -914 1232 -485 250 239 286 576 90 862 -163 237 -499 358 -786 283z" />
    </g>
  </svg>
)

// Marca: emblema + nombre en la tipografía del logo
export const Brand = ({ name, sub, size = 'md', light = false }: { name: string; sub?: string; size?: 'sm' | 'md' | 'lg'; light?: boolean }) => {
  const e = size === 'lg' ? 'h-16 w-16' : size === 'md' ? 'h-10 w-10' : 'h-8 w-8'
  const t = size === 'lg' ? 'text-xl' : size === 'md' ? 'text-[13px]' : 'text-[13px]'
  return (
    <div className={size === 'lg' ? 'flex flex-col items-center gap-3 text-center' : 'flex min-w-0 items-center gap-3'}>
      <Emblem className={`${e} shrink-0 ${light ? 'text-white' : 'text-brand-700'}`} />
      <div className="min-w-0">
        <p className={`truncate font-display font-extrabold uppercase leading-tight tracking-wide ${t} ${light ? 'text-white' : 'text-brand-700'}`}>{name}</p>
        {sub && <p className={`text-xs ${light ? 'text-brand-200' : 'text-slate-500'}`}>{sub}</p>}
      </div>
    </div>
  )
}
