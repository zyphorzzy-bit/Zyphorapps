
const {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MessageFlags
} = require("discord.js");

function getSettings(client, guildId) {
  client.data.guilds ??= {};
  client.data.guilds[guildId] ??= {};

  const guild = client.data.guilds[guildId];

  guild.booster ??= {
    enabled: false,
    channelId: null,
    message: "Obrigado por impulsionar nosso servidor, {user}! Seu apoio ajuda a comunidade a crescer.",
    boosters: {}
  };

  guild.booster.boosters ??= {};

  return guild.booster;
}

async function save(client) {
  if (typeof client.saveData === "function") {
    await client.saveData();
  }
}

function formatMessage(message, member) {
  return String(message || "")
    .replaceAll("{user}", `<@${member.id}>`)
    .replaceAll("{username}", member.user.username)
    .replaceAll("{server}", member.guild.name);
}

async function announceBoost(member, client) {
  const settings = getSettings(client, member.guild.id);

  if (!settings.enabled || !settings.channelId) return;

  const channel = member.guild.channels.cache.get(settings.channelId);

  if (!channel || !channel.isTextBased()) return;

  const text = formatMessage(settings.message, member);

  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        "## Novo impulsionador!\n\n" +
        text
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `**Impulsionadores registrados:** ${Object.keys(settings.boosters).length}`
      )
    );

  await channel.send({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: {
      users: [member.id],
      parse: []
    }
  });
}

async function handleBoostStart(member, client) {
  const settings = getSettings(client, member.guild.id);

  settings.boosters[member.id] = {
    userId: member.id,
    startedAt: Date.now(),
    active: true
  };

  await save(client);
  await announceBoost(member, client);
}

async function handleBoostEnd(member, client) {
  const settings = getSettings(client, member.guild.id);
  const record = settings.boosters[member.id];

  if (!record) return;

  record.active = false;
  record.endedAt = Date.now();

  await save(client);
}

async function configure(client, guildId, options = {}) {
  const settings = getSettings(client, guildId);

  if (typeof options.enabled === "boolean") {
    settings.enabled = options.enabled;
  }

  if ("channelId" in options) {
    settings.channelId = options.channelId;
  }

  if (typeof options.message === "string") {
    settings.message = options.message.slice(0, 1800);
  }

  await save(client);
  return settings;
}

function getBoosters(client, guildId) {
  const settings = getSettings(client, guildId);

  return Object.values(settings.boosters)
    .sort((a, b) => {
      return (b.startedAt || 0) - (a.startedAt || 0);
    });
}

function registerBooster(client) {
  client.on("guildMemberUpdate", async (oldMember, newMember) => {
    try {
      const started = !oldMember.premiumSince && newMember.premiumSince;
      const ended = oldMember.premiumSince && !newMember.premiumSince;

      if (started) {
        await handleBoostStart(newMember, client);
      }

      if (ended) {
        await handleBoostEnd(newMember, client);
      }
    } catch (error) {
      console.error("[BOOSTER] Erro ao atualizar impulsionamento:", error);
    }
  });
}

module.exports = {
  registerBooster,
  configure,
  getSettings,
  getBoosters,
  handleBoostStart,
  handleBoostEnd
};
