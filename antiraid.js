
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
    lockdownChannelIds: [],
    lastAlertAt: 0
  };

  const settings = guild.antiRaid;

  settings.events ??= [];
  settings.lockdownChannelIds ??= [];
  settings.lastAlertAt ??= 0;

  settings.limit = Math.max(
    3,
    Math.min(50, Number(settings.limit) || DEFAULT_LIMIT)
  );

  settings.windowMs = Math.max(
    5000,
    Math.min(120000, Number(settings.windowMs) || DEFAULT_WINDOW)
  );

  if (!["alert", "lockdown"].includes(settings.action)) {
    settings.action = "alert";
  }

  return settings;
}

async function save(client) {
  if (typeof client.saveData === "function") {
    await client.saveData();
  }
}

async function sendLog(guild, settings, message) {
  if (!settings.logChannelId) return;

  let channel =
    guild.channels.cache.get(settings.logChannelId);

  if (!channel) {
    channel = await guild.channels
      .fetch(settings.logChannelId)
      .catch(() => null);
  }

  if (!channel?.isTextBased() || !channel.send) return;

  await channel.send({
    content: message,
    allowedMentions: { parse: [] }
  }).catch(error => {
    console.error("[ANTIRAID] Erro ao enviar alerta:", error);
  });
}

function getPreviousSendPermission(channel, everyoneId) {
  const overwrite =
    channel.permissionOverwrites.cache.get(everyoneId);

  if (!overwrite) return null;

  if (overwrite.deny.has(PermissionFlagsBits.SendMessages)) {
    return false;
  }

  if (overwrite.allow.has(PermissionFlagsBits.SendMessages)) {
    return true;
  }

  return null;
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
    const previousSendMessages =
      getPreviousSendPermission(
        channel,
        guild.roles.everyone.id
      );

    try {
      await channel.permissionOverwrites.edit(
        guild.roles.everyone.id,
        {
          SendMessages: false
        },
        {
          reason: "ZYPhor Anti-Raid: proteção temporária"
        }
      );

      settings.lockdownChannelIds.push({
        channelId: channel.id,
        previousSendMessages
      });
    } catch (error) {
      console.error(
        "[ANTIRAID] Não foi possível proteger:",
        channel.id,
        error
      );
    }
  }
}

async function disableLockdown(guild, settings) {
  for (const saved of settings.lockdownChannelIds) {
    let channel =
      guild.channels.cache.get(saved.channelId);

    if (!channel) {
      channel = await guild.channels
        .fetch(saved.channelId)
        .catch(() => null);
    }

    if (!channel?.permissionOverwrites) continue;

    try {
      await channel.permissionOverwrites.edit(
        guild.roles.everyone.id,
        {
          SendMessages:
            saved.previousSendMessages === true
              ? true
              : saved.previousSendMessages === false
                ? false
                : null
        },
        {
          reason: "ZYPhor Anti-Raid: restauração das permissões"
        }
      );
    } catch (error) {
      console.error(
        "[ANTIRAID] Erro ao restaurar:",
        saved.channelId,
        error
      );
    }
  }

  settings.lockdown = false;
  settings.lockdownChannelIds = [];
}

async function handleMemberJoin(member, client) {
  if (!member?.guild || member.user?.bot) return;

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

  if (settings.action === "lockdown") {
    if (settings.lockdown) return;

    await enableLockdown(member.guild, settings);
    await save(client);

    await sendLog(
      member.guild,
      settings,
      [
        "**ZYPhor | ALERTA ANTI-RAID**",
        `Foram detectadas ${settings.events.length} entradas em ${Math.round(settings.windowMs / 1000)} segundos.`,
        "A proteção temporária dos canais foi ativada."
      ].join("\n")
    );

    return;
  }

  const cooldown = Math.max(
    settings.windowMs,
    10000
  );

  if (now - settings.lastAlertAt < cooldown) return;

  settings.lastAlertAt = now;

  await save(client);

  await sendLog(
    member.guild,
    settings,
    [
      "**ZYPhor | ALERTA ANTI-RAID**",
      `Foram detectadas ${settings.events.length} entradas em ${Math.round(settings.windowMs / 1000)} segundos.`,
      "A administração deve verificar a atividade do servidor."
    ].join("\n")
  );
}

async function configure(client, guildId, options = {}) {
  const settings = getSettings(client, guildId);

  if (typeof options.enabled === "boolean") {
    settings.enabled = options.enabled;
  }

  if (Number.isInteger(options.limit)) {
    settings.limit = Math.max(
      3,
      Math.min(50, options.limit)
    );
  }

  if (Number.isInteger(options.windowMs)) {
    settings.windowMs = Math.max(
      5000,
      Math.min(120000, options.windowMs)
    );
  }

  if ("logChannelId" in options) {
    settings.logChannelId = options.logChannelId || null;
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
  settings.lastAlertAt = 0;

  await save(client);

  await sendLog(
    guild,
    settings,
    "**ZYPhor | ANTI-RAID**\nA proteção temporária foi desativada pela administração. As permissões anteriores foram restauradas quando possível."
  );

  return settings;
}

function registerAntiRaid(client) {
  if (client.__antiRaidRegistered) return;

  client.__antiRaidRegistered = true;

  client.on("guildMemberAdd", async member => {
    try {
      await handleMemberJoin(member, client);
    } catch (error) {
      console.error(
        "[ANTIRAID] Erro ao verificar entrada:",
        error
      );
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
