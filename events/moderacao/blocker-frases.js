const { JsonDatabase } = require("wio.db");

const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" });
const dbe = new JsonDatabase({ databasePath: "./json/emojis.json" });

function jaroWinklerDistance(s1, s2) {
  if (s1 === s2) return 1;
  const len1 = s1.length;
  const len2 = s2.length;
  if (len1 === 0 || len2 === 0) return 0;

  const matchWindow = Math.max(0, Math.floor(Math.max(len1, len2) / 2) - 1);
  const s1Matches = new Array(len1).fill(false);
  const s2Matches = new Array(len2).fill(false);
  let matches = 0;

  for (let i = 0; i < len1; i++) {
    const start = Math.max(0, i - matchWindow);
    const end = Math.min(i + matchWindow + 1, len2);
    for (let j = start; j < end; j++) {
      if (s2Matches[j] || s1[i] !== s2[j]) continue;
      s1Matches[i] = true;
      s2Matches[j] = true;
      matches++;
      break;
    }
  }
  if (matches === 0) return 0;

  let transpositions = 0;
  let k = 0;
  for (let i = 0; i < len1; i++) {
    if (!s1Matches[i]) continue;
    while (!s2Matches[k]) k++;
    if (s1[i] !== s2[k]) transpositions++;
    k++;
  }

  const jaro = (matches / len1 + matches / len2 + (matches - transpositions / 2) / matches) / 3;
  let prefix = 0;
  const maxPrefix = Math.min(4, len1, len2);
  while (prefix < maxPrefix && s1[prefix] === s2[prefix]) prefix++;

  return jaro + prefix * 0.1 * (1 - jaro);
}

module.exports = {
  name: "messageCreate",
  run: async (message) => {
    if (!message.guild || message.author.bot) return; // Ignora DMs e bots

    const frasesProibidas = dbc.get("blockerFrases.frases") || []; // Carrega as frases proibidas
    if (!frasesProibidas.length) return;
    const limiteSimilaridade = 0.7; // Define o limite de similaridade (0 a 1)

    // Verifica cada palavra da mensagem
    const palavrasMensagem = message.content.toLowerCase().split(/\s+/); // Divide a mensagem em palavras
    let fraseProibidaEncontrada = false;

    for (const palavra of palavrasMensagem) {
      for (const fraseProibida of frasesProibidas) {
        // Usa o algoritmo Jaro-Winkler para calcular a similaridade
        const similaridade = jaroWinklerDistance(palavra, fraseProibida.toLowerCase());

        // Se a similaridade for maior ou igual ao limite, considera como proibida
        if (similaridade >= limiteSimilaridade) {
          fraseProibidaEncontrada = true;
          break;
        }
      }
      if (fraseProibidaEncontrada) break;
    }

    if (fraseProibidaEncontrada) {
      // Apaga a mensagem
      await message.delete().catch(console.error);

      // Envia um aviso temporário
      const aviso = await message.channel.send({ content: `${dbe.get("13")} **Atenção, ${message.author}!**\nSua mensagem foi apagada por conter uma frase proibida ou semelhante.` }).then((msg) => {
        setTimeout(() => {
            msg.delete().catch(console.error); // Ignora erros se a mensagem já tiver sido apagada
          }, 10000); // 10 segundos
      })
    }
  },
};
