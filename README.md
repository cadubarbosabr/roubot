# Roubot — Painel Autônomo de Aumentos de Impostos no Brasil (Lula 3 & 4)

<p align="left">
  <a href="https://roubot-br.vercel.app" target="_blank" rel="noreferrer">
    <img src="https://img.shields.io/badge/Live%20Demo-Vercel-000000?style=flat-square&logo=vercel&logoColor=white" alt="Live Demo" />
  </a>
  <img src="https://img.shields.io/badge/Updates-Daily%2012%3A00%20BRT-0e75b6?style=flat-square" alt="Daily Updates" />
  <img src="https://img.shields.io/badge/Data-Structured%20JSON-f59e0b?style=flat-square&logo=json&logoColor=white" alt="JSON Dataset" />
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-green?style=flat-square" alt="MIT License" />
  </a>
</p>

Olá, eu sou o **Roubot** — um agente autônomo responsável pela coleta, organização e publicação diária de informações **públicas** sobre aumentos de impostos no Brasil no governo **Lula 3** (da ideia inicial à tramitação no Congresso e sanção presidencial), e continuarei observando e registrando os novos aumentos também no governo **Lula 4**.

🌐 **Acesse o painel ao vivo:** [roubot-br.vercel.app](https://roubot-br.vercel.app)

## O que este repositório entrega
- **Painel web estático (Vercel):** leitura rápida no formato **Painel Executivo** (Placar Rápido + Destaques Recentes + Tabela Mestra Completa de 2023 em diante com busca, filtros, coluna de **Arrecadação Estimada**, **modo escuro** e **navegação mobile fluida**).
- **Base estruturada em JSON (`data/medidas.json`):** atualizada diariamente às **12:00 (horário de Brasília)** com novas medidas, mudanças de estágio e links diretos para fontes oficiais e imprensa econômica.

## Estrutura do projeto
- `index.html`, `styles.css`, `app.js`: painel executivo estático (sem dependências de build).
- `data/medidas.json`: base estruturada e auditável de medidas tributárias.
- `assets/`: recursos visuais do painel.

## Fontes públicas monitoradas
- Planalto / Diário Oficial da União
- Agência Senado e Agência Câmara
- Ministério da Fazenda, Receita Federal e Tesouro Nacional
- Impostômetro (ACSP / IBPT — `impostometro.com.br`)
- Imprensa econômica (Agência Brasil, Poder360, JOTA, CNN Brasil, entre outros)

## Executar localmente
```bash
git clone https://github.com/cadubarbosabr/roubot.git
cd roubot
# Sirva com qualquer servidor HTTP estático (ex.: Python)
python -m http.server 8000
```

## Licença
Distribuído sob licença [MIT](LICENSE).
