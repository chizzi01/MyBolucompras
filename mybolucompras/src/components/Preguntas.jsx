import React, { useState, useId } from 'react';
import { LuSearch, LuChevronDown, LuCircleHelp, LuReceipt, LuCreditCard, LuWallet, LuChartPie, LuSettings } from 'react-icons/lu';
import '../styles/ayuda.css';
import Header from './Navbar';

const CATEGORIAS = [
  { id: 'gastos', label: 'Gastos', icon: LuReceipt },
  { id: 'tarjetas', label: 'Tarjetas y cierres', icon: LuCreditCard },
  { id: 'presupuesto', label: 'Presupuesto y fondos', icon: LuWallet },
  { id: 'otras', label: 'Deudores, viajes y reporte', icon: LuChartPie },
  { id: 'app', label: 'Uso de la app', icon: LuSettings },
];

const FAQS = [
  ['gastos', '¿Cómo agrego un gasto?', 'Tocá el botón "+" y elegí el tipo de gasto: crédito, débito o fijo. Completá el objeto, la fecha, el precio y, si es en cuotas, la cantidad de cuotas.'],
  ['gastos', '¿Cómo edito o elimino un gasto?', 'Usá los botones editar y eliminar en la fila del gasto, dentro de la tabla.'],
  ['gastos', '¿Qué es un gasto fijo?', 'Un costo que se repite en intervalos regulares, como una suscripción mensual o un gasto semanal de monto fijo. Cuenta todos los meses mientras no lo elimines.'],
  ['gastos', '¿Cómo funcionan las cuotas?', 'Un gasto de crédito en cuotas divide el precio total en partes iguales. Cada mes entra una cuota en tu total, y la tabla te muestra cuántas te quedan. Cuando llegan a cero, el gasto sale del mes.'],
  ['gastos', '¿Puedo editar un gasto ya finalizado?', 'No. Si necesitás cambiar algo, eliminá el gasto y creá uno nuevo.'],
  ['gastos', '¿Cómo filtro o busco gastos?', 'Usá el buscador de arriba (Ctrl+K lo enfoca) y los filtros de la tabla por tipo, banco, medio, etiqueta y moneda. También podés ver los gastos ya terminados con el interruptor de la tabla.'],
  ['gastos', '¿Para qué sirven las etiquetas?', 'Para agrupar tus gastos por categoría (comida, transporte, etc.). Se usan en el reporte y en los presupuestos.'],
  ['gastos', '¿Puedo cargar gastos en dólares?', 'Sí. Cada gasto tiene su moneda. Los totales convierten los dólares a pesos con la cotización que muestra la app.'],
  ['gastos', '¿Puedo exportar mis gastos a Excel?', 'Sí. Bajá hasta el final de la tabla y tocá "Exportar a Excel".'],

  ['tarjetas', '¿Qué es el cierre y el vencimiento de una tarjeta?', 'El cierre es el día en que el banco corta el resumen. Las compras hasta esa fecha entran en ese resumen; las posteriores pasan al siguiente. El vencimiento es el día en que tenés que pagarlo.'],
  ['tarjetas', '¿Cómo cargo mis tarjetas?', 'Andá a Configuración, entrá a Tarjetas y cierres y tocá "Agregar tarjeta". Elegí el banco, la red, los últimos 4 dígitos, un alias y un color.'],
  ['tarjetas', '¿Cómo cambio el cierre o el vencimiento de una tarjeta?', 'En Tarjetas y cierres elegí la tarjeta, marcá el día de cierre y los días hasta el vencimiento, y guardá. Si tu resumen ya cerró este mes, abrí "Fechas exactas del ciclo" para corregir el último cierre y su vencimiento.'],
  ['tarjetas', '¿Por qué un gasto dice "Entra en" el mes siguiente?', 'Porque lo compraste después del cierre de su tarjeta. Se cobra en el resumen siguiente y todavía no suma al mes actual.'],
  ['tarjetas', '¿Qué pasa si un gasto no tiene tarjeta?', 'Usa el cierre general como respaldo. Para que cuente con el cierre de su tarjeta, editá el gasto y elegí la tarjeta. Podés seguir editando el cierre general desde el link al pie de Tarjetas y cierres.'],
  ['tarjetas', '¿Puedo usar las mismas fechas en todas mis tarjetas?', 'Sí. En el editor de cierre tocá "Usar estas fechas en todas las tarjetas".'],
  ['tarjetas', '¿Qué pasa si elimino una tarjeta?', 'Sus gastos no se borran: quedan sin tarjeta y pasan a usar el cierre general.'],

  ['presupuesto', '¿Cómo defino mi presupuesto mensual?', 'Tocá el presupuesto en la barra lateral y fijá un límite. La barra te muestra qué porcentaje usaste.'],
  ['presupuesto', '¿Puedo poner presupuesto por etiqueta?', 'Sí. En el modal de presupuestos podés asignar un límite a cada etiqueta y ver cuánto llevás gastado en cada una.'],
  ['presupuesto', '¿Qué son los fondos?', 'Es el dinero disponible que cargás para compararlo con lo que vas gastando. El porcentaje usado se calcula contra ese monto.'],

  ['otras', '¿Para qué sirve Deudores?', 'Para llevar las deudas con otras personas: lo que debés y lo que te deben. Cada deuda puede ser en cuotas, fija o de pago único, y podés marcarla como pagada.'],
  ['otras', '¿Qué hace la sección Viajes?', 'Te deja armar un viaje y registrar sus gastos por separado, para saber cuánto gastaste sin mezclarlo con tu mes.'],
  ['otras', '¿Qué muestra el Reporte?', 'Un resumen de tus gastos por mes y por etiqueta, para ver en qué gastás más y cómo evoluciona.'],

  ['app', '¿Puedo cambiar entre modo claro y oscuro?', 'Sí, con el botón de tema en la parte superior.'],
  ['app', '¿Hay una calculadora?', 'Sí. Está en la parte superior y sirve para sacar cuentas rápidas antes de cargar un gasto.'],
  ['app', '¿Dónde cambio mi perfil o mis bancos?', 'En Configuración. Ahí editás tus datos, los bancos que usás y la moneda preferida.'],
  ['app', '¿Puedo usar la app en el celular?', 'Sí. Existe la app móvil con los mismos datos: tarjetas, gastos, deudores y viajes se sincronizan.'],
];

