
const {
  PermissionFlagsBits
} = require("discord.js");

const DEFAULT_WINDOW = 15000;
const DEFAULT_LIMIT = 8;

function getSettings(client, guildId) {
  client.data.guilds ??= {};
  client.data.guilds[guildId] ??= {};

  const guild = client.data.guilds[guildId];

  guild.antiRaid ??= {
    enabled: false,
    limit: DEFAULT_LIMIT,
    windowMs: DEFAULT_WINDOW,
    logChannelId: null,
    action: "alert",
    events: [],
    lockdown: false,
    lockdownChannelIds: []
  };

  const settings = guild.antiRaid;

  settings.events ??= [];
  settings.lockdownChannelIds ??= [];

  settings.limit = Math.max(3, Math.min(50, Number(settings.limit) || DEFAULT_LIMIT));
  settings.windowMs = Math.max(5000, Math.min(120000, Number(settings.windowMs) || DEFAULT_WINDOW));

  return settings;
}

async function save(client) {
  if (typeof client.saveData === "function") {
    await client.saveData();
  }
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

async function enableLockdown(guild, settings) {
  if (settings.lockdown) return;

  settings.lockdown = true;
  settings.lockdownChannelIds = [];

  const channels = guild.channels.cache.filter(channel =>
    channel.isTextBased() &&
    channel.permissionOverwrites?.cache
  );

  for (const channel of channels.values()) {
    const everyoneOverwrite = channel.permissionOverwrites.cache.get(
      guild.roles.everyone.id
    );

    const previous = everyoneOverwrite?.allow?.has(
      PermissionFlagsBits.SendMessages
    );

    try {
      await channel.permissionOverwrites.edit(
        guild.roles.everyone.id,
        { SendMessages: false }
      );

      settings.lockdownChannelIds.push({
        channelId: channel.id,
        previousSendMessages: previous ?? null
      });
    } catch (error) {
      console.error("[ANTIRAID] Não foi possível proteger canal:", channel.id, error);
    }
  }
}

async function disableLockdown(guild, settings) {
  for (const saved of settings.lockdownChannelIds) {
    const channel = guild.channels.cache.get(saved.channelId);

    if (!channel) continue;

    try {
      await channel.permissionOverwrites.edit(
        guild.roles.everyone.id,
        {
          SendMessages: saved.previousSendMessages === true
            ? true
            : saved.previousSendMessages === false
              ? false
              : null
        }
      );
    } catch (error) {
      console.error("[ANTIRAID] Erro ao restaurar canal:", saved.channelId, error);
    }
  }

  settings.lockdown = false;
  settings.lockdownChannelIds = [];
}

async function handleMemberJoin(member, client) {
  const settings = getSettings(client, member.guild.id);

  if (!settings.enabled) return;

  const now = Date.now();

  settings.events = settings.events.filter(
    timestamp => now - timestamp <= settings.windowMs
  );

  settings.events.push(now);

  if (settings.events.length < settings.limit) {
    await save(client);
    return;
  }

  if (settings.lockdown) return;

  await enableLockdown(member.guild, settings);
  await save(client);

  await sendLog(
    member.guild,
    settings,
    `**Alerta Anti-Raid**\nForam detectadas ${settings.events.length} entradas em ${Math.round(settings.windowMs / 1000)} segundos.\nA proteção temporária foi ativada.`
  );
}

async function configure(client, guildId, options = {}) {
  const settings = getSettings(client, guildId);

  if (typeof options.enabled === "boolean") {
    settings.enabled = options.enabled;
  }

  if (Number.isInteger(options.limit)) {
    settings.limit = Math.max(3, Math.min(50, options.limit));
  }

  if (Number.isInteger(options.windowMs)) {
    settings.windowMs = Math.max(5000, Math.min(120000, options.windowMs));
  }

  if ("logChannelId" in options) {
    settings.logChannelId = options.logChannelId;
  }

  if (options.action === "alert" || options.action === "lockdown") {
    settings.action = options.action;
  }

  await save(client);
  return settings;
}

async function releaseLockdown(client, guild) {
  const settings = getSettings(client, guild.id);

  await disableLockdown(guild, settings);
  settings.events = [];

  await save(client);

  await sendLog(
    guild,
    settings,
    "**Anti-Raid:** proteção temporária desativada pela administração."
  );
}

function registerAntiRaid(client) {
  client.on("guildMemberAdd", async member => {
    try {
      await handleMemberJoin(member, client);
    } catch (error) {
      console.error("[ANTIRAID] Erro ao verificar entrada:", error);
    }
  });
}

module.exports = {
  registerAntiRaid,
  configure,
  getSettings,
  handleMemberJoin,
  releaseLockdown
};
