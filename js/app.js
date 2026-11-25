/* =========================================================
   GoodMec - lógica do front end
   Um único arquivo JS atende todas as páginas: cada função
   "iniciarAlgumaCoisa" verifica se os elementos da sua página
   existem e só então é executada.
   ========================================================= */

/* ==== 1. Armazenamento (localStorage) ==== */
const CHAVE_STORAGE = 'goodmec-dados';
const COLECOES = ['clientes', 'veiculos', 'ordens', 'orcamentos', 'agendamentos', 'pecas', 'relatorios'];

function dadosVazios() {
  const vazio = {};
  COLECOES.forEach(nome => { vazio[nome] = []; });
  return vazio;
}

function carregarDados() {
  try {
    const texto = localStorage.getItem(CHAVE_STORAGE);
    return texto ? { ...dadosVazios(), ...JSON.parse(texto) } : dadosVazios();
  } catch (erro) {
    console.error('Não foi possível ler os dados salvos:', erro);
    return dadosVazios();
  }
}

// "dados" guarda tudo em memória; salvarDados() grava no navegador.
let dados = carregarDados();

function salvarDados() {
  localStorage.setItem(CHAVE_STORAGE, JSON.stringify(dados));
}

/* ==== 2. Constantes ==== */
const STATUS_FINALIZADOS = ['Concluída', 'Entregue', 'Cancelada'];

// Cor do "selo" (badge) de cada situação. Veja .badge-* no CSS.
const COR_STATUS = {
  'Aberta': 'info', 'Em diagnóstico': 'info', 'Aguardando aprovação': 'alerta',
  'Aprovada': 'ok', 'Em execução': 'info', 'Aguardando peças': 'alerta',
  'Concluída': 'ok', 'Entregue': 'neutro', 'Cancelada': 'erro',
  'Pendente': 'alerta', 'Aprovado': 'ok', 'Recusado': 'erro',
  'Agendado': 'info', 'Confirmado': 'ok', 'Atendido': 'neutro', 'Cancelado': 'erro',
  'A comprar': 'alerta', 'Comprada': 'info', 'Recebida': 'ok'
};

/* ==== 3. Funções utilitárias ==== */
function gerarId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function buscar(colecao, id) {
  return dados[colecao].find(item => item.id === id);
}

// Data de hoje no formato AAAA-MM-DD, no fuso horário local.
function hojeISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

function agoraISO() {
  return new Date().toISOString();
}

