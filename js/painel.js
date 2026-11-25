/* =========================================================
   GoodMec - Painel interativo (index.html)
   Usa os dados e as funções de js/app.js, que é carregado antes.
   ========================================================= */

const DIA_MS = 86400000;
const CHAVE_PERIODO = 'goodmec-periodo';

// Colunas do quadro de serviços, na ordem do fluxo da oficina.
const COLUNAS_QUADRO = [
  { status: 'Aberta', titulo: 'Aberta' },
  { status: 'Em diagnóstico', titulo: 'Em diagnóstico' },
  { status: 'Aguardando aprovação', titulo: 'Aguardando aprovação' },
  { status: 'Aprovada', titulo: 'Aprovada' },
  { status: 'Em execução', titulo: 'Em execução' },
  { status: 'Aguardando peças', titulo: 'Aguardando peças' },
  { status: 'Concluída', titulo: 'Pronta para retirada' }
];

// Período escolhido (7, 30, 90 dias ou 0 = desde o início), lembrado entre visitas.
let periodoDias = 30;
try {
  periodoDias = Number(localStorage.getItem(CHAVE_PERIODO) ?? 30);
} catch { /* navegador sem localStorage: usa o padrão */ }

/* ==== 1. Pequenos auxiliares ==== */
function estaAtrasada(ordem) {
  return Boolean(ordem.previsao) && ordem.previsao < hojeISO() && !STATUS_FINALIZADOS.includes(ordem.status);
}

function dataResposta(orcamento) {
  return orcamento.respondidoEm || orcamento.criadoEm;
}

