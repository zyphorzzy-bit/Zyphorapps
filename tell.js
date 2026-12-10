
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelType,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder
} = require("discord.js");

const PREFIX = "zyphor_tell";

function getSettings(client, guildId) {
  client.data.guilds ??= {};
  client.data.guilds[guildId] ??= {};

  const guild = client.data.guilds[guildId];

  guild.tell ??= {
    enabled: false,
    channelId: null,
    logChannelId: null,
    messages: {},
    reports: {}
  };

  guild.tell.messages ??= {};
  guild.tell.reports ??= {};

  return guild.tell;
}

async function save(client) {
  if (typeof client.saveData === "function") {
    await client.saveData();
  }
}

function makePanel() {
  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        "## Mensagens\n" +
        "Envie uma mensagem para alguém do servidor.\n\n" +
        "Você poderá escolher entre enviar anonimamente ou mostrar sua identidade."
      )
    )
    .addSeparatorComponents(new SeparatorBuilder());

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`${PREFIX}:send`)
      .setLabel("Enviar mensagem")
      .setStyle(ButtonStyle.Secondary)
  );

  return {
    components: [container, row],
    flags: MessageFlags.IsComponentsV2
  };
}

function makeMessageCard(record) {
  const identity = record.anonymous
    ? "Remetente anônimo"
    : `Enviado por <@${record.senderId}>`;

  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        "## Você recebeu uma mensagem\n\n" +
        `**De:** ${identity}\n` +
        `**Mensagem:**\n${record.text}`
      )
    )
    .addSeparatorComponents(new SeparatorBuilder());

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`${PREFIX}:reply:${record.id}`)
      .setLabel("Responder")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`${PREFIX}:report:${record.id}`)
      .setLabel("Denunciar")
      .setStyle(ButtonStyle.Secondary)
  );

  return {
    components: [container, row],
    flags: MessageFlags.IsComponentsV2
  };
}

async function sendPrivate(interaction, message) {
  const payload = {
    content: message,
    flags: MessageFlags.Ephemeral
  };

  if (interaction.deferred || interaction.replied) {
    return interaction.followUp(payload);
  }

  return interaction.reply(payload);
}

function openSendModal(interaction) {
  const modal = new ModalBuilder()
    .setCustomId(`${PREFIX}:sendModal`)
    .setTitle("Enviar mensagem");

  const recipient = new TextInputBuilder()
    .setCustomId("recipient")
    .setLabel("ID do destinatário")
    .setPlaceholder("Digite o ID do membro")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(25);

  const text = new TextInputBuilder()
    .setCustomId("text")
    .setLabel("Sua mensagem")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(1500);

  const anonymous = new TextInputBuilder()
    .setCustomId("anonymous")
    .setLabel("Anônimo? Digite sim ou não")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(3);

  modal.addComponents(
    new ActionRowBuilder().addComponents(recipient),
    new ActionRowBuilder().addComponents(text),
    new ActionRowBuilder().addComponents(anonymous)
  );

  return interaction.showModal(modal);
}

function openReplyModal(interaction, messageId) {
  const modal = new ModalBuilder()
    .setCustomId(`${PREFIX}:replyModal:${messageId}`)
    .setTitle("Responder mensagem");

  const text = new TextInputBuilder()
    .setCustomId("text")
    .setLabel("Sua resposta")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(1500);

  modal.addComponents(
    new ActionRowBuilder().addComponents(text)
  );

  return interaction.showModal(modal);
}

async function deliverMessage(interaction, client) {
  const settings = getSettings(client, interaction.guild.id);

  if (!settings.enabled) {
    return sendPrivate(interaction, "O sistema de mensagens está desativado.");
  }

  const recipientId = interaction.fields.getTextInputValue("recipient").trim();
  const text = interaction.fields.getTextInputValue("text").trim();
  const anonymousValue = interaction.fields.getTextInputValue("anonymous")
    .trim()
    .toLowerCase();

  if (!/^\d{17,20}$/.test(recipientId)) {
    return sendPrivate(interaction, "ID de destinatário inválido.");
  }

  if (!text || text.length > 1500) {
    return sendPrivate(interaction, "A mensagem está vazia ou excede o limite.");
  }

  if (!["sim", "não", "nao"].includes(anonymousValue)) {
    return sendPrivate(interaction, "Informe sim ou não no campo de anonimato.");
  }

  if (recipientId === interaction.user.id) {
    return sendPrivate(interaction, "Você não pode enviar uma mensagem para si mesmo.");
  }

  const recipient = await interaction.guild.members.fetch(recipientId)
    .catch(() => null);

  if (!recipient) {
    return sendPrivate(interaction, "Não encontrei esse membro neste servidor.");
  }

  const anonymous = anonymousValue === "sim";

  const record = {
    id: `${Date.now()}_${interaction.user.id}`,
    guildId: interaction.guild.id,
    senderId: interaction.user.id,
    recipientId,
    anonymous,
    text,
    createdAt: Date.now(),
    replies: []
  };

  settings.messages[record.id] = record;
  await save(client);

  try {
    await recipient.send(makeMessageCard(record));
  } catch {
    delete settings.messages[record.id];
    await save(client);

    return sendPrivate(
      interaction,
      "Não consegui enviar a mensagem. O destinatário pode estar com DMs fechadas."
    );
  }

  return sendPrivate(interaction, "Mensagem enviada com sucesso.");
}