function formatarData(iso) {
  if (!iso) return '-';
  if (iso.length > 10) return new Date(iso).toLocaleDateString('pt-BR');
  const [ano, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${ano}`;
}

function formatarDataHora(iso) {
  return iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '-';
}

function formatarMoeda(valor) {
  return Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// Evita que um texto digitado pelo usuário vire HTML na página.
function escapar(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function badge(status) {
  return `<span class="badge badge-${COR_STATUS[status] || 'neutro'}">${escapar(status)}</span>`;
}

function botao(acao, texto, classe = '') {
  return `<button type="button" class="btn-pequeno ${classe}" data-acao="${acao}">${texto}</button>`;
}

const BOTOES_PADRAO = botao('editar', 'Editar', 'btn-secundario') + botao('excluir', 'Excluir', 'btn-perigo');

function ordenarPorTexto(lista, campo) {
  return [...lista].sort((a, b) => String(a[campo]).localeCompare(String(b[campo]), 'pt-BR'));
}

// Mensagem rápida no canto da tela.
function avisar(texto, tipo = 'ok') {
  let caixa = document.getElementById('aviso');
  if (!caixa) {
    caixa = document.createElement('div');
    caixa.id = 'aviso';
    caixa.setAttribute('role', 'status');
    document.body.appendChild(caixa);
  }
  caixa.textContent = texto;
  caixa.className = `aviso aviso-${tipo} visivel`;
  clearTimeout(avisar.timer);
  avisar.timer = setTimeout(() => caixa.classList.remove('visivel'), 3500);
}

/* ==== 4. Descrições usadas em tabelas e selects ==== */
function nomeCliente(id) {
  const cliente = buscar('clientes', id);
  return cliente ? cliente.nome : '(cliente removido)';
}

function descreverVeiculo(id) {
  const v = buscar('veiculos', id);
  return v ? `${v.placa} - ${v.marca} ${v.modelo}` : '(veículo removido)';
}

function clienteDoVeiculo(veiculoId) {
  const v = buscar('veiculos', veiculoId);
  return v ? nomeCliente(v.clienteId) : '-';
}

function descreverOrdem(id) {
  const o = buscar('ordens', id);
  return o ? `OS #${o.numero} - ${descreverVeiculo(o.veiculoId)}` : '(ordem removida)';
}

function ultimoOrcamento(ordemId, situacao) {
  return dados.orcamentos
    .filter(o => o.ordemId === ordemId && (!situacao || o.situacao === situacao))
    .sort((a, b) => b.versao - a.versao)[0];
}

/* ==== 5. Ordens: status e histórico ==== */
function registrarHistorico(ordem, texto) {
  ordem.historico = ordem.historico || [];
  ordem.historico.push({ data: agoraISO(), texto });
}

function mudarStatusOrdem(ordem, novoStatus, detalhe) {
  if (!ordem || ordem.status === novoStatus) return;
  ordem.status = novoStatus;

  if (novoStatus === 'Concluída' || novoStatus === 'Entregue') {
    if (!ordem.concluidaEm) ordem.concluidaEm = agoraISO();
    if (novoStatus === 'Entregue') ordem.entregueEm = agoraISO();
  } else {
    delete ordem.concluidaEm; // a ordem foi reaberta
    delete ordem.entregueEm;
  }
  registrarHistorico(ordem, detalhe || `Status alterado para "${novoStatus}"`);
}

/* ==== 6. Formulários e selects ==== */
function lerFormulario(form) {
  const valores = {};
  new FormData(form).forEach((valor, campo) => { valores[campo] = String(valor).trim(); });
  return valores;
}

function preencherFormulario(form, objeto) {
  for (const campo of form.elements) {
    if (campo.name && objeto[campo.name] !== undefined) campo.value = objeto[campo.name];
  }
}

function preencherSelect(select, itens, textoDoItem, textoVazio) {
  if (!select) return;
  const valorAtual = select.value;
  select.innerHTML = `<option value="">${escapar(textoVazio)}</option>` +
    itens.map(item => `<option value="${escapar(item.id)}">${escapar(textoDoItem(item))}</option>`).join('');
  select.value = valorAtual;
}

function opcoesClientes(select) {
  preencherSelect(select, ordenarPorTexto(dados.clientes, 'nome'), c => c.nome, 'Selecione um cliente');
}

function opcoesVeiculos(select) {
  preencherSelect(select, ordenarPorTexto(dados.veiculos, 'placa'),
    v => `${v.placa} - ${v.marca} ${v.modelo} (${nomeCliente(v.clienteId)})`, 'Selecione um veículo');
}

function opcoesOrdens(select) {
  const ordens = [...dados.ordens].sort((a, b) => b.numero - a.numero);
  preencherSelect(select, ordens,
    o => `OS #${o.numero} - ${descreverVeiculo(o.veiculoId)} (${o.status})`, 'Selecione uma ordem de serviço');
}

/* ==== 7. Painel de detalhes (histórico, itens etc.) ==== */
function mostrarDetalhes(titulo, html) {
  const secao = document.getElementById('detalhes');
  if (!secao) return;
  secao.innerHTML = `
    <div class="detalhes-topo">
      <h3>${escapar(titulo)}</h3>
      <button type="button" class="btn-secundario btn-pequeno" data-fechar>Fechar</button>
    </div>
    ${html}`;
  secao.hidden = false;
  secao.querySelector('[data-fechar]').addEventListener('click', () => { secao.hidden = true; });
  secao.scrollIntoView({ behavior: 'smooth' });
}

function htmlHistorico(historico = []) {
  if (!historico.length) return '<p class="vazio">Sem registros.</p>';
  return `<ul class="historico">${[...historico].reverse().map(h =>
    `<li><time>${formatarDataHora(h.data)}</time> ${escapar(h.texto)}</li>`).join('')}</ul>`;
}

function htmlItensOrcamento(orcamento) {
  const linhas = orcamento.itens.map(i => `
    <tr>
      <td>${escapar(i.tipo)}</td>
      <td>${escapar(i.descricao)}</td>
      <td>${escapar(i.quantidade)}</td>
      <td>${formatarMoeda(i.valorUnitario)}</td>
      <td>${formatarMoeda(i.quantidade * i.valorUnitario)}</td>
    </tr>`).join('');
  return `
    <div class="tabela-wrapper">
      <table class="tabela-itens">
        <thead><tr><th>Tipo</th><th>Descrição</th><th>Qtd</th><th>Valor unit.</th><th>Subtotal</th></tr></thead>
        <tbody>${linhas}</tbody>
        <tfoot><tr><th colspan="4">Total</th><th>${formatarMoeda(orcamento.total)}</th></tr></tfoot>
      </table>
    </div>`;
}

/* ==== 8. Cadastro genérico ====
   Liga um formulário a uma tabela: salvar, listar, editar e excluir.
   Cada página passa só o que é diferente (colunas, validações...). */
function configurarCadastro(config) {
  const form = document.querySelector(config.form);
  const corpo = document.querySelector(`${config.tabela} tbody`);
  if (!form || !corpo) return null;

  const totalColunas = document.querySelectorAll(`${config.tabela} thead th`).length;
  const botaoSalvar = form.querySelector('button[type="submit"]');
  const textoSalvar = botaoSalvar.textContent;

  const botaoCancelar = document.createElement('button');
  botaoCancelar.type = 'button';
  botaoCancelar.className = 'btn-secundario';
  botaoCancelar.textContent = 'Cancelar edição';
  botaoCancelar.hidden = true;
  botaoSalvar.after(botaoCancelar);

  function limpar() {
    form.reset();
    form.elements.id.value = '';
    botaoSalvar.textContent = textoSalvar;
    botaoCancelar.hidden = true;
    if (config.aoLimpar) config.aoLimpar();
  }

  function renderizar() {
    let itens = dados[config.colecao];
    if (config.filtro) itens = itens.filter(config.filtro);
    if (config.ordenar) itens = [...itens].sort(config.ordenar);
    corpo.innerHTML = itens.length
      ? itens.map(item => `<tr data-id="${escapar(item.id)}">${config.linha(item)}</tr>`).join('')
      : `<tr><td colspan="${totalColunas}" class="vazio">Nenhum registro encontrado.</td></tr>`;
  }

  function editar(item) {
    limpar();
    preencherFormulario(form, item);
    if (config.aoEditar) config.aoEditar(item);
    botaoSalvar.textContent = 'Salvar alterações';
    botaoCancelar.hidden = false;
    form.scrollIntoView({ behavior: 'smooth' });
  }

  function excluir(item) {
    const bloqueio = config.podeExcluir ? config.podeExcluir(item) : null;
    if (bloqueio) {
      avisar(bloqueio, 'erro');
      return;
    }
    if (!confirm('Deseja realmente excluir este registro?')) return;
    dados[config.colecao] = dados[config.colecao].filter(i => i.id !== item.id);
    salvarDados();
    if (form.elements.id.value === item.id) limpar();
    renderizar();
    avisar('Registro excluído.');
  }

  form.addEventListener('submit', evento => {
    evento.preventDefault();
    const valores = lerFormulario(form);
    const antigo = valores.id ? buscar(config.colecao, valores.id) : null;

    const erro = config.validar ? config.validar(valores, antigo) : null;
    if (erro) {
      avisar(erro, 'erro');
      return;
    }

    const registro = { ...antigo, ...valores, id: antigo ? antigo.id : gerarId() };
    if (!antigo) registro.criadoEm = agoraISO();
    if (config.antesDeSalvar) config.antesDeSalvar(registro, antigo);

    const lista = dados[config.colecao];
    if (antigo) lista[lista.indexOf(antigo)] = registro;
    else lista.push(registro);

    salvarDados();
    limpar();
    renderizar();
    avisar(antigo ? 'Alterações salvas.' : 'Registro salvo.');
  });

  // Um único "ouvinte" na tabela trata os botões de todas as linhas.
  corpo.addEventListener('click', evento => {
    const alvo = evento.target.closest('[data-acao]');
    if (!alvo) return;
    const item = buscar(config.colecao, alvo.closest('tr').dataset.id);
    if (!item) return;

    const acao = alvo.dataset.acao;
    if (acao === 'editar') editar(item);
    else if (acao === 'excluir') excluir(item);
    else if (config.acoes && config.acoes[acao]) {
      config.acoes[acao](item);
      salvarDados();
      renderizar();
    }
  });

  botaoCancelar.addEventListener('click', limpar);

  limpar();
  renderizar();

  // Links como "clientes.html?editar=ID" (usados pelo painel) já abrem o registro para edição.
  const idParaEditar = new URLSearchParams(location.search).get('editar');
  const itemParaEditar = idParaEditar && buscar(config.colecao, idParaEditar);
  if (itemParaEditar) setTimeout(() => editar(itemParaEditar), 0);

  return { form, renderizar, limpar };
}

/* ==== 9. Página: Clientes ==== */
function iniciarClientes() {
  configurarCadastro({
    colecao: 'clientes',
    form: '#form-cliente',
    tabela: '#tabela-clientes',
    ordenar: (a, b) => a.nome.localeCompare(b.nome, 'pt-BR'),
    linha: c => `
      <td>${escapar(c.nome)}</td>
      <td>${escapar(c.telefone)}</td>
      <td>${escapar(c.email)}</td>
      <td>${escapar(c.cpf)}</td>
      <td class="acoes">${BOTOES_PADRAO}</td>`,
    validar(valores) {
      const numeros = valores.cpf.replace(/\D/g, '');
      if (numeros.length !== 11) return 'O CPF deve ter 11 números.';
      valores.cpf = numeros.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
      if (dados.clientes.some(c => c.cpf === valores.cpf && c.id !== valores.id)) {
        return 'Já existe um cliente com este CPF.';
      }
      return null;
    },
    podeExcluir(cliente) {
      if (dados.veiculos.some(v => v.clienteId === cliente.id)) {
        return 'Este cliente possui veículos cadastrados. Exclua os veículos antes.';
      }
      if (dados.agendamentos.some(a => a.clienteId === cliente.id)) {
        return 'Este cliente possui agendamentos. Exclua os agendamentos antes.';
      }
      return null;
    }
  });
}

/* ==== 10. Página: Veículos ==== */
function iniciarVeiculos() {
  const form = document.getElementById('form-veiculo');
  if (!form) return;

  opcoesClientes(form.elements.clienteId);
  if (!dados.clientes.length) avisar('Cadastre um cliente antes de cadastrar veículos.', 'alerta');

  configurarCadastro({
    colecao: 'veiculos',
    form: '#form-veiculo',
    tabela: '#tabela-veiculos',
    ordenar: (a, b) => a.placa.localeCompare(b.placa),
    linha: v => `
      <td><strong>${escapar(v.placa)}</strong></td>
      <td>${escapar(v.marca)}</td>
      <td>${escapar(v.modelo)}</td>
      <td>${escapar(v.ano)}</td>
      <td>${Number(v.quilometragem).toLocaleString('pt-BR')}</td>
      <td>${escapar(nomeCliente(v.clienteId))}</td>
      <td class="acoes">${botao('historico', 'Histórico', 'btn-secundario')}${BOTOES_PADRAO}</td>`,
    validar(valores) {
      valores.placa = valores.placa.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(valores.placa)) {
        return 'Placa inválida. Use o formato ABC1234 ou ABC1D23.';
      }
      if (dados.veiculos.some(v => v.placa === valores.placa && v.id !== valores.id)) {
        return 'Já existe um veículo com esta placa.';
      }
      return null;
    },
    podeExcluir(veiculo) {
      if (dados.ordens.some(o => o.veiculoId === veiculo.id)) {
        return 'Este veículo possui ordens de serviço e não pode ser excluído.';
      }
      if (dados.agendamentos.some(a => a.veiculoId === veiculo.id)) {
        return 'Este veículo possui agendamentos. Exclua os agendamentos antes.';
      }
      return null;
    },
    acoes: {
      historico(veiculo) {
        const ordens = dados.ordens.filter(o => o.veiculoId === veiculo.id).sort((a, b) => b.numero - a.numero);
        const html = ordens.length
          ? `<div class="tabela-wrapper"><table>
              <thead><tr><th>OS</th><th>Abertura</th><th>Problema relatado</th><th>Status</th></tr></thead>
              <tbody>${ordens.map(o => `
                <tr>
                  <td>#${o.numero}</td>
                  <td>${formatarData(o.criadoEm)}</td>
                  <td>${escapar(o.descricao)}</td>
                  <td>${badge(o.status)}</td>
                </tr>`).join('')}
              </tbody></table></div>`
          : '<p class="vazio">Nenhuma ordem de serviço para este veículo.</p>';
        mostrarDetalhes(`Histórico do veículo ${veiculo.placa}`, html);
      }
    }
  });
}