// Remove acentos e símbolos para a busca encontrar "joao" em "João".
function normalizar(texto) {
  return String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function somenteLetrasENumeros(texto) {
  return normalizar(texto).replace(/[^a-z0-9]/g, '');
}

function plural(n, singular, pluralTexto) {
  return `${n} ${n === 1 ? singular : pluralTexto}`;
}

function formatarDias(dias) {
  if (dias === null) return '-';
  return `${dias.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${dias >= 2 ? 'dias' : 'dia'}`;
}

// Valor curto para eixos e rótulos: "R$ 1.500" ou "R$ 12,5 mil".
function moedaCurta(valor) {
  if (valor >= 10000) return `R$ ${(valor / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
  return `R$ ${Math.round(valor).toLocaleString('pt-BR')}`;
}

/* ==== 2. Saudação ==== */
function renderizarSaudacao() {
  const hora = new Date().getHours();
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  const data = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  document.getElementById('saudacao').textContent = `${saudacao}! Hoje é ${data}.`;
}

/* ==== 3. Indicadores ==== */
function calcularMetricas(inicio, fim) {
  const noPeriodo = iso => Boolean(iso) && new Date(iso) >= inicio && new Date(iso) < fim;

  const abertas = dados.ordens.filter(o => noPeriodo(o.criadoEm)).length;
  const concluidas = dados.ordens.filter(o => noPeriodo(o.concluidaEm));
  const respondidos = dados.orcamentos.filter(o => o.situacao !== 'Pendente' && noPeriodo(dataResposta(o)));
  const aprovados = respondidos.filter(o => o.situacao === 'Aprovado');

  return {
    abertas,
    concluidas: concluidas.length,
    valor: aprovados.reduce((soma, o) => soma + Number(o.total || 0), 0),
    taxa: respondidos.length ? (aprovados.length / respondidos.length) * 100 : null,
    tempo: concluidas.length
      ? concluidas.reduce((soma, o) => soma + (new Date(o.concluidaEm) - new Date(o.criadoEm)), 0) / concluidas.length / DIA_MS
      : null
  };
}

// Texto de comparação com o período anterior. "melhor" diz se subir é bom.
function variacao(atual, anterior, formatar, melhor) {
  if (!periodoDias || atual === null || anterior === null || anterior === undefined) return '';
  const diferenca = atual - anterior;
  const referencia = `vs. ${periodoDias} dias anteriores`;
  if (Math.abs(diferenca) < 0.05) return `<small class="delta">= igual ao período anterior</small>`;

  let classe = '';
  if (melhor !== 'neutro') classe = (diferenca > 0) === (melhor === 'maior') ? 'delta-bom' : 'delta-ruim';
  const seta = diferenca > 0 ? '▲' : '▼';
  return `<small class="delta ${classe}">${seta} ${formatar(Math.abs(diferenca))} ${referencia}</small>`;
}

function htmlCard({ titulo, valor, detalhe = '', link, tom = '' }) {
  return `
    <a class="card ${tom}" href="${link}">
      <span class="card-titulo">${titulo}</span>
      <strong class="card-valor">${valor}</strong>
      ${detalhe}
    </a>`;
}

function renderizarIndicadores() {
  const agora = new Date();
  const fim = new Date(agora.getTime() + 1);
  const inicio = periodoDias ? new Date(agora.getTime() - periodoDias * DIA_MS) : new Date(0);
  const atual = calcularMetricas(inicio, fim);
  const anterior = periodoDias ? calcularMetricas(new Date(inicio.getTime() - periodoDias * DIA_MS), inicio) : {};

  document.getElementById('indicadores-periodo').innerHTML = [
    {
      titulo: 'Ordens abertas', valor: atual.abertas, link: 'ordens.html?status=todas',
      detalhe: variacao(atual.abertas, anterior.abertas, n => n, 'neutro')
    },
    {
      titulo: 'Serviços concluídos', valor: atual.concluidas, link: 'ordens.html?status=Concluída',
      detalhe: variacao(atual.concluidas, anterior.concluidas, n => n, 'maior')
    },
    {
      titulo: 'Valor aprovado', valor: formatarMoeda(atual.valor), link: 'orcamentos.html',
      detalhe: variacao(atual.valor, anterior.valor, formatarMoeda, 'maior')
    },
    {
      titulo: 'Taxa de aprovação', valor: atual.taxa === null ? '-' : `${Math.round(atual.taxa)}%`, link: 'orcamentos.html',
      detalhe: variacao(atual.taxa, anterior.taxa, n => `${Math.round(n)} p.p.`, 'maior')
    },
    {
      titulo: 'Tempo médio de conclusão', valor: formatarDias(atual.tempo), link: 'ordens.html?status=Concluída',
      detalhe: variacao(atual.tempo, anterior.tempo, formatarDias, 'menor')
    }
  ].map(htmlCard).join('');

  const emAndamento = dados.ordens.filter(o => !STATUS_FINALIZADOS.includes(o.status));
  const atrasadas = emAndamento.filter(estaAtrasada);
  const pendentes = dados.orcamentos.filter(o => o.situacao === 'Pendente');
  const hoje = dados.agendamentos.filter(a => a.data === hojeISO() && !['Cancelado', 'Atendido'].includes(a.situacao));
  const pecas = dados.pecas.filter(p => p.situacao !== 'Recebida');

  document.getElementById('indicadores-agora').innerHTML = [
    { titulo: 'Em andamento', valor: emAndamento.length, link: 'ordens.html?status=andamento', detalhe: '<small>ordens na oficina</small>' },
    {
      titulo: 'Atrasadas', valor: atrasadas.length, link: 'ordens.html?status=andamento',
      detalhe: '<small>passaram da previsão</small>', tom: atrasadas.length ? 'card-erro' : ''
    },
    { titulo: 'Orçamentos aguardando', valor: pendentes.length, link: 'orcamentos.html', detalhe: '<small>resposta do cliente</small>' },
    { titulo: 'Agendamentos hoje', valor: hoje.length, link: 'agenda.html', detalhe: '<small>ainda por atender</small>' },
    { titulo: 'Peças pendentes', valor: pecas.length, link: 'pecas.html', detalhe: '<small>aguardando chegada</small>' }
  ].map(htmlCard).join('');
}

/* ==== 4. Alertas ==== */
function renderizarAlertas() {
  const hoje = hojeISO();
  const alertas = [];
  const placa = ordem => (buscar('veiculos', ordem.veiculoId) || {}).placa || '-';

  dados.ordens.filter(estaAtrasada).forEach(o => alertas.push({
    tipo: 'erro', rotulo: 'Atrasada', ordem: o.id,
    texto: `OS #${o.numero} (${placa(o)}) passou da previsão de ${formatarData(o.previsao)}.`
  }));

  dados.pecas
    .filter(p => p.previsaoChegada && p.previsaoChegada < hoje && p.situacao !== 'Recebida')
    .forEach(p => {
      const ordem = buscar('ordens', p.ordemId);
      alertas.push({
        tipo: 'erro', rotulo: 'Peça atrasada', link: 'pecas.html',
        texto: `${p.nome}${ordem ? ` (OS #${ordem.numero})` : ''} deveria ter chegado em ${formatarData(p.previsaoChegada)}.`
      });
    });

  dados.orcamentos.filter(o => o.situacao === 'Pendente').forEach(o => {
    const dias = Math.floor((Date.now() - new Date(o.criadoEm)) / DIA_MS);
    if (dias < 2) return;
    const ordem = buscar('ordens', o.ordemId);
    alertas.push({
      tipo: 'alerta', rotulo: 'Sem resposta', link: 'orcamentos.html',
      texto: `Orçamento v${o.versao}${ordem ? ` da OS #${ordem.numero}` : ''} aguarda o cliente há ${dias} dias.`
    });
  });

  dados.agendamentos.filter(a => a.data === hoje && a.situacao === 'Agendado').forEach(a => alertas.push({
    tipo: 'alerta', rotulo: 'Confirmar', link: 'agenda.html',
    texto: `Agendamento das ${a.hora} com ${nomeCliente(a.clienteId)} ainda não foi confirmado.`
  }));

  dados.ordens.filter(o => o.status === 'Concluída').forEach(o => {
    const v = buscar('veiculos', o.veiculoId);
    const cliente = v ? buscar('clientes', v.clienteId) : null;
    alertas.push({
      tipo: 'info', rotulo: 'Retirada', ordem: o.id,
      texto: `OS #${o.numero} pronta. Avise ${cliente ? `${cliente.nome} (${cliente.telefone})` : 'o cliente'}.`
    });
  });

  const lista = document.getElementById('alertas');
  if (!alertas.length) {
    lista.innerHTML = '<li class="alerta-vazio"><span class="badge badge-ok">✓ Tudo em dia</span> Nenhuma pendência no momento.</li>';
    return;
  }
  lista.innerHTML = alertas.map(a => `
    <li>
      <span class="badge badge-${a.tipo}">${escapar(a.rotulo)}</span>
      <span class="alerta-texto">${escapar(a.texto)}</span>
      ${a.ordem
        ? `<button type="button" class="btn-pequeno btn-secundario" data-abrir-ordem="${escapar(a.ordem)}">Ver</button>`
        : `<a class="link-acao" href="${a.link}">Abrir</a>`}
    </li>`).join('');
}

/* ==== 5. Próximos agendamentos ==== */
function renderizarProximos() {
  const hoje = hojeISO();
  const amanha = new Date(Date.now() + DIA_MS);
  amanha.setMinutes(amanha.getMinutes() - amanha.getTimezoneOffset());
  const amanhaISO = amanha.toISOString().slice(0, 10);

  const proximos = dados.agendamentos
    .filter(a => a.data >= hoje && !['Cancelado', 'Atendido'].includes(a.situacao))
    .sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora))
    .slice(0, 6);

  const lista = document.getElementById('proximos');
  lista.innerHTML = proximos.length
    ? proximos.map(a => {
      const dia = a.data === hoje ? 'Hoje' : a.data === amanhaISO ? 'Amanhã' : formatarData(a.data).slice(0, 5);
      return `
        <li class="${a.data === hoje ? 'hoje' : ''}">
          <span class="proximo-quando"><strong>${dia}</strong>${escapar(a.hora)}</span>
          <span class="proximo-info"><strong>${escapar(nomeCliente(a.clienteId))}</strong>${escapar(a.servico)}</span>
          ${badge(a.situacao)}
        </li>`;
    }).join('')
    : '<li class="vazio">Nenhum agendamento futuro.</li>';
}