async function deliverReply(interaction, client, messageId) {
  const settings = getSettings(client, interaction.guild.id);
  const record = settings.messages[messageId];

  if (!record || record.recipientId !== interaction.user.id) {
    return sendPrivate(interaction, "Essa mensagem não está disponível para resposta.");
  }

  const text = interaction.fields.getTextInputValue("text").trim();

  if (!text || text.length > 1500) {
    return sendPrivate(interaction, "A resposta está vazia ou excede o limite.");
  }

  const sender = await interaction.guild.members.fetch(record.senderId)
    .catch(() => null);

  if (!sender) {
    return sendPrivate(interaction, "O remetente original não está mais no servidor.");
  }

  try {
    await sender.send({
      components: [
        new ContainerBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              "## Resposta recebida\n\n" +
              `**Sobre:** ${record.anonymous ? "Sua mensagem anônima" : `Sua mensagem para <@${record.recipientId}>`}\n\n` +
              `**Resposta:**\n${text}`
            )
          )
      ],
      flags: MessageFlags.IsComponentsV2
    });
  } catch {
    return sendPrivate(interaction, "Não consegui entregar a resposta por DM.");
  }

  record.replies.push({
    text,
    createdAt: Date.now()
  });

  await save(client);

  return sendPrivate(interaction, "Resposta enviada.");
}

async function reportMessage(interaction, client, messageId) {
  const settings = getSettings(client, interaction.guild.id);
  const record = settings.messages[messageId];

  if (!record || record.recipientId !== interaction.user.id) {
    return sendPrivate(interaction, "Mensagem não encontrada.");
  }

  const modal = new ModalBuilder()
    .setCustomId(`${PREFIX}:reportModal:${messageId}`)
    .setTitle("Denunciar mensagem");

  const reason = new TextInputBuilder()
    .setCustomId("reason")
    .setLabel("Motivo da denúncia")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(500);

  modal.addComponents(
    new ActionRowBuilder().addComponents(reason)
  );

  return interaction.showModal(modal);
}

async function submitReport(interaction, client, messageId) {
  const settings = getSettings(client, interaction.guild.id);
  const record = settings.messages[messageId];

  if (!record || record.recipientId !== interaction.user.id) {
    return sendPrivate(interaction, "Mensagem não encontrada.");
  }

  const reason = interaction.fields.getTextInputValue("reason").trim();

  if (!reason) {
    return sendPrivate(interaction, "Informe o motivo da denúncia.");
  }

  const report = {
    id: `${Date.now()}_${interaction.user.id}`,
    messageId,
    reporterId: interaction.user.id,
    reason,
    createdAt: Date.now()
  };

  settings.reports[report.id] = report;
  await save(client);

  const logChannel = settings.logChannelId
    ? interaction.guild.channels.cache.get(settings.logChannelId)
    : null;

  if (logChannel?.isTextBased()) {
    await logChannel.send({
      content:
        `**Nova denúncia de mensagem**\n` +
        `Mensagem: ${messageId}\n` +
        `Denunciante: <@${interaction.user.id}>\n` +
        `Motivo: ${reason}`,
      allowedMentions: { parse: [] }
    }).catch(() => {});
  }

  return sendPrivate(interaction, "Denúncia enviada para a equipe.");
}

async function handleInteraction(interaction, client) {
  if (!interaction.guild) return;

  if (interaction.isButton()) {
    const parts = interaction.customId.split(":");

    if (parts[0] !== PREFIX) return;

    if (parts[1] === "send") {
      return openSendModal(interaction);
    }

    if (parts[1] === "reply") {
      return openReplyModal(interaction, parts[2]);
    }

    if (parts[1] === "report") {
      return reportMessage(interaction, client, parts[2]);
    }
  }

  if (interaction.isModalSubmit()) {
    const parts = interaction.customId.split(":");

    if (parts[0] !== PREFIX) return;

    if (parts[1] === "sendModal") {
      return deliverMessage(interaction, client);
    }

    if (parts[1] === "replyModal") {
      return deliverReply(interaction, client, parts[2]);
    }

    if (parts[1] === "reportModal") {
      return submitReport(interaction, client, parts[2]);
    }
  }
}

async function configure(client, guildId, options = {}) {
  const settings = getSettings(client, guildId);

  if (typeof options.enabled === "boolean") {
    settings.enabled = options.enabled;
  }

  if ("channelId" in options) {
    settings.channelId = options.channelId;
  }

  if ("logChannelId" in options) {
    settings.logChannelId = options.logChannelId;
  }

  await save(client);
  return settings;
}

async function publishPanel(channel) {
  if (!channel || channel.type !== ChannelType.GuildText) {
    throw new Error("Escolha um canal de texto válido.");
  }

  return channel.send(makePanel());
}

function registerTell(client) {
  client.on("interactionCreate", async interaction => {
    try {
      await handleInteraction(interaction, client);
    } catch (error) {
      console.error("[TELL] Erro na interação:", error);

      if (interaction.isRepliable()) {
        await sendPrivate(
          interaction,
          "Ocorreu um erro ao processar essa mensagem."
        ).catch(() => {});
      }
    }
  });
}

module.exports = {
  registerTell,
  configure,
  getSettings,
  makePanel,
  publishPanel,
  handleInteraction
};
