
const {
  AuditLogEvent,
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags
} = require("discord.js");

const OWNER_ID = "1533306874513068093";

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

  const settings = guild.antiBot;

  settings.allowedBots ??= [];
  settings.trustedUsers ??= [];
  settings.events ??= {};

  return settings;
}

async function save(client) {
  try {
    if (typeof client.saveData === "function") {
      await client.saveData();
    }
  } catch (error) {
    console.error("[ANTIBOT] Erro ao salvar:", error);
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
      item.executor &&
      now - item.createdTimestamp < 30000
    );

    return entry?.executor ?? null;
  } catch (error) {
    console.error("[ANTIBOT] Não foi possível consultar auditoria:", error);
    return null;
  }
}

async function sendLog(guild, settings, title, description) {
  if (!settings.alerts || !settings.logChannelId) {
    return false;
  }

  const channel = await guild.channels
    .fetch(settings.logChannelId)
    .catch(() => null);

  if (!channel?.isTextBased() || typeof channel.send !== "function") {
    return false;
  }

  try {
    const container = new ContainerBuilder();

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${title}\n${description}`.slice(0, 3500)
      )
    );

    await channel.send({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    });

    return true;
  } catch (error) {
    console.error("[ANTIBOT] Erro ao enviar alerta:", error);
    return false;
  }
}

function isAuthorizedAdder(adder, guild, settings) {
  if (!adder) return false;

  return (
    adder.id === guild.ownerId ||
    adder.id === OWNER_ID ||
    settings.trustedUsers.includes(adder.id)
  );
}

async function handleBotJoin(member, client) {
  if (!member?.user?.bot || !member.guild) return;

  const settings = getSettings(client, member.guild.id);

  if (!settings.enabled) return;

  // Evita processar a mesma entrada mais de uma vez.
  const previous = settings.events[member.id];

  if (
    previous &&
    Date.now() - previous.timestamp < 60000
  ) {
    return;
  }

  const adder = await findAdder(member.guild, member.id);

  const authorizedBot = settings.allowedBots.includes(member.id);
  const authorizedAdder = isAuthorizedAdder(
    adder,
    member.guild,
    settings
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

  // Mantém somente os 100 registros mais recentes.
  const records = Object.entries(settings.events)
    .sort((a, b) => b[1].timestamp - a[1].timestamp)
    .slice(0, 100);

  settings.events = Object.fromEntries(records);

  await save(client);

  if (authorized) {
    await sendLog(
      member.guild,
      settings,
      "Bot autorizado adicionado",
      [
        `**Bot:** ${member.user.username}`,
        `**ID:** ${member.id}`,
        `**Responsável:** ${adder ? `<@${adder.id}>` : "Não identificado"}`,
        "**Status:** Autorizado"
      ].join("\n")
    );

    return;
  }

  await sendLog(
    member.guild,
    settings,
    "Alerta Anti-Bot",
    [
      "Um bot não autorizado entrou no servidor.",
      `**Bot:** ${member.user.username}`,
      `**ID:** ${member.id}`,
      `**Adicionado por:** ${adder ? `<@${adder.id}>` : "Não identificado"}`,
      "**Status:** Aguardando verificação da equipe."
    ].join("\n")
  );
}

async function configure(client, guildId, options = {}) {
  const settings = getSettings(client, guildId);

  if (typeof options.enabled === "boolean") {
    settings.enabled = options.enabled;
  }

  if ("logChannelId" in options) {
    settings.logChannelId = options.logChannelId || null;
  }

  if (typeof options.alerts === "boolean") {
    settings.alerts = options.alerts;
  }

  if (Array.isArray(options.allowedBots)) {
    settings.allowedBots = [
      ...new Set(options.allowedBots)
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

function registerAntiBot(client) {
  if (client.__antiBotRegistered) return;

  client.__antiBotRegistered = true;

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
