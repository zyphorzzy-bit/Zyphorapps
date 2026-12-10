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

function registerEvents(client) {
  if (registeredClients.has(client)) return;
  registeredClients.add(client);

  voice.registerVoiceEvents(client);
  booster.registerBooster(client);
  vipVoice.registerVipVoice(client);
  tell.registerTell(client);
  usernames.registerUsernames(client);

  client.once("ready", () => {
    console.log(`[ZYPhor] Online como ${client.user.tag}`);

    if (client.data?.statistics) {
      client.data.statistics.startedAt = Date.now();
      safeRun("salvamento inicial", () => client.saveData());
    }
  });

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

      const prefix = client.data.global.prefix || "z.";
      const content = message.content.trim();
      const args = content.startsWith(prefix)
        ? content.slice(prefix.length).trim().split(/\s+/).slice(1)
        : [];

      await verification.handleVerificationMessage(
        client,
        message,
        args
      );

      await instagram.handleIGMessage(message, client);

      await client.saveData();
    });
  });

  client.on("guildMemberAdd", member => {
    safeRun("entrada de membro", async () => {
      await welcome.handleMemberJoin(member, client);
      await logs.logMemberJoin(client, member);
    });
  });

  client.on("guildMemberRemove", member => {
    safeRun("saída de membro", async () => {
      await welcome.handleMemberLeave(member, client);
      await logs.logMemberLeave(client, member);
    });
  });

  client.on("guildMemberUpdate", (oldMember, newMember) => {
    safeRun("atualização de membro", async () => {
      await logs.logGuildMemberUpdate(
        client,
        oldMember,
        newMember
      );
    });
  });

  client.on("voiceStateUpdate", (oldState, newState) => {
    safeRun("ranking e logs de voz", async () => {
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

  client.on("messageDelete", message => {
    safeRun("mensagem apagada", () =>
      logs.logMessageDelete(client, message)
    );
  });

  client.on("messageUpdate", (oldMessage, newMessage) => {
    safeRun("mensagem editada", () =>
      logs.logMessageUpdate(client, oldMessage, newMessage)
    );
  });

  client.on("guildBanAdd", ban => {
    safeRun("banimento", () =>
      logs.logMemberBan(client, ban)
    );
  });

  client.on("guildBanRemove", ban => {
    safeRun("remoção de banimento", () =>
      logs.logMemberUnban(client, ban)
    );
  });

  client.on("roleUpdate", (oldRole, newRole) => {
    safeRun("atualização de cargo", () =>
      logs.logRoleUpdate(client, oldRole, newRole)
    );
  });

  client.on("channelDelete", channel => {
    safeRun("canal apagado", () =>
      logs.logChannelDelete(client, channel)
    );
  });

  client.on("interactionCreate", interaction => {
    safeRun("interações dos módulos", async () => {
      if (interaction.isChatInputCommand()) return;

      const handlers = [
        () => giveaway.handleGiveawayInteraction(interaction, client),
        () => tickets.handleTicketInteraction(interaction, client),
        () => partnerships.handlePartnershipInteraction(interaction, client),
        () => announcements.handleAnnouncementInteraction(interaction, client),
        () => verification.handleVerificationInteraction(interaction),
        () => instagram.handleIGInteraction(interaction, client)
      ];

      for (const handler of handlers) {
        if (interaction.replied || interaction.deferred) return;

        const handled = await handler();

        if (handled === true) return;
        if (interaction.replied || interaction.deferred) return;
      }
    });
  });

  console.log("[ZYPhor] Eventos registrados.");
}

module.exports = { registerEvents };
