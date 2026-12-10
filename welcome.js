
const {
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags,
  PermissionsBitField
} = require("discord.js");

const { saveData } = require("./config");

function getWelcomeSettings(client, guildId) {
  const guildData = client.data.guilds[guildId];

  if (!guildData.welcome) {
    guildData.welcome = {
      enabled: false,
      channelId: null,
      title: "Bem-vindo(a)!",
      description: "Olá, {user}! Seja bem-vindo(a) ao servidor {server}.",
      imageUrl: null,
      mentionMember: true,
      autoroleId: null,
      goodbyeEnabled: false,
      goodbyeChannelId: null,
      goodbyeTitle: "Até logo!",
      goodbyeDescription: "{user} saiu do servidor."
    };
  }

  return guildData.welcome;
}

function save(client) {
  saveData(client.data);
}

function replaceVariables(text, member) {
  return String(text || "")
    .replaceAll("{user}", member.user.username)
    .replaceAll("{mention}", `<@${member.id}>`)
    .replaceAll("{server}", member.guild.name)
    .replaceAll("{memberCount}", String(member.guild.memberCount))
    .replaceAll("{id}", member.id);
}

function makeWelcomeContainer(member, settings) {
  const container = new ContainerBuilder();

  const title = replaceVariables(settings.title, member);
  const description = replaceVariables(settings.description, member);

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# ${title}\n${description}`
    )
  );

  if (settings.imageUrl) {
    container.addMediaGalleryComponents(gallery => {
      gallery.addItems(item =>
        item.setURL(settings.imageUrl)
      );
    });
  }

  return container;
}

function makeGoodbyeContainer(member, settings) {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# ${replaceVariables(settings.goodbyeTitle, member)}\n` +
      replaceVariables(settings.goodbyeDescription, member)
    )
  );

  if (settings.imageUrl) {
    container.addMediaGalleryComponents(gallery => {
      gallery.addItems(item =>
        item.setURL(settings.imageUrl)
      );
    });
  }

  return container;
}

async function sendWelcome(member, client) {
  const settings = getWelcomeSettings(client, member.guild.id);

  if (!settings.enabled || !settings.channelId) return false;

  const channel = await member.guild.channels
    .fetch(settings.channelId)
    .catch(() => null);

  if (!channel || !channel.isTextBased()) return false;

  if (settings.autoroleId) {
    const role = await member.guild.roles
      .fetch(settings.autoroleId)
      .catch(() => null);

    if (
      role &&
      role.id !== member.guild.id &&
      role.editable
    ) {
      await member.roles.add(role, "Cargo automático de entrada")
        .catch(() => null);
    }
  }

  const container = makeWelcomeContainer(member, settings);

  await channel.send({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: settings.mentionMember
      ? { users: [member.id] }
      : { parse: [] }
  });

  return true;
}

async function sendGoodbye(member, client) {
  const settings = getWelcomeSettings(client, member.guild.id);

  if (!settings.goodbyeEnabled || !settings.goodbyeChannelId) {
    return false;
  }

  const channel = await member.guild.channels
    .fetch(settings.goodbyeChannelId)
    .catch(() => null);

  if (!channel || !channel.isTextBased()) return false;

  const container = makeGoodbyeContainer(member, settings);

  await channel.send({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }
  });

  return true;
}

async function handleMemberJoin(member, client) {
  return sendWelcome(member, client);
}

async function handleMemberLeave(member, client) {
  return sendGoodbye(member, client);
}

function updateWelcomeSettings(client, guildId, changes) {
  const settings = getWelcomeSettings(client, guildId);

  const allowedKeys = [
    "enabled",
    "channelId",
    "title",
    "description",
    "imageUrl",
    "mentionMember",
    "autoroleId",
    "goodbyeEnabled",
    "goodbyeChannelId",
    "goodbyeTitle",
    "goodbyeDescription"
  ];

  for (const key of allowedKeys) {
    if (Object.hasOwn(changes, key)) {
      settings[key] = changes[key];
    }
  }

  save(client);

  return settings;
}

module.exports = {
  getWelcomeSettings,
  handleMemberJoin,
  handleMemberLeave,
  updateWelcomeSettings,
  sendWelcome,
  sendGoodbye
};
