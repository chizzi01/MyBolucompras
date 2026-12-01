import React, { useState, useId } from 'react';
import { LuSearch, LuChevronDown, LuCircleHelp } from 'react-icons/lu';
import '../styles/ayuda.css';
import Header from './Navbar';

const FAQS = [
  ['¿Qué es un gasto fijo?', 'Un gasto fijo es un costo que se incurre en intervalos regulares como gastos semanales de un monto fijo o suscripciones mensuales.'],
  ['¿Puedo editar un gasto ya finalizado?', 'No, una vez que un gasto ha sido finalizado no se puede editar. Si necesitas hacer cambios, puedes eliminar el gasto y crear uno nuevo.'],
  ['¿Puedo generar una planilla de excel a partir de mis gastos?', 'Sí, puedes exportar tus gastos a una planilla de excel. Para hacerlo, ve hacia abajo de la tabla de gastos y clickea en "Exportar a excel".'],
  ['¿Cómo puedo eliminar un gasto?', 'Para eliminar un gasto, toca en el boton eliminar en la linea del gasto correspondiente'],
  ['¿Cómo puedo editar un gasto?', 'Para editar un gasto, toca en el boton editar en la linea del gasto correspondiente'],
  ['¿Cómo puedo agregar un gasto?', 'Para agregar un gasto, clickea en el botón superior izquierdo "+" y elige el tipo de gasto'],
];

const Preguntas = () => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(null);
  const uid = useId();
  const q = query.trim().toLowerCase();
  const items = FAQS.map((f, i) => ({ q: f[0], a: f[1], i }))
    .filter((f) => !q || f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q));

  return (
    <div>
      <Header totalGastado={{}} />
      <div className="backPreguntas">
        <div className="ayuda-page">
          <h1 className="ayuda-title">Ayuda</h1>
          <p className="ayuda-subtitle">Preguntas frecuentes sobre cómo usar la app.</p>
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
          <div className="ayuda-list">
            {items.map((f) => {
              const isOpen = open === f.i;
              return (
                <div key={f.i} className={`ayuda-item${isOpen ? ' is-open' : ''}`}>
                  <h2>
                    <button
                      type="button"
                      className="ayuda-q"
                      aria-expanded={isOpen}
                      aria-controls={`${uid}-${f.i}`}
                      onClick={() => setOpen(isOpen ? null : f.i)}
                    >
                      <span>{f.q}</span>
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
                <p>No encontramos resultados para "{query}".</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Preguntas;