/* ==== 6. Quadro de serviços (arrastar e soltar) ==== */
function cartaoOrdem(ordem) {
  const indice = COLUNAS_QUADRO.findIndex(c => c.status === ordem.status);
  const anterior = COLUNAS_QUADRO[indice - 1];
  const proxima = COLUNAS_QUADRO[indice + 1];
  const atrasada = estaAtrasada(ordem);
  const botaoMover = (coluna, seta) => coluna
    ? `<button type="button" class="btn-pequeno btn-secundario" data-mover="${escapar(coluna.status)}"
         title="Mover para ${escapar(coluna.titulo)}" aria-label="Mover para ${escapar(coluna.titulo)}">${seta}</button>`
    : '<span></span>';

  return `
    <article class="cartao-os${atrasada ? ' atrasado' : ''}" draggable="true" tabindex="0"
             data-id="${escapar(ordem.id)}" aria-label="OS ${ordem.numero}. Pressione Enter para ver detalhes.">
      <div class="cartao-topo">
        <strong>OS #${ordem.numero}</strong>
        ${atrasada ? '<span class="badge badge-erro">Atrasada</span>' : ''}
      </div>
      <p class="cartao-veiculo">${escapar(descreverVeiculo(ordem.veiculoId))}</p>
      <p class="cartao-info">${escapar(clienteDoVeiculo(ordem.veiculoId))}</p>
      <p class="cartao-info">Previsão: ${formatarData(ordem.previsao)}${ordem.responsavel ? ` · ${escapar(ordem.responsavel)}` : ''}</p>
      <div class="cartao-acoes">
        ${botaoMover(anterior, '◀')}
        ${ordem.status === 'Concluída' ? '<button type="button" class="btn-pequeno" data-mover="Entregue">Entregar</button>' : ''}
        ${botaoMover(proxima, '▶')}
      </div>
    </article>`;
}

function renderizarQuadro() {
  document.getElementById('quadro').innerHTML = COLUNAS_QUADRO.map(coluna => {
    const ordens = dados.ordens
      .filter(o => o.status === coluna.status)
      .sort((a, b) => (a.previsao || '9999').localeCompare(b.previsao || '9999'));
    return `
      <section class="coluna" data-status="${escapar(coluna.status)}">
        <h4>
          <a href="ordens.html?status=${encodeURIComponent(coluna.status)}">${escapar(coluna.titulo)}</a>
          <span class="contador">${ordens.length}</span>
        </h4>
        <div class="coluna-cartoes">
          ${ordens.map(cartaoOrdem).join('') || '<p class="coluna-vazia">Arraste uma ordem para cá</p>'}
        </div>
      </section>`;
  }).join('');
}

function moverOrdem(id, novoStatus) {
  const ordem = buscar('ordens', id);
  if (!ordem || ordem.status === novoStatus) return;
  if (novoStatus === 'Entregue' && !confirm(`Confirmar a entrega da OS #${ordem.numero} ao cliente?`)) return;

  mudarStatusOrdem(ordem, novoStatus, `Status alterado para "${novoStatus}" pelo painel`);
  salvarDados();
  atualizarPainel();
  avisar(`OS #${ordem.numero} agora está como "${novoStatus}".`);
}

function configurarQuadro() {
  const quadro = document.getElementById('quadro');

  quadro.addEventListener('click', evento => {
    const cartao = evento.target.closest('.cartao-os');
    if (!cartao) return;
    const mover = evento.target.closest('[data-mover]');
    if (mover) moverOrdem(cartao.dataset.id, mover.dataset.mover);
    else if (!evento.target.closest('a, button')) abrirOrdem(cartao.dataset.id);
  });

  quadro.addEventListener('keydown', evento => {
    const cartao = evento.target.closest('.cartao-os');
    if (cartao && evento.target === cartao && evento.key === 'Enter') abrirOrdem(cartao.dataset.id);
  });

  // Arrastar e soltar (HTML5 Drag and Drop)
  quadro.addEventListener('dragstart', evento => {
    const cartao = evento.target.closest('.cartao-os');
    if (!cartao) return;
    evento.dataTransfer.setData('text/plain', cartao.dataset.id);
    evento.dataTransfer.effectAllowed = 'move';
    cartao.classList.add('arrastando');
  });

  quadro.addEventListener('dragend', evento => {
    evento.target.closest('.cartao-os')?.classList.remove('arrastando');
    quadro.querySelectorAll('.coluna.alvo').forEach(c => c.classList.remove('alvo'));
  });

  quadro.addEventListener('dragover', evento => {
    const coluna = evento.target.closest('.coluna');
    if (!coluna) return;
    evento.preventDefault(); // sem isso o navegador não permite soltar
    quadro.querySelectorAll('.coluna.alvo').forEach(c => { if (c !== coluna) c.classList.remove('alvo'); });
    coluna.classList.add('alvo');
  });

  quadro.addEventListener('drop', evento => {
    const coluna = evento.target.closest('.coluna');
    if (!coluna) return;
    evento.preventDefault();
    coluna.classList.remove('alvo');
    moverOrdem(evento.dataTransfer.getData('text/plain'), coluna.dataset.status);
  });
}

