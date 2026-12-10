
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelType,
  PermissionsBitField,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  AttachmentBuilder
} = require("discord.js");

const { saveData } = require("./config");

const CUSTOM_IDS = {
  OPEN: "zyphor_ticket_open",
  SUBJECT: "zyphor_ticket_subject",
  CLAIM: "zyphor_ticket_claim",
  CLOSE: "zyphor_ticket_close"
};

function getTicketSettings(client, guildId) {
  const guildData = client.data.guilds[guildId];

  if (!guildData.tickets) {
    guildData.tickets = {
      enabled: false,
      categoryId: null,
      logChannelId: null,
      supportRoleIds: [],
      panelChannelId: null,
      title: "Central de Atendimento",
      description: "Clique no botão abaixo para abrir um atendimento."
    };
  }

  const settings = guildData.tickets;

  if (!Array.isArray(settings.supportRoleIds)) {
    settings.supportRoleIds = [];
  }

  return settings;
}

function save(client) {
  saveData(client.data);
}

function isSupport(member, settings) {
  if (member.permissions.has(PermissionsBitField.Flags.Administrator)) {
    return true;
  }

  return settings.supportRoleIds.some(roleId =>
    member.roles.cache.has(roleId)
  );
}

function makeTicketPanel(settings) {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# ${settings.title}\n${settings.description}`
    )
  );

  container.addSeparatorComponents(
    new SeparatorBuilder()
  );

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      "Precisa de ajuda? Abra um ticket para conversar com a equipe."
    )
  );

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(CUSTOM_IDS.OPEN)
      .setLabel("Abrir atendimento")
      .setStyle(ButtonStyle.Secondary)
  );

  return { container, row };
}

async function publishTicketPanel(channel, settings) {
  if (!channel || !channel.isTextBased()) {
    throw new Error("Canal de tickets inválido.");
  }

  const { container, row } = makeTicketPanel(settings);

  return channel.send({
    components: [container, row],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }
  });
}

function createTicketModal() {
  const modal = new ModalBuilder()
    .setCustomId(CUSTOM_IDS.SUBJECT)
    .setTitle("Abrir atendimento");

  const subject = new TextInputBuilder()
    .setCustomId("ticket_subject")
    .setLabel("Qual é o assunto do atendimento?")
    .setPlaceholder("Explique brevemente o que você precisa.")
    .setStyle(TextInputStyle.Paragraph)
    .setMinLength(3)
    .setMaxLength(500)
    .setRequired(true);

  modal.addComponents(
    new ActionRowBuilder().addComponents(subject)
  );

  return modal;
}

function makeTicketContainer(owner, subject) {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# Atendimento\n` +
      `**Membro:** <@${owner.id}>\n` +
      `**Assunto:** ${subject}\n` +
      `**Status:** Aguardando atendimento`
    )
  );

  container.addSeparatorComponents(
    new SeparatorBuilder()
  );

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      "A equipe será avisada sobre este atendimento. Aguarde uma resposta."
    )
  );

  return container;
}

function makeTicketButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(CUSTOM_IDS.CLAIM)
      .setLabel("Atender")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(CUSTOM_IDS.CLOSE)
      .setLabel("Fechar")
      .setStyle(ButtonStyle.Secondary)
  );
}

async function findOpenTicket(guild, userId) {
  const channels = await guild.channels.fetch();

  return channels.find(channel =>
    channel &&
    channel.type === ChannelType.GuildText &&
    channel.topic === `zyphor-ticket:${userId}`
  );
}

async function createTicket(interaction, client, subject) {
  const guild = interaction.guild;
  const settings = getTicketSettings(client, guild.id);

  if (!settings.enabled) {
    return interaction.reply({
      content: "O sistema de tickets está desativado neste servidor.",
      flags: MessageFlags.Ephemeral
    });
  }

  const existing = await findOpenTicket(guild, interaction.user.id);

  if (existing) {
    return interaction.reply({
      content: `Você já possui um atendimento aberto: ${existing}`,
      flags: MessageFlags.Ephemeral
    });
  }

  const permissionOverwrites = [
    {
      id: guild.id,
      deny: [PermissionsBitField.Flags.ViewChannel]
    },
    {
      id: interaction.user.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
        PermissionsBitField.Flags.AttachFiles
      ]
    },
    {
      id: client.user.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
        PermissionsBitField.Flags.ManageChannels
      ]
    }
  ];

  for (const roleId of settings.supportRoleIds) {
    permissionOverwrites.push({
      id: roleId,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory
      ]
    });
  }

  const channelOptions = {
    name: `ticket-${interaction.user.username}`
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "")
      .slice(0, 90),
    type: ChannelType.GuildText,
    topic: `zyphor-ticket:${interaction.user.id}`,
    permissionOverwrites
  };

  if (settings.categoryId) {
    const category = guild.channels.cache.get(settings.categoryId);

    if (category?.type === ChannelType.GuildCategory) {
      channelOptions.parent = category.id;
    }
  }

  const channel = await guild.channels.create(channelOptions);

  const container = makeTicketContainer(interaction.user, subject);

  await channel.send({
    components: [container, makeTicketButtons()],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: {
      users: [interaction.user.id],
      roles: settings.supportRoleIds
    }
  });

  await interaction.reply({
    content: `Seu atendimento foi criado: ${channel}`,
    flags: MessageFlags.Ephemeral
  });

  return channel;
}