/* ==== 11. Página: Ordens de Serviço ==== */
function iniciarOrdens() {
  const form = document.getElementById('form-ordem');
  if (!form) return;

  opcoesVeiculos(form.elements.veiculoId);
  if (!dados.veiculos.length) avisar('Cadastre um veículo antes de abrir uma ordem de serviço.', 'alerta');

  const filtro = document.getElementById('filtro-status');

  // "ordens.html?status=Concluída" (vindo do painel) já abre com o filtro aplicado.
  const statusDaUrl = new URLSearchParams(location.search).get('status');
  if (filtro && statusDaUrl !== null) {
    const opcao = [...filtro.options].find(o => o.value === statusDaUrl || (statusDaUrl === 'todas' && o.value === ''));
    if (opcao) filtro.value = opcao.value;
  }

  const cadastro = configurarCadastro({
    colecao: 'ordens',
    form: '#form-ordem',
    tabela: '#tabela-ordens',
    ordenar: (a, b) => b.numero - a.numero,
    filtro(ordem) {
      if (!filtro || !filtro.value) return true;
      if (filtro.value === 'andamento') return !STATUS_FINALIZADOS.includes(ordem.status);
      return ordem.status === filtro.value;
    },
    linha(o) {
      const atrasada = o.previsao && o.previsao < hojeISO() && !STATUS_FINALIZADOS.includes(o.status);
      return `
        <td><strong>#${o.numero}</strong></td>
        <td>${escapar(descreverVeiculo(o.veiculoId))}</td>
        <td>${escapar(clienteDoVeiculo(o.veiculoId))}</td>
        <td>${badge(o.status)}</td>
        <td>${escapar(o.responsavel || '-')}</td>
        <td class="${atrasada ? 'atrasada' : ''}">${formatarData(o.previsao)}${atrasada ? ' (atrasada)' : ''}</td>
        <td class="acoes">${botao('historico', 'Histórico', 'btn-secundario')}${BOTOES_PADRAO}</td>`;
    },
    antesDeSalvar(ordem, antigo) {
      const statusEscolhido = ordem.status;

      if (!antigo) {
        ordem.numero = dados.ordens.reduce((maior, o) => Math.max(maior, o.numero), 0) + 1;
        ordem.historico = [];
        registrarHistorico(ordem, 'Ordem de serviço aberta');
        ordem.status = 'Aberta';
        if (ordem.diagnostico) registrarHistorico(ordem, 'Diagnóstico registrado');
        if (ordem.responsavel) registrarHistorico(ordem, `Responsável definido: ${ordem.responsavel}`);
        mudarStatusOrdem(ordem, statusEscolhido);
        return;
      }

      ordem.historico = [...(antigo.historico || [])];
      ordem.status = antigo.status;
      if (ordem.diagnostico && ordem.diagnostico !== (antigo.diagnostico || '')) {
        registrarHistorico(ordem, 'Diagnóstico atualizado');
      }
      if (ordem.responsavel && ordem.responsavel !== (antigo.responsavel || '')) {
        registrarHistorico(ordem, `Responsável definido: ${ordem.responsavel}`);
      }
      if (ordem.previsao && ordem.previsao !== (antigo.previsao || '')) {
        registrarHistorico(ordem, `Previsão de conclusão: ${formatarData(ordem.previsao)}`);
      }
      mudarStatusOrdem(ordem, statusEscolhido);
    },
    podeExcluir(ordem) {
      const ligada = ['orcamentos', 'pecas', 'relatorios'].some(c => dados[c].some(i => i.ordemId === ordem.id));
      return ligada
        ? 'Esta ordem possui orçamentos, peças ou relatório. Altere o status para "Cancelada" em vez de excluir.'
        : null;
    },
    acoes: {
      historico(ordem) {
        mostrarDetalhes(`OS #${ordem.numero} - ${descreverVeiculo(ordem.veiculoId)}`, `
          <p><strong>Cliente:</strong> ${escapar(clienteDoVeiculo(ordem.veiculoId))}</p>
          <p><strong>Problema relatado:</strong></p>
          <p class="texto-longo">${escapar(ordem.descricao || '-')}</p>
          <p><strong>Diagnóstico:</strong></p>
          <p class="texto-longo">${escapar(ordem.diagnostico || 'Ainda não realizado.')}</p>
          <h4>Histórico</h4>
          ${htmlHistorico(ordem.historico)}`);
      }
    }
  });

  if (filtro && cadastro) filtro.addEventListener('change', cadastro.renderizar);
}

