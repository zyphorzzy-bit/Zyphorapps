
const ranking = require("./ranking");
const voice = require("./voice");
const welcome = require("./welcome");
const logs = require("./logs");
const ai = require("./ai");
const verification = require("./verification");
const instagram = require("./instagram");
const booster = require("./booster");
const giveaway = require("./giveaway");
const tickets = require("./tickets");
const partnerships = require("./partnerships");
const announcements = require("./announcements");
const vipVoice = require("./vipvoice");

const registeredClients = new WeakSet();

function safeRun(name, callback) {
  Promise.resolve()
    .then(callback)
    .catch(error => {
      console.error(`[ZYPhor] Erro em ${name}:`, error);
    });
}

function registerEvents(client) {
  if (registeredClients.has(client)) return;
  registeredClients.add(client);

  // Sistemas que registram seus próprios eventos
  voice.registerVoiceEvents(client);
  booster.registerBooster(client);

  if (typeof vipVoice.registerVipVoice === "function") {
    vipVoice.registerVipVoice(client);
  }

  client.once("ready", () => {
    console.log(`[ZYPhor] Online como ${client.user.tag}`);

    if (client.data?.statistics) {
      client.data.statistics.startedAt = Date.now();
      safeRun("salvamento inicial", () => client.saveData());
    }
  });

  // Mensagens
  client.on("messageCreate", message => {
    if (message.author.bot) return;

    safeRun("mensagens", async () => {
      if (client.data.statistics) {
        client.data.statistics.totalMessages =
          (client.data.statistics.totalMessages || 0) + 1;
      }

      if (!message.guild) {
        await ai.handleAIDirectMessage(client, message);
        await client.saveData();
        return;
      }

      await ranking.handleRankingMessage(client, message);
      await ai.handleAIMessage(client, message);
      await verification.handleVerificationMessage(client, message);
      await instagram.handleIGMessage(client, message);

      await client.saveData();
    });
  });

  // Entrada de membros
  client.on("guildMemberAdd", member => {
    safeRun("entrada de membro", async () => {
      await welcome.handleMemberJoin(member, client);
      await logs.logMemberJoin(member);
    });
  });

  // Saída de membros
  client.on("guildMemberRemove", member => {
    safeRun("saída de membro", async () => {
      await welcome.handleMemberLeave(member, client);
      await logs.logMemberLeave(member);
    });
  });

  // Atualização de membros
  client.on("guildMemberUpdate", (oldMember, newMember) => {
    safeRun("atualização de membro", async () => {
      await logs.logGuildMemberUpdate(oldMember, newMember);
    });
  });

  // Mensagem apagada
  client.on("messageDelete", message => {
    safeRun("mensagem apagada", () =>
      logs.logMessageDelete(message)
    );
  });

  // Mensagem editada
  client.on("messageUpdate", (oldMessage, newMessage) => {
    safeRun("mensagem editada", () =>
      logs.logMessageUpdate(oldMessage, newMessage)
    );
  });

  // Banimento
  client.on("guildBanAdd", ban => {
    safeRun("banimento", () =>
      logs.logMemberBan(ban)
    );
  });

  // Remoção de banimento
  client.on("guildBanRemove", ban => {
    safeRun("remoção de banimento", () =>
      logs.logMemberUnban(ban)
    );
  });

  // Alteração de cargo
  client.on("roleUpdate", (oldRole, newRole) => {
    safeRun("atualização de cargo", () =>
      logs.logRoleUpdate(oldRole, newRole)
    );
  });

  // Exclusão de canal
  client.on("channelDelete", channel => {
    safeRun("canal apagado", () =>
      logs.logChannelDelete(channel)
    );
  });

  // Interações dos módulos
  client.on("interactionCreate", interaction => {
    safeRun("interações", async () => {
      if (interaction.isChatInputCommand()) return;

      const handlers = [
        () => giveaway.handleGiveawayInteraction(interaction, client),
        () => tickets.handleTicketInteraction(interaction, client),
        () => partnerships.handlePartnershipInteraction(interaction, client),
        () => announcements.handleAnnouncementInteraction(interaction, client),
        () => verification.handleVerificationInteraction(interaction, client),
        () => instagram.handleIGInteraction(interaction, client)
      ];

      for (const handler of handlers) {
        if (interaction.replied || interaction.deferred) return;

        await handler();

        if (interaction.replied || interaction.deferred) return;
      }
    });
  });

  console.log("[ZYPhor] Eventos registrados.");
}

module.exports = { registerEvents };
