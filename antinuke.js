
const {
  AuditLogEvent,
  PermissionFlagsBits
} = require("discord.js");

const DEFAULT_LIMIT = 3;
const DEFAULT_WINDOW = 10000;

function getSettings(client, guildId) {
  client.data.guilds ??= {};
  client.data.guilds[guildId] ??= {};

  const guild = client.data.guilds[guildId];

  guild.antiNuke ??= {
    enabled: false,
    limit: DEFAULT_LIMIT,
    windowMs: DEFAULT_WINDOW,
    action: "alert",
    logChannelId: null,
    protectedUsers: [],
    trustedUsers: [],
    events: {}
  };

  const settings = guild.antiNuke;
  settings.protectedUsers ??= [];
  settings.trustedUsers ??= [];
  settings.events ??= {};
  settings.limit = Math.max(1, Math.min(10, Number(settings.limit) || DEFAULT_LIMIT));
  settings.windowMs = Math.max(3000, Math.min(60000, Number(settings.windowMs) || DEFAULT_WINDOW));

  return settings;
}

async function save(client) {
  if (typeof client.saveData === "function") {
    await client.saveData();
  }
}

function isProtected(client, guild, userId, settings) {
  return (
    userId === guild.ownerId ||
    userId === client.config?.globalOwnerId ||
    userId === "1533306874513068093" ||
    settings.protectedUsers.includes(userId) ||
    settings.trustedUsers.includes(userId)
  );
}

async function sendLog(guild, settings, message) {
  if (!settings.logChannelId) return;

  const channel = guild.channels.cache.get(settings.logChannelId);

  if (!channel?.isTextBased()) return;

  await channel.send({
    content: message,
    allowedMentions: { parse: [] }
  }).catch(() => {});
}

function addEvent(settings, executorId, type) {
  const now = Date.now();
  const key = `${executorId}:${type}`;

  settings.events[key] ??= [];
  settings.events[key] = settings.events[key].filter(
    timestamp => now - timestamp <= settings.windowMs
  );

  settings.events[key].push(now);

  return settings.events[key].length;
}

async function getExecutor(guild, type, targetId) {
  const logs = await guild.fetchAuditLogs({
    type,
    limit: 5
  });

  const now = Date.now();

  return logs.entries.find(entry => {
    if (!entry.executor) return false;
    if (now - entry.createdTimestamp > 15000) return false;

    if (targetId && entry.target?.id !== targetId) return false;

    return true;
  })?.executor ?? null;
}

async function punishExecutor(guild, executorId, settings, client) {
  const member = await guild.members.fetch(executorId).catch(() => null);

  if (!member) return "Não foi possível localizar o responsável.";

  if (isProtected(client, guild, executorId, settings)) {
    return "Responsável protegido: nenhuma punição aplicada.";
  }

  if (!member.moderatable) {
    return "Não foi possível aplicar timeout por causa da hierarquia ou permissões.";
  }

  if (settings.action === "timeout") {
    await member.timeout(
      60 * 60 * 1000,
      "Proteção Anti-Nuke: atividade administrativa excessiva."
    );

    return "Timeout de 1 hora aplicado.";
  }

  return "Alerta registrado. Nenhuma punição automática configurada.";
}

async function processEvent(client, guild, type, auditType, targetId) {
  const settings = getSettings(client, guild.id);

  if (!settings.enabled) return;

  const executor = await getExecutor(guild, auditType, targetId);

  if (!executor) return;

  if (isProtected(client, guild, executor.id, settings)) return;

  const count = addEvent(settings, executor.id, type);

  await save(client);

  if (count < settings.limit) return;

  settings.events[`${executor.id}:${type}`] = [];
  await save(client);

  const result = await punishExecutor(
    guild,
    executor.id,
    settings,
    client
  );

  await sendLog(
    guild,
    settings,
    `**Alerta Anti-Nuke**\nResponsável: <@${executor.id}>\nEvento: ${type}\nOcorrências: ${count}\nResultado: ${result}`
  );
}

function registerAntiNuke(client) {
  client.on("channelDelete", async channel => {
    try {
      await processEvent(
        client,
        channel.guild,
        "channelDelete",
        AuditLogEvent.ChannelDelete,
        channel.id
      );
    } catch (error) {
      console.error("[ANTINUKE] Erro em channelDelete:", error);
    }
  });

  client.on("roleDelete", async role => {
    try {
      await processEvent(
        client,
        role.guild,
        "roleDelete",
        AuditLogEvent.RoleDelete,
        role.id
      );
    } catch (error) {
      console.error("[ANTINUKE] Erro em roleDelete:", error);
    }
  });

  client.on("guildBanAdd", async ban => {
    try {
      await processEvent(
        client,
        ban.guild,
        "guildBanAdd",
        AuditLogEvent.MemberBanAdd,
        ban.user.id
      );
    } catch (error) {
      console.error("[ANTINUKE] Erro em guildBanAdd:", error);
    }
  });

  client.on("webhookUpdate", async channel => {
    try {
      await processEvent(
        client,
        channel.guild,
        "webhookUpdate",
        AuditLogEvent.WebhookCreate,
        null
      );
    } catch (error) {
      console.error("[ANTINUKE] Erro em webhookUpdate:", error);
    }
  });
}

async function configure(client, guildId, options = {}) {
  const settings = getSettings(client, guildId);

  if (typeof options.enabled === "boolean") {
    settings.enabled = options.enabled;
  }

  if (Number.isInteger(options.limit)) {
    settings.limit = Math.max(1, Math.min(10, options.limit));
  }

  if (Number.isInteger(options.windowMs)) {
    settings.windowMs = Math.max(3000, Math.min(60000, options.windowMs));
  }

  if (["alert", "timeout"].includes(options.action)) {
    settings.action = options.action;
  }

  if ("logChannelId" in options) {
    settings.logChannelId = options.logChannelId;
  }

  if (Array.isArray(options.protectedUsers)) {
    settings.protectedUsers = [...new Set(options.protectedUsers)];
  }

  if (Array.isArray(options.trustedUsers)) {
    settings.trustedUsers = [...new Set(options.trustedUsers)];
  }

  await save(client);
  return settings;
}

module.exports = {
  registerAntiNuke,
  configure,
  getSettings,
  processEvent
};