/* ==== 12. Página: Orçamentos ==== */
function linhaItemHTML(item = {}) {
  const peca = item.tipo === 'Peça';
  return `
    <div class="item-orcamento">
      <select data-campo="tipo" aria-label="Tipo do item">
        <option${peca ? '' : ' selected'}>Serviço</option>
        <option${peca ? ' selected' : ''}>Peça</option>
      </select>
      <input data-campo="descricao" placeholder="Descrição" aria-label="Descrição"
             value="${escapar(item.descricao || '')}" required>
      <input data-campo="quantidade" type="number" min="1" step="1" aria-label="Quantidade"
             value="${escapar(item.quantidade || 1)}" required>
      <input data-campo="valorUnitario" type="number" min="0" step="0.01" placeholder="Valor unit. (R$)"
             aria-label="Valor unitário" value="${escapar(item.valorUnitario ?? '')}" required>
      <span class="subtotal" data-subtotal>R$ 0,00</span>
      <button type="button" class="btn-pequeno btn-perigo" data-remover aria-label="Remover item">✕</button>
    </div>`;
}

function calcularTotal(itens) {
  return itens.reduce((soma, i) => soma + i.quantidade * i.valorUnitario, 0);
}

function iniciarOrcamentos() {
  const container = document.getElementById('itens-orcamento');
  const form = document.getElementById('form-orcamento');
  if (!container || !form) return;

  opcoesOrdens(form.elements.ordemId);
  if (!dados.ordens.length) avisar('Abra uma ordem de serviço antes de criar um orçamento.', 'alerta');

  function lerItens() {
    return [...container.querySelectorAll('.item-orcamento')].map(linha => ({
      tipo: linha.querySelector('[data-campo="tipo"]').value,
      descricao: linha.querySelector('[data-campo="descricao"]').value.trim(),
      quantidade: Number(linha.querySelector('[data-campo="quantidade"]').value) || 0,
      valorUnitario: Number(linha.querySelector('[data-campo="valorUnitario"]').value) || 0
    }));
  }

  function atualizarTotais() {
    const itens = lerItens();
    container.querySelectorAll('[data-subtotal]').forEach((campo, i) => {
      campo.textContent = formatarMoeda(itens[i].quantidade * itens[i].valorUnitario);
    });
    document.getElementById('total-orcamento').textContent = formatarMoeda(calcularTotal(itens));
  }

  function adicionarItem(item) {
    container.insertAdjacentHTML('beforeend', linhaItemHTML(item));
    atualizarTotais();
  }

  function preencherItens(itens = []) {
    container.innerHTML = '';
    (itens.length ? itens : [{}]).forEach(item => adicionarItem(item));
  }

  document.getElementById('adicionar-item').addEventListener('click', () => adicionarItem());
  container.addEventListener('input', atualizarTotais);
  container.addEventListener('click', evento => {
    if (!evento.target.closest('[data-remover]')) return;
    if (container.children.length === 1) {
      avisar('O orçamento precisa de pelo menos um item.', 'erro');
      return;
    }
    evento.target.closest('.item-orcamento').remove();
    atualizarTotais();
  });

  function responderOrcamento(orcamento, situacao) {
    const verbo = situacao === 'Aprovado' ? 'aprovação' : 'recusa';
    if (!confirm(`Registrar a ${verbo} do orçamento v${orcamento.versao} pelo cliente?`)) return;
    orcamento.situacao = situacao;
    orcamento.respondidoEm = agoraISO();

    const ordem = buscar('ordens', orcamento.ordemId);
    const texto = `Orçamento v${orcamento.versao} ${situacao.toLowerCase()} pelo cliente (${formatarMoeda(orcamento.total)})`;
    if (ordem && situacao === 'Aprovado' && !STATUS_FINALIZADOS.includes(ordem.status)) {
      mudarStatusOrdem(ordem, 'Aprovada', texto);
    } else if (ordem) {
      registrarHistorico(ordem, texto);
    }
    avisar(`Orçamento ${situacao.toLowerCase()}.`);
  }

  function botoesOrcamento(o) {
    let html = botao('ver', 'Ver itens', 'btn-secundario');
    if (o.situacao === 'Pendente') {
      html += botao('aprovar', 'Aprovar') + botao('recusar', 'Recusar', 'btn-perigo') + BOTOES_PADRAO;
    } else {
      html += botao('versao', 'Nova versão', 'btn-secundario');
      if (o.situacao === 'Recusado') html += botao('excluir', 'Excluir', 'btn-perigo');
    }
    return html;
  }

  const cadastro = configurarCadastro({
    colecao: 'orcamentos',
    form: '#form-orcamento',
    tabela: '#tabela-orcamentos',
    ordenar: (a, b) => b.criadoEm.localeCompare(a.criadoEm),
    linha: o => `
      <td>${escapar(descreverOrdem(o.ordemId))}</td>
      <td>v${escapar(o.versao)}</td>
      <td>${formatarData(o.criadoEm)}</td>
      <td>${formatarMoeda(o.total)}</td>
      <td>${badge(o.situacao)}</td>
      <td class="acoes">${botoesOrcamento(o)}</td>`,
    validar(valores, antigo) {
      if (antigo && antigo.situacao !== 'Pendente') {
        return 'Só é possível alterar orçamentos pendentes. Crie uma nova versão.';
      }
      if (antigo && antigo.ordemId !== valores.ordemId) {
        return 'Não é possível trocar a ordem de um orçamento. Crie um novo orçamento.';
      }
      return null;
    },
    antesDeSalvar(orcamento, antigo) {
      orcamento.itens = lerItens();
      orcamento.total = calcularTotal(orcamento.itens);
      if (antigo) return;

      const anterior = ultimoOrcamento(orcamento.ordemId);
      orcamento.versao = anterior ? anterior.versao + 1 : 1;
      orcamento.situacao = 'Pendente';

      const ordem = buscar('ordens', orcamento.ordemId);
      const texto = `Orçamento v${orcamento.versao} enviado ao cliente (${formatarMoeda(orcamento.total)})`;
      if (ordem && ['Aberta', 'Em diagnóstico'].includes(ordem.status)) {
        mudarStatusOrdem(ordem, 'Aguardando aprovação', texto);
      } else if (ordem) {
        registrarHistorico(ordem, texto);
      }
    },
    aoEditar: o => preencherItens(o.itens),
    aoLimpar: () => preencherItens(),
    podeExcluir: o => (o.situacao === 'Aprovado' ? 'Orçamentos aprovados não podem ser excluídos.' : null),
    acoes: {
      ver: o => mostrarDetalhes(`Orçamento v${o.versao} - ${descreverOrdem(o.ordemId)}`, htmlItensOrcamento(o)),
      aprovar: o => responderOrcamento(o, 'Aprovado'),
      recusar: o => responderOrcamento(o, 'Recusado'),
      versao(o) {
        cadastro.limpar();
        cadastro.form.elements.ordemId.value = o.ordemId;
        preencherItens(o.itens);
        cadastro.form.scrollIntoView({ behavior: 'smooth' });
        avisar('Itens copiados. Ajuste os valores e salve para criar a nova versão.');
      }
    }
  });
}

