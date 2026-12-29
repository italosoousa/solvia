/** O sinal da marca: um sol nascendo atrás de um telhado. */
export function Marca() {
  return (
    <svg className="marca-sinal" viewBox="0 0 40 40" aria-hidden="true">
      <path className="marca-sol" d="M8 22a12 12 0 0 1 24 0Z" />
      <path className="marca-raios" d="M20 3v4M6.6 8.6l2.8 2.8M33.4 8.6l-2.8 2.8" />
      <path className="marca-telhado" d="M3 30 20 21l17 9" />
    </svg>
  )
}
