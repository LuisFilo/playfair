'use client';

import { useMemo, useState } from 'react';

const ALPHA = 'ABCDEFGHIKLMNOPQRSTUVWXYZ';
const DEFAULT_KEY = 'DRACARYS';
const DEFAULT_MESSAGE = 'VALAR MORGHULIS';
const RULE_NAME = { fila: 'Misma fila', columna: 'Misma columna', rect: 'Rectángulo' };

function clean(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z]/g, '').replace(/J/g, 'I');
}

function buildMatrix(keyRaw) {
  const key = clean(keyRaw);
  const flat = [...new Set(key + ALPHA)];
  const pos = {};
  flat.forEach((letter, index) => { pos[letter] = [Math.floor(index / 5), index % 5]; });
  return { flat, pos, keyCount: new Set(key).size };
}

function filler(letter) { return letter === 'X' ? 'Q' : 'X'; }

function makePairs(text, mode) {
  if (mode === 'dec') {
    if (text.length % 2 !== 0) return { pairs: [], warning: 'El texto cifrado debe tener un número par de letras. Revisa que lo copiaste completo.' };
    const pairs = [];
    for (let i = 0; i + 1 < text.length; i += 2) pairs.push({ a: text[i], b: text[i + 1], ins: null });
    if (pairs.some(pair => pair.a === pair.b)) return { pairs: [], warning: 'Hay parejas con letras iguales. Un texto cifrado con Playfair no las produce; revisa que lo copiaste bien.' };
    return { pairs, warning: '' };
  }
  const pairs = [];
  let i = 0;
  while (i < text.length) {
    const a = text[i];
    const b = text[i + 1];
    if (b === undefined) { pairs.push({ a, b: filler(a), ins: 'final' }); i += 1; }
    else if (a === b) { pairs.push({ a, b: filler(a), ins: 'doble' }); i += 1; }
    else { pairs.push({ a, b, ins: null }); i += 2; }
  }
  return { pairs, warning: '' };
}

function applyPair(a, b, matrix, direction) {
  const [ra, ca] = matrix.pos[a];
  const [rb, cb] = matrix.pos[b];
  let rule;
  let ya;
  let yb;
  let wa = false;
  let wb = false;
  const wrap = n => (n + 5) % 5;
  if (ra === rb) {
    rule = 'fila';
    ya = [ra, wrap(ca + direction)];
    yb = [rb, wrap(cb + direction)];
    wa = direction === 1 ? ca === 4 : ca === 0;
    wb = direction === 1 ? cb === 4 : cb === 0;
  } else if (ca === cb) {
    rule = 'columna';
    ya = [wrap(ra + direction), ca];
    yb = [wrap(rb + direction), cb];
    wa = direction === 1 ? ra === 4 : ra === 0;
    wb = direction === 1 ? rb === 4 : rb === 0;
  } else {
    rule = 'rect';
    ya = [ra, cb];
    yb = [rb, ca];
  }
  return {
    a, b, ra, ca, rb, cb, rule, ya, yb,
    la: matrix.flat[ya[0] * 5 + ya[1]],
    lb: matrix.flat[yb[0] * 5 + yb[1]], wa, wb,
  };
}

function explain(step, mode) {
  const direction = mode === 'enc' ? 1 : -1;
  if (step.rule === 'fila') {
    let message = `${step.a} y ${step.b} están en la misma fila (la fila ${step.ra + 1}). Cada una se cambia por la letra que tiene ${direction === 1 ? 'a su derecha' : 'a su izquierda'}: ${step.a} pasa a ser ${step.la} y ${step.b} pasa a ser ${step.lb}.`;
    const edges = [step.wa && step.a, step.wb && step.b].filter(Boolean);
    if (edges.length) message += ` ${edges.join(' y ')} ${edges.length > 1 ? 'están' : 'está'} en el borde de la fila, así que se sigue desde el otro extremo.`;
    return message;
  }
  if (step.rule === 'columna') {
    let message = `${step.a} y ${step.b} están en la misma columna (la columna ${step.ca + 1}). Cada una se cambia por la letra que tiene ${direction === 1 ? 'debajo' : 'arriba'}: ${step.a} pasa a ser ${step.la} y ${step.b} pasa a ser ${step.lb}.`;
    const edges = [step.wa && step.a, step.wb && step.b].filter(Boolean);
    if (edges.length) message += ` ${edges.join(' y ')} ${edges.length > 1 ? 'están' : 'está'} en el borde de la columna, así que se sigue desde el otro extremo.`;
    return message;
  }
  return `${step.a} y ${step.b} no comparten fila ni columna. Se imagina un rectángulo con ellas en dos esquinas opuestas. Cada letra se cambia por la esquina que queda en su misma fila: ${step.a} pasa a ser ${step.la} y ${step.b} pasa a ser ${step.lb}.`;
}

