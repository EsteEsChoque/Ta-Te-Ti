// La máquina piensa acá, fuera del hilo principal, para que la música y la pantalla no se traben.
importScripts('game.js', 'ai.js');
onmessage = (e) => {
  const { id, game, sym, diff, ms } = e.data;
  postMessage({ id, move: Game.chooseAiMove(game, sym, diff, ms) });
};
