
const {
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags,
  ChannelType,
  PermissionFlagsBits
} = require("discord.js");

const { saveData } = require("./config");

const LOG_CATEGORIES = {
  messages: "logs・mensagens",
  images: "logs・imagens",
  security: "logs・segurança",
  moderation: "logs・moderação",
  members: "logs・membros",
  tickets: "logs・tickets",
  verification: "logs・verificação",
  partnerships: "logs・parcerias",
  calls: "logs・calls",
  config: "logs・config",
  instagram: "logs・ig",
  cleanup: "logs・limpeza",
  roles: "logs・cargos",
  giveaways: "logs・sorteios",
  announcements: "logs・anúncios",
  ai: "logs・IA"
};

const CATEGORY_NAME = "ZYPhor Logs";

function getLogSettings(client, guildId) {
  client.data.guilds ||= {};
  client.data.guilds[guildId] ||= {};

  const guild = client.data.guilds[guildId];

  guild.logs ||= {
    enabled: true,
    channels: {},
    categoryId: null
  };

  guild.logs.channels ||= {};

  return guild.logs;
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
    console.error("[ZYPhor Logs] Erro ao salvar:", error);
    return false;
  }
}

function createLogContainer(title, description, details = "") {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `## ${title}\n${description}` +
      (details ? `\n\n${details}` : "")
    )
  );

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: {
      parse: []
    }
  };
}

async function sendLog(
  client,
  guild,
  category,
  title,
  description,
  details = ""
) {
  if (!guild?.id) return false;

  const settings = getLogSettings(client, guild.id);

  if (!settings.enabled) return false;

  const channelId = settings.channels[category];

  if (!channelId) return false;

  const channel = await guild.channels
    .fetch(channelId)
    .catch(() => null);

  if (
    !channel ||
    !channel.isTextBased() ||
    typeof channel.send !== "function"
  ) {
    return false;
  }

  try {
    await channel.send(
      createLogContainer(title, description, details)
    );

    return true;
  } catch (error) {
    console.error(
      `[ZYPhor Logs] Falha ao enviar log ${category}:`,
      error
    );

    return false;
  }
}

async function setLogChannel(client, guild, category, channel) {
  if (!LOG_CATEGORIES[category]) {
    throw new Error("Categoria de log inválida.");
  }

  if (
    !channel ||
    channel.guildId !== guild.id ||
    !channel.isTextBased() ||
    typeof channel.send !== "function"
  ) {
    throw new Error("Canal inválido para essa configuração.");
  }

  const settings = getLogSettings(client, guild.id);

  settings.channels[category] = channel.id;

  await persist(client);

  return true;
}

async function disableLogChannel(client, guild, category) {
  if (!LOG_CATEGORIES[category]) {
    throw new Error("Categoria de log inválida.");
  }

  const settings = getLogSettings(client, guild.id);

  delete settings.channels[category];

  await persist(client);

  return true;
}

async function setLogsEnabled(client, guild, enabled) {
  const settings = getLogSettings(client, guild.id);

  settings.enabled = Boolean(enabled);

  await persist(client);

  return settings.enabled;
}

async function createLogStructure(guild) {
  const me = guild.members.me;

  if (!me?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    throw new Error(
      "O bot precisa da permissão Gerenciar Canais."
    );
  }

  let category = guild.channels.cache.find(
    channel =>
      channel.type === ChannelType.GuildCategory &&
      channel.name === CATEGORY_NAME
  );

  if (!category) {
    category = await guild.channels.create({
      name: CATEGORY_NAME,
      type: ChannelType.GuildCategory,
      reason: "Estrutura de logs do ZYPhor Bot"
    });
  }

  const created = {};

  for (const [key, channelName] of Object.entries(LOG_CATEGORIES)) {
    let channel = guild.channels.cache.find(
      item =>
        item.parentId === category.id &&
        item.name === channelName
    );

    if (!channel) {
      channel = await guild.channels.create({
        name: channelName,
        type: ChannelType.GuildText,
        parent: category.id,
        reason: "Estrutura de logs do ZYPhor Bot"
      });
    }

    created[key] = channel.id;
  }

  return {
    categoryId: category.id,
    channels: created
  };
}

async function setupLogStructure(client, guild) {
  const structure = await createLogStructure(guild);
  const settings = getLogSettings(client, guild.id);

  settings.categoryId = structure.categoryId;
  settings.channels = {
    ...settings.channels,
    ...structure.channels
  };

  await persist(client);

  return structure;
}

async function logMessageDelete(client, message) {
  if (!message?.guild || message.author?.bot) return;

  const attachments = [
    ...message.attachments.values()
  ];

  const hasImages = attachments.some(file =>
    file.contentType?.startsWith("image/")
  );

  const category = hasImages ? "images" : "messages";

  const details = [
    `**Autor:** ${message.author?.tag || "Desconhecido"} (${message.author?.id || "?"})`,
    `**Canal:** <#${message.channelId}>`,
    `**Mensagem:** ${(message.content || "Sem texto disponível").slice(0, 1200)}`,
    attachments.length
      ? `**Anexos:** ${attachments.map(file => file.name || "Arquivo").join(", ")}`
      : null
  ]
    .filter(Boolean)
    .join("\n");

  await sendLog(
    client,
    message.guild,
    category,
    hasImages ? "Imagem ou anexo removido" : "Mensagem removida",
    "Uma mensagem foi apagada.",
    details
  );
}

