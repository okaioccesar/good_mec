<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="identidade-visual/logo-negativo.svg">
    <img src="identidade-visual/logo.svg" alt="GoodMec" width="280">
  </picture>
</p>

<h3 align="center">Um sistema simples para a oficina mecânica organizar o dia a dia.</h3>

<p align="center">
  <img alt="HTML" src="https://img.shields.io/badge/HTML5-12263F?style=for-the-badge&logo=html5&logoColor=F5A524">
  <img alt="CSS" src="https://img.shields.io/badge/CSS3-12263F?style=for-the-badge&logo=css3&logoColor=F5A524">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-12263F?style=for-the-badge&logo=javascript&logoColor=F5A524">
  <img alt="Status" src="https://img.shields.io/badge/status-em%20desenvolvimento-F5A524?style=for-the-badge">
</p>

<p align="center">
  <img src="docs/img/painel.png" alt="Painel do GoodMec" width="900">
</p>

---

## O que é o GoodMec?

É um sistema para oficinas mecânicas. A ideia é tirar a bagunça do caderno, do papel solto e do WhatsApp, e deixar tudo em um lugar só: **clientes, carros, ordens de serviço, orçamentos, agenda e peças**.

Eu criei esse projeto na faculdade (Engenharia de Software), como projeto de extensão, pensando na realidade de uma oficina de verdade, a **JC Inova Som**, de São Bernardo do Campo.

Foi feito só com **HTML, CSS e JavaScript**, sem framework e sem biblioteca. Quis aprender direito o básico antes de partir para coisa mais pesada.

## Como o trabalho anda dentro do sistema

Um carro chega na oficina e o caminho dele é este:

**Cliente → Carro → Ordem de serviço → Diagnóstico → Orçamento → Aprovação → Serviço → Relatório → Retirada**

Cada passo tem uma tela, e o que foi feito em uma aparece na outra. Por exemplo: o orçamento aprovado já entra nos números do painel.

## O que dá para fazer

| | |
|---|---|
| **Painel** | Mostra quantas ordens estão abertas, o que está atrasado, quanto foi aprovado e os próximos agendamentos. Dá para comparar com 7, 30 ou 90 dias atrás. |
| **Clientes e carros** | Cadastro com telefone, placa, modelo, ano e quilometragem. |
| **Ordens de serviço** | Abre a ordem, anota o problema e o diagnóstico, define o mecânico responsável e a previsão. Cada mudança fica no histórico. |
| **Orçamentos** | Soma serviços e peças sozinho. Se o cliente pedir mudança, vira uma nova versão. Registra se ele aprovou ou recusou. |
| **Agenda** | Marca, confirma e cancela horários. |
| **Peças** | Acompanha o que foi pedido e quando deve chegar. |
| **Relatório** | Resumo do que foi feito no carro, pronto para imprimir ou salvar em PDF. |
| **Atendimento** | Simula a conversa de consulta de status que o cliente teria pelo WhatsApp. |
| **Busca rápida** | Acha cliente, placa ou número da ordem em um campo só. |

## Um pouco do visual

<table>
  <tr>
    <td width="50%"><img src="docs/img/ordens.png" alt="Ordens de serviço"><br><sub><b>Ordens de serviço</b></sub></td>
    <td width="50%"><img src="docs/img/orcamentos.png" alt="Orçamentos"><br><sub><b>Orçamentos</b></sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/img/agenda.png" alt="Agenda"><br><sub><b>Agenda</b></sub></td>
    <td width="50%"><img src="docs/img/relatorios.png" alt="Relatórios"><br><sub><b>Relatório do serviço</b></sub></td>
  </tr>
</table>

**E no celular**, porque na oficina quase todo mundo usa o telefone:

<p align="center">
  <img src="docs/img/celular-painel.png" alt="Painel no celular" width="250">
  &nbsp;&nbsp;&nbsp;
  <img src="docs/img/celular-ordens.png" alt="Ordens no celular" width="250">
</p>

## Identidade visual

O GoodMec também tem logo, cores e jeito de falar próprios. Está tudo explicado na página [`identidade-visual/guia.html`](identidade-visual/guia.html).

<p align="center">
  <img src="docs/img/identidade.png" alt="Guia de identidade visual" width="800">
</p>

## Como testar

Não precisa instalar nada.

1. Baixe o projeto (botão verde **Code → Download ZIP**) ou use `git clone https://github.com/okaioccesar/good_mec.git`
2. Abra o arquivo `index.html` no navegador.
3. Na tela inicial, clique em **Carregar dados de exemplo** para encher o sistema com clientes, carros e ordens de mentira e ver tudo funcionando.

Se você usa o VS Code, a extensão **Live Server** deixa mais gostoso de mexer.

## Onde ficam os dados?

No próprio navegador (`localStorage`). Isso quer dizer que:

- não precisa de internet nem de servidor;
- os dados ficam só naquele computador e naquele navegador;
- dá para **exportar** uma cópia em arquivo e **importar** depois.

## O que ainda não tem

Esse é um protótipo que funciona, mas ainda não é um sistema pronto para vender. Falta:

- banco de dados de verdade;
- login e senha;
- envio automático de mensagem (o WhatsApp aqui é só uma simulação);
- controle de estoque completo e pagamentos.

Os próximos passos são justamente esses: criar um servidor simples para guardar os dados com segurança e colocar login.

## Organização das pastas

```
good_mec/
├── index.html            painel
├── clientes.html         clientes
├── veiculos.html         carros
├── ordens.html           ordens de serviço
├── orcamentos.html       orçamentos
├── agenda.html           agenda
├── pecas.html            peças
├── relatorios.html       relatório do serviço
├── atendimento.html      atendimento ao cliente
├── css/                  estilo
├── js/                   funcionamento das telas
├── identidade-visual/    logo, cores e guia
└── docs/img/             imagens deste README
```

## Sobre mim

Sou o **Kaio Cesar**, estudante de Engenharia de Software e de Análise e Desenvolvimento de Sistemas. Estou construindo meu caminho para trabalhar com desenvolvimento, e o GoodMec é um dos projetos onde mais aprendi.

- GitHub: [@okaioccesar](https://github.com/okaioccesar)

Se tiver sugestão ou dica, fique à vontade para abrir uma *issue* aqui no repositório.
