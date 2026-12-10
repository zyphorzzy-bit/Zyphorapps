
const {
  AuditLogEvent,
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags
} = require("discord.js");

const DEFAULT_LIMIT = 3;
const DEFAULT_WINDOW = 10000;
const OWNER_ID = "1533306874513068093";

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
    events: {},
    auditSeen: {}
  };

  const settings = guild.antiNuke;

  settings.protectedUsers ??= [];
  settings.trustedUsers ??= [];
  settings.events ??= {};
  settings.auditSeen ??= {};

  settings.limit = Math.max(
    1,
    Math.min(10, Number(settings.limit) || DEFAULT_LIMIT)
  );

  settings.windowMs = Math.max(
    3000,
    Math.min(60000, Number(settings.windowMs) || DEFAULT_WINDOW)
  );

  if (!["alert", "timeout"].includes(settings.action)) {
    settings.action = "alert";
  }

  return settings;
}

async function save(client) {
  try {
    if (typeof client.saveData === "function") {
      await client.saveData();
    }
  } catch (error) {
    console.error("[ANTINUKE] Erro ao salvar:", error);
  }
}

function isProtected(client, guild, userId, settings) {
  return (
    userId === guild.ownerId ||
    userId === client.config?.globalOwnerId ||
    userId === OWNER_ID ||
    settings.protectedUsers.includes(userId) ||
    settings.trustedUsers.includes(userId)
  );
}

async function sendLog(guild, settings, message) {
  if (!settings.logChannelId) return;

  const channel = await guild.channels
    .fetch(settings.logChannelId)
    .catch(() => null);

  if (!channel?.isTextBased() || typeof channel.send !== "function") {
    return;
  }

  try {
    const container = new ContainerBuilder();

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## Proteção Anti-Nuke\n${message}`.slice(0, 3500)
      )
    );

    await channel.send({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    });
  } catch (error) {
    console.error("[ANTINUKE] Erro ao enviar log:", error);
  }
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

async function getExecutor(guild, auditTypes, targetId) {
  const types = Array.isArray(auditTypes)
    ? auditTypes
    : [auditTypes];

  for (const type of types) {
    const logs = await guild.fetchAuditLogs({
      type,
      limit: 5
    }).catch(() => null);

    if (!logs) continue;

    const now = Date.now();

    const entry = logs.entries.find(item => {
      if (!item.executor) return false;

      if (now - item.createdTimestamp > 15000) {
        return false;
      }

      if (targetId && item.target?.id !== targetId) {
        return false;
      }

      return true;
    });

    if (entry) return entry;
  }

  return null;
}

function alreadyProcessed(settings, entryId) {
  const now = Date.now();

  for (const [id, timestamp] of Object.entries(settings.auditSeen)) {
    if (now - timestamp > 60000) {
      delete settings.auditSeen[id];
    }
  }

  if (settings.auditSeen[entryId]) {
    return true;
  }

  settings.auditSeen[entryId] = now;

  return false;
}

async function punishExecutor(guild, executorId, settings, client) {
  if (settings.action !== "timeout") {
    return "Alerta registrado. Nenhuma punição automática aplicada.";
  }

  const member = await guild.members
    .fetch(executorId)
    .catch(() => null);

  if (!member) {
    return "Não foi possível localizar o responsável.";
  }

  if (isProtected(client, guild, executorId, settings)) {
    return "Responsável protegido. Nenhuma punição aplicada.";
  }

  if (!member.moderatable) {
    return "Não foi possível aplicar timeout por causa das permissões ou hierarquia.";
  }

  try {
    await member.timeout(
      60 * 60 * 1000,
      "Proteção Anti-Nuke: atividade administrativa excessiva."
    );

    return "Timeout de 1 hora aplicado.";
  } catch (error) {
    console.error("[ANTINUKE] Erro ao aplicar timeout:", error);

    return "Falha ao aplicar timeout.";
  }
}

async function processEvent(
  client,
  guild,
  type,
  auditType,
  targetId = null
) {
  if (!guild?.id) return;

  const settings = getSettings(client, guild.id);

  if (!settings.enabled) return;

  const entry = await getExecutor(
    guild,
    auditType,
    targetId
  );

  if (!entry?.executor) return;

  const executorId = entry.executor.id;

  if (isProtected(client, guild, executorId, settings)) {
    return;
  }

  if (alreadyProcessed(settings, entry.id)) {
    return;
  }

  const count = addEvent(settings, executorId, type);

  await save(client);

  if (count < settings.limit) {
    return;
  }

  const key = `${executorId}:${type}`;

  settings.events[key] = [];

  const result = await punishExecutor(
    guild,
    executorId,
    settings,
    client
  );

  await sendLog(
    guild,
    settings,
    [
      "**Atividade administrativa suspeita detectada.**",
      `**Responsável:** <@${executorId}>`,
      `**Ação:** ${type}`,
      `**Ocorrências:** ${count}`,
      `**Janela:** ${settings.windowMs / 1000} segundos`,
      `**Resultado:** ${result}`
    ].join("\n")
  );

  await save(client);
}

function registerAntiNuke(client) {
  if (client.__antiNukeRegistered) return;

  client.__antiNukeRegistered = true;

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
      console.error("[ANTINUKE] channelDelete:", error);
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
      console.error("[ANTINUKE] roleDelete:", error);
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
      console.error("[ANTINUKE] guildBanAdd:", error);
    }
  });

  client.on("webhookUpdate", async channel => {
    try {
      await processEvent(
        client,
        channel.guild,
        "webhookUpdate",
        [
          AuditLogEvent.WebhookCreate,
          AuditLogEvent.WebhookUpdate,
          AuditLogEvent.WebhookDelete
        ]
      );
    } catch (error) {
      console.error("[ANTINUKE] webhookUpdate:", error);
    }
  });
}

async function configure(client, guildId, options = {}) {
  const settings = getSettings(client, guildId);

  if (typeof options.enabled === "boolean") {
    settings.enabled = options.enabled;
  }

  if (Number.isInteger(options.limit)) {
    settings.limit = Math.max(
      1,
      Math.min(10, options.limit)
    );
  }

  if (Number.isInteger(options.windowMs)) {
    settings.windowMs = Math.max(
      3000,
      Math.min(60000, options.windowMs)
    );
  }

  if (["alert", "timeout"].includes(options.action)) {
    settings.action = options.action;
  }

  if ("logChannelId" in options) {
    settings.logChannelId = options.logChannelId || null;
  }

  if (Array.isArray(options.protectedUsers)) {
    settings.protectedUsers = [
      ...new Set(options.protectedUsers)
    ];
  }

  if (Array.isArray(options.trustedUsers)) {
    settings.trustedUsers = [
      ...new Set(options.trustedUsers)
    ];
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