function removeFillers(value) {
  let result = '';
  for (let i = 0; i < value.length; i++) {
    const letter = value[i];
    if ((letter === 'X' || letter === 'Q') && i > 0 && i < value.length - 1 && value[i - 1] === value[i + 1]) continue;
    result += letter;
  }
  if (result.length > 1 && result.endsWith('X')) result = result.slice(0, -1);
  return result;
}

function Pair({ pair }) {
  return <span className="prepared-pair">{pair.a}{pair.ins ? <span className="inserted" title="Letra agregada">{pair.b}</span> : pair.b}</span>;
}

export default function Home() {
  const [mode, setMode] = useState('enc');
  const [key, setKey] = useState(DEFAULT_KEY);
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const [current, setCurrent] = useState(0);
  const [copyStatus, setCopyStatus] = useState('');

  const data = useMemo(() => {
    const matrix = buildMatrix(key);
    const cleaned = clean(message);
    const { pairs, warning } = makePairs(cleaned, mode);
    const steps = pairs.map(pair => ({ ...applyPair(pair.a, pair.b, matrix, mode === 'enc' ? 1 : -1), ins: pair.ins }));
    const output = steps.map(step => step.la + step.lb).join('');
    return { matrix, cleaned, pairs, warning, steps, output, probable: removeFillers(output) };
  }, [key, message, mode]);

  const { matrix, cleaned, pairs, warning, steps, output, probable } = data;
  const safeCurrent = Math.min(current, Math.max(steps.length - 1, 0));
  const activeStep = steps[safeCurrent];
  const resultText = mode === 'dec' ? probable : output;

  function changeMode(nextMode) { setMode(nextMode); setCurrent(0); setCopyStatus(''); }
  function reset() { setKey(DEFAULT_KEY); setMessage(DEFAULT_MESSAGE); setMode('enc'); setCurrent(0); setCopyStatus(''); }
  function goToDecrypt() { setMessage(output); changeMode('dec'); }
  async function copyResult() {
    if (!resultText) return;
    try {
      await navigator.clipboard.writeText(resultText);
      setCopyStatus('Copiado.');
    } catch {
      setCopyStatus('No se pudo copiar. Selecciona el texto y cópialo a mano.');
    }
  }

  const keyLetters = [...new Set(clean(key))].join('');
  const legend = mode === 'enc'
    ? ['Primera letra de la pareja original', 'Segunda letra de la pareja original', 'Letras del resultado cifrado']
    : ['Primera letra de la pareja cifrada', 'Segunda letra de la pareja cifrada', 'Letras del resultado descifrado'];

  return (
    <div className="wrap">
      <div className="topbar">
        <a className="brand" href="#inicio"><span className="brand-mark">P</span><span>CRIPTOGRAFÍA <b>/ LABORATORIO</b></span></a>
        <span className="topbar-note"><span className="status-dot" /> PROCESAMIENTO LOCAL</span>
      </div>
      <header className="hero" id="inicio">
        <p className="eyebrow">CIFRADO CLÁSICO <span>·</span> MÉTODO DE PLAYFAIR</p>
        <h1>El arte de ocultar<br /><em>un mensaje.</em></h1>
        <p className="lead">Explora el cifrado de Playfair. Construye tu matriz, transforma cada pareja de letras y descubre la lógica detrás de cada paso.</p>
        <div className="hero-meta"><span>01 — CONFIGURA</span><span>02 — TRANSFORMA</span><span>03 — DESCUBRE</span></div>
      </header>

      <main className="layout">
        <section className="panel controls" aria-labelledby="h-datos">
          <div className="panel-heading"><span className="section-index">01</span><h2 id="h-datos">Configura tu mensaje</h2></div>
          <fieldset>
            <legend>¿Qué quieres hacer?</legend>
            <div className="segmented">
              <button type="button" className={mode === 'enc' ? 'selected' : ''} onClick={() => changeMode('enc')}>Cifrar</button>
              <button type="button" className={mode === 'dec' ? 'selected' : ''} onClick={() => changeMode('dec')}>Descifrar</button>
            </div>
          </fieldset>
          <label className="field-label" htmlFor="key">Palabra clave</label>
          <input id="key" type="text" value={key} maxLength={60} autoComplete="off" spellCheck="false" onChange={event => { setKey(event.target.value); setCurrent(0); }} />
          <p className="hint">{keyLetters ? `Clave sin letras repetidas: ${keyLetters}. La J cuenta como I.` : 'Sin clave, la matriz es el alfabeto en orden.'}</p>
          <label className="field-label" htmlFor="message">{mode === 'enc' ? 'Mensaje original' : 'Mensaje cifrado'}</label>
          <textarea id="message" rows={2} maxLength={600} value={message} autoComplete="off" spellCheck="false" onChange={event => { setMessage(event.target.value); setCurrent(0); setCopyStatus(''); }} />
          <p className={`hint ${warning ? 'warning' : ''}`} aria-live="polite">{warning || (mode === 'enc' ? 'Se ignoran espacios, tildes, números y signos. La J se escribe como I y la Ñ como N.' : 'Pega el texto cifrado. Solo se usan las letras.')}</p>
          <div className="button-row"><button className="btn" type="button" onClick={reset}>Volver al ejemplo del informe</button></div>
          <div className="prep">
            <h3>{mode === 'enc' ? 'Preparar el mensaje' : 'Separar el texto cifrado'}</h3>
            {!pairs.length ? <p className="empty">Aquí aparecerá el mensaje separado en parejas.</p> : <>
              {mode === 'enc' && <p><strong>Mensaje limpio:</strong> <span className="letters">{cleaned}</span></p>}
              <p><strong>Parejas:</strong></p>
              <div className="pair-list">{pairs.map((pair, index) => <Pair key={`${pair.a}${pair.b}-${index}`} pair={pair} />)}</div>
              {mode === 'enc' && (pairs.some(pair => pair.ins) ? <ul>{pairs.filter(pair => pair.ins).map((pair, index) => <li key={index}>{pair.ins === 'doble' ? `Se agregó una ${pair.b} entre dos ${pair.a} seguidas.` : `Sobraba la ${pair.a} al final, así que se agregó una ${pair.b}.`}</li>)}</ul> : <p>No hizo falta agregar ninguna letra.</p>)}
            </>}
          </div>
        </section>

        <section className="panel matrix-panel" aria-labelledby="h-matriz">
          <div className="panel-heading"><span className="section-index">02</span><h2 id="h-matriz">Tu matriz de cifrado</h2></div>
          <div className="matrix" role="img" aria-label={`Matriz de Playfair: ${matrix.flat.join(' ')}`}>
            {matrix.flat.map((letter, index) => {
              const row = Math.floor(index / 5);
              const col = index % 5;
              let className = 'cell';
              if (index < matrix.keyCount) className += ' key';
              if (activeStep) {
                if ((activeStep.rule === 'fila' && row === activeStep.ra) || (activeStep.rule === 'columna' && col === activeStep.ca)) className += ' band';
                if (index === activeStep.ra * 5 + activeStep.ca) className += ' a';
                if (index === activeStep.rb * 5 + activeStep.cb) className += ' b';
                if (index === activeStep.ya[0] * 5 + activeStep.ya[1]) className += ' ya';
                if (index === activeStep.yb[0] * 5 + activeStep.yb[1]) className += ' yb';
              }
              return <div className={className} key={letter}>{letter === 'I' ? <>I<small>/J</small></> : letter}</div>;
            })}
          </div>
          <ul className="legend">
            <li><span className="swatch a" />{legend[0]}</li>
            <li><span className="swatch b" />{legend[1]}</li>
            <li><span className="swatch r" />{legend[2]}</li>
            <li><span className="swatch key-mark" />Letra que viene de la clave</li>
          </ul>
        </section>

        <section className="panel step-panel" aria-labelledby="h-paso">
          <div className="step-head"><div className="panel-heading"><span className="section-index">03</span><h2 id="h-paso">Desglose del proceso</h2></div><span className="counter">{steps.length ? `Paso ${safeCurrent + 1} de ${steps.length}` : ''}</span></div>
          {!activeStep ? <p className="empty">Escribe un mensaje para ver los pasos.</p> : <>
            <div className="pairline">
              <span className="group"><span className="chip a">{activeStep.a}</span><span className="chip b">{activeStep.b}</span></span>
              <span className="arrow" aria-hidden="true">→</span>
              <span className="group"><span className="chip result">{activeStep.la}</span><span className="chip result">{activeStep.lb}</span></span>
            </div>
            <div className="rule">{RULE_NAME[activeStep.rule]}</div>
            <p>{explain(activeStep, mode)}</p>
          </>}
          <div className="button-row">
            <button className="btn" type="button" disabled={!steps.length || safeCurrent === 0} onClick={() => setCurrent(value => Math.max(0, value - 1))}>Anterior</button>
            <button className="btn primary" type="button" disabled={!steps.length || safeCurrent === steps.length - 1} onClick={() => setCurrent(value => Math.min(steps.length - 1, value + 1))}>Siguiente</button>
          </div>
        </section>

        <section className="panel result-panel" aria-labelledby="h-res">
          <div className="panel-heading"><span className="section-index">04</span><h2 id="h-res">Mensaje resultante</h2></div>
          <div className="sub">{mode === 'enc' ? 'Mensaje cifrado' : 'Mensaje descifrado'}</div>
          <div className="output" aria-live="polite">{steps.length ? (mode === 'enc' ? steps.map((step, index) => <span className="output-group" key={index}>{step.la}{step.lb}</span>) : output) : '-'}</div>
          {mode === 'dec' && steps.length > 0 && <>
            <div className="sub">Mensaje probable</div>
            <div className="output">{probable}</div>
            <p className="note">Se quitaron las X (o Q) que se agregan al preparar el mensaje. Los espacios no se guardan al cifrar, así que hay que ponerlos a mano. Revisa el resultado: una X que sí era parte del mensaje también podría haberse quitado.</p>
          </>}
          <div className="button-row">
            <button className="btn" type="button" disabled={!steps.length} onClick={copyResult}>Copiar</button>
            {mode === 'enc' && <button className="btn primary" type="button" disabled={!steps.length} onClick={goToDecrypt}>Descifrar este resultado</button>}
          </div>
          <p className="note" aria-live="polite">{copyStatus}</p>
        </section>

        <section className="panel table-panel">
          <div className="panel-heading table-heading"><span className="section-index">05</span><div><h2>Recorrido completo</h2><p>Selecciona cualquier pareja para revisar su transformación.</p></div></div>
          <div className="table-scroll">
            <table>
              <caption>Historial de transformaciones</caption>
              <thead><tr><th>Nº</th><th>{mode === 'enc' ? 'Pareja original' : 'Pareja cifrada'}</th><th>Posiciones (fila, columna)</th><th>Regla</th><th>{mode === 'enc' ? 'Pareja cifrada' : 'Pareja descifrada'}</th></tr></thead>
              <tbody>
                {steps.map((step, index) => <tr className={index === safeCurrent ? 'active-row' : ''} key={`${step.a}${step.b}-${index}`} onClick={() => setCurrent(index)} aria-current={index === safeCurrent ? 'step' : undefined}>
                  <th scope="row">{index + 1}</th>
                  <td><button className="row-button" type="button" onClick={() => setCurrent(index)}>{step.a}{step.b}</button></td>
                  <td>{step.a} ({step.ra + 1}, {step.ca + 1}) y {step.b} ({step.rb + 1}, {step.cb + 1})</td>
                  <td>{RULE_NAME[step.rule]}</td><td className="table-result">{step.la}{step.lb}</td>
                </tr>)}
              </tbody>
            </table>
          </div>
        </section>
      </main>
      <footer><span>PLAYFAIR <b>—</b> LABORATORIO INTERACTIVO</span><span>Todo se procesa en tu navegador. Tus mensajes no se envían a ningún servidor.</span></footer>
    </div>
  );
}