async function createTranscript(channel) {
  const messages = [];
  let lastId;

  while (messages.length < 1000) {
    const batch = await channel.messages.fetch({
      limit: 100,
      ...(lastId ? { before: lastId } : {})
    });

    if (!batch.size) break;

    messages.push(...batch.values());
    lastId = batch.last().id;

    if (batch.size < 100) break;
  }

  messages.sort((a, b) => a.createdTimestamp - b.createdTimestamp);

  const lines = messages.map(message => {
    const date = new Date(message.createdTimestamp).toLocaleString("pt-BR");
    const attachments = [...message.attachments.values()]
      .map(file => file.url)
      .join(", ");

    return [
      `[${date}] ${message.author.tag}:`,
      message.content || "[Mensagem sem texto]",
      attachments ? `Anexos: ${attachments}` : ""
    ].filter(Boolean).join("\n");
  });

  return Buffer.from(lines.join("\n\n"), "utf8");
}

async function logTicket(channel, settings, client, closedBy) {
  if (!settings.logChannelId) return;

  const logChannel = await client.channels
    .fetch(settings.logChannelId)
    .catch(() => null);

  if (!logChannel || !logChannel.isTextBased()) return;

  const transcript = await createTranscript(channel);

  const attachment = new AttachmentBuilder(transcript, {
    name: `${channel.name}-transcricao.txt`
  });

  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# Ticket encerrado\n` +
      `**Canal:** ${channel.name}\n` +
      `**Encerrado por:** <@${closedBy.id}>\n` +
      `**ID do canal:** \`${channel.id}\``
    )
  );

  await logChannel.send({
    components: [container],
    files: [attachment],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }
  });
}

async function handleTicketInteraction(interaction, client) {
  if (!interaction.guild) return false;

  const settings = getTicketSettings(client, interaction.guild.id);

  if (interaction.isButton()) {
    if (interaction.customId === CUSTOM_IDS.OPEN) {
      await interaction.showModal(createTicketModal());
      return true;
    }

    if (interaction.customId === CUSTOM_IDS.CLAIM) {
      if (!isSupport(interaction.member, settings)) {
        await interaction.reply({
          content: "Somente a equipe de suporte pode assumir este atendimento.",
          flags: MessageFlags.Ephemeral
        });
        return true;
      }

      const container = new ContainerBuilder();

      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# Atendimento assumido\n` +
          `**Responsável:** <@${interaction.user.id}>\n` +
          `A equipe já está cuidando deste atendimento.`
        )
      );

      await interaction.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });

      await interaction.message.edit({
        components: [
          interaction.message.components[0],
          new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setCustomId(CUSTOM_IDS.CLOSE)
              .setLabel("Fechar")
              .setStyle(ButtonStyle.Secondary)
          )
        ],
        flags: MessageFlags.IsComponentsV2
      });

      return true;
    }

    if (interaction.customId === CUSTOM_IDS.CLOSE) {
      if (!isSupport(interaction.member, settings)) {
        await interaction.reply({
          content: "Somente a equipe de suporte pode fechar este atendimento.",
          flags: MessageFlags.Ephemeral
        });
        return true;
      }

      await interaction.reply({
        content: "Atendimento sendo encerrado e registrado.",
        flags: MessageFlags.Ephemeral
      });

      await logTicket(
        interaction.channel,
        settings,
        client,
        interaction.user
      );

      await interaction.channel.delete("Ticket encerrado pela equipe.");
      return true;
    }
  }

  if (
    interaction.isModalSubmit() &&
    interaction.customId === CUSTOM_IDS.SUBJECT
  ) {
    const subject = interaction.fields
      .getTextInputValue("ticket_subject")
      .trim();

    if (subject.length < 3) {
      await interaction.reply({
        content: "Informe um assunto com pelo menos 3 caracteres.",
        flags: MessageFlags.Ephemeral
      });
      return true;
    }

    await createTicket(interaction, client, subject);
    return true;
  }

  return false;
}

module.exports = {
  getTicketSettings,
  publishTicketPanel,
  handleTicketInteraction,
  createTicket
};