/* ==== 7. Detalhes da ordem (janela) ==== */
function abrirOrdem(id) {
  const ordem = buscar('ordens', id);
  const dialogo = document.getElementById('dialogo-os');
  if (!ordem || !dialogo) return;

  const veiculo = buscar('veiculos', ordem.veiculoId) || {};
  const cliente = buscar('clientes', veiculo.clienteId) || {};
  const orcamento = ultimoOrcamento(ordem.id);

  dialogo.innerHTML = `
    <div class="dialogo-topo">
      <div>
        <h3>OS #${ordem.numero} ${badge(ordem.status)}</h3>
        <p class="subtitulo">${escapar(descreverVeiculo(ordem.veiculoId))}</p>
      </div>
      <button type="button" class="btn-secundario btn-pequeno" data-fechar aria-label="Fechar">✕</button>
    </div>
    <dl class="dialogo-dados">
      <div><dt>Cliente</dt><dd>${escapar(cliente.nome || '-')}<br><small>${escapar(cliente.telefone || '')}</small></dd></div>
      <div><dt>Previsão</dt><dd class="${estaAtrasada(ordem) ? 'atrasada' : ''}">${formatarData(ordem.previsao)}</dd></div>
      <div><dt>Responsável</dt><dd>${escapar(ordem.responsavel || '-')}</dd></div>
      <div><dt>Orçamento</dt><dd>${orcamento ? `v${orcamento.versao} · ${formatarMoeda(orcamento.total)} · ${badge(orcamento.situacao)}` : 'Ainda não criado'}</dd></div>
    </dl>
    <h4>Problema relatado</h4>
    <p class="texto-longo">${escapar(ordem.descricao || '-')}</p>
    <h4>Diagnóstico</h4>
    <p class="texto-longo">${escapar(ordem.diagnostico || 'Ainda não realizado.')}</p>
    <h4>Histórico</h4>
    ${htmlHistorico(ordem.historico)}
    <div class="form-acoes dialogo-acoes">
      <a class="botao" href="ordens.html?editar=${encodeURIComponent(ordem.id)}">Editar ordem</a>
      <a class="botao btn-secundario" href="orcamentos.html">Orçamentos</a>
    </div>`;

  dialogo.querySelector('[data-fechar]').addEventListener('click', () => dialogo.close());
  dialogo.showModal();
}

/* ==== 8. Gráficos (SVG e HTML puros, sem bibliotecas) ==== */
const SVG_NS = 'http://www.w3.org/2000/svg';

function criarSvg(tag, atributos = {}, pai = null) {
  const elemento = document.createElementNS(SVG_NS, tag);
  Object.entries(atributos).forEach(([nome, valor]) => elemento.setAttribute(nome, valor));
  if (pai) pai.appendChild(elemento);
  return elemento;
}

// Escolhe um topo "redondo" para o eixo (ex.: 0, 500, 1.000, 1.500, 2.000).
function escalaRedonda(maximo, divisoes = 4) {
  if (maximo <= 0) return { passo: 250, topo: 1000 };
  const bruto = maximo / divisoes;
  const grandeza = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map(m => m * grandeza).find(p => p >= bruto);
  return { passo, topo: passo * divisoes };
}

// Coluna com cantos arredondados só no topo (a base fica reta, apoiada no eixo).
function caminhoColuna(x, yTopo, largura, altura) {
  const r = Math.min(4, altura, largura / 2);
  const base = yTopo + altura;
  return `M${x},${base} V${yTopo + r} Q${x},${yTopo} ${x + r},${yTopo} ` +
    `H${x + largura - r} Q${x + largura},${yTopo} ${x + largura},${yTopo + r} V${base} Z`;
}

// Tooltip único, reaproveitado por todos os gráficos.
function mostrarTooltip(alvo, valor, rotulo) {
  const tooltip = document.getElementById('tooltip-grafico');
  tooltip.replaceChildren();
  const forte = document.createElement('strong');
  forte.textContent = valor;
  const texto = document.createElement('span');
  texto.textContent = rotulo;
  tooltip.append(forte, texto);
  tooltip.hidden = false;

  const caixa = alvo.getBoundingClientRect();
  const largura = tooltip.offsetWidth;
  const esquerda = Math.min(Math.max(8, caixa.left + caixa.width / 2 - largura / 2), window.innerWidth - largura - 8);
  tooltip.style.left = `${esquerda}px`;
  tooltip.style.top = `${Math.max(8, caixa.top - tooltip.offsetHeight - 8)}px`;
}

function esconderTooltip() {
  document.getElementById('tooltip-grafico').hidden = true;
}

function ligarTooltip(alvo, marca, valor, rotulo) {
  const mostrar = () => { marca.classList.add('ativa'); mostrarTooltip(alvo, valor, rotulo); };
  const esconder = () => { marca.classList.remove('ativa'); esconderTooltip(); };
  alvo.addEventListener('pointerenter', mostrar);
  alvo.addEventListener('pointerleave', esconder);
  alvo.addEventListener('focus', mostrar);
  alvo.addEventListener('blur', esconder);
}

