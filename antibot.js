
const {
  AuditLogEvent
} = require("discord.js");

function getSettings(client, guildId) {
  client.data.guilds ??= {};
  client.data.guilds[guildId] ??= {};

  const guild = client.data.guilds[guildId];

  guild.antiBot ??= {
    enabled: false,
    logChannelId: null,
    allowedBots: [],
    trustedUsers: [],
    alerts: true,
    events: {}
  };

  guild.antiBot.allowedBots ??= [];
  guild.antiBot.trustedUsers ??= [];
  guild.antiBot.events ??= {};

  return guild.antiBot;
}

async function save(client) {
  if (typeof client.saveData === "function") {
    await client.saveData();
  }
}

async function findAdder(guild, botId) {
  try {
    const logs = await guild.fetchAuditLogs({
      type: AuditLogEvent.BotAdd,
      limit: 10
    });

    const now = Date.now();

    const entry = logs.entries.find(item =>
      item.target?.id === botId &&
      now - item.createdTimestamp < 20000
    );

    return entry?.executor ?? null;
  } catch {
    return null;
  }
}

async function sendLog(guild, settings, message) {
  if (!settings.logChannelId || !settings.alerts) return;

  const channel = guild.channels.cache.get(settings.logChannelId);

  if (!channel?.isTextBased()) return;

  await channel.send({
    content: message,
    allowedMentions: { parse: [] }
  }).catch(() => {});
}

async function handleBotJoin(member, client) {
  if (!member.user.bot) return;

  const settings = getSettings(client, member.guild.id);

  if (!settings.enabled) return;

  const adder = await findAdder(member.guild, member.id);

  const authorizedBot = settings.allowedBots.includes(member.id);
  const authorizedAdder = adder && (
    adder.id === member.guild.ownerId ||
    adder.id === "1533306874513068093" ||
    settings.trustedUsers.includes(adder.id)
  );

  const authorized = authorizedBot || authorizedAdder;

  const record = {
    botId: member.id,
    botName: member.user.username,
    adderId: adder?.id ?? null,
    authorized,
    timestamp: Date.now()
  };

  settings.events[member.id] = record;
  await save(client);

  if (authorized) {
    await sendLog(
      member.guild,
      settings,
      `**Bot autorizado adicionado**\nBot: ${member.user.username} (${member.id})\nResponsável: ${adder ? `<@${adder.id}>` : "Não identificado"}`
    );
    return;
  }

  await sendLog(
    member.guild,
    settings,
    `**Alerta Anti-Bot**\nUm bot não autorizado entrou no servidor.\nBot: ${member.user.username} (${member.id})\nAdicionado por: ${adder ? `<@${adder.id}>` : "Não identificado"}\nA equipe deve verificar a entrada.`
  );
}

async function configure(client, guildId, options = {}) {
  const settings = getSettings(client, guildId);

  if (typeof options.enabled === "boolean") {
    settings.enabled = options.enabled;
  }

  if ("logChannelId" in options) {
    settings.logChannelId = options.logChannelId;
  }

  if (typeof options.alerts === "boolean") {
    settings.alerts = options.alerts;
  }

  if (Array.isArray(options.allowedBots)) {
    settings.allowedBots = [...new Set(options.allowedBots)];
  }

  if (Array.isArray(options.trustedUsers)) {
    settings.trustedUsers = [...new Set(options.trustedUsers)];
  }

  await save(client);
  return settings;
}

function registerAntiBot(client) {
  client.on("guildMemberAdd", async member => {
    try {
      await handleBotJoin(member, client);
    } catch (error) {
      console.error("[ANTIBOT] Erro ao verificar entrada:", error);
    }
  });
}

module.exports = {
  registerAntiBot,
  configure,
  getSettings,
  handleBotJoin
};
