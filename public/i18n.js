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
    'preset.chaos': ['Caos total', 'Total chaos', 'Caos total', 'Chaos total'],
    'preset.tactic': ['Táctico', 'Tactical', 'Tático', 'Tactique'],
    'preset.fire': ['Incendio', 'Wildfire', 'Incêndio', 'Incendie'],
    'preset.quake': ['Sismo', 'Quake', 'Sismo', 'Séisme'],
    'preset.trap': ['Trampero', 'Trapper', 'Armadilheiro', 'Piégeur'],
    'prof.create': ['Crear perfil', 'Create profile', 'Criar perfil', 'Créer un profil'],
    'prof.rank': ['🏆 Ranking', '🏆 Ranking', '🏆 Ranking', '🏆 Classement'],
    'prof.title': ['Mi perfil', 'My profile', 'Meu perfil', 'Mon profil'],
    'prof.name': ['Nombre (máx. 14 letras)', 'Name (max. 14 characters)', 'Nome (máx. 14 caracteres)', 'Nom (14 caractères max.)'],
    'prof.namePh': ['Tu nombre', 'Your name', 'Seu nome', 'Votre nom'],
    'prof.avatar': ['Imagen de perfil', 'Profile picture', 'Imagem de perfil', 'Image de profil'],
    'prof.save': ['Guardar perfil', 'Save profile', 'Salvar perfil', 'Enregistrer le profil'],
    'prof.saved': ['Perfil guardado', 'Profile saved', 'Perfil salvo', 'Profil enregistré'],
    'prof.guest': ['Sin perfil jugás como invitado: las partidas online no suman puntaje.', 'Without a profile you play as a guest: online games earn no points.', 'Sem perfil você joga como convidado: partidas online não somam pontos.', 'Sans profil vous jouez en invité : les parties en ligne ne rapportent aucun point.'],
    'prof.stats': ['{w} ganadas · {l} perdidas · {d} empates', '{w} won · {l} lost · {d} draws', '{w} vitórias · {l} derrotas · {d} empates', '{w} gagnées · {l} perdues · {d} nulles'],
    'prof.rating': ['Puntaje {n}', 'Rating {n}', 'Pontos {n}', 'Points {n}'],
    'prof.pos': ['Puesto #{n}', 'Rank #{n}', 'Posição #{n}', 'Rang n°{n}'],
    'prof.history': ['Últimas partidas', 'Recent games', 'Últimas partidas', 'Dernières parties'],
    'prof.noHistory': ['Todavía no jugaste partidas con puntaje.', 'No rated games yet.', 'Ainda sem partidas com pontos.', 'Aucune partie classée pour l\'instant.'],
    'prof.ab': ['abandonó', 'left the game', 'abandonou', 'a abandonné'],
    'prof.delta': ['Puntaje {d}', 'Rating {d}', 'Pontos {d}', 'Points {d}'],
    'prof.picture': ['Foto subida', 'Uploaded photo', 'Foto enviada', 'Photo importée'],
    'rank.title': ['Ranking', 'Ranking', 'Ranking', 'Classement'],
    'rank.empty': ['Todavía no hay partidas con puntaje. ¡Sé el primero!', 'No rated games yet. Be the first!', 'Ainda não há partidas com pontos. Seja o primeiro!', 'Pas encore de parties classées. Soyez le premier !'],
    'rank.note': ['Solo cuentan las partidas online entre jugadores con perfil. Irse en plena partida cuenta como derrota.', 'Only online games between players with a profile count. Leaving mid-game counts as a loss.', 'Só contam partidas online entre jogadores com perfil. Sair no meio da partida conta como derrota.', 'Seules comptent les parties en ligne entre joueurs avec profil. Quitter en cours de partie compte comme une défaite.'],
    'err.NAME_INVALID': ['El nombre debe tener entre 2 y 14 letras, números, espacios, _ . -', 'The name must be 2–14 letters, numbers, spaces, _ . -', 'O nome deve ter de 2 a 14 letras, números, espaços, _ . -', 'Le nom doit faire 2 à 14 lettres, chiffres, espaces, _ . -'],
    'err.NAME_TAKEN': ['Ese nombre ya está en uso', 'That name is already taken', 'Esse nome já está em uso', 'Ce nom est déjà pris'],
    'err.AVATAR_INVALID': ['Esa imagen no sirve (probá con otra)', 'That picture doesn\'t work (try another)', 'Essa imagem não serve (tente outra)', 'Cette image ne convient pas (essayez-en une autre)'],
    'err.PROFILE_INVALID': ['No se pudo verificar tu perfil en este navegador', 'Your profile could not be verified in this browser', 'Não foi possível verificar seu perfil neste navegador', 'Impossible de vérifier votre profil dans ce navigateur'],
    'err.TOO_FAST': ['Esperá un momento antes de guardar de nuevo', 'Wait a moment before saving again', 'Aguarde um momento antes de salvar de novo', 'Attendez un instant avant d\'enregistrer à nouveau'],
    'chat.gl': ['¡Buena suerte!', 'Good luck!', 'Boa sorte!', 'Bonne chance !'],
    'chat.gj': ['¡Buena jugada!', 'Nice move!', 'Boa jogada!', 'Beau coup !'],
    'chat.wow': ['¡Uf, qué jugada!', 'Wow, what a move!', 'Uau, que jogada!', 'Wow, quel coup !'],
    'chat.oops': ['¡Ups!', 'Oops!', 'Ops!', 'Oups !'],
    'chat.think': ['Pensando…', 'Thinking…', 'Pensando…', 'Je réfléchis…'],
    'chat.rush': ['¡Dale, apurate!', 'Come on, hurry up!', 'Vamos, depressa!', 'Allez, dépêche-toi !'],
    'chat.rematch': ['¿Revancha?', 'Rematch?', 'Revanche?', 'Revanche ?'],
    'chat.gg': ['¡Bien jugado!', 'Good game!', 'Bom jogo!', 'Bien joué !'],
    'chat.mute': ['🔇 Silenciar al rival', '🔇 Mute rival', '🔇 Silenciar rival', '🔇 Couper le rival'],
    'chat.unmute': ['🔊 Escuchar al rival', '🔊 Unmute rival', '🔊 Ouvir rival', '🔊 Réactiver le rival'],
    'shop.tab.emoji': ['Íconos', 'Icons', 'Ícones', 'Icônes'],
    'shop.tab.frame': ['Marcos', 'Frames', 'Molduras', 'Cadres'],
    'shop.tab.deco': ['Nombre', 'Name', 'Nome', 'Nom'],
    'shop.tab.banner': ['Estandartes', 'Banners', 'Estandartes', 'Bannières'],
    'shop.none': ['Ninguno', 'None', 'Nenhum', 'Aucun'],
    'shop.buy': ['Comprar por {n} 🪙', 'Buy for {n} 🪙', 'Comprar por {n} 🪙', 'Acheter pour {n} 🪙'],
    'shop.missing': ['Te faltan {n} 🪙', 'You need {n} more 🪙', 'Faltam {n} 🪙', 'Il vous manque {n} 🪙'],
    'shop.needProfile': ['Guardá tu perfil para poder comprar', 'Save your profile to be able to buy', 'Salve seu perfil para poder comprar', 'Enregistrez votre profil pour acheter'],
    'shop.bought': ['¡Comprado!', 'Purchased!', 'Comprado!', 'Acheté !'],
    'shop.earn': ['Ganás monedas jugando online con perfil: 20 si ganás, 8 si empatás, 5 si perdés. Los ítems con 🔒 se compran con monedas.', 'You earn coins playing online with a profile: 20 for a win, 8 for a draw, 5 for a loss. Items marked 🔒 cost coins.', 'Você ganha moedas jogando online com perfil: 20 por vitória, 8 por empate, 5 por derrota. Itens com 🔒 custam moedas.', 'Vous gagnez des pièces en jouant en ligne avec un profil : 20 pour une victoire, 8 pour une nulle, 5 pour une défaite. Les objets 🔒 coûtent des pièces.'],
    'prof.coins': ['🪙 {n} monedas', '🪙 {n} coins', '🪙 {n} moedas', '🪙 {n} pièces'],
    'err.ITEM_LOCKED': ['Hay ítems que todavía no son tuyos: comprálos primero', 'Some items aren\'t yours yet: buy them first', 'Alguns itens ainda não são seus: compre-os primeiro', 'Certains objets ne sont pas encore à vous : achetez-les d\'abord'],
    'err.NOT_ENOUGH_COINS': ['No te alcanzan las monedas', 'Not enough coins', 'Moedas insuficientes', 'Pas assez de pièces'],
    'err.ALREADY_OWNED': ['Ya tenés ese ítem', 'You already own that item', 'Você já tem esse item', 'Vous avez déjà cet objet'],
    'err.ITEM_INVALID': ['Ese ítem no se puede comprar', 'That item can\'t be bought', 'Esse item não pode ser comprado', 'Cet objet ne peut pas être acheté'],
    'settings.server': ['Servidor online', 'Online server', 'Servidor online', 'Serveur en ligne'],
    'settings.serverHint': ['Vacío = el mismo sitio de esta página. Si el servidor corre en tu PC, poné su dirección pública (https://...).', 'Empty = the same site as this page. If the server runs on your PC, enter its public address (https://...).', 'Vazio = o mesmo site desta página. Se o servidor roda no seu PC, coloque o endereço público (https://...).', 'Vide = le même site que cette page. Si le serveur tourne sur votre PC, indiquez son adresse publique (https://...).'],
    'settings.serverSaved': ['Servidor guardado', 'Server saved', 'Servidor salvo', 'Serveur enregistré'],
    'setup.mode': ['Modo (podés combinar)', 'Mode (you can combine)', 'Modo (pode combinar)', 'Mode (combinables)'],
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
    'mode.gravity': ['Gravedad', 'Gravity', 'Gravidade', 'Gravité'],
    'mode.limit': ['Piezas limitadas', 'Limited pieces', 'Peças limitadas', 'Pions limités'],
    'mode.mine': ['Minas', 'Mines', 'Minas', 'Mines'],
    'mode.blocks': ['Bloques', 'Blocks', 'Blocos', 'Blocs'],
    'mode.earthquake': ['Terremoto', 'Earthquake', 'Terremoto', 'Séisme'],
    'mode.fire': ['Fuego', 'Fire', 'Fogo', 'Feu'],
    'mode.super': ['Super tateti', 'Super tic-tac-toe', 'Super jogo da velha', 'Super morpion'],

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
    'rule.classic': ['Alineá {k} fichas en fila, columna o diagonal.', 'Line up {k} in a row, column or diagonal.', 'Alinhe {k} peças em linha, coluna ou diagonal.', 'Alignez {k} pions en ligne, colonne ou diagonale.'],
    'rule.gravity': ['Elegís una columna: la ficha cae hasta abajo.', 'Pick a column: the piece drops to the bottom.', 'Escolha uma coluna: a peça cai até o fundo.', 'Choisissez une colonne : le pion tombe tout en bas.'],
    'rule.limit': ['Máximo {n} fichas por jugador: al poner otra, se va la más vieja.', 'Max {n} pieces each: placing another removes your oldest.', 'Máximo {n} peças por jogador: ao colocar outra, a mais antiga some.', 'Max {n} pions chacun : en poser un autre retire le plus ancien.'],
    'rule.mine': ['Escondé una mina junto a tu jugada: quien la pise pierde la ficha y el turno.', 'Hide a mine with your move: whoever steps on it loses the piece and the turn.', 'Esconda uma mina junto da jogada: quem pisar perde a peça e a vez.', 'Cachez une mine avec votre coup : qui la touche perd son pion et son tour.'],
    'rule.blocks': ['Poné un bloque 🧱 junto a tu jugada: tapa una casilla unos turnos.', 'Place a block 🧱 with your move: it covers a cell for a few turns.', 'Coloque um bloco 🧱 com a jogada: ele tampa uma casa por alguns turnos.', 'Posez un bloc 🧱 avec votre coup : il bouche une case quelques tours.'],
    'rule.earthquake': ['Cada pocas jugadas podés patear la mesa: todo se desplaza y lo que sale desaparece.', 'Every few moves you can kick the table: everything shifts and what falls off vanishes.', 'A cada poucos lances você pode chutar a mesa: tudo desloca e o que sai some.', 'Tous les quelques coups, secouez la table : tout se décale et ce qui sort disparaît.'],
    'rule.fire': ['Cada 5 turnos prendé fuego una ficha rival: se quema en 2 turnos.', 'Every 5 turns set a rival piece on fire: it burns away in 2 turns.', 'A cada 5 turnos incendeie uma peça rival: ela queima em 2 turnos.', 'Tous les 5 tours, enflammez un pion rival : il brûle en 2 tours.'],
    'rule.super': ['9 tableros: tu jugada decide dónde juega el rival. Ganá 3 tableros en línea.', '9 boards: your move decides where the rival plays. Win 3 boards in a row.', '9 tabuleiros: sua jogada decide onde o rival joga. Ganhe 3 em linha.', '9 grilles : votre coup décide où joue l\'adversaire. Gagnez 3 grilles alignées.'],
    'rule.quakeSuper': ['Los tableros ya ganados no se mueven y lo que cae en ellos desaparece.', 'Boards already won do not move, and anything falling into them vanishes.', 'Tabuleiros já resolvidos não se movem e o que cai neles some.', 'Les grilles déjà gagnées ne bougent pas et tout ce qui y tombe disparaît.'],
    'rules.title': ['Reglas', 'Rules', 'Regras', 'Règles'],
    'notice.SWAPPED': ['Cambiaron de lado: ahora jugás con {s}.', 'Sides swapped: you now play as {s}.', 'Trocaram de lado: agora você joga com {s}.', 'Changement de côté : vous jouez maintenant avec {s}.'],
    'tally.draws': ['Empates', 'Draws', 'Empates', 'Nuls'],
    'tally.machine': ['Máquina', 'Machine', 'Máquina', 'Machine'],
    'tally.rival': ['Rival', 'Rival', 'Rival', 'Adversaire'],
    'tally.you': ['Vos', 'You', 'Você', 'Vous'],
    'room.ai': ['Jugar contra la máquina', 'Vs. the machine', 'Contra a máquina', 'Contre la machine'],

    'status.waitCode': ['Esperando oponente… compartí el código', 'Waiting for opponent… share the code', 'Aguardando oponente… compartilhe o código', 'En attente d\'un adversaire… partagez le code'],
    'status.rivalAway': ['Tu rival se desconectó… esperando que vuelva ({n} s)', 'Your rival disconnected… waiting for them to return ({n}s)', 'Seu rival desconectou… esperando ele voltar ({n} s)', 'Votre adversaire s\'est déconnecté… en attente de son retour ({n} s)'],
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
    'event.igniteMe': ['🔥 ¡Prendiste fuego una ficha del rival! Se quema en 2 turnos.', '🔥 You set a rival piece on fire! It burns away in 2 turns.', '🔥 Você incendiou uma peça do rival! Ela queima em 2 turnos.', '🔥 Vous avez enflammé un pion adverse ! Il brûle dans 2 tours.'],
    'event.igniteRival': ['🔥 ¡El rival prendió fuego una de tus fichas! Se quema en 2 turnos.', '🔥 Your rival set one of your pieces on fire! It burns away in 2 turns.', '🔥 O rival incendiou uma das suas peças! Ela queima em 2 turnos.', '🔥 L\'adversaire a enflammé un de vos pions ! Il brûle dans 2 tours.'],
    'event.igniteLocal': ['🔥 ¡Una ficha de {p} está en llamas! Se quema en 2 turnos.', '🔥 A piece of {p} is on fire! It burns away in 2 turns.', '🔥 Uma peça de {p} está em chamas! Ela queima em 2 turnos.', '🔥 Un pion de {p} est en flammes ! Il brûle dans 2 tours.'],
    'event.burned': ['🔥 Una ficha se quemó y desapareció.', '🔥 A piece burned away.', '🔥 Uma peça queimou e sumiu.', '🔥 Un pion a brûlé et a disparu.'],
    'event.timeoutMe': ['⏱ Se acabó tu tiempo: se jugó una casilla al azar.', '⏱ Your time ran out: a random cell was played.', '⏱ Seu tempo acabou: uma casa aleatória foi jogada.', '⏱ Votre temps est écoulé : une case au hasard a été jouée.'],
    'event.timeoutRival': ['⏱ Al rival se le acabó el tiempo: jugó al azar.', '⏱ The rival ran out of time: a random cell was played.', '⏱ O tempo do rival acabou: ele jogou aleatoriamente.', '⏱ Le temps de l\'adversaire est écoulé : il a joué au hasard.'],
    'event.timeoutLocal': ['⏱ Se acabó el tiempo de {p}: jugó al azar.', '⏱ {p} ran out of time: a random cell was played.', '⏱ O tempo de {p} acabou: jogou aleatoriamente.', '⏱ Le temps de {p} est écoulé : coup au hasard.'],

    'mine.add': ['💣 Colocar mina junto a mi jugada', '💣 Place a mine with my move', '💣 Colocar mina junto com a minha jogada', '💣 Placer une mine avec mon coup'],
    'fire.add': ['🔥 Prender fuego una ficha rival', '🔥 Set a rival piece on fire', '🔥 Incendiar uma peça do rival', '🔥 Enflammer un pion adverse'],
    'fire.choose': ['Tocá una ficha del rival… (cancelar)', 'Tap a rival piece… (cancel)', 'Toque numa peça do rival… (cancelar)', 'Touchez un pion adverse… (annuler)'],
    'fire.ready': ['🔥 Fuego listo (casilla {n}) · quitar', '🔥 Fire ready (cell {n}) · remove', '🔥 Fogo pronto (casa {n}) · remover', '🔥 Feu prêt (case {n}) · retirer'],
    'fire.cooldown': ['🔥 Fuego disponible en {n} turno(s)', '🔥 Fire available in {n} turn(s)', '🔥 Fogo disponível em {n} turno(s)', '🔥 Feu disponible dans {n} tour(s)'],
    'shift.name': ['🌋 Patear la mesa', '🌋 Kick the table', '🌋 Chutar a mesa', '🌋 Secouer la table'],
    'mine.name': ['💣 Mina', '💣 Mine', '💣 Mina', '💣 Mine'],
    'block.name': ['🧱 Bloque', '🧱 Block', '🧱 Bloco', '🧱 Bloc'],
    'fire.name': ['🔥 Fuego', '🔥 Fire', '🔥 Fogo', '🔥 Feu'],
    'ads.label': ['Publicidad', 'Advertisement', 'Publicidade', 'Publicité'],
    'shift.cooldown': ['🌋 Patear de nuevo en {n} turno(s)', '🌋 Kick again in {n} turn(s)', '🌋 Chutar de novo em {n} turno(s)', '🌋 Secouer de nouveau dans {n} tour(s)'],
    'shift.wait': ['🌋 La mesa se podrá patear pronto', '🌋 The table can be kicked soon', '🌋 A mesa poderá ser chutada em breve', '🌋 La table pourra bientôt être secouée'],
    'shift.label': ['🌋 Patear la mesa:', '🌋 Kick the table:', '🌋 Chutar a mesa:', '🌋 Secouer la table :'],
    'block.cooldown': ['🧱 Bloque disponible en {n} turno(s)', '🧱 Block available in {n} turn(s)', '🧱 Bloco disponível em {n} turno(s)', '🧱 Bloc disponible dans {n} tour(s)'],
    'block.ready': ['🧱 Bloque listo (casilla {n}) · quitar', '🧱 Block ready (cell {n}) · remove', '🧱 Bloco pronto (casa {n}) · remover', '🧱 Bloc prêt (case {n}) · retirer'],
    'block.choose': ['Tocá una casilla vacía para el bloque… (cancelar)', 'Tap an empty cell for the block… (cancel)', 'Toque numa casa vazia para o bloco… (cancelar)', 'Touchez une case vide pour le bloc… (annuler)'],
    'block.add': ['🧱 Poner un bloque junto a mi jugada', '🧱 Place a block with my move', '🧱 Colocar um bloco junto à minha jogada', '🧱 Poser un bloc avec mon coup'],
    'mine.choose': ['Tocá una casilla vacía para la mina… (cancelar)', 'Tap an empty cell for the mine… (cancel)', 'Toque numa casa vazia para a mina… (cancelar)', 'Touchez une case vide pour la mine… (annuler)'],
    'mine.ready': ['💣 Mina lista (casilla {n}) · quitar', '💣 Mine ready (cell {n}) · remove', '💣 Mina pronta (casa {n}) · remover', '💣 Mine prête (case {n}) · retirer'],
    'mine.localNote': ['(En local la mina no queda visible: acordate dónde la pusiste.)', '(In local play the mine is not shown: remember where you put it.)', '(No modo local a mina não fica visível: lembre onde a colocou.)', '(En local, la mine n\'est pas visible : souvenez-vous de son emplacement.)'],

    'btn.rematch': ['Revancha', 'Rematch', 'Revanche', 'Revanche'],
    'btn.reconfig': ['Cambiar partida', 'Change game', 'Mudar partida', 'Changer la partie'],
    'btn.abandon': ['Abandonar partida', 'Abandon game', 'Abandonar partida', 'Abandonner'],
    'btn.menu': ['Volver al menú', 'Back to menu', 'Voltar ao menu', 'Retour au menu'],

    'hint.hostOnly': ['Solo el host puede cambiar el modo o el tamaño.', 'Only the host can change the mode or the size.', 'Só o host pode mudar o modo ou o tamanho.', 'Seul l\'hôte peut changer le mode ou la taille.'],


    'err.GAME_OVER': ['La partida terminó', 'The game is over', 'A partida terminou', 'La partie est terminée'],
    'err.NOT_YOUR_TURN': ['No es tu turno', 'It is not your turn', 'Não é a sua vez', 'Ce n\'est pas votre tour'],
    'err.INVALID_CELL': ['Casilla inválida', 'Invalid cell', 'Casa inválida', 'Case invalide'],
    'err.CELL_TAKEN': ['Casilla ocupada', 'Cell already taken', 'Casa ocupada', 'Case occupée'],
    'err.CELL_BLOCKED': ['Casilla tapada por un bloque', 'Cell covered by a block', 'Casa tampada por um bloco', 'Case bloquée par un bloc'],
    'err.COLUMN_FULL': ['Columna llena', 'Column is full', 'Coluna cheia', 'Colonne pleine'],
    'err.MINE_USED': ['Ya usaste tu mina', 'You already used your mine', 'Você já usou a sua mina', 'Vous avez déjà utilisé votre mine'],
    'err.MINE_INVALID': ['Casilla inválida para la mina', 'Invalid cell for the mine', 'Casa inválida para a mina', 'Case invalide pour la mine'],
    'err.MINE_SAME_CELL': ['La mina y la pieza no pueden ir en la misma casilla', 'The mine and the piece cannot go in the same cell', 'A mina e a peça não podem ficar na mesma casa', 'La mine et le pion ne peuvent pas être sur la même case'],
    'err.FIRE_COOLDOWN': ['El fuego todavía se está recargando', 'Fire is still recharging', 'O fogo ainda está recarregando', 'Le feu recharge encore'],
    'err.FIRE_INVALID': ['Elegí una ficha del rival que no esté ya en llamas', 'Pick a rival piece that is not already burning', 'Escolha uma peça do rival que ainda não esteja em chamas', 'Choisissez un pion adverse qui ne brûle pas déjà'],
    'err.NOT_STARTED': ['¡Esperá a que termine la cuenta regresiva!', 'Wait for the countdown to finish!', 'Espere a contagem regressiva terminar!', 'Attendez la fin du compte à rebours !'],
    'err.INVALID_DIR': ['Dirección inválida', 'Invalid direction', 'Direção inválida', 'Direction invalide'],
    'err.SHIFT_UNAVAILABLE': ['Este modo no permite patear la mesa', 'This mode has no table kicking', 'Este modo não permite chutar a mesa', 'Ce mode ne permet pas de secouer la table'],
    'err.SHIFT_ALREADY_USED': ['Ya pateaste la mesa en este turno', 'You already kicked the table this turn', 'Você já chutou a mesa neste turno', 'Vous avez déjà secoué la table ce tour'],
    'err.SHIFT_COOLDOWN': ['Todavía no podés patear la mesa', 'You cannot kick the table yet', 'Ainda não pode chutar a mesa', 'Vous ne pouvez pas encore secouer la table'],
    'err.BLOCK_SAME_CELL': ['El bloque y la pieza no pueden ir en la misma casilla', 'The block and the piece cannot share a cell', 'O bloco e a peça não podem ficar na mesma casa', 'Le bloc et le pion ne peuvent pas être sur la même case'],
    'err.BLOCK_INVALID': ['Elegí una casilla vacía y libre para el bloque', 'Pick an empty, free cell for the block', 'Escolha uma casa vazia e livre para o bloco', 'Choisissez une case vide et libre pour le bloc'],
    'err.BLOCK_COOLDOWN': ['El bloque todavía se está recargando', 'The block is still recharging', 'O bloco ainda está recarregando', 'Le bloc recharge encore'],
    'err.SUB_DONE': ['Ese tablero ya terminó', 'That board is already finished', 'Esse tabuleiro já terminou', 'Cette grille est déjà terminée'],
    'err.WRONG_SUB': ['Tenés que jugar en el tablero marcado', 'You must play in the highlighted board', 'Você deve jogar no tabuleiro marcado', 'Vous devez jouer dans la grille indiquée'],
    'err.ROOM_NOT_FOUND': ['Sala no encontrada', 'Room not found', 'Sala não encontrada', 'Salle introuvable'],
    'err.ROOM_FULL': ['La sala está llena', 'The room is full', 'A sala está cheia', 'La salle est pleine'],
    'err.WAIT_OPPONENT': ['Esperando oponente', 'Waiting for opponent', 'Aguardando oponente', 'En attente d\'un adversaire'],
    'err.HOST_ONLY': ['Solo el host puede cambiar la partida', 'Only the host can change the game', 'Só o host pode mudar a partida', 'Seul l\'hôte peut changer la partie'],
    'err.WAIT_GAME_END': ['Esperá a que termine la partida', 'Wait for the game to finish', 'Espere a partida terminar', 'Attendez la fin de la partie'],

    'notice.HOST_CHANGED': ['El host cambió la partida.', 'The host changed the game.', 'O host mudou a partida.', 'L\'hôte a changé la partie.'],
    'notice.RIVAL_LEFT': ['Tu rival salió de la partida. Esperando otro oponente…', 'Your rival left the game. Waiting for another opponent…', 'Seu rival saiu da partida. Aguardando outro oponente…', 'Votre adversaire a quitté la partie. En attente d\'un autre adversaire…'],
    'notice.RIVAL_BACK': ['Tu rival volvió a la partida.', 'Your rival is back in the game.', 'Seu rival voltou à partida.', 'Votre adversaire est de retour.'],

    'net.file': ['Para jugar online abrí http://localhost:3000 con el servidor corriendo (npm start), no el archivo index.html. El modo local sí funciona acá.', 'To play online open http://localhost:3000 with the server running (npm start), not the index.html file. Local mode does work here.', 'Para jogar online abra http://localhost:3000 com o servidor rodando (npm start), não o arquivo index.html. O modo local funciona aqui.', 'Pour jouer en ligne, ouvrez http://localhost:3000 avec le serveur lancé (npm start), pas le fichier index.html. Le mode local fonctionne ici.'],
    'net.lost': ['Se perdió la conexión con el servidor.', 'Lost connection to the server.', 'A conexão com o servidor foi perdida.', 'Connexion au serveur perdue.'],
    'err.RIVAL_AWAY': ['Tu rival está desconectado: esperá a que vuelva.', 'Your rival is disconnected: wait for them to return.', 'Seu rival está desconectado: espere ele voltar.', 'Votre adversaire est déconnecté : attendez son retour.'],
    'err.RESUME_FAILED': ['Esa partida ya no está disponible.', 'That game is no longer available.', 'Essa partida não está mais disponível.', 'Cette partie n\'est plus disponible.'],
    'net.resuming': ['Reconectando a tu partida…', 'Reconnecting to your game…', 'Reconectando à sua partida…', 'Reconnexion à votre partie…'],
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
    'settings.sfx': ['Efectos: {n}%', 'Effects: {n}%', 'Efeitos: {n}%', 'Effets : {n}%'],

    'theme.dark': ['Oscuro', 'Dark', 'Escuro', 'Sombre'],
    'theme.neon': ['Neón', 'Neon', 'Neon', 'Néon'],
    'theme.paper': ['Papel y lápiz', 'Pencil & paper', 'Papel e lápis', 'Crayon et papier'],
    'theme.roman': ['Romano', 'Roman', 'Romano', 'Romain'],
    'theme.medieval': ['Medieval', 'Medieval', 'Medieval', 'Médiéval'],

    'char.you': ['Vos', 'You', 'Você', 'Vous'],
    'char.rival': ['Rival', 'Rival', 'Rival', 'Rival'],
    'say.obvious.1': ['Esto va a ser muy fácil.', 'This is going to be so easy.', 'Isso vai ser muito fácil.', 'Ça va être très facile.'],
    'say.obvious.2': ['Esta estrategia la aprendí de Alva.', 'I learned this strategy from Alva.', 'Aprendi essa estratégia com o Alva.', 'J\'ai appris cette stratégie d\'Alva.'],
    'say.obvious.3': ['Uno más y ya está.', 'One more and it\'s done.', 'Mais uma e pronto.', 'Encore un et c\'est réglé.'],
    'say.obvious.4': ['Lo tenía todo calculado.', 'I had it all figured out.', 'Eu tinha tudo calculado.', 'J\'avais tout calculé.'],
    'say.obvious.5': ['Hasta Alva lo vería venir.', 'Even Alva would see this coming.', 'Até o Alva veria isso chegando.', 'Même Alva le verrait venir.'],
    'say.obvious.6': ['Nadie me gana jugando así.', 'Nobody beats me playing like this.', 'Ninguém me vence jogando assim.', 'Personne ne me bat en jouant comme ça.'],
    'say.confused.1': ['Dhu, creo que me confundí.', 'Oops, I think I messed up.', 'Ih, acho que me confundi.', 'Oups, je crois que je me suis trompé.'],
    'say.confused.2': ['¿Y esa ficha de dónde salió?', 'Where did that piece come from?', 'De onde saiu essa peça?', 'D\'où vient ce pion ?'],
    'say.confused.3': ['Mmm, esto no estaba en el plan.', 'Hmm, this wasn\'t part of the plan.', 'Hmm, isso não estava no plano.', 'Hmm, ce n\'était pas prévu.'],
    'say.confused.4': ['A ver… ¿qué hice?', 'Let\'s see… what did I do?', 'Vejamos… o que eu fiz?', 'Voyons… qu\'ai-je fait ?'],
    'say.confused.5': ['Eso fue a propósito, lo juro.', 'That was on purpose, I swear.', 'Foi de propósito, juro.', 'C\'était voulu, je le jure.'],
    'say.confused.6': ['Mejor no le cuento a Alva.', 'Better not tell Alva.', 'Melhor não contar pro Alva.', 'Mieux vaut ne pas le dire à Alva.'],
    'say.think.1': ['Veamos dónde voy a jugar ahora.', 'Let\'s see where I\'ll play now.', 'Vejamos onde vou jogar agora.', 'Voyons où je vais jouer maintenant.'],
    'say.think.2': ['Mmm, déjame pensar…', 'Hmm, let me think…', 'Hmm, deixa eu pensar…', 'Hmm, laisse-moi réfléchir…'],
    'say.think.3': ['Hay que mirar bien el tablero.', 'Gotta look at the board carefully.', 'Tenho que olhar bem o tabuleiro.', 'Il faut bien regarder le plateau.'],
    'say.think.4': ['¿Y si pruebo por acá?', 'What if I try over here?', 'E se eu tentar por aqui?', 'Et si j\'essayais par ici ?'],
    'say.think.5': ['Tengo un plan… creo.', 'I have a plan… I think.', 'Tenho um plano… acho.', 'J\'ai un plan… je crois.'],
    'say.think.6': ['Calma, calma, que lo pienso.', 'Easy, easy, I\'m thinking.', 'Calma, calma, estou pensando.', 'Doucement, je réfléchis.'],
    'say.win.1': ['¡Te lo dije, muy fácil!', 'Told you, so easy!', 'Eu disse, muito fácil!', 'Je te l\'avais dit, trop facile !'],
    'say.win.2': ['Gracias, Alva, por la estrategia.', 'Thanks, Alva, for the strategy.', 'Valeu, Alva, pela estratégia.', 'Merci, Alva, pour la stratégie.'],
    'say.win.3': ['Todo salió según lo planeado.', 'Everything went as planned.', 'Tudo saiu como planejado.', 'Tout s\'est passé comme prévu.'],
    'say.win.4': ['¡Victoria asegurada!', 'Victory is mine!', 'Vitória garantida!', 'Victoire assurée !'],
    'say.win.5': ['Otra para la colección.', 'Another one for the collection.', 'Mais uma pra coleção.', 'Une de plus pour la collection.'],
    'say.lose.1': ['Voy a recuperarme.', 'I\'ll bounce back.', 'Vou me recuperar.', 'Je vais me reprendre.'],
    'say.lose.2': ['Me confundí, nada más.', 'I just got confused, that\'s all.', 'Só me confundi, nada mais.', 'Je me suis juste embrouillé, c\'est tout.'],
    'say.lose.3': ['La revancha es mía.', 'The rematch is mine.', 'A revanche é minha.', 'La revanche sera pour moi.'],
    'say.lose.4': ['Alva no me enseñó esto…', 'Alva never taught me this…', 'O Alva não me ensinou isso…', 'Alva ne m\'a pas appris ça…'],
    'say.lose.5': ['Esta vez tocó perder…', 'Not this time…', 'Desta vez deu perder…', 'Pas cette fois…'],


    'mine.cooldown': ['💣 Próxima mina en {n} turno(s)', '💣 Next mine in {n} turn(s)', '💣 Próxima mina em {n} turno(s)', '💣 Prochaine mine dans {n} tour(s)'],
    'mine.available': ['💣 Mina lista para colocar', '💣 Mine ready to place', '💣 Mina pronta para colocar', '💣 Mine prête à poser'],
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
