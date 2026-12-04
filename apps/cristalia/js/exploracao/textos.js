// =============================================================
// FASE 5: TEXTOS DOS MONUMENTOS (inscrições e pequenas histórias)
// Só descrevem o que se vê e deixam a história EM ABERTO: ninguém diz quem construiu,
// quando nem por quê. Assim nada contradiz o que o Lâmina ainda vai contar.
// Cada monumento: nome, uma linha curta para o aviso e o texto completo para o Diário.
// O símbolo é o do elemento do bioma.
// =============================================================
export const SIMBOLO = { raio: '⚡', fogo: '🔥', planta: '🌿', agua: '💧', terra: '⛰️' };
export const NOME_BIOMA = { raio: 'Gelo', fogo: 'Vulcânico', planta: 'Floresta', agua: 'Arquipélago', terra: 'Deserto' };

// MONUMENTO[bioma][variante] = { nome, curto, texto }
export const MONUMENTO = {
  raio: [
    { nome: 'Obelisco do Trovão Congelado', curto: 'O gelo prendeu um zumbido antigo dentro da pedra.',
      texto: 'Um obelisco azulado, coberto de gelo. Se você encosta o ouvido na pedra, ouve um zumbido baixo, como um trovão muito distante. Há um símbolo de raio gravado perto da base.' },
    { nome: 'Ruína da Torre de Neve', curto: 'As paredes ficaram. O resto, a neve levou.',
      texto: 'Restam três paredes e uma pilha de pedras. Os símbolos gravados nelas quase sumiram sob a neve. Ninguém sabe o que a torre guardava.' },
    { nome: 'Altar de Cristal Azul', curto: 'O cristal pulsa devagar, como se respirasse.',
      texto: 'Um cristal azul flutua sobre um altar de gelo e brilha em ritmo lento. Quem o colocou aqui deixou o nome apagado.' },
    { nome: 'Estátua Quebrada', curto: 'Um guardião sem rosto. A cabeça está caída ao lado.',
      texto: 'A estátua de um guardião, partida ao meio. A cabeça repousa na neve, ao lado do pedestal. Ainda se vê o símbolo do raio no peito.' },
  ],
  fogo: [
    { nome: 'Altar de Obsidiana', curto: 'A pedra negra ainda está quente.',
      texto: 'Um altar de obsidiana polida, com duas chamas de cristal acesas nas pontas. A pedra está sempre morna, mesmo de noite. O símbolo do fogo está gravado no centro.' },
    { nome: 'Estátua de Pedra', curto: 'Um braço erguido para o céu, coberto de cinzas.',
      texto: 'Uma estátua de pedra escura com um braço erguido, como se segurasse algo que não está mais lá. A cinza cobre os ombros. Não há nome no pedestal.' },
    { nome: 'Círculo das Colunas', curto: 'As colunas se inclinam para o centro, rubro.',
      texto: 'Cinco colunas de basalto, tortas, formam um círculo. No meio, o chão brilha em vermelho vivo. Alguém as colocou em volta de propósito.' },
    { nome: 'Cristal de Fogo', curto: 'Um cristal vermelho cresceu direto da rocha.',
      texto: 'Um grupo de cristais vermelhos brota de uma rocha escura, brilhando como brasa. São quentes ao toque da luz, mas não queimam.' },
  ],
  planta: [
    { nome: 'Ruína de Raízes', curto: 'As raízes seguram as pedras como mãos.',
      texto: 'Muros antigos, quase engolidos por raízes grossas. Elas abraçam as pedras e sustentam o arco que sobrou. A floresta parece ter assumido o cuidado do lugar.' },
    { nome: 'Monumento Coberto de Musgo', curto: 'Um anel verde brilha no alto da pedra.',
      texto: 'Uma pedra alta, coberta de musgo, com um anel que brilha em verde-água perto do topo. Os símbolos embaixo do musgo mostram uma folha e uma semente.' },
    { nome: 'Altar Natural', curto: 'Três troncos curvados formam um teto vivo.',
      texto: 'Três troncos se curvam sobre uma pedra plana, formando um altar natural. Uma luz suave paira sobre ele. Ninguém sabe se foi feito ou se simplesmente cresceu assim.' },
    { nome: 'Portal Escondido', curto: 'Um arco de pedra, quase invisível entre as folhas.',
      texto: 'Um arco de pedra tomado por folhas, escondido entre as árvores. Não leva a lugar nenhum: do outro lado há só mais floresta. Mesmo assim, ele foi feito para ser atravessado.' },
  ],
  agua: [
    { nome: 'Ruína Costeira', curto: 'Colunas quebradas olhando para o mar.',
      texto: 'Colunas de calcário, quebradas, em fila na beira da água. Uma delas caiu e está meio enterrada na areia. Todas olham para o mar.' },
    { nome: 'Estátua Submersa', curto: 'A água cobre os pés da estátua, e o musgo marinho, o resto.',
      texto: 'Uma estátua de pedra em pé na água rasa. Algas verdes sobem pelas pernas. Seu rosto olha para o horizonte, e o mar já passou do joelho.' },
    { nome: 'Monumento de Coral', curto: 'O coral cresceu em torno de uma pedra muito antiga.',
      texto: 'Um grupo de corais rosados e vermelhos cresceu em volta de uma pedra antiga. Leva muitos anos para o coral crescer assim. O símbolo da água quase some entre eles.' },
    { nome: 'Pequeno Santuário', curto: 'Conchas foram deixadas aqui, uma a uma.',
      texto: 'Um abrigo pequeno, com quatro postes e um teto de pedra. Dentro, conchas foram deixadas com cuidado, uma ao lado da outra. Um brilho turquesa paira no meio.' },
  ],
  terra: [
    { nome: 'Obelisco do Sol Poente', curto: 'Faixas azuis sobem pela pedra escura até o ouro.',
      texto: 'Um obelisco de basalto negro com faixas azuis gravadas e o topo dourado. A sombra dele aponta sempre para o mesmo lado ao entardecer.' },
    { nome: 'Guardião de Arenito', curto: 'Meio enterrado, ainda vigia o caminho.',
      texto: 'Uma estátua de arenito deitada, meio soterrada na areia. O rosto, gasto pelo vento, ainda olha para o caminho. Quem deveria proteger, ninguém sabe.' },
    { nome: 'Estrutura Soterrada', curto: 'Só o topo do portal saiu da areia.',
      texto: 'O topo de um portal de pedra aparece entre dunas. O resto está soterrado. Dá para ver que ele é muito mais alto do que parece.' },
    { nome: 'Monumento Solar', curto: 'O disco dourado vira com o sol, devagar.',
      texto: 'Um pilar com um disco dourado no alto, cercado de raios de pedra. O disco aponta sempre para o sol, em qualquer hora do dia.' },
  ],
};

// Textos curtos de quando se descobre um lugar já existente (dungeon ou masmorra). Só uma frase a mais:
// as regras e o nome do lugar continuam sendo avisados como antes.
export const DESCOBERTA = {
  dungeon: {
    raio: 'O gelo em volta da entrada range baixinho, como se acordasse.',
    fogo: 'As cinzas giram devagar em volta do vórtice.',
    planta: 'As folhas ao redor se viram na direção do cristal.',
    agua: 'A maré chega mais perto da entrada, e recua em seguida.',
    terra: 'A areia desliza em volta do vórtice, sem vento algum.',
  },
  masmorra: {
    raio: 'Um arrepio frio sai da porta.',
    fogo: 'O ar quente da porta balança a poeira do chão.',
    planta: 'Um cheiro de terra úmida sai de dentro.',
    agua: 'O som de água ecoa lá do fundo.',
    terra: 'Um sopro seco e antigo sai da entrada.',
  },
  vila: 'Chegou a uma vila! Aqui é zona segura: nenhum selvagem entra.',
};
