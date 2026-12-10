
const ranking = require("./ranking");
const welcome = require("./welcome");
const logs = require("./logs");
const ai = require("./ai");
const verification = require("./verification");
const instagram = require("./instagram");
const voice = require("./voice");
const booster = require("./booster");
const giveaway = require("./giveaway");
const tickets = require("./tickets");
const partnerships = require("./partnerships");
const announcements = require("./announcements");
const vipVoice = require("./vipvoice");
const tell = require("./tell");
const usernames = require("./usernames");

const registeredClients = new WeakSet();

function safeRun(name, callback) {
  Promise.resolve()
    .then(callback)
    .catch(error => {
      console.error(`[ZYPhor] Erro em ${name}:`, error);
    });
}

// Evita várias gravações simultâneas do data.json
function scheduleSave(client) {
  if (client._eventsSaveTimer) {
    clearTimeout(client._eventsSaveTimer);
  }

  client._eventsSaveTimer = setTimeout(() => {
    client._eventsSaveTimer = null;

    safeRun("salvamento dos eventos", async () => {
      if (typeof client.saveData === "function") {
        await client.saveData();
      }
    });
  }, 3000);

  if (typeof client._eventsSaveTimer.unref === "function") {
    client._eventsSaveTimer.unref();
  }
}

function registerEvents(client) {
  if (registeredClients.has(client)) return;
  registeredClients.add(client);

  // Sistemas de voz e painéis
  voice.registerVoiceEvents(client);
  booster.registerBooster(client);
  vipVoice.registerVipVoice(client);
  tell.registerTell(client);
  usernames.registerUsernames(client);

  // Inicialização
  client.once("ready", () => {
    console.log(`[ZYPhor] Online como ${client.user.tag}`);

    if (client.data?.statistics) {
      client.data.statistics.startedAt = Date.now();
      scheduleSave(client);
    }
  });

  // Mensagens
  client.on("messageCreate", message => {
    if (!message || message.author?.bot) return;

    safeRun("mensagens", async () => {
      if (client.data?.statistics) {
        client.data.statistics.totalMessages =
          (client.data.statistics.totalMessages || 0) + 1;
      }

      // Mensagens privadas
      if (!message.guild) {
        await ai.handleAIDirectMessage(client, message);
        scheduleSave(client);
        return;
      }

      // Ranking não depende da resposta da IA
      safeRun("ranking de mensagens", () =>
        ranking.handleRankingMessage(client, message)
      );

      // IA roda separadamente para não bloquear outros módulos
      safeRun("inteligência artificial", () =>
        ai.handleAIMessage(client, message)
      );

      // Prefixo e argumentos
      const prefix = client.data?.global?.prefix || "z.";
      const content = (message.content || "").trim();

      let args = [];

      if (content.toLowerCase().startsWith(prefix.toLowerCase())) {
        args = content
          .slice(prefix.length)
          .trim()
          .split(/\s+/)
          .filter(Boolean);
      }

      // Verificação
      safeRun("verificação", () =>
        verification.handleVerificationMessage(
          client,
          message,
          args
        )
      );

      // Instagram
      safeRun("Instagram", () =>
        instagram.handleIGMessage(message, client)
      );

      scheduleSave(client);
    });
  });

  // Entrada de membros
  client.on("guildMemberAdd", member => {
    safeRun("entrada de membro", async () => {
      await welcome.handleMemberJoin(member, client);
      await logs.logMemberJoin(client, member);
    });
  });

  // Saída de membros
  client.on("guildMemberRemove", member => {
    safeRun("saída de membro", async () => {
      await welcome.handleMemberLeave(member, client);
      await logs.logMemberLeave(client, member);
    });
  });

  // Atualização de membros
  client.on("guildMemberUpdate", (oldMember, newMember) => {
    safeRun("atualização de membro", () =>
      logs.logGuildMemberUpdate(
        client,
        oldMember,
        newMember
      )
    );
  });

  // Voz
  client.on("voiceStateUpdate", (oldState, newState) => {
    safeRun("eventos de voz", async () => {
      await ranking.handleVoiceStateUpdate(
        client,
        oldState,
        newState
      );

      await logs.logVoiceUpdate(
        client,
        oldState,
        newState
      );
    });
  });

  // Mensagem apagada
  client.on("messageDelete", message => {
    safeRun("mensagem apagada", () =>
      logs.logMessageDelete(client, message)
    );
  });

  // Mensagem editada
  client.on("messageUpdate", (oldMessage, newMessage) => {
    safeRun("mensagem editada", () =>
      logs.logMessageUpdate(
        client,
        oldMessage,
        newMessage
      )
    );
  });

  // Banimento
  client.on("guildBanAdd", ban => {
    safeRun("banimento", () =>
      logs.logMemberBan(client, ban)
    );
  });

  // Remoção de banimento
  client.on("guildBanRemove", ban => {
    safeRun("remoção de banimento", () =>
      logs.logMemberUnban(client, ban)
    );
  });

  // Exclusão de canal
  client.on("channelDelete", channel => {
    safeRun("canal apagado", () =>
      logs.logChannelDelete(client, channel)
    );
  });

  // Interações dos módulos
  client.on("interactionCreate", interaction => {
    if (!interaction || interaction.isChatInputCommand()) return;

    safeRun("interações dos módulos", async () => {
      const handlers = [
        [
          "sorteios",
          () => giveaway.handleGiveawayInteraction(interaction, client)
        ],
        [
          "tickets",
          () => tickets.handleTicketInteraction(interaction, client)
        ],
        [
          "parcerias",
          () => partnerships.handlePartnershipInteraction(interaction, client)
        ],
        [
          "anúncios",
          () => announcements.handleAnnouncementInteraction(interaction, client)
        ],
        [
          "verificação",
          () => verification.handleVerificationInteraction(interaction)
        ],
        [
          "Instagram",
          () => instagram.handleIGInteraction(interaction, client)
        ]
      ];

      for (const [name, handler] of handlers) {
        if (interaction.replied || interaction.deferred) return;

        try {
          const handled = await handler();

          if (handled === true) return;
        } catch (error) {
          console.error(`[ZYPhor] Erro em interação de ${name}:`, error);
        }
      }
    });
  });

  console.log("[ZYPhor] Eventos registrados.");
}

module.exports = {
  registerEvents
};