/* ==== 13. Página: Agenda ==== */
function preencherVeiculosDoCliente(select, clienteId) {
  preencherSelect(select, dados.veiculos.filter(v => v.clienteId === clienteId),
    v => `${v.placa} - ${v.marca} ${v.modelo}`,
    clienteId ? 'Sem veículo definido' : 'Selecione o cliente primeiro');
}

function iniciarAgenda() {
  const form = document.getElementById('form-agenda');
  if (!form) return;

  const { clienteId, veiculoId } = form.elements;
  opcoesClientes(clienteId);
  clienteId.addEventListener('change', () => preencherVeiculosDoCliente(veiculoId, clienteId.value));

  const filtro = document.getElementById('filtro-agenda');

  function alterarSituacao(agendamento, situacao) {
    agendamento.situacao = situacao;
    avisar(`Agendamento marcado como "${situacao}".`);
  }

  const cadastro = configurarCadastro({
    colecao: 'agendamentos',
    form: '#form-agenda',
    tabela: '#tabela-agenda',
    ordenar: (a, b) => (a.data + a.hora).localeCompare(b.data + b.hora),
    filtro(a) {
      if (!filtro || filtro.value === 'todos') return true;
      return a.data >= hojeISO() && !['Cancelado', 'Atendido'].includes(a.situacao);
    },
    linha(a) {
      const hoje = a.data === hojeISO();
      let acoes = '';
      if (a.situacao === 'Agendado') acoes += botao('confirmar', 'Confirmar');
      if (['Agendado', 'Confirmado'].includes(a.situacao)) {
        acoes += botao('atendido', 'Atendido', 'btn-secundario') + botao('cancelar', 'Cancelar', 'btn-perigo');
      }
      return `
        <td class="${hoje ? 'destaque' : ''}">${formatarData(a.data)}${hoje ? ' (hoje)' : ''}</td>
        <td>${escapar(a.hora)}</td>
        <td>${escapar(nomeCliente(a.clienteId))}</td>
        <td>${a.veiculoId ? escapar(descreverVeiculo(a.veiculoId)) : '-'}</td>
        <td>${escapar(a.servico)}</td>
        <td>${badge(a.situacao)}</td>
        <td class="acoes">${acoes}${BOTOES_PADRAO}</td>`;
    },
    validar(valores, antigo) {
      if (!antigo && valores.data < hojeISO()) return 'Não é possível agendar em uma data que já passou.';
      const ocupado = dados.agendamentos.some(a =>
        a.id !== valores.id && a.data === valores.data && a.hora === valores.hora && a.situacao !== 'Cancelado');
      return ocupado ? 'Já existe um agendamento neste dia e horário.' : null;
    },
    antesDeSalvar(agendamento, antigo) {
      if (!antigo) agendamento.situacao = 'Agendado';
    },
    aoEditar(a) {
      preencherVeiculosDoCliente(veiculoId, a.clienteId);
      veiculoId.value = a.veiculoId || '';
    },
    aoLimpar: () => preencherVeiculosDoCliente(veiculoId, ''),
    acoes: {
      confirmar: a => alterarSituacao(a, 'Confirmado'),
      atendido: a => alterarSituacao(a, 'Atendido'),
      cancelar(a) {
        if (confirm('Cancelar este agendamento?')) alterarSituacao(a, 'Cancelado');
      }
    }
  });

  if (filtro && cadastro) filtro.addEventListener('change', cadastro.renderizar);
}