function tabelaSimples(cabecalho, linhas) {
  return `
    <table class="tabela-compacta">
      <thead><tr>${cabecalho.map(c => `<th>${escapar(c)}</th>`).join('')}</tr></thead>
      <tbody>${linhas.map(l => `<tr>${l.map(c => `<td>${escapar(c)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>`;
}

// Gráfico 1: valor aprovado por mês (colunas, últimos 6 meses).
function desenharGraficoMensal() {
  const area = document.getElementById('grafico-mensal');
  const meses = [];
  const hoje = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    meses.push({
      chave: `${d.getFullYear()}-${d.getMonth()}`,
      rotulo: d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''),
      nome: d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }),
      valor: 0,
      quantidade: 0
    });
  }
  dados.orcamentos.filter(o => o.situacao === 'Aprovado').forEach(o => {
    const d = new Date(dataResposta(o));
    const mes = meses.find(m => m.chave === `${d.getFullYear()}-${d.getMonth()}`);
    if (mes) { mes.valor += Number(o.total || 0); mes.quantidade += 1; }
  });

  area.replaceChildren();
  const largura = Math.max(area.clientWidth, 280);
  const altura = 230;
  const margem = { topo: 24, direita: 8, base: 28, esquerda: 70 };
  const { passo, topo } = escalaRedonda(Math.max(...meses.map(m => m.valor)));
  const y = valor => margem.topo + (1 - valor / topo) * (altura - margem.topo - margem.base);

  const svg = criarSvg('svg', {
    viewBox: `0 0 ${largura} ${altura}`, width: largura, height: altura, class: 'grafico-svg',
    role: 'img', 'aria-label': 'Valor aprovado por mês nos últimos 6 meses'
  }, area);

  for (let valor = 0; valor <= topo; valor += passo) {
    criarSvg('line', { x1: margem.esquerda, x2: largura - margem.direita, y1: y(valor), y2: y(valor), class: 'grade' }, svg);
    criarSvg('text', { x: margem.esquerda - 8, y: y(valor) + 4, 'text-anchor': 'end', class: 'eixo' }, svg)
      .textContent = moedaCurta(valor);
  }

  const banda = (largura - margem.esquerda - margem.direita) / meses.length;
  const larguraColuna = Math.min(24, banda * 0.6);

  meses.forEach((mes, i) => {
    const centro = margem.esquerda + banda * i + banda / 2;
    const yTopo = y(mes.valor);
    const yBase = y(0);

    const marca = mes.valor > 0
      ? criarSvg('path', { d: caminhoColuna(centro - larguraColuna / 2, yTopo, larguraColuna, yBase - yTopo), class: 'marca' }, svg)
      : criarSvg('g', {}, svg);

    criarSvg('text', { x: centro, y: altura - 8, 'text-anchor': 'middle', class: 'eixo' }, svg).textContent = mes.rotulo;

    // Valor escrito só no mês atual (rótulo seletivo); os outros aparecem no tooltip e na tabela.
    if (i === meses.length - 1 && mes.valor > 0) {
      criarSvg('text', { x: centro, y: yTopo - 6, 'text-anchor': 'middle', class: 'rotulo-valor' }, svg)
        .textContent = moedaCurta(mes.valor);
    }

    // Área de toque maior que a coluna, para facilitar o hover.
    const alvo = criarSvg('rect', {
      x: margem.esquerda + banda * i, y: margem.topo, width: banda, height: yBase - margem.topo,
      class: 'alvo-grafico', tabindex: 0,
      'aria-label': `${mes.nome}: ${formatarMoeda(mes.valor)}, ${plural(mes.quantidade, 'orçamento', 'orçamentos')}`
    }, svg);
    ligarTooltip(alvo, marca, formatarMoeda(mes.valor),
      `${mes.nome} · ${plural(mes.quantidade, 'orçamento aprovado', 'orçamentos aprovados')}`);
  });

  document.getElementById('tabela-mensal').innerHTML = tabelaSimples(
    ['Mês', 'Orçamentos aprovados', 'Valor'],
    meses.map(m => [m.nome, m.quantidade, formatarMoeda(m.valor)])
  );
}

// Gráfico 2: serviços mais realizados no período (barras horizontais).
function desenharGraficoServicos() {
  const inicio = periodoDias ? Date.now() - periodoDias * DIA_MS : 0;
  const contagem = {};

  dados.orcamentos
    .filter(o => o.situacao === 'Aprovado' && new Date(dataResposta(o)).getTime() >= inicio)
    .forEach(o => o.itens.filter(i => i.tipo === 'Serviço').forEach(item => {
      const chave = item.descricao.trim();
      contagem[chave] = contagem[chave] || { rotulo: chave, valor: 0, receita: 0 };
      contagem[chave].valor += 1;
      contagem[chave].receita += item.quantidade * item.valorUnitario;
    }));

  const itens = Object.values(contagem).sort((a, b) => b.valor - a.valor || b.receita - a.receita).slice(0, 5);
  document.getElementById('subtitulo-servicos').textContent =
    `Top 5 em orçamentos aprovados · ${periodoDias ? `últimos ${periodoDias} dias` : 'desde o início'}`;

  const area = document.getElementById('grafico-servicos');
  area.replaceChildren();
  if (!itens.length) {
    area.innerHTML = '<p class="vazio">Nenhum serviço aprovado neste período.</p>';
    document.getElementById('tabela-servicos').innerHTML = '';
    return;
  }

  const maximo = Math.max(...itens.map(i => i.valor));
  itens.forEach(item => {
    const linha = document.createElement('div');
    linha.className = 'barra-linha';
    linha.tabIndex = 0;
    linha.setAttribute('aria-label', `${item.rotulo}: ${plural(item.valor, 'vez', 'vezes')}, ${formatarMoeda(item.receita)}`);

    const rotulo = document.createElement('span');
    rotulo.className = 'barra-rotulo';
    rotulo.textContent = item.rotulo;

    const trilho = document.createElement('div');
    trilho.className = 'barra-trilho';
    const barra = document.createElement('div');
    barra.className = 'barra marca';
    barra.style.width = `${(item.valor / maximo) * 85}%`;
    const valor = document.createElement('span');
    valor.className = 'barra-valor';
    valor.textContent = item.valor;
    trilho.append(barra, valor);

    linha.append(rotulo, trilho);
    area.appendChild(linha);
    ligarTooltip(linha, barra, plural(item.valor, 'vez', 'vezes'), `${item.rotulo} · ${formatarMoeda(item.receita)} em serviços`);
  });

  document.getElementById('tabela-servicos').innerHTML = tabelaSimples(
    ['Serviço', 'Vezes', 'Valor em serviços'],
    itens.map(i => [i.rotulo, i.valor, formatarMoeda(i.receita)])
  );
}