const catDe = (id) => CATEGORIAS.find((c) => c.id === id);

const Preguntas = () => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(null);
  const [cat, setCat] = useState('todas');
  const uid = useId();
  const q = query.trim().toLowerCase();
  const items = FAQS.map((f, i) => ({ c: f[0], q: f[1], a: f[2], i }))
    .filter((f) => (cat === 'todas' || f.c === cat) && (!q || f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)));

  return (
    <div>
      <Header totalGastado={{}} />
      <div className="backPreguntas">
        <div className="ayuda-page">
          <h1 className="ayuda-title">Ayuda</h1>
          <p className="ayuda-subtitle">Respuestas rápidas sobre cómo usar BudgetBuddy.</p>
          <label className="ayuda-search">
            <LuSearch aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar en la ayuda"
              aria-label="Buscar en la ayuda"
            />
          </label>
          <div className="ayuda-cats" role="group" aria-label="Filtrar por tema">
            {[{ id: 'todas', label: 'Todas' }, ...CATEGORIAS].map((c) => (
              <button key={c.id} type="button" className="ayuda-cat" aria-pressed={cat === c.id} onClick={() => { setCat(c.id); setOpen(null); }}>
                {c.icon && <c.icon aria-hidden="true" />}{c.label}
              </button>
            ))}
          </div>
          <div className="ayuda-list" key={cat}>
            {items.map((f, n) => {
              const isOpen = open === f.i;
              const Ic = catDe(f.c).icon;
              return (
                <div key={f.i} className={`ayuda-item${isOpen ? ' is-open' : ''}`} style={{ '--d': `${Math.min(n, 12) * 35}ms` }}>
                  <h2>
                    <button
                      type="button"
                      className="ayuda-q"
                      aria-expanded={isOpen}
                      aria-controls={`${uid}-${f.i}`}
                      onClick={() => setOpen(isOpen ? null : f.i)}
                    >
                      <span className="ayuda-ic" aria-hidden="true"><Ic /></span>
                      <span className="ayuda-qt">{f.q}</span>
                      <LuChevronDown aria-hidden="true" />
                    </button>
                  </h2>
                  <div id={`${uid}-${f.i}`} role="region" className="ayuda-a" hidden={!isOpen}>
                    <p>{f.a}</p>
                  </div>
                </div>
              );
            })}
            {items.length === 0 && (
              <div className="ayuda-empty" role="status">
                <LuCircleHelp aria-hidden="true" />
                <p>No encontramos resultados{query ? ` para "${query}"` : ''}.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Preguntas;