/* ==== 14. Página: Peças ==== */
function iniciarPecas() {
  const form = document.getElementById('form-peca');
  if (!form) return;

  opcoesOrdens(form.elements.ordemId);
  const filtro = document.getElementById('filtro-pecas');

  const cadastro = configurarCadastro({
    colecao: 'pecas',
    form: '#form-peca',
    tabela: '#tabela-pecas',
    ordenar: (a, b) => (a.previsaoChegada || '9999').localeCompare(b.previsaoChegada || '9999'),
    filtro: p => !filtro || filtro.value === 'todas' || p.situacao !== 'Recebida',
    linha(p) {
      const atrasada = p.previsaoChegada && p.previsaoChegada < hojeISO() && p.situacao !== 'Recebida';
      return `
        <td>${escapar(p.nome)}</td>
        <td>${escapar(p.quantidade)}</td>
        <td>${escapar(descreverOrdem(p.ordemId))}</td>
        <td>${escapar(p.fornecedor || '-')}</td>
        <td>${badge(p.situacao)}</td>
        <td class="${atrasada ? 'atrasada' : ''}">${formatarData(p.previsaoChegada)}${atrasada ? ' (atrasada)' : ''}</td>
        <td class="acoes">${p.situacao !== 'Recebida' ? botao('receber', 'Recebida') : ''}${BOTOES_PADRAO}</td>`;
    },
    antesDeSalvar(peca, antigo) {
      const ordem = buscar('ordens', peca.ordemId);
      if (!antigo && ordem) registrarHistorico(ordem, `Peça solicitada: ${peca.nome} (${peca.quantidade})`);
      if (peca.situacao === 'Recebida' && (!antigo || antigo.situacao !== 'Recebida') && ordem) {
        registrarHistorico(ordem, `Peça recebida: ${peca.nome}`);
      }
    },
    acoes: {
      receber(peca) {
        peca.situacao = 'Recebida';
        const ordem = buscar('ordens', peca.ordemId);
        if (ordem) registrarHistorico(ordem, `Peça recebida: ${peca.nome}`);
        avisar('Peça marcada como recebida.');
      }
    }
  });

  if (filtro && cadastro) filtro.addEventListener('change', cadastro.renderizar);
}

