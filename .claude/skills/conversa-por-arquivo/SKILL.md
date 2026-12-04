---
name: conversa-por-arquivo
description: Como conversar neste repositório. Os pedidos do dono chegam num arquivo de texto pronto (modelo-pedido.md preenchido) e as respostas detalhadas voltam para ele também em arquivo .md. Use em TODO pedido de trabalho, análise, proposta ou relatório; só confirmações curtas ficam no chat.
---

# Conversa por arquivo

O dono trabalha por **arquivos**: ele escreve o pedido num arquivo e quer a resposta completa em outro arquivo, para ler com calma. Esta skill diz como fazer os dois lados.

## 1. Quando o pedido chega

- O pedido vem num arquivo (por exemplo `conversas/AAAA-MM-DD-assunto-pedido.md`, no formato do `modelo-pedido.md` desta pasta) ou colado/anexado no chat.
- **Leia o arquivo inteiro** antes de agir, inclusive as partes "Ideias" e "Restrições".
- Se o arquivo não existir, estiver vazio ou faltar algo essencial, diga isso no chat em 1 ou 2 linhas e pergunte só o que falta. Não invente.
- Se vier em mensagem normal, trate igual e responda do mesmo jeito (em arquivo).
- Continua valendo tudo do `CLAUDE.md`: **não faça nada que ele não pediu**; mudança grande = proposta primeiro e espere a aprovação.

## 2. Como responder

**Toda resposta com conteúdo vai em um arquivo `.md`**, e o chat fica curto.

- **Onde salvar:** `conversas/AAAA-MM-DD-NN-assunto-resposta.md` (na raiz do repositório; `NN` é o número do dia: 01, 02...). Só arquivos dentro da pasta do projeto abrem no app dele.
- **Como entregar:** depois de escrever, envie com `SendUserFile` (`display: "render"`) e, no chat, escreva só:
  1. 2 a 4 linhas com o resumo (o que descobri/fiz);
  2. a pergunta que bloqueia, se houver (uma por vez);
  3. o caminho completo do arquivo.
- **Pode ficar só no chat:** "feito", "commit enviado", confirmações de uma linha e respostas de sim/não.

### Estrutura da resposta (use as seções que fizerem sentido)

1. **Resumo** em 3 a 5 linhas, no topo.
2. **O que eu encontrei / como funciona hoje**, com números e arquivos reais do código (`arquivo:linha`). Só use dados que medi; não invente métricas.
3. **Problemas da ideia**, se houver, e a **recomendação de verdade** (nunca só "depende").
4. **Proposta** (quando for mudança grande): o que muda, antes e depois, arquivos afetados, impacto no jogo salvo, riscos. Termine com **"Preciso que você confirme"** e uma lista curta.
5. **O que foi feito** (depois de aprovado): arquivos mexidos, como testei, resultado, o que ficou de fora.
6. **Como testar** (passo a passo) e **próximos passos**.
7. **Glossário** com os termos técnicos novos (ele é iniciante).

### Estilo

- **Português**, explicativo, termos técnicos explicados na primeira vez, imagens ou capturas quando ajudarem (844×390 para o jogo).
- Não comece com "Ótima pergunta", "Com certeza" ou "Claro". Não repita a pergunta dele.
- Se não der para fazer algo, diga **quem ou o que consegue** (programa, extensão, plugin).
- Se uma ideia dele tiver problema, diga e explique.

## 3. Privacidade

- O repositório é **público**: **nunca** ponha nome, e-mail ou dados pessoais dele nos arquivos de `conversas/`, no código ou nos commits.
- A pasta `conversas/` está no `.gitignore`: os arquivos **não vão para o GitHub**. Quem guarda é ele (por isso sempre envio com `SendUserFile`). Se ele pedir para guardar uma resposta no repositório, copie para o lugar certo (por exemplo `apps/cristalia/MUNDO.md` ou o README) já sem dados pessoais.

## 4. Pedido novo para ele preencher

O modelo está em `modelo-pedido.md` (nesta pasta). Se ele pedir, copie para `conversas/` com a data e o assunto no nome.
