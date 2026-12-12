// La máquina piensa acá, fuera del hilo principal, para que la música y la pantalla no se traben.
importScripts('game.js');
onmessage = (e) => {
  const { id, game, sym, diff } = e.data;
  postMessage({ id, move: Game.chooseAiMove(game, sym, diff) });
};