/* ==== 15. Página: Relatórios ==== */
function htmlRelatorio(relatorio) {
  const ordem = buscar('ordens', relatorio.ordemId) || {};
  const veiculo = buscar('veiculos', ordem.veiculoId) || {};
  const cliente = buscar('clientes', veiculo.clienteId) || {};
  const orcamento = ultimoOrcamento(relatorio.ordemId, 'Aprovado');

  const bloco = (titulo, texto) =>
    `<section><h3>${titulo}</h3><p class="texto-longo">${escapar(texto || '-')}</p></section>`;

  return `
    <article class="relatorio">
      <div class="relatorio-cabecalho">
        <div><h2>GoodMec</h2><p>Relatório de serviço</p></div>
        <div class="direita"><strong>OS #${escapar(ordem.numero ?? '-')}</strong><p>${formatarData(relatorio.criadoEm)}</p></div>
      </div>
      <section class="relatorio-grade">
        <div>
          <h3>Cliente</h3>
          <p>${escapar(cliente.nome || '-')}<br>${escapar(cliente.telefone || '')}<br>${escapar(cliente.email || '')}</p>
        </div>
        <div>
          <h3>Veículo</h3>
          <p>${escapar(veiculo.placa || '-')} - ${escapar(veiculo.marca || '')} ${escapar(veiculo.modelo || '')}<br>
             Ano ${escapar(veiculo.ano || '-')} · ${Number(veiculo.quilometragem || 0).toLocaleString('pt-BR')} km</p>
        </div>
      </section>
      ${bloco('Problema relatado', ordem.descricao)}
      ${bloco('Diagnóstico', ordem.diagnostico)}
      ${bloco('Serviços realizados', relatorio.servicosRealizados)}
      ${bloco('Peças utilizadas', relatorio.pecasUtilizadas)}
      ${orcamento ? `<section><h3>Orçamento aprovado (v${orcamento.versao})</h3>${htmlItensOrcamento(orcamento)}</section>` : ''}
      ${bloco('Recomendações', relatorio.recomendacoes)}
      <p><strong>Responsável:</strong> ${escapar(relatorio.responsavel)}</p>
      <div class="assinaturas"><div>Responsável técnico</div><div>Cliente</div></div>
    </article>`;
}

function iniciarRelatorios() {
  const form = document.getElementById('form-relatorio');
  if (!form) return;

  opcoesOrdens(form.elements.ordemId);

  // Ao escolher a ordem, sugere o texto a partir do orçamento aprovado e das peças.
  form.elements.ordemId.addEventListener('change', () => {
    const ordem = buscar('ordens', form.elements.ordemId.value);
    if (!ordem) return;
    const orcamento = ultimoOrcamento(ordem.id, 'Aprovado');
    const sugerir = (campo, valor) => {
      if (valor && !form.elements[campo].value.trim()) form.elements[campo].value = valor;
    };

    sugerir('responsavel', ordem.responsavel);
    if (orcamento) {
      sugerir('servicosRealizados', orcamento.itens.filter(i => i.tipo === 'Serviço').map(i => `- ${i.descricao}`).join('\n'));
    }
    const pecasDaOrdem = dados.pecas.filter(p => p.ordemId === ordem.id).map(p => `- ${p.nome} (${p.quantidade})`);
    const pecasDoOrcamento = orcamento
      ? orcamento.itens.filter(i => i.tipo === 'Peça').map(i => `- ${i.descricao} (${i.quantidade})`)
      : [];
    sugerir('pecasUtilizadas', (pecasDaOrdem.length ? pecasDaOrdem : pecasDoOrcamento).join('\n'));
  });

  configurarCadastro({
    colecao: 'relatorios',
    form: '#form-relatorio',
    tabela: '#tabela-relatorios',
    ordenar: (a, b) => b.criadoEm.localeCompare(a.criadoEm),
    linha: r => `
      <td>${escapar(descreverOrdem(r.ordemId))}</td>
      <td>${escapar(clienteDoVeiculo((buscar('ordens', r.ordemId) || {}).veiculoId))}</td>
      <td>${escapar(r.responsavel)}</td>
      <td>${formatarData(r.criadoEm)}</td>
      <td class="acoes">${botao('imprimir', 'Imprimir / PDF')}${BOTOES_PADRAO}</td>`,
    validar(valores) {
      const jaExiste = dados.relatorios.some(r => r.ordemId === valores.ordemId && r.id !== valores.id);
      if (jaExiste) return 'Esta ordem já possui relatório. Edite o relatório existente.';
      return null;
    },
    antesDeSalvar(relatorio, antigo) {
      const ordem = buscar('ordens', relatorio.ordemId);
      if (!ordem) return;
      if (!['Concluída', 'Entregue'].includes(ordem.status)) {
        mudarStatusOrdem(ordem, 'Concluída', 'Serviço concluído - relatório registrado');
      } else {
        registrarHistorico(ordem, antigo ? 'Relatório atualizado' : 'Relatório registrado');
      }
    },
    acoes: {
      imprimir(relatorio) {
        document.getElementById('area-impressao').innerHTML = htmlRelatorio(relatorio);
        window.print();
      }
    }
  });
}

/* ==== 16. Página: Atendimento (simulação de chat) ==== */
function encontrarOrdem(busca) {
  const termo = busca.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^OS/, '');
  if (/^\d+$/.test(termo)) return dados.ordens.find(o => String(o.numero) === termo);

  const veiculo = dados.veiculos.find(v => v.placa === termo);
  if (!veiculo) return null;
  // A ordem mais recente do veículo.
  return dados.ordens.filter(o => o.veiculoId === veiculo.id).sort((a, b) => b.numero - a.numero)[0];
}