/* ==== 9. Busca rápida ==== */
function configurarBusca() {
  const campo = document.getElementById('busca-rapida');
  const lista = document.getElementById('resultados-busca');

  function fechar() { lista.hidden = true; }

  campo.addEventListener('input', () => {
    const termo = normalizar(campo.value.trim());
    const termoCompacto = somenteLetrasENumeros(campo.value);
    if (termoCompacto.length < 2) { fechar(); return; }

    const resultados = [];
    const numeroOs = termoCompacto.replace(/^os/, '');
    dados.ordens
      .filter(o => String(o.numero) === numeroOs)
      .forEach(o => resultados.push({ tipo: 'OS', texto: `OS #${o.numero} - ${descreverVeiculo(o.veiculoId)}`, ordem: o.id }));

    dados.veiculos
      .filter(v => somenteLetrasENumeros(v.placa).includes(termoCompacto) || normalizar(`${v.marca} ${v.modelo}`).includes(termo))
      .forEach(v => resultados.push({
        tipo: 'Veículo', texto: `${v.placa} - ${v.marca} ${v.modelo} · ${nomeCliente(v.clienteId)}`,
        link: `veiculos.html?editar=${encodeURIComponent(v.id)}`
      }));

    dados.clientes
      .filter(c => normalizar(c.nome).includes(termo) ||
        (/^\d{3,}$/.test(termoCompacto) && (c.telefone + c.cpf).replace(/\D/g, '').includes(termoCompacto)))
      .forEach(c => resultados.push({
        tipo: 'Cliente', texto: `${c.nome} · ${c.telefone}`, link: `clientes.html?editar=${encodeURIComponent(c.id)}`
      }));

    lista.innerHTML = resultados.length
      ? resultados.slice(0, 8).map(r => `
        <li>
          ${r.ordem
            ? `<button type="button" data-abrir-ordem="${escapar(r.ordem)}">`
            : `<a href="${r.link}">`}
            <span class="resultado-tipo">${r.tipo}</span> ${escapar(r.texto)}
          ${r.ordem ? '</button>' : '</a>'}
        </li>`).join('')
      : '<li class="sem-resultado">Nada encontrado.</li>';
    lista.hidden = false;
  });

  campo.addEventListener('keydown', evento => {
    if (evento.key === 'Escape') { campo.value = ''; fechar(); }
  });
  document.addEventListener('click', evento => {
    if (!evento.target.closest('.busca')) fechar();
  });
}

/* ==== 10. Período ==== */
function configurarPeriodo() {
  const grupo = document.getElementById('periodo');
  const marcar = () => grupo.querySelectorAll('button').forEach(b => {
    b.setAttribute('aria-pressed', String(Number(b.dataset.periodo) === periodoDias));
  });
  grupo.addEventListener('click', evento => {
    const escolhido = evento.target.closest('[data-periodo]');
    if (!escolhido) return;
    periodoDias = Number(escolhido.dataset.periodo);
    try { localStorage.setItem(CHAVE_PERIODO, periodoDias); } catch { /* ignora */ }
    marcar();
    renderizarIndicadores();
    desenharGraficoServicos();
  });
  marcar();
}

/* ==== 11. Cópia de segurança e dados de exemplo ==== */
function validarImportacao(conteudo) {
  const origem = conteudo && conteudo.dados ? conteudo.dados : conteudo;
  if (!origem || typeof origem !== 'object' || Array.isArray(origem)) {
    throw new Error('o arquivo não contém dados do GoodMec.');
  }
  if (!COLECOES.some(nome => nome in origem)) {
    throw new Error('nenhum cadastro do GoodMec foi encontrado.');
  }

  const resultado = dadosVazios();
  for (const nome of COLECOES) {
    if (origem[nome] === undefined) continue;
    if (!Array.isArray(origem[nome])) throw new Error(`"${nome}" deveria ser uma lista.`);
    origem[nome].forEach((item, i) => {
      if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id) {
        throw new Error(`o item ${i + 1} de "${nome}" não tem identificador.`);
      }
    });
    resultado[nome] = origem[nome];
  }
  return resultado;
}

function substituirDados(novos, mensagem) {
  dados = novos;
  salvarDados();
  avisar(mensagem);
  setTimeout(() => location.reload(), 700);
}

function temDados() {
  return COLECOES.some(nome => dados[nome].length);
}

