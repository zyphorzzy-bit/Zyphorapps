
const {
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags
} = require("discord.js");

const { saveData } = require("./config");

function getWelcomeSettings(client, guildId) {
  client.data.guilds ||= {};
  client.data.guilds[guildId] ||= {};

  const guildData = client.data.guilds[guildId];

  guildData.welcome ||= {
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

  const settings = guildData.welcome;

  settings.enabled ??= false;
  settings.channelId ??= null;
  settings.title ??= "Bem-vindo(a)!";
  settings.description ??= "Olá, {user}! Seja bem-vindo(a) ao servidor {server}.";
  settings.imageUrl ??= null;
  settings.mentionMember ??= true;
  settings.autoroleId ??= null;
  settings.goodbyeEnabled ??= false;
  settings.goodbyeChannelId ??= null;
  settings.goodbyeTitle ??= "Até logo!";
  settings.goodbyeDescription ??= "{user} saiu do servidor.";

  return settings;
}

async function persist(client) {
  try {
    if (typeof client.saveData === "function") {
      await client.saveData();
    } else {
      saveData(client.data);
    }

    return true;
  } catch (error) {
    console.error("[ZYPhor Welcome] Erro ao salvar:", error);
    return false;
  }
}

function replaceVariables(text, member) {
  return String(text || "")
    .replaceAll("{user}", member.user.username)
    .replaceAll("{mention}", `<@${member.id}>`)
    .replaceAll("{server}", member.guild.name)
    .replaceAll("{memberCount}", String(member.guild.memberCount))
    .replaceAll("{id}", member.id);
}

function addImage(container, imageUrl) {
  if (!imageUrl) return;

  try {
    const url = new URL(imageUrl);

    if (!["https:", "http:"].includes(url.protocol)) return;

    container.addMediaGalleryComponents(gallery => {
      gallery.addItems(item => item.setURL(url.toString()));
    });
  } catch {
    console.warn("[ZYPhor Welcome] URL de imagem inválida.");
  }
}

function makeWelcomeContainer(member, settings) {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# ${replaceVariables(settings.title, member)}\n` +
      replaceVariables(settings.description, member)
    )
  );

  addImage(container, settings.imageUrl);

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

  addImage(container, settings.imageUrl);

  return container;
}

async function applyAutorole(member, settings) {
  if (!settings.autoroleId) return false;

  const role = await member.guild.roles
    .fetch(settings.autoroleId)
    .catch(() => null);

  if (!role || role.id === member.guild.id || !role.editable) {
    return false;
  }

  try {
    await member.roles.add(
      role,
      "Cargo automático de entrada do ZYPhor Bot"
    );

    return true;
  } catch (error) {
    console.error("[ZYPhor Welcome] Não foi possível aplicar o cargo:", error);
    return false;
  }
}

async function getSendableChannel(guild, channelId) {
  if (!channelId) return null;

  const channel = await guild.channels
    .fetch(channelId)
    .catch(() => null);

  if (!channel || !channel.isTextBased()) return null;
  if (typeof channel.send !== "function") return null;

  return channel;
}

async function sendWelcome(member, client) {
  if (!member?.guild || !member.user) return false;

  const settings = getWelcomeSettings(client, member.guild.id);

  // O cargo automático funciona independentemente da mensagem de boas-vindas.
  await applyAutorole(member, settings);

  if (!settings.enabled || !settings.channelId) return false;

  const channel = await getSendableChannel(
    member.guild,
    settings.channelId
  );

  if (!channel) return false;

  try {
    await channel.send({
      components: [makeWelcomeContainer(member, settings)],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: settings.mentionMember
        ? {
            parse: [],
            users: [member.id]
          }
        : {
            parse: []
          }
    });

    return true;
  } catch (error) {
    console.error("[ZYPhor Welcome] Erro ao enviar boas-vindas:", error);
    return false;
  }
}

async function sendGoodbye(member, client) {
  if (!member?.guild || !member.user) return false;

  const settings = getWelcomeSettings(client, member.guild.id);

  if (!settings.goodbyeEnabled || !settings.goodbyeChannelId) {
    return false;
  }

  const channel = await getSendableChannel(
    member.guild,
    settings.goodbyeChannelId
  );

  if (!channel) return false;

  try {
    await channel.send({
      components: [makeGoodbyeContainer(member, settings)],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: {
        parse: []
      }
    });

    return true;
  } catch (error) {
    console.error("[ZYPhor Welcome] Erro ao enviar despedida:", error);
    return false;
  }
}

async function handleMemberJoin(member, client) {
  return sendWelcome(member, client);
}

async function handleMemberLeave(member, client) {
  return sendGoodbye(member, client);
}

async function updateWelcomeSettings(client, guildId, changes) {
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

  await persist(client);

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