async function logMessageUpdate(client, oldMessage, newMessage) {
  if (!newMessage?.guild || newMessage.author?.bot) return;

  if (
    oldMessage.partial ||
    newMessage.partial ||
    oldMessage.content === newMessage.content
  ) {
    return;
  }

  await sendLog(
    client,
    newMessage.guild,
    "messages",
    "Mensagem editada",
    "Uma mensagem foi modificada.",
    `**Autor:** ${newMessage.author?.tag || "Desconhecido"}\n` +
    `**Canal:** <#${newMessage.channelId}>\n` +
    `**Antes:** ${(oldMessage.content || "Indisponível").slice(0, 900)}\n` +
    `**Depois:** ${(newMessage.content || "Indisponível").slice(0, 900)}`
  );
}

async function logMemberJoin(client, member) {
  await sendLog(
    client,
    member.guild,
    "members",
    "Membro entrou",
    `${member.user.tag} entrou no servidor.`,
    `**ID:** ${member.id}\n` +
    `**Conta criada:** <t:${Math.floor(member.user.createdTimestamp / 1000)}:F>`
  );
}

async function logMemberLeave(client, member) {
  await sendLog(
    client,
    member.guild,
    "members",
    "Membro saiu",
    `${member.user.tag} saiu do servidor.`,
    `**ID:** ${member.id}`
  );
}

async function logMemberBan(client, ban) {
  await sendLog(
    client,
    ban.guild,
    "moderation",
    "Membro banido",
    `${ban.user.tag} foi banido.`,
    `**ID:** ${ban.user.id}\n` +
    `**Motivo:** ${ban.reason || "Não informado"}`
  );
}

async function logMemberUnban(client, ban) {
  await sendLog(
    client,
    ban.guild,
    "moderation",
    "Banimento removido",
    `${ban.user.tag} foi desbanido.`,
    `**ID:** ${ban.user.id}`
  );
}

async function logVoiceUpdate(client, oldState, newState) {
  const guild = newState.guild || oldState.guild;

  if (!guild) return;

  const member = newState.member || oldState.member;

  if (!member || member.user.bot) return;

  let action;

  if (!oldState.channelId && newState.channelId) {
    action = "Entrou em uma call";
  } else if (oldState.channelId && !newState.channelId) {
    action = "Saiu de uma call";
  } else if (oldState.channelId !== newState.channelId) {
    action = "Mudou de call";
  } else {
    return;
  }

  await sendLog(
    client,
    guild,
    "calls",
    action,
    `${member.user.tag}`,
    `**Antes:** ${oldState.channelId ? `<#${oldState.channelId}>` : "Nenhuma"}\n` +
    `**Depois:** ${newState.channelId ? `<#${newState.channelId}>` : "Nenhuma"}`
  );
}

async function logRoleUpdate(client, oldMember, newMember) {
  const oldRoles = new Set(oldMember.roles.cache.keys());
  const newRoles = new Set(newMember.roles.cache.keys());

  const added = [...newRoles].filter(id => !oldRoles.has(id));
  const removed = [...oldRoles].filter(id => !newRoles.has(id));

  if (!added.length && !removed.length) return;

  const details = [
    added.length
      ? `**Adicionados:** ${added.map(id => `<@&${id}>`).join(", ")}`
      : null,
    removed.length
      ? `**Removidos:** ${removed.map(id => `<@&${id}>`).join(", ")}`
      : null
  ]
    .filter(Boolean)
    .join("\n");

  await sendLog(
    client,
    newMember.guild,
    "roles",
    "Cargos atualizados",
    `Cargos de ${newMember.user.tag} foram alterados.`,
    details
  );
}

async function logChannelDelete(client, channel) {
  if (!channel.guild) return;

  await sendLog(
    client,
    channel.guild,
    "config",
    "Canal removido",
    `O canal **${channel.name}** foi removido.`,
    `**ID:** ${channel.id}`
  );
}

async function logGuildMemberUpdate(client, oldMember, newMember) {
  if (oldMember.nickname !== newMember.nickname) {
    await sendLog(
      client,
      newMember.guild,
      "members",
      "Apelido alterado",
      `Apelido de ${newMember.user.tag} foi alterado.`,
      `**Antes:** ${oldMember.nickname || "Sem apelido"}\n` +
      `**Depois:** ${newMember.nickname || "Sem apelido"}`
    );
  }

  await logRoleUpdate(client, oldMember, newMember);
}

module.exports = {
  LOG_CATEGORIES,
  CATEGORY_NAME,
  getLogSettings,
  sendLog,
  setLogChannel,
  disableLogChannel,
  setLogsEnabled,
  createLogStructure,
  setupLogStructure,
  logMessageDelete,
  logMessageUpdate,
  logMemberJoin,
  logMemberLeave,
  logMemberBan,
  logMemberUnban,
  logVoiceUpdate,
  logRoleUpdate,
  logChannelDelete,
  logGuildMemberUpdate
};
