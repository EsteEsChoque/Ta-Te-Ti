// Traducciones: una fila por clave, en el orden [es, en, pt, fr]. El español es la base:
// si una traducción es null (o falta), se usa la del español.
(function () {
  const LANGS = [['es', 'Español'], ['en', 'English'], ['pt', 'Português'], ['fr', 'Français']];
  const TABLE = {
    'home.create': ['Crear sala online', 'Create online room', 'Criar sala online', 'Créer une salle en ligne'],
    'home.join': ['Unirme a una sala', 'Join a room', 'Entrar em uma sala', 'Rejoindre une salle'],
    'home.local': ['Jugar local (mismo dispositivo)', 'Play local (same device)', 'Jogar local (mesmo dispositivo)', 'Jouer en local (même appareil)'],
    'home.ai': ['Jugar contra la máquina', 'Play against the machine', 'Jogar contra a máquina', 'Jouer contre la machine'],

    'back': ['← Volver', '← Back', '← Voltar', '← Retour'],

    'setup.size': ['Tamaño', 'Size', 'Tamanho', 'Taille'],
    'setup.mode': ['Modo', 'Mode', 'Modo', 'Mode'],
    'setup.time': ['Tiempo por turno', 'Time per turn', 'Tempo por turno', 'Temps par tour'],
    'setup.ai': ['Dificultad de la máquina', 'Machine difficulty', 'Dificuldade da máquina', 'Difficulté de la machine'],
    'setup.timeHint': ['Si se acaba el tiempo, se juega una casilla al azar por vos.', 'If time runs out, a random cell is played for you.', 'Se o tempo acabar, uma casa aleatória é jogada por você.', 'Si le temps est écoulé, une case au hasard est jouée à votre place.'],

    'time.none': ['Sin tiempo', 'No limit', 'Sem tempo', 'Sans limite'],
    'time.n': ['{n}s', '{n}s', '{n}s', '{n}s'],

    'public.title': ['Sala abierta', 'Open room', 'Sala aberta', 'Salle ouverte'],
    'public.desc': ['Aparece en la lista para que se una cualquier persona sin código. Desmarcá para que solo entre quien tenga el código.', 'Shows up in the list so anyone can join without a code. Untick it so only people with the code can enter.', 'Aparece na lista para qualquer pessoa entrar sem código. Desmarque para entrar só quem tiver o código.', 'Apparaît dans la liste pour que n\'importe qui rejoigne sans code. Décochez pour que seuls ceux qui ont le code entrent.'],

    'setup.t.online': ['Crear sala online', 'Create online room', 'Criar sala online', 'Créer une salle en ligne'],
    'setup.t.local': ['Jugar local', 'Play local', 'Jogar local', 'Jouer en local'],
    'setup.t.ai': ['Jugar contra la máquina', 'Play against the machine', 'Jogar contra a máquina', 'Jouer contre la machine'],
    'setup.t.reconfig': ['Cambiar partida', 'Change game', 'Mudar partida', 'Changer la partie'],
    'setup.go.online': ['Crear sala', 'Create room', 'Criar sala', 'Créer la salle'],
    'setup.go.local': ['Empezar partida', 'Start game', 'Começar partida', 'Commencer'],
    'setup.go.ai': ['Empezar partida', 'Start game', 'Começar partida', 'Commencer'],
    'setup.go.reconfig': ['Aplicar y jugar', 'Apply and play', 'Aplicar e jogar', 'Appliquer et jouer'],

    'ai.easy': ['Fácil', 'Easy', 'Fácil', 'Facile'],
    'ai.normal': ['Normal', 'Normal', 'Normal', 'Normal'],
    'ai.impossible': ['Imposible', 'Impossible', 'Impossível', 'Impossible'],

    'join.title': ['Unirme a una sala', 'Join a room', 'Entrar em uma sala', 'Rejoindre une salle'],
    'join.withCode': ['Con código', 'With a code', 'Com código', 'Avec un code'],
    'join.go': ['Unirme', 'Join', 'Entrar', 'Rejoindre'],
    'join.rooms': ['Salas abiertas', 'Open rooms', 'Salas abertas', 'Salles ouvertes'],
    'join.refresh': ['↻ Actualizar', '↻ Refresh', '↻ Atualizar', '↻ Actualiser'],
    'join.searching': ['Buscando salas…', 'Looking for rooms…', 'Procurando salas…', 'Recherche de salles…'],
    'join.none': ['No hay salas abiertas ahora. Creá una y esperá a que alguien se una.', 'No open rooms right now. Create one and wait for someone to join.', 'Não há salas abertas agora. Crie uma e espere alguém entrar.', 'Aucune salle ouverte pour le moment. Créez-en une et attendez qu\'on vous rejoigne.'],
    'join.placeholder': ['CÓDIGO', 'CODE', 'CÓDIGO', 'CODE'],

    'mode.classic': ['Clásico', 'Classic', 'Clássico', 'Classique'],
    'mode.classic.d': ['Elegís una casilla y listo.', 'Pick a cell, that is it.', 'Escolha uma casa e pronto.', 'Vous choisissez une case, c\'est tout.'],
    'mode.gravity': ['Gravedad', 'Gravity', 'Gravidade', 'Gravité'],
    'mode.gravity.d': ['Elegís una columna y la pieza cae hasta abajo.', 'Pick a column and the piece drops to the bottom.', 'Escolha uma coluna e a peça cai até o fundo.', 'Vous choisissez une colonne et le pion tombe tout en bas.'],
    'mode.limit': ['Piezas limitadas', 'Limited pieces', 'Peças limitadas', 'Pions limités'],
    'mode.limit.d': ['Máximo {n} piezas por jugador: al poner una más, desaparece tu pieza más vieja.', 'At most {n} pieces per player: placing one more removes your oldest piece.', 'No máximo {n} peças por jogador: ao colocar mais uma, some a sua peça mais antiga.', 'Maximum {n} pions par joueur : en poser un de plus fait disparaître votre plus ancien.'],
    'mode.mine': ['Minas', 'Mines', 'Minas', 'Mines'],
    'mode.mine.d': ['Una vez por partida escondés una mina junto a tu jugada. Si el rival pone ahí, su pieza explota y pierde el turno.', 'Once per game you can hide a mine along with your move. If your rival plays there, their piece explodes and they lose their turn.', 'Uma vez por partida você esconde uma mina junto com a sua jogada. Se o rival jogar ali, a peça dele explode e ele perde a vez.', 'Une fois par partie, vous cachez une mine avec votre coup. Si l\'adversaire joue dessus, son pion explose et il perd son tour.'],
    'mode.blocks': ['Bloques', 'Blocks', 'Blocos', 'Blocs'],
    'mode.blocks.d': ['Podés colocar un bloqueo 🧱 junto a tu jugada para tapar una casilla por unos turnos; se recarga según el tamaño del tablero.', 'You can place a block 🧱 along with your move to cover a cell for a few turns; it recharges based on board size.', 'Você pode colocar um bloco 🧱 junto com a sua jogada para tampar uma casa por alguns turnos; recarrega conforme o tamanho do tabuleiro.', 'Vous pouvez placer un bloc 🧱 avec votre coup pour boucher une case pendant quelques tours ; il se recharge selon la taille du plateau.'],
    'mode.earthquake': ['Terremoto', 'Earthquake', 'Terremoto', 'Séisme'],
    'mode.earthquake.d': ['A partir de la 2.ª jugada (y cada 3 jugadas) podés desplazar todo el tablero hacia arriba, abajo, izquierda o derecha; lo que sale desaparece.', 'From the 2nd move onward (and every 3 moves) you can shift the entire board up, down, left, or right; anything pushed off vanishes.', 'A partir da 2.ª jogada (e a cada 3 jogadas) você pode deslocar todo o tabuleiro para cima, baixo, esquerda ou direita; o que sair some.', 'À partir du 2e coup (et tous les 3 coups), vous pouvez décaler tout le plateau vers le haut, le bas, la gauche ou la droite ; ce qui sort disparaît.'],
    'mode.fire': ['Fuego', 'Fire', 'Fogo', 'Feu'],
    'mode.fire.d': ['Cada 5 turnos podés prender fuego una ficha del rival junto a tu jugada: a los 2 turnos se quema y desaparece.', 'Every 5 turns you can set a rival piece on fire along with your move: after 2 turns it burns away.', 'A cada 5 turnos você pode incendiar uma peça do rival junto com a sua jogada: após 2 turnos ela queima e some.', 'Tous les 5 tours, vous pouvez enflammer un pion adverse avec votre coup : après 2 tours il brûle et disparaît.'],
    'mode.super': ['Super tateti', 'Super tic-tac-toe', 'Super jogo da velha', 'Super morpion'],
    'mode.super.d': ['9 tableros de 3x3. Donde jugás define el tablero del rival. Ganás con 3 tableros en línea o, si nadie lo logra, con más tableros ganados.', '9 boards of 3x3. Where you play decides the rival\'s board. You win with 3 boards in a row or, if nobody does, by winning more boards.', '9 tabuleiros de 3x3. Onde você joga define o tabuleiro do rival. Vence com 3 tabuleiros em linha ou, se ninguém conseguir, com mais tabuleiros ganhos.', '9 grilles de 3x3. L\'endroit où vous jouez détermine la grille de l\'adversaire. Vous gagnez avec 3 grilles alignées ou, sinon, en gagnant plus de grilles.'],

    'dir.up': ['arriba', 'up', 'cima', 'le haut'],
    'dir.down': ['abajo', 'down', 'baixo', 'le bas'],
    'dir.left': ['izquierda', 'left', 'esquerda', 'la gauche'],
    'dir.right': ['derecha', 'right', 'direita', 'la droite'],

    'meta.line': ['{s} · {k} en línea', '{s} · {k} in a row', '{s} · {k} em linha', '{s} · {k} alignés'],
    'meta.super': ['3x3x3 · 3 tableros en línea, o más tableros ganados', '3x3x3 · 3 boards in a row, or more boards won', '3x3x3 · 3 tabuleiros em linha, ou mais tabuleiros ganhos', '3x3x3 · 3 grilles alignées, ou plus de grilles gagnées'],
    'meta.time': ['⏱ {n}s por turno', '⏱ {n}s per turn', '⏱ {n}s por turno', '⏱ {n}s par tour'],

    'room.label': ['Sala:', 'Room:', 'Sala:', 'Salle :'],
    'room.open': ['abierta', 'open', 'aberta', 'ouverte'],
    'room.private': ['privada', 'private', 'privada', 'privée'],
    'room.host': ['sos el host', 'you are the host', 'você é o host', 'vous êtes l\'hôte'],
    'room.local': ['Partida local', 'Local game', 'Partida local', 'Partie locale'],
    'room.ai': ['Jugar contra la máquina', 'Vs. the machine', 'Contra a máquina', 'Contre la machine'],

    'status.waitCode': ['Esperando oponente… compartí el código', 'Waiting for opponent… share the code', 'Aguardando oponente… compartilhe o código', 'En attente d\'un adversaire… partagez le code'],
    'status.waitPublic': ['Esperando oponente… compartí el código o esperá a que alguien se una', 'Waiting for opponent… share the code or wait for someone to join', 'Aguardando oponente… compartilhe o código ou espere alguém entrar', 'En attente d\'un adversaire… partagez le code ou attendez qu\'on vous rejoigne'],
    'status.won': ['¡Ganaste! 🎉', 'You won! 🎉', 'Você ganhou! 🎉', 'Vous avez gagné ! 🎉'],
    'status.wonCount': ['¡Ganaste por más tableros ({x}–{o})! 🎉', 'You won with more boards ({x}–{o})! 🎉', 'Você ganhou por mais tabuleiros ({x}–{o})! 🎉', 'Vous avez gagné avec plus de grilles ({x}–{o}) ! 🎉'],
    'status.lost': ['Perdiste 😕', 'You lost 😕', 'Você perdeu 😕', 'Vous avez perdu 😕'],
    'status.lostCount': ['Perdiste por más tableros ({x}–{o}) 😕', 'You lost on boards ({x}–{o}) 😕', 'Você perdeu por tabuleiros ({x}–{o}) 😕', 'Vous avez perdu aux grilles ({x}–{o}) 😕'],
    'status.draw': ['Empate', 'Draw', 'Empate', 'Égalité'],
    'status.drawSuper': ['Empate: {x}–{o} tableros', 'Draw: {x}–{o} boards', 'Empate: {x}–{o} tabuleiros', 'Égalité : {x}–{o} grilles'],
    'status.turnYou': ['Tu turno ({p})', 'Your turn ({p})', 'Sua vez ({p})', 'À vous ({p})'],
    'status.turnOf': ['Turno de {p}', '{p}\'s turn', 'Vez de {p}', 'Tour de {p}'],
    'status.turnRival': ['Turno del oponente', 'Opponent\'s turn', 'Vez do oponente', 'Tour de l\'adversaire'],
    'status.turnAi': ['Pensando la máquina…', 'The machine is thinking…', 'A máquina está pensando…', 'La machine réfléchit…'],
    'status.pickSub': [' · jugá en el tablero verde', ' · play in the green board', ' · jogue no tabuleiro verde', ' · jouez dans la grille verte'],
    'status.pickAny': [' · elegí cualquier tablero', ' · pick any board', ' · escolha qualquer tabuleiro', ' · choisissez n\'importe quelle grille'],
    'status.pickCol': [' · elegí una columna', ' · pick a column', ' · escolha uma coluna', ' · choisissez une colonne'],
    'status.localWon': ['¡Ganó {p}! 🎉', '{p} wins! 🎉', '{p} ganhou! 🎉', '{p} gagne ! 🎉'],
    'status.localWonCount': ['¡Ganó {p} por más tableros ({x}–{o})! 🎉', '{p} wins with more boards ({x}–{o})! 🎉', '{p} ganhou por mais tabuleiros ({x}–{o})! 🎉', '{p} gagne avec plus de grilles ({x}–{o}) ! 🎉'],
    'status.waitRematch': ['Esperando al oponente…', 'Waiting for opponent…', 'Aguardando o oponente…', 'En attente de l\'adversaire…'],

    'score': ['Tableros ganados: X {x} · O {o}', 'Boards won: X {x} · O {o}', 'Tabuleiros ganhos: X {x} · O {o}', 'Grilles gagnées : X {x} · O {o}'],

    'event.boomMe': ['💥 ¡Pisaste una mina! Tu pieza explotó y perdiste el turno.', '💥 You stepped on a mine! Your piece exploded and you lost your turn.', '💥 Você pisou numa mina! Sua peça explodiu e você perdeu a vez.', '💥 Vous avez marché sur une mine ! Votre pion a explosé et vous perdez votre tour.'],
    'event.boomRival': ['💥 ¡Tu mina explotó una pieza del rival!', '💥 Your mine blew up a rival piece!', '💥 Sua mina explodiu uma peça do rival!', '💥 Votre mine a fait exploser un pion adverse !'],
    'event.boomLocal': ['💥 ¡Explotó una mina! {p} perdió su pieza y el turno.', '💥 A mine exploded! {p} lost their piece and their turn.', '💥 Uma mina explodiu! {p} perdeu a peça e a vez.', '💥 Une mine a explosé ! {p} perd son pion et son tour.'],
    'event.earthquake': ['🌋 ¡Terremoto hacia {dir}! Lo que salió del tablero desapareció.', '🌋 Earthquake {dir}! Anything pushed off the board vanished.', '🌋 Terremoto para {dir}! O que saiu do tabuleiro sumiu.', '🌋 Séisme vers {dir} ! Ce qui est sorti du plateau a disparu.'],
    'event.earthquakeBy': ['🌋 ¡{p} pateó la mesa hacia {dir}! Lo que salió desapareció.', '🌋 {p} kicked the table {dir}! Anything pushed off vanished.', '🌋 {p} chutou a mesa para {dir}! O que saiu sumiu.', '🌋 {p} a secoué la table vers {dir} ! Ce qui est sorti a disparu.'],
    'event.igniteMe': ['🔥 ¡Prendiste fuego una ficha del rival! Se quema en 2 turnos.', '🔥 You set a rival piece on fire! It burns away in 2 turns.', '🔥 Você incendiou uma peça do rival! Ela queima em 2 turnos.', '🔥 Vous avez enflammé un pion adverse ! Il brûle dans 2 tours.'],
    'event.igniteRival': ['🔥 ¡El rival prendió fuego una de tus fichas! Se quema en 2 turnos.', '🔥 Your rival set one of your pieces on fire! It burns away in 2 turns.', '🔥 O rival incendiou uma das suas peças! Ela queima em 2 turnos.', '🔥 L\'adversaire a enflammé un de vos pions ! Il brûle dans 2 tours.'],
    'event.igniteLocal': ['🔥 ¡Una ficha de {p} está en llamas! Se quema en 2 turnos.', '🔥 A piece of {p} is on fire! It burns away in 2 turns.', '🔥 Uma peça de {p} está em chamas! Ela queima em 2 turnos.', '🔥 Un pion de {p} est en flammes ! Il brûle dans 2 tours.'],
    'event.burned': ['🔥 Una ficha se quemó y desapareció.', '🔥 A piece burned away.', '🔥 Uma peça queimou e sumiu.', '🔥 Un pion a brûlé et a disparu.'],
    'event.timeoutMe': ['⏱ Se acabó tu tiempo: se jugó una casilla al azar.', '⏱ Your time ran out: a random cell was played.', '⏱ Seu tempo acabou: uma casa aleatória foi jogada.', '⏱ Votre temps est écoulé : une case au hasard a été jouée.'],
    'event.timeoutRival': ['⏱ Al rival se le acabó el tiempo: jugó al azar.', '⏱ The rival ran out of time: a random cell was played.', '⏱ O tempo do rival acabou: ele jogou aleatoriamente.', '⏱ Le temps de l\'adversaire est écoulé : il a joué au hasard.'],
    'event.timeoutLocal': ['⏱ Se acabó el tiempo de {p}: jugó al azar.', '⏱ {p} ran out of time: a random cell was played.', '⏱ O tempo de {p} acabou: jogou aleatoriamente.', '⏱ Le temps de {p} est écoulé : coup au hasard.'],

    'mine.add': ['💣 Colocar mina junto a mi jugada', '💣 Place a mine with my move', '💣 Colocar mina junto com a minha jogada', '💣 Placer une mine avec mon coup'],
    'mine.choose': ['Tocá una casilla vacía para la mina… (cancelar)', 'Tap an empty cell for the mine… (cancel)', 'Toque numa casa vazia para a mina… (cancelar)', 'Touchez une case vide pour la mine… (annuler)'],
    'mine.ready': ['💣 Mina lista (casilla {n}) · quitar', '💣 Mine ready (cell {n}) · remove', '💣 Mina pronta (casa {n}) · remover', '💣 Mine prête (case {n}) · retirer'],
    'mine.localNote': ['(En local la mina no queda visible: acordate dónde la pusiste.)', '(In local play the mine is not shown: remember where you put it.)', '(No modo local a mina não fica visível: lembre onde a colocou.)', '(En local, la mine n\'est pas visible : souvenez-vous de son emplacement.)'],
    'mine.cooldown': ['💣 Próxima mina en {n} turno(s)', '💣 Next mine in {n} turn(s)', '💣 Próxima mina em {n} turno(s)', '💣 Prochaine mine dans {n} tour(s)'],
    'mine.available': ['💣 Mina lista para colocar', '💣 Mine ready to place', '💣 Mina pronta para colocar', '💣 Mine prête à poser'],

    'block.add': ['🧱 Colocar bloqueo junto a mi jugada', '🧱 Place a block with my move', '🧱 Colocar bloco junto com a minha jogada', '🧱 Placer un bloc avec mon coup'],
    'block.choose': ['Tocá una casilla vacía para el bloqueo… (cancelar)', 'Tap an empty cell for the block… (cancel)', 'Toque numa casa vazia para o bloco… (cancelar)', 'Touchez une case vide pour le bloc… (annuler)'],
    'block.ready': ['🧱 Bloqueo listo (casilla {n}) · quitar', '🧱 Block ready (cell {n}) · remove', '🧱 Bloco pronto (casa {n}) · remover', '🧱 Bloc prêt (case {n}) · retirer'],
    'block.cooldown': ['🧱 Bloqueo disponible en {n} turno(s)', '🧱 Block available in {n} turn(s)', '🧱 Bloco disponível em {n} turno(s)', '🧱 Bloc disponible dans {n} tour(s)'],

    'fire.add': ['🔥 Prender fuego una ficha rival', '🔥 Set a rival piece on fire', '🔥 Incendiar uma peça do rival', '🔥 Enflammer un pion adverse'],
    'fire.choose': ['Tocá una ficha del rival… (cancelar)', 'Tap a rival piece… (cancel)', 'Toque numa peça do rival… (cancelar)', 'Touchez un pion adverse… (annuler)'],
    'fire.ready': ['🔥 Fuego listo (casilla {n}) · quitar', '🔥 Fire ready (cell {n}) · remove', '🔥 Fogo pronto (casa {n}) · remover', '🔥 Feu prêt (case {n}) · retirer'],
    'fire.cooldown': ['🔥 Fuego disponible en {n} turno(s)', '🔥 Fire available in {n} turn(s)', '🔥 Fogo disponível em {n} turno(s)', '🔥 Feu disponible dans {n} tour(s)'],

    'shift.ready': ['🌋 Patear la mesa disponible (elegí dirección):', '🌋 Kick the table ready (pick direction):', '🌋 Chutar a mesa disponível (escolha direção):', '🌋 Secouer la table prêt (choisissez la direction) :'],
    'shift.cooldown': ['🌋 Patear la mesa en {n} turno(s)', '🌋 Kick the table in {n} turn(s)', '🌋 Chutar a mesa em {n} turno(s)', '🌋 Secouer la table dans {n} tour(s)'],

    'btn.rematch': ['Revancha', 'Rematch', 'Revanche', 'Revanche'],
    'btn.reconfig': ['Cambiar partida', 'Change game', 'Mudar partida', 'Changer la partie'],
    'btn.abandon': ['Abandonar partida', 'Abandon game', 'Abandonar partida', 'Abandonner'],
    'btn.menu': ['Volver al menú', 'Back to menu', 'Voltar ao menu', 'Retour au menu'],

    'hint.hostOnly': ['Solo el host puede cambiar el modo o el tamaño.', 'Only the host can change the mode or the size.', 'Só o host pode mudar o modo ou o tamanho.', 'Seul l\'hôte peut changer le mode ou la taille.'],

    'confirm.online': ['¿Abandonar la partida? Tu rival será avisado.', 'Abandon the game? Your rival will be notified.', 'Abandonar a partida? Seu rival será avisado.', 'Abandonner la partie ? Votre adversaire sera prévenu.'],
    'confirm.local': ['¿Salir de la partida local? Se pierde el progreso.', 'Leave the local game? Progress will be lost.', 'Sair da partida local? O progresso será perdido.', 'Quitter la partie locale ? La progression sera perdue.'],

    'err.GAME_OVER': ['La partida terminó', 'The game is over', 'A partida terminou', 'La partie est terminée'],
    'err.NOT_YOUR_TURN': ['No es tu turno', 'It is not your turn', 'Não é a sua vez', 'Ce n\'est pas votre tour'],
    'err.INVALID_CELL': ['Casilla inválida', 'Invalid cell', 'Casa inválida', 'Case invalide'],
    'err.CELL_TAKEN': ['Casilla ocupada', 'Cell already taken', 'Casa ocupada', 'Case occupée'],
    'err.CELL_BLOCKED': ['Casilla tapada por un bloque', 'Cell covered by a block', 'Casa tampada por um bloco', 'Case bloquée par un bloc'],
    'err.COLUMN_FULL': ['Columna llena', 'Column is full', 'Coluna cheia', 'Colonne pleine'],
    'err.MINE_USED': ['Ya usaste tu mina', 'You already used your mine', 'Você já usou a sua mina', 'Vous avez déjà utilisé votre mine'],
    'err.MINE_INVALID': ['Casilla inválida para la mina', 'Invalid cell for the mine', 'Casa inválida para a mina', 'Case invalide pour la mine'],
    'err.MINE_SAME_CELL': ['La mina y la pieza no pueden ir en la misma casilla', 'The mine and the piece cannot go in the same cell', 'A mina e a peça não podem ficar na mesma casa', 'La mine et le pion ne peuvent pas être sur la même case'],
    'err.BLOCK_COOLDOWN': ['El bloqueo todavía se está recargando', 'Block is still recharging', 'O bloco ainda está recarregando', 'Le bloc recharge encore'],
    'err.BLOCK_INVALID': ['Casilla inválida para el bloqueo', 'Invalid cell for the block', 'Casa inválida para o bloco', 'Case invalide pour le bloc'],
    'err.BLOCK_SAME_CELL': ['El bloqueo y la pieza no pueden ir en la misma casilla', 'The block and the piece cannot go in the same cell', 'O bloco e a peça não podem ficar na mesma casa', 'Le bloc et le pion ne peuvent pas être sur la même case'],
    'err.FIRE_COOLDOWN': ['El fuego todavía se está recargando', 'Fire is still recharging', 'O fogo ainda está recarregando', 'Le feu recharge encore'],
    'err.FIRE_INVALID': ['Elegí una ficha del rival que no esté ya en llamas', 'Pick a rival piece that is not already burning', 'Escolha uma peça do rival que ainda não esteja em chamas', 'Choisissez un pion adverse qui ne brûle pas déjà'],
    'err.SHIFT_UNAVAILABLE': ['Patear la mesa no está disponible en este modo', 'Kick the table is not available in this mode', 'Chutar a mesa não está disponível neste modo', 'Secouer la table n\'est pas disponible dans ce mode'],
    'err.INVALID_DIR': ['Dirección inválida', 'Invalid direction', 'Direção inválida', 'Direction invalide'],
    'err.SHIFT_ALREADY_USED': ['Ya pateaste la mesa en este turno', 'You already kicked the table this turn', 'Você já chutou a mesa neste turno', 'Vous avez déjà secoué la table ce tour-ci'],
    'err.SHIFT_COOLDOWN': ['Patear la mesa todavía no está disponible', 'Kick the table is not ready yet', 'Chutar a mesa ainda não está disponível', 'Secouer la table n\'est pas encore prêt'],
    'err.SUB_DONE': ['Ese tablero ya terminó', 'That board is already finished', 'Esse tabuleiro já terminou', 'Cette grille est déjà terminée'],
    'err.WRONG_SUB': ['Tenés que jugar en el tablero marcado', 'You must play in the highlighted board', 'Você deve jogar no tabuleiro marcado', 'Vous devez jouer dans la grille indiquée'],
    'err.ROOM_NOT_FOUND': ['Sala no encontrada', 'Room not found', 'Sala não encontrada', 'Salle introuvable'],
    'err.ROOM_FULL': ['La sala está llena', 'The room is full', 'A sala está cheia', 'La salle est pleine'],
    'err.WAIT_OPPONENT': ['Esperando oponente', 'Waiting for opponent', 'Aguardando oponente', 'En attente d\'un adversaire'],
    'err.HOST_ONLY': ['Solo el host puede cambiar la partida', 'Only the host can change the game', 'Só o host pode mudar a partida', 'Seul l\'hôte peut changer la partie'],
    'err.WAIT_GAME_END': ['Esperá a que termine la partida', 'Wait for the game to finish', 'Espere a partida terminar', 'Attendez la fin de la partie'],

    'notice.HOST_CHANGED': ['El host cambió la partida.', 'The host changed the game.', 'O host mudou a partida.', 'L\'hôte a changé la partie.'],
    'notice.RIVAL_LEFT': ['Tu rival salió de la partida. Esperando otro oponente…', 'Your rival left the game. Waiting for another opponent…', 'Seu rival saiu da partida. Aguardando outro oponente…', 'Votre adversaire a quitté la partie. En attente d\'un autre adversaire…'],

    'net.file': ['Para jugar online abrí http://localhost:3000 con el servidor corriendo (npm start), no el archivo index.html. El modo local sí funciona acá.', 'To play online open http://localhost:3000 with the server running (npm start), not the index.html file. Local mode does work here.', 'Para jogar online abra http://localhost:3000 com o servidor rodando (npm start), não o arquivo index.html. O modo local funciona aqui.', 'Pour jouer en ligne, ouvrez http://localhost:3000 avec le serveur lancé (npm start), pas le fichier index.html. Le mode local fonctionne ici.'],
    'net.lost': ['Se perdió la conexión con el servidor.', 'Lost connection to the server.', 'A conexão com o servidor foi perdida.', 'Connexion au serveur perdue.'],
    'net.fail': ['No se pudo conectar al servidor.', 'Could not connect to the server.', 'Não foi possível conectar ao servidor.', 'Impossible de se connecter au serveur.'],
    'net.generic': ['Error: {m} — probá recargar con Ctrl+F5', 'Error: {m} — try reloading with Ctrl+F5', 'Erro: {m} — tente recarregar com Ctrl+F5', 'Erreur : {m} — essayez de recharger avec Ctrl+F5'],
    'net.nogame': ['No se pudo cargar game.js. Reiniciá el servidor (Ctrl+C y npm start) y recargá con Ctrl+F5.', 'Could not load game.js. Restart the server (Ctrl+C and npm start) and reload with Ctrl+F5.', 'Não foi possível carregar o game.js. Reinicie o servidor (Ctrl+C e npm start) e recarregue com Ctrl+F5.', 'Impossible de charger game.js. Redémarrez le serveur (Ctrl+C puis npm start) et rechargez avec Ctrl+F5.'],

    'code.len': ['El código tiene 4 letras', 'The code has 4 letters', 'O código tem 4 letras', 'Le code comporte 4 lettres'],

    'settings.title': ['Ajustes', 'Settings', 'Configurações', 'Réglages'],
    'settings.lang': ['Idioma', 'Language', 'Idioma', 'Langue'],
    'settings.theme': ['Estilo', 'Style', 'Estilo', 'Style'],
    'settings.music': ['Música', 'Music', 'Música', 'Musique'],
    'settings.mute': ['Silenciar', 'Mute', 'Silenciar', 'Couper le son'],
    'settings.unmute': ['Activar', 'Unmute', 'Ativar', 'Activer'],
    'settings.close': ['Cerrar', 'Close', 'Fechar', 'Fermer'],
    'settings.vol': ['Volumen: {n}%', 'Volume: {n}%', 'Volume: {n}%', 'Volume : {n}%'],

    'theme.dark': ['Oscuro', 'Dark', 'Escuro', 'Sombre'],
    'theme.neon': ['Neón', 'Neon', 'Neon', 'Néon'],
    'theme.paper': ['Papel y lápiz', 'Pencil & paper', 'Papel e lápis', 'Crayon et papier'],
    'theme.roman': ['Romano', 'Roman', 'Romano', 'Romain'],
    'theme.medieval': ['Medieval', 'Medieval', 'Medieval', 'Médiéval'],

    'char.you': ['Vos', 'You', 'Você', 'Vous'],
    'char.rival': ['Rival', 'Rival', 'Rival', 'Rival'],

    'spray.win': ['¡Victoria asegurada!', 'Victory is mine!', 'Vitória garantida!', 'Victoire assurée !'],
    'spray.lose': ['Esta vez tocó perder…', 'Not this time…', 'Desta vez deu perder…', 'Pas cette fois…'],
    'spray.r1': ['Y claro, es lo obvio.', 'Of course, the obvious move.', 'Claro, é o óbvio.', 'Évidemment, c\'est le coup logique.'],
    'spray.r2': ['¿Qué está pasando?', 'What is going on?', 'O que está acontecendo?', 'Que se passe-t-il ?'],
    'spray.r3': ['No debí hacer eso…', 'I should not have done that…', 'Eu não devia ter feito isso…', 'Je n\'aurais pas dû faire ça…'],
  };

  // D[lang][key] — se arma una vez a partir de la tabla.
  const D = {};
  LANGS.forEach(([code], i) => {
    D[code] = {};
    for (const [key, row] of Object.entries(TABLE)) if (row[i] != null) D[code][key] = row[i];
  });

  let cur = 'es';
  const has = (l) => !!D[l];

  function t(key, vars) {
    let s = (D[cur] && D[cur][key]) ?? D.es[key] ?? key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
    return s;
  }
  function detect() {
    const l = String((navigator.languages && navigator.languages[0]) || navigator.language || 'es').slice(0, 2).toLowerCase();
    return has(l) ? l : 'es';
  }
  function setLang(l) {
    cur = has(l) ? l : 'es';
    document.documentElement.lang = cur;
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
    document.querySelectorAll('[data-i18n-aria]').forEach(el => {
      const label = t(el.dataset.i18nAria);
      el.setAttribute('aria-label', label);
      el.title = label;
    });
  }
  window.I18N = { t, setLang, detect, has, LANGS, get lang() { return cur; }, dict: D };
})();