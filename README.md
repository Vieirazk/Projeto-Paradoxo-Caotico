# Paradoxo Caótico — RPG Site v4

## 🚀 Como rodar

1. Instale o Python 3 (marcando "Add to PATH")
2. Abra o terminal nesta pasta
3. Instale Flask:
   ```
   pip install flask
   ```
4. Inicie o servidor:
   ```
   python app.py
   ```
5. Acesse: **http://localhost:5000**

## 🔐 Senha do Mestre

`paradoxo2024`

## ⚔ Novidades v4 — Sistema de Combate Completo!

### Aba ⚔ Combate
Sistema completo de batalha em turnos:

**Mestre cria o combate:**
- Define nome, lista de inimigos (cada um com nome e PV)
- Seleciona quais jogadores participam
- Inicia a fase de iniciativa

**Iniciativa automática:**
- Cada jogador rola 1d20
- Sistema soma o bônus (busca perícia "Iniciativa" na ficha; senão usa AGI)
- Ordem de turnos é montada automaticamente, do maior pro menor
- Turno avança 1 a cada movimento — quando todos jogam, avança a rodada

**Visual de batalha:**
- Inimigos no topo (PV invisível para jogadores, só Mestre vê)
- Sua ficha com PV/PE/SAN abaixo, com defesa efetiva calculada (com buffs)
- Ordem de turnos na faixa horizontal — pip atual destacado em dourado
- Botões de habilidades e itens prontos pra clicar

**Quando é seu turno:**
- 🎬 Tela inteira mostra "**SEU TURNO**" em letras gigantes douradas com aura vermelha
- Sua ficha fica com borda dourada brilhando
- Habilidades e itens ficam clicáveis

**Habilidades agora têm:**
- **Custo de PE** automático (deduz ao usar)
- **Custo de SAN** opcional
- **Buffs/Debuffs** com duração em turnos:
  - Modificadores de Defesa, PR, Dano +
  - Modificadores em todos os 6 atributos (FOR, AGI, VIG, INT, PRE, TEC)
- Sistema desconta automaticamente; aplica buff; expira sozinho após X turnos
- Apenas o Mestre pode confirmar habilidades sem custo (regra do RPG)

**Itens com efeitos:**
- Cura de PV / PE / SAN configurável
- Usos infinitos OU limitados (N usos)
- Sistema decrementa automaticamente
- Item esgotado fica desabilitado

**Inimigo ataca jogador:**
- Mestre clica no inimigo → 🎯 Atacar
- Escolhe alvo + valor de acerto + dano
- Sistema mostra "Acerto X vs Defesa Y → ATINGE/ESQUIVA" antes de confirmar
- Se acerto > defesa: dano aplicado e popup vermelho aparece
- Se acerto ≤ defesa: dano zerado (esquiva total)
- Defesa do jogador inclui buffs ativos automaticamente

**Jogador ataca inimigo:**
- Botão ⚔ Dano em cada inimigo
- Aplica dano direto (PV cai, mostrado só ao Mestre)
- Quando PV = 0, inimigo "DERROTADO" com overlay

**Log de eventos em tempo real:**
- Painel lateral mostra TUDO que aconteceu
- Cores por tipo de evento (ataque vermelho, esquiva dourada, buff roxo, cura verde)
- Animação ao chegar evento novo

**Sincronização automática:**
- Site atualiza a cada 2.5s automaticamente — todos veem o mesmo estado
- Não precisa atualizar a página

## 📂 Estrutura

```
paradoxo/
├── app.py              # Backend Flask (37 rotas)
├── data.json           # Banco de dados (criado ao rodar)
├── static/
│   ├── css/style.css
│   ├── js/scenes.js    # Three.js (hero + dados)
│   ├── js/app.js       # App principal
│   ├── js/combat.js    # Sistema de combate
│   ├── img/            # Logo e símbolo
│   └── uploads/        # Fotos, capas, anotações
└── templates/
    └── index.html
```

## 🌐 Para os jogadores acessarem

**Mesma rede Wi-Fi:** `http://SEU-IP:5000`
- Para descobrir seu IP: `ipconfig` no CMD → procure `192.168.x.x`

## 🔗 Links úteis

- Discord: https://discord.gg/GFAm6VTMC
- Guia oficial: https://docs.google.com/document/d/15tlxdM1cEwccnZOeFP42dU2IrCpDVQx8/edit

## ✨ Novidades v3

### Hero Page
- Símbolo do RPG **PARADO** no centro com aura pulsante
- Anéis e fragmentos **ORBITAM ao redor** do símbolo
- Logo "Paradoxo Caótico" com efeito de glitch periódico
- Link do Discord adicionado abaixo do botão de entrar

### Sistema de Acesso
- **Bug do mestre corrigido:** ao entrar como jogador, todas as opções de mestre desaparecem
- Sistema de troca de modo: cada conta pode logar como Jogador OU Mestre (com senha)
- Logout completo zera permissões

### Personagens
- **Jogador agora tem controle TOTAL** sobre sua ficha:
  - Nome, codinome, classe, subclasse, nível, NEX, vínculo, etc.
  - Editar inventário (adicionar/remover itens)
  - Editar perícias (adicionar/remover/modificar)
  - Editar histórico
  - Trocar foto e cor

### Aba "Outros" (dropdown)
- **Guia** — explicação do RPG + link para o Google Doc oficial
- **Capas de Episódio** — galeria visual com foto de cada sessão (mestre faz upload)

### Aba Anotações
- Mural livre para todos os jogadores
- Suporta texto e upload de imagens
- Aparece quem postou + data/hora
- Cada um pode deletar suas próprias anotações; mestre pode deletar qualquer

### Aba ♔ Logs (apenas Mestre)
- Painel em tempo real (atualiza a cada 5s)
- Mostra TODA ação dos jogadores:
  - Entradas/saídas
  - Rolagens de dados (com resultados)
  - Edições de fichas (PV, PE, SAN, atributos, etc.)
  - Criação/remoção de personagens
  - Posts no mural, edições de Lore
  - Tudo que acontece no nexo

### Sistema de Dados (mais completo)
- Etiqueta opcional para cada rolagem (ex: "Pontaria", "Reflexo")
- Atalhos rápidos pré-definidos (D20 Teste, 4D6 Dano, 16D10 Pistola, etc.)
- Crítico e fumble com efeitos visuais distintos
- Animação 3D real com Three.js
- Cada dado individual com cor própria conforme resultado

## 📂 Estrutura

```
paradoxo/
├── app.py              # Backend Flask
├── data.json           # Banco de dados (criado ao rodar)
├── static/
│   ├── css/style.css
│   ├── js/scenes.js    # Three.js (hero + dados)
│   ├── js/app.js       # Lógica do app
│   ├── img/            # Logo e símbolo
│   └── uploads/        # Fotos de personagens, capas, anotações
└── templates/
    └── index.html      # SPA principal
```

## 🌐 Para os jogadores acessarem

**Mesma rede Wi-Fi:** seus amigos podem acessar `http://SEU-IP:5000`
- Para descobrir seu IP: `ipconfig` no CMD
- Procure por algo como `192.168.x.x`

**Internet:** use Render.com, PythonAnywhere ou ngrok para hospedar publicamente.

## 🔗 Links úteis

- Discord: https://discord.gg/GFAm6VTMC
- Guia oficial: https://docs.google.com/document/d/15tlxdM1cEwccnZOeFP42dU2IrCpDVQx8/edit
