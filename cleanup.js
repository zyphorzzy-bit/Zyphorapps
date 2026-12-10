
const {
  PermissionsBitField,
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags
} = require("discord.js");

const { saveData } = require("./config");

const MAX_MESSAGES = 500;
const COOLDOWN = 24 * 60 * 60 * 1000;

function getCleanupData(client, guildId) {
  const guildData = client.data.guilds[guildId];

  if (!guildData.cleanup) {
    guildData.cleanup = {
      enabled: false,
      lastCleanup: {},
      history: []
    };
  }

  const data = guildData.cleanup;

  if (!data.lastCleanup) data.lastCleanup = {};
  if (!Array.isArray(data.history)) data.history = [];

  return data;
}

function save(client) {
  saveData(client.data);
}

function makeReport(deleted, notDeleted, channel, user) {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# Relatório de limpeza\n` +
      `**Canal:** ${channel}\n` +
      `**Responsável:** ${user}\n\n` +
      `**Mensagens excluídas:** ${deleted}\n` +
      `**Mensagens preservadas/não excluídas:** ${notDeleted}\n` +
      `**Total analisado:** ${deleted + notDeleted}`
    )
  );

  return container;
}

async function fetchMessages(channel, amount) {
  const messages = [];
  let lastId;

  while (messages.length < amount) {
    const batch = await channel.messages.fetch({
      limit: Math.min(100, amount - messages.length),
      ...(lastId ? { before: lastId } : {})
    });

    if (!batch.size) break;

    messages.push(...batch.values());
    lastId = batch.last().id;

    if (batch.size < 100) break;
  }

  return messages;
}

async function cleanupMessages({
  channel,
  amount,
  requester,
  client
}) {
  if (!channel || !channel.isTextBased() || !channel.messages) {
    throw new Error("Canal inválido para limpeza.");
  }

  if (!requester.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
    throw new Error("Você não tem permissão para gerenciar mensagens.");
  }

  const guild = channel.guild;
  const cleanupData = getCleanupData(client, guild.id);

  if (!cleanupData.enabled) {
    throw new Error("O sistema de limpeza está desativado.");
  }

  const quantity = Math.floor(Number(amount));

  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_MESSAGES) {
    throw new Error(`Informe uma quantidade entre 1 e ${MAX_MESSAGES}.`);
  }

  const lastCleanup = cleanupData.lastCleanup[requester.id] || 0;
  const remaining = COOLDOWN - (Date.now() - lastCleanup);

  if (remaining > 0) {
    const hours = Math.ceil(remaining / (60 * 60 * 1000));
    throw new Error(`Você poderá fazer outra limpeza em aproximadamente ${hours} hora(s).`);
  }

  const botMember = guild.members.me;

  if (!botMember?.permissionsIn(channel).has(PermissionsBitField.Flags.ManageMessages)) {
    throw new Error("O bot não possui a permissão Gerenciar mensagens neste canal.");
  }

  const messages = await fetchMessages(channel, quantity);

  const eligible = messages.filter(message => {
    if (message.pinned) return false;

    const age = Date.now() - message.createdTimestamp;

    return age <= 14 * 24 * 60 * 60 * 1000;
  });

  const preserved = messages.length - eligible.length;

  let deleted = 0;

  if (eligible.length) {
    const result = await channel.bulkDelete(
      eligible.map(message => message.id),
      true
    );

    deleted = result.size;
  }

  const notDeleted = messages.length - deleted;

  cleanupData.lastCleanup[requester.id] = Date.now();

  cleanupData.history.push({
    userId: requester.id,
    channelId: channel.id,
    requested: quantity,
    analyzed: messages.length,
    deleted,
    notDeleted,
    date: Date.now()
  });

  cleanupData.history = cleanupData.history.slice(-200);

  save(client);

  return {
    deleted,
    notDeleted,
    analyzed: messages.length,
    preserved
  };
}

async function handleCleanupCommand(message, client, args) {
  if (!message.guild) return false;

  if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
    await message.reply("Você não tem permissão para gerenciar mensagens.");
    return true;
  }

  const amount = Number(args[0]);

  if (!Number.isInteger(amount) || amount < 1 || amount > MAX_MESSAGES) {
    await message.reply(`Use: \`z.limpar 1-${MAX_MESSAGES}\``);
    return true;
  }

  try {
    const result = await cleanupMessages({
      channel: message.channel,
      amount,
      requester: message.member,
      client
    });

    const report = makeReport(
      result.deleted,
      result.notDeleted,
      `<#${message.channel.id}>`,
      `<@${message.author.id}>`
    );

    await message.reply({
      components: [report],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    });

  } catch (error) {
    await message.reply({
      content: `Não foi possível concluir a limpeza: ${error.message}`,
      allowedMentions: { parse: [] }
    });
  }

  return true;
}

function setCleanupEnabled(client, guildId, enabled) {
  const data = getCleanupData(client, guildId);

  data.enabled = Boolean(enabled);

  save(client);

  return data;
}

module.exports = {
  getCleanupData,
  cleanupMessages,
  handleCleanupCommand,
  setCleanupEnabled,
  MAX_MESSAGES,
  COOLDOWN
};