function responderAtendimento(busca, assunto) {
  if (assunto === 'humano') {
    return 'Certo! Sua solicitação foi encaminhada para um de nossos atendentes. ' +
      'Em breve entraremos em contato pelo telefone cadastrado. <em>(simulação)</em>';
  }

  const ordem = encontrarOrdem(busca);
  if (!ordem) {
    return `Não encontrei nenhuma ordem de serviço para "<strong>${escapar(busca)}</strong>". ` +
      'Confira a placa ou o número da OS e tente novamente.';
  }

  const titulo = `<strong>OS #${ordem.numero}</strong> - ${escapar(descreverVeiculo(ordem.veiculoId))}`;

  if (assunto === 'status') {
    const ultimo = (ordem.historico || []).slice(-1)[0];
    return `${titulo}<br>Status atual: ${badge(ordem.status)}<br>` +
      `Previsão de conclusão: ${formatarData(ordem.previsao)}` +
      (ultimo ? `<br><small>Última atualização: ${escapar(ultimo.texto)} (${formatarDataHora(ultimo.data)})</small>` : '');
  }

  if (assunto === 'orcamento') {
    const orcamento = ultimoOrcamento(ordem.id);
    if (!orcamento) return `${titulo}<br>Esta ordem ainda não possui orçamento. Assim que ficar pronto, avisaremos você.`;
    return `${titulo}<br>Orçamento v${orcamento.versao} - ${badge(orcamento.situacao)}${htmlItensOrcamento(orcamento)}`;
  }

  if (assunto === 'relatorio') {
    const relatorio = dados.relatorios.find(r => r.ordemId === ordem.id);
    if (!relatorio) return `${titulo}<br>O relatório do serviço ainda não foi emitido.`;
    return `${titulo}<br><strong>Serviços realizados:</strong>` +
      `<p class="texto-longo">${escapar(relatorio.servicosRealizados)}</p>` +
      `<strong>Recomendações:</strong><p class="texto-longo">${escapar(relatorio.recomendacoes || '-')}</p>`;
  }

  return 'Desculpe, não entendi o assunto escolhido.';
}

function iniciarAtendimento() {
  const form = document.getElementById('form-atendimento');
  const chat = document.getElementById('chat');
  if (!form || !chat) return;

  function mensagem(html, autor) {
    chat.insertAdjacentHTML('beforeend', `<div class="mensagem mensagem-${autor}">${html}</div>`);
    chat.scrollTop = chat.scrollHeight;
  }

  mensagem('Olá! Sou o assistente virtual da GoodMec. Informe a placa do veículo ou o número da ' +
    'ordem de serviço e escolha o que deseja consultar.', 'oficina');

  form.addEventListener('submit', evento => {
    evento.preventDefault();
    const { busca, assunto } = lerFormulario(form);
    const textoAssunto = form.elements.assunto.selectedOptions[0].textContent;
    mensagem(`${escapar(textoAssunto)}${busca ? `: <strong>${escapar(busca)}</strong>` : ''}`, 'cliente');
    setTimeout(() => mensagem(responderAtendimento(busca, assunto), 'oficina'), 600);
  });

  // Para falar com um atendente, a placa/OS não é obrigatória.
  form.elements.assunto.addEventListener('change', () => {
    form.elements.busca.required = form.elements.assunto.value !== 'humano';
  });
}

/* ==== 17. Página: Guia da identidade visual ==== */
// Clicar em uma cor copia o código dela.
function iniciarIdentidade() {
  document.querySelectorAll('[data-copiar]').forEach(botaoCor => {
    botaoCor.addEventListener('click', async () => {
      const valor = botaoCor.dataset.copiar;
      try {
        await navigator.clipboard.writeText(valor);
        avisar(`Cor ${valor} copiada.`);
      } catch {
        avisar(`Copie manualmente: ${valor}`, 'alerta');
      }
    });
  });
}

/* ==== 18. Menu e inicialização ==== */
function configurarMenu() {
  // Destaca a página atual. Comparar o caminho completo funciona também
  // nas páginas que ficam em subpastas (ex.: identidade-visual/guia.html).
  const paginaAtual = location.pathname.replace(/\/$/, '/index.html');
  document.querySelectorAll('#menu-principal a').forEach(link => {
    if (new URL(link.href).pathname === paginaAtual) {
      link.classList.add('ativo');
      link.setAttribute('aria-current', 'page');
    }
  });

  // Botão ☰ (celular): abre e fecha o menu deslizante.
  const botao = document.querySelector('.menu-botao');
  const fundo = document.querySelector('.menu-fundo');
  if (!botao) return;

  function alternarMenu(abrir) {
    document.body.classList.toggle('menu-aberto', abrir);
    botao.setAttribute('aria-expanded', String(abrir));
    botao.setAttribute('aria-label', abrir ? 'Fechar menu' : 'Abrir menu');
    if (fundo) fundo.hidden = !abrir;
  }

  botao.addEventListener('click', () => alternarMenu(!document.body.classList.contains('menu-aberto')));
  if (fundo) fundo.addEventListener('click', () => alternarMenu(false));
  document.addEventListener('keydown', evento => {
    if (evento.key === 'Escape' && document.body.classList.contains('menu-aberto')) {
      alternarMenu(false);
      botao.focus();
    }
  });
  // Se a tela crescer com o menu aberto (ex.: girar o tablet), fecha o menu.
  window.matchMedia('(min-width: 901px)').addEventListener('change', evento => {
    if (evento.matches) alternarMenu(false);
  });
}

configurarMenu();
iniciarIdentidade();
iniciarClientes();
iniciarVeiculos();
iniciarOrdens();
iniciarOrcamentos();
iniciarAgenda();
iniciarPecas();
iniciarRelatorios();
iniciarAtendimento();