function configurarBackup() {
  const importar = document.getElementById('importar-dados');

  document.getElementById('exportar-dados').addEventListener('click', () => {
    const copia = { app: 'GoodMec', versao: 1, exportadoEm: agoraISO(), dados };
    const arquivo = new Blob([JSON.stringify(copia, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(arquivo);
    link.download = `goodmec-${hojeISO()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    avisar('Cópia exportada.');
  });

  document.getElementById('botao-importar').addEventListener('click', () => importar.click());

  importar.addEventListener('change', () => {
    const arquivo = importar.files[0];
    if (!arquivo) return;
    const leitor = new FileReader();
    leitor.onload = () => {
      try {
        const novos = validarImportacao(JSON.parse(leitor.result));
        if (!confirm('Importar este arquivo vai substituir TODOS os dados atuais. Continuar?')) return;
        substituirDados(novos, 'Dados importados com sucesso.');
      } catch (erro) {
        avisar(`Arquivo inválido: ${erro.message}`, 'erro');
      } finally {
        importar.value = '';
      }
    };
    leitor.readAsText(arquivo);
  });

  document.getElementById('dados-exemplo').addEventListener('click', () => {
    if (temDados() && !confirm('Os dados de exemplo vão substituir TODOS os dados atuais. Continuar?')) return;
    substituirDados(gerarDadosExemplo(), 'Dados de exemplo carregados.');
  });

  document.getElementById('apagar-dados').addEventListener('click', () => {
    if (!confirm('Apagar todos os dados deste navegador? Esta ação não pode ser desfeita.')) return;
    localStorage.removeItem(CHAVE_STORAGE);
    dados = dadosVazios();
    location.reload();
  });
}

// Cria uma oficina fictícia com datas próximas de hoje, para demonstrar o sistema.
function gerarDadosExemplo() {
  const novos = dadosVazios();
  const momento = (diasAtras, hora = 9) => {
    const d = new Date(Date.now() - diasAtras * DIA_MS);
    d.setHours(hora, 0, 0, 0);
    return d.toISOString();
  };
  const dataLocal = diasAFrente => {
    const d = new Date(Date.now() + diasAFrente * DIA_MS);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  };

  [
    ['Maria Souza', '(11) 98765-4321', 'maria.souza@email.com', '123.456.789-01'],
    ['João Pereira', '(11) 97654-3210', 'joao.pereira@email.com', '234.567.890-12'],
    ['Ana Lima', '(11) 96543-2109', 'ana.lima@email.com', '345.678.901-23'],
    ['Carlos Mendes', '(11) 95432-1098', 'carlos.mendes@email.com', '456.789.012-34'],
    ['Fernanda Rocha', '(11) 94321-0987', 'fernanda.rocha@email.com', '567.890.123-45'],
    ['Ricardo Alves', '(11) 93210-9876', 'ricardo.alves@email.com', '678.901.234-56']
  ].forEach(([nome, telefone, email, cpf], i) => novos.clientes.push({
    id: `cli${i}`, nome, telefone, email, cpf, observacoes: '', criadoEm: momento(180)
  }));

  [
    ['ABC1D23', 'Fiat', 'Argo', '2020', '45210', 0],
    ['BRA2E19', 'Volkswagen', 'Gol', '2016', '98340', 1],
    ['QWE3F45', 'Chevrolet', 'Onix', '2021', '32100', 2],
    ['RTY4G67', 'Toyota', 'Corolla', '2019', '67800', 3],
    ['UIO5H89', 'Hyundai', 'HB20', '2018', '74550', 4],
    ['PAS6J01', 'Renault', 'Kwid', '2022', '21900', 5],
    ['DFG7K23', 'Honda', 'Civic', '2017', '102300', 3]
  ].forEach(([placa, marca, modelo, ano, quilometragem, cliente], i) => novos.veiculos.push({
    id: `vei${i}`, placa, marca, modelo, ano, quilometragem, clienteId: `cli${cliente}`, criadoEm: momento(170)
  }));

  const servicos = {
    freio: ['Barulho ao frear', 'Pastilhas dianteiras gastas e discos com desgaste leve.',
      [['Serviço', 'Troca de pastilhas de freio', 1, 150], ['Peça', 'Jogo de pastilhas dianteiras', 1, 189.9]]],
    oleo: ['Revisão de óleo atrasada', 'Óleo vencido; filtros saturados.',
      [['Serviço', 'Troca de óleo e filtros', 1, 90], ['Peça', 'Óleo 5W30 (litro)', 4, 42], ['Peça', 'Filtro de óleo', 1, 38]]],
    suspensao: ['Batida seca ao passar em buracos', 'Amortecedores dianteiros sem carga.',
      [['Serviço', 'Troca de amortecedores', 1, 280], ['Peça', 'Amortecedor dianteiro', 2, 320]]],
    embreagem: ['Pedal da embreagem pesado', 'Kit de embreagem no fim da vida útil.',
      [['Serviço', 'Troca do kit de embreagem', 1, 450], ['Peça', 'Kit de embreagem', 1, 780]]],
    bateria: ['Carro não pega pela manhã', 'Bateria com carga baixa; alternador ok.',
      [['Serviço', 'Diagnóstico elétrico', 1, 80], ['Peça', 'Bateria 60Ah', 1, 520]]],
    revisao: ['Revisão dos 40 mil km', 'Itens da revisão conferidos; correia com desgaste.',
      [['Serviço', 'Revisão completa', 1, 350], ['Serviço', 'Troca de óleo e filtros', 1, 90], ['Peça', 'Kit de filtros', 1, 160]]],
    arcond: ['Ar-condicionado não gela', 'Baixa carga de gás e filtro de cabine sujo.',
      [['Serviço', 'Higienização e recarga do ar-condicionado', 1, 220], ['Peça', 'Filtro de cabine', 1, 65]]]
  };

  // [veículo, serviço, aberta há X dias, status, dias até concluir, responsável, previsão (dias a partir de hoje)]
  const ordens = [
    [0, 'oleo', 160, 'Entregue', 1, 'João', -158],
    [1, 'freio', 140, 'Entregue', 2, 'Paulo', -137],
    [2, 'revisao', 118, 'Entregue', 2, 'João', -115],
    [3, 'suspensao', 95, 'Entregue', 4, 'Paulo', -90],
    [4, 'bateria', 70, 'Entregue', 1, 'João', -68],
    [5, 'arcond', 52, 'Entregue', 2, 'Paulo', -49],
    [6, 'embreagem', 40, 'Entregue', 5, 'João', -34],
    [0, 'freio', 26, 'Entregue', 2, 'Paulo', -23],
    [1, 'oleo', 18, 'Cancelada', null, 'João', -15],
    [2, 'arcond', 12, 'Entregue', 2, 'Paulo', -9],
    [3, 'revisao', 6, 'Concluída', 3, 'João', -2],
    [4, 'suspensao', 9, 'Aguardando peças', null, 'Paulo', -1],
    [5, 'freio', 4, 'Em execução', null, 'João', 1],
    [6, 'oleo', 3, 'Aprovada', null, 'Paulo', 2],
    [0, 'embreagem', 3, 'Aguardando aprovação', null, 'João', 4],
    [1, 'bateria', 1, 'Em diagnóstico', null, 'Paulo', 2],
    [2, 'revisao', 0, 'Aberta', null, '', 3]
  ];

  ordens.forEach(([veiculo, chave, abertaHa, status, duracao, responsavel, previsao], i) => {
    const [problema, diagnostico, itens] = servicos[chave];
    const criadoEm = momento(abertaHa, 8);
    const ordem = {
      id: `os${i + 1}`, numero: i + 1, veiculoId: `vei${veiculo}`, descricao: problema,
      diagnostico: status === 'Aberta' ? '' : diagnostico, responsavel, previsao: dataLocal(previsao),
      status, criadoEm, historico: [{ data: criadoEm, texto: 'Ordem de serviço aberta' }]
    };
    if (status !== 'Aberta') ordem.historico.push({ data: momento(abertaHa, 10), texto: 'Diagnóstico registrado' });

    // Orçamento para quem já passou do diagnóstico
    if (!['Aberta', 'Em diagnóstico'].includes(status)) {
      const itensOrcamento = itens.map(([tipo, descricao, quantidade, valorUnitario]) => ({ tipo, descricao, quantidade, valorUnitario }));
      const orcamento = {
        id: `orc${i + 1}`, ordemId: ordem.id, versao: 1, itens: itensOrcamento, total: calcularTotal(itensOrcamento),
        criadoEm: momento(abertaHa, 11), situacao: 'Pendente'
      };
      ordem.historico.push({ data: orcamento.criadoEm, texto: `Orçamento v1 enviado ao cliente (${formatarMoeda(orcamento.total)})` });
      if (status === 'Cancelada') {
        orcamento.situacao = 'Recusado';
        orcamento.respondidoEm = momento(abertaHa - 1, 10);
        ordem.historico.push({ data: orcamento.respondidoEm, texto: 'Orçamento v1 recusado pelo cliente' });
      } else if (status !== 'Aguardando aprovação') {
        orcamento.situacao = 'Aprovado';
        orcamento.respondidoEm = momento(Math.max(abertaHa - 1, 0), 9);
        ordem.historico.push({ data: orcamento.respondidoEm, texto: `Orçamento v1 aprovado pelo cliente (${formatarMoeda(orcamento.total)})` });
      }
      novos.orcamentos.push(orcamento);
    }

    if (duracao !== null) {
      ordem.concluidaEm = momento(abertaHa - duracao, 17);
      ordem.historico.push({ data: ordem.concluidaEm, texto: 'Serviço concluído - relatório registrado' });
      novos.relatorios.push({
        id: `rel${i + 1}`, ordemId: ordem.id, responsavel: responsavel || 'João', criadoEm: ordem.concluidaEm,
        servicosRealizados: itens.filter(it => it[0] === 'Serviço').map(it => `- ${it[1]}`).join('\n'),
        pecasUtilizadas: itens.filter(it => it[0] === 'Peça').map(it => `- ${it[1]} (${it[2]})`).join('\n'),
        recomendacoes: 'Retornar para revisão em 6 meses ou 10.000 km.'
      });
      if (status === 'Entregue') {
        ordem.entregueEm = momento(abertaHa - duracao - 1, 10);
        ordem.historico.push({ data: ordem.entregueEm, texto: 'Status alterado para "Entregue"' });
      }
    }
    novos.ordens.push(ordem);
  });

  [
    ['os12', 'Amortecedor dianteiro', 2, 'Auto Peças Central', 'Comprada', -1],
    ['os12', 'Kit batente e coifa', 2, 'Auto Peças Central', 'A comprar', 2],
    ['os13', 'Jogo de pastilhas dianteiras', 1, 'Distribuidora Freio Bom', 'Recebida', -2],
    ['os11', 'Kit de filtros', 1, 'Auto Peças Central', 'Recebida', -5]
  ].forEach(([ordemId, nome, quantidade, fornecedor, situacao, chegada], i) => novos.pecas.push({
    id: `pec${i}`, ordemId, nome, quantidade, fornecedor, situacao, previsaoChegada: dataLocal(chegada), criadoEm: momento(5)
  }));

  [
    [1, 1, 0, '08:30', 'Revisão dos 10 mil km', 'Confirmado'],
    [4, 4, 0, '14:00', 'Barulho na suspensão traseira', 'Agendado'],
    [0, 0, 1, '09:00', 'Alinhamento e balanceamento', 'Agendado'],
    [5, 5, 2, '10:30', 'Troca de óleo', 'Confirmado'],
    [2, 2, 5, '16:00', 'Avaliação do ar-condicionado', 'Agendado'],
    [3, 3, -3, '11:00', 'Revisão dos 40 mil km', 'Atendido']
  ].forEach(([cliente, veiculo, dia, hora, servico, situacao], i) => novos.agendamentos.push({
    id: `age${i}`, clienteId: `cli${cliente}`, veiculoId: `vei${veiculo}`, data: dataLocal(dia), hora, servico,
    observacoes: '', situacao, criadoEm: momento(7)
  }));

  return novos;
}

/* ==== 12. Inicialização ==== */
function atualizarPainel() {
  renderizarIndicadores();
  renderizarAlertas();
  renderizarProximos();
  renderizarQuadro();
  desenharGraficoMensal();
  desenharGraficoServicos();
  document.getElementById('painel-vazio').hidden = temDados();
}

function iniciarPainelInterativo() {
  if (!document.getElementById('quadro')) return;

  renderizarSaudacao();
  configurarPeriodo();
  configurarBusca();
  configurarQuadro();
  configurarBackup();

  // Botões "Ver" dos alertas e resultados da busca abrem a janela da ordem.
  document.addEventListener('click', evento => {
    const alvo = evento.target.closest('[data-abrir-ordem]');
    if (alvo) abrirOrdem(alvo.dataset.abrirOrdem);
  });

  // Fecha a janela ao clicar fora dela.
  const dialogo = document.getElementById('dialogo-os');
  dialogo.addEventListener('click', evento => { if (evento.target === dialogo) dialogo.close(); });

  // Redesenha o gráfico de colunas quando a largura da tela muda.
  let espera;
  window.addEventListener('resize', () => {
    clearTimeout(espera);
    espera = setTimeout(desenharGraficoMensal, 150);
  });

  atualizarPainel();
}

iniciarPainelInterativo();
