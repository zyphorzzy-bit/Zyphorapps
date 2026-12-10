
const ranking = require("./ranking");
const voice = require("./voice");
const welcome = require("./welcome");
const logs = require("./logs");
const ai = require("./ai");
const verification = require("./verification");
const instagram = require("./instagram");
const booster = require("./booster");
const antinuke = require("./antinuke");
const antibot = require("./antibot");

const registeredClients = new WeakSet();

function safeRun(label, callback) {
  Promise.resolve()
    .then(callback)
    .catch(error => {
      console.error(`[ZYPhor] Erro em ${label}:`, error);
    });
}

function registerEvents(client) {
  if (registeredClients.has(client)) return;
  registeredClients.add(client);

  client.once("ready", () => {
    console.log(`[ZYPhor] Online como ${client.user.tag}`);

    if (client.data?.statistics) {
      client.data.statistics.startedAt = Date.now();
      safeRun("salvamento inicial", () => client.saveData());
    }
  });

  client.on("messageCreate", message => {
    if (message.author.bot) return;

    safeRun("estatísticas de mensagens", async () => {
      if (client.data.statistics) {
        client.data.statistics.totalMessages++;
      }

      if (!message.guild) {
        await ai.handleAIDirectMessage(client, message);
        return;
      }

      await ranking.handleRankingMessage(client, message);
      await ai.handleAIMessage(client, message);
      await verification.handleVerificationMessage(client, message);
      await instagram.handleIGMessage(client, message);

      await client.saveData();
    });
  });

  client.on("guildMemberAdd", member => {
    safeRun("entrada de membro", async () => {
      await welcome.handleMemberJoin(member, client);
      await booster.handleBoostStart(member, client);
      await antibot.handleBotJoin(member, client);
      await logs.logMemberJoin(member);
    });
  });

  client.on("guildMemberRemove", member => {
    safeRun("saída de membro", async () => {
      await welcome.handleMemberLeave(member, client);
      await booster.handleBoostEnd(member, client);
      await logs.logMemberLeave(member);
    });
  });

  client.on("guildMemberUpdate", (oldMember, newMember) => {
    safeRun("atualização de membro", async () => {
      await logs.logGuildMemberUpdate(oldMember, newMember);
    });
  });

  client.on("voiceStateUpdate", (oldState, newState) => {
    safeRun("atualização de voz", async () => {
      await ranking.handleVoiceStateUpdate(oldState, newState);
      await voice.handleVoiceStateUpdate(oldState, newState);
      await logs.logVoiceUpdate(oldState, newState);
    });
  });

  client.on("messageDelete", message => {
    safeRun("registro de mensagem apagada", () =>
      logs.logMessageDelete(message)
    );
  });

  client.on("messageUpdate", (oldMessage, newMessage) => {
    safeRun("registro de mensagem editada", () =>
      logs.logMessageUpdate(oldMessage, newMessage)
    );
  });

  client.on("guildBanAdd", ban => {
    safeRun("registro de banimento", () =>
      logs.logMemberBan(ban)
    );
  });

  client.on("guildBanRemove", ban => {
    safeRun("registro de desbanimento", () =>
      logs.logMemberUnban(ban)
    );
  });

  client.on("roleUpdate", (oldRole, newRole) => {
    safeRun("registro de cargo", () =>
      logs.logRoleUpdate(oldRole, newRole)
    );
  });

  client.on("channelDelete", channel => {
    safeRun("registro de canal apagado", () =>
      logs.logChannelDelete(channel)
    );
  });

  client.on("voiceStateUpdate", (oldState, newState) => {
    safeRun("salas VIP", async () => {
      const vipVoice = require("./vipvoice");
      await vipVoice.handleVoiceRoomState(oldState, newState, client);
    });
  });

  client.on("interactionCreate", interaction => {
    safeRun("interações dos módulos", async () => {
      const giveaway = require("./giveaway");
      const tickets = require("./tickets");
      const partnerships = require("./partnerships");
      const announcements = require("./announcements");
      const tell = require("./tell");
      const usernames = require("./usernames");
      const vipVoice = require("./vipvoice");

      if (await giveaway.handleGiveawayInteraction(interaction, client)) return;
      if (await tickets.handleTicketInteraction(interaction, client)) return;
      if (await partnerships.handlePartnershipInteraction(interaction, client)) return;
      if (await announcements.handleAnnouncementInteraction(interaction, client)) return;

      if (typeof tell.handleInteraction === "function") {
        if (await tell.handleInteraction(interaction, client)) return;
      }

      if (typeof usernames.handleInteraction === "function") {
        if (await usernames.handleInteraction(interaction, client)) return;
      }

      if (await vipVoice.handleInteraction(interaction, client)) return;

      await verification.handleVerificationInteraction(interaction, client);
      await instagram.handleIGInteraction(interaction, client);
    });
  });

  console.log("[ZYPhor] Eventos registrados.");
}

module.exports = { registerEvents };
