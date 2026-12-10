
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionsBitField,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder
} = require("discord.js");

const { saveData } = require("./config");

const IDS = {
  OPEN: "zyphor_partner_open",
  FORM: "zyphor_partner_form",
  APPROVE: "zyphor_partner_approve",
  REJECT: "zyphor_partner_reject",
  CLOSE: "zyphor_partner_close"
};

function getPartnershipSettings(client, guildId) {
  const guildData = client.data.guilds[guildId];

  if (!guildData.partnerships) {
    guildData.partnerships = {
      enabled: false,
      reviewChannelId: null,
      publicationChannelId: null,
      staffRoleIds: [],
      logChannelId: null,
      applications: {}
    };
  }

  const settings = guildData.partnerships;

  if (!Array.isArray(settings.staffRoleIds)) {
    settings.staffRoleIds = [];
  }

  if (!settings.applications) {
    settings.applications = {};
  }

  return settings;
}

function save(client) {
  saveData(client.data);
}

function isStaff(member, settings) {
  return member.permissions.has(
    PermissionsBitField.Flags.Administrator
  ) || settings.staffRoleIds.some(roleId =>
    member.roles.cache.has(roleId)
  );
}

function makePanel() {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      "# Sistema de Parcerias\n" +
      "Quer fazer uma parceria com nossa comunidade?\n\n" +
      "Clique no botão abaixo e preencha o formulário. " +
      "Sua solicitação será analisada pela equipe."
    )
  );

  container.addSeparatorComponents(
    new SeparatorBuilder()
  );

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(IDS.OPEN)
      .setLabel("Solicitar parceria")
      .setStyle(ButtonStyle.Secondary)
  );

  return { container, row };
}

async function publishPartnershipPanel(channel) {
  const { container, row } = makePanel();

  return channel.send({
    components: [container, row],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }
  });
}

function makeApplicationModal() {
  const modal = new ModalBuilder()
    .setCustomId(IDS.FORM)
    .setTitle("Solicitação de parceria");

  const server = new TextInputBuilder()
    .setCustomId("server")
    .setLabel("Nome do servidor")
    .setPlaceholder("Nome da sua comunidade")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(100)
    .setRequired(true);

  const invite = new TextInputBuilder()
    .setCustomId("invite")
    .setLabel("Convite permanente")
    .setPlaceholder("https://discord.gg/...")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(200)
    .setRequired(true);

  const message = new TextInputBuilder()
    .setCustomId("message")
    .setLabel("Mensagem da parceria")
    .setPlaceholder("Apresente sua comunidade e explique a parceria.")
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(1500)
    .setRequired(true);

  modal.addComponents(
    new ActionRowBuilder().addComponents(server),
    new ActionRowBuilder().addComponents(invite),
    new ActionRowBuilder().addComponents(message)
  );

  return modal;
}

function makeReviewContainer(application) {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# Nova solicitação de parceria\n` +
      `**Servidor:** ${application.server}\n` +
      `**Solicitante:** <@${application.userId}>\n` +
      `**Convite:** ${application.invite}\n\n` +
      `## Mensagem da parceria\n${application.message}\n\n` +
      `**Protocolo:** \`${application.id}\`\n` +
      `**Status:** Pendente de análise`
    )
  );

  return container;
}

function makeReviewButtons(applicationId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`${IDS.APPROVE}:${applicationId}`)
      .setLabel("Aceitar")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`${IDS.REJECT}:${applicationId}`)
      .setLabel("Recusar")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`${IDS.CLOSE}:${applicationId}`)
      .setLabel("Encerrar análise")
      .setStyle(ButtonStyle.Secondary)
  );
}

function validInvite(invite) {
  try {
    const url = new URL(invite);

    return (
      ["discord.gg", "www.discord.gg", "discord.com"].includes(url.hostname) &&
      url.protocol === "https:"
    );
  } catch {
    return false;
  }
}

async function submitApplication(interaction, client) {
  const settings = getPartnershipSettings(client, interaction.guild.id);

  if (!settings.enabled || !settings.reviewChannelId) {
    await interaction.reply({
      content: "O sistema de parcerias não está configurado.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const server = interaction.fields.getTextInputValue("server").trim();
  const invite = interaction.fields.getTextInputValue("invite").trim();
  const message = interaction.fields.getTextInputValue("message").trim();

  if (!validInvite(invite)) {
    await interaction.reply({
      content: "O convite informado não parece ser um link válido do Discord.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const pending = Object.values(settings.applications).find(application =>
    application.userId === interaction.user.id &&
    application.status === "pending"
  );

  if (pending) {
    await interaction.reply({
      content: "Você já possui uma solicitação aguardando análise.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const reviewChannel = await interaction.guild.channels
    .fetch(settings.reviewChannelId)
    .catch(() => null);

  if (!reviewChannel || !reviewChannel.isTextBased()) {
    await interaction.reply({
      content: "O canal de análise não está disponível.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const id = `${Date.now()}-${interaction.user.id}`;

  const application = {
    id,
    userId: interaction.user.id,
    username: interaction.user.username,
    server,
    invite,
    message,
    status: "pending",
    createdAt: Date.now(),
    reviewedBy: null,
    reviewedAt: null
  };

  settings.applications[id] = application;
  save(client);

  try {
    const reviewMessage = await reviewChannel.send({
      components: [
        makeReviewContainer(application),
        makeReviewButtons(id)
      ],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    });

    application.reviewMessageId = reviewMessage.id;
    save(client);
  } catch (error) {
    delete settings.applications[id];
    save(client);

    await interaction.reply({
      content: "Não consegui enviar sua solicitação para a equipe. Verifique as permissões do bot.",
      flags: MessageFlags.Ephemeral
    });

    return;
  }

  await interaction.reply({
    content: "Sua solicitação foi enviada para análise. Aguarde a decisão da equipe.",
    flags: MessageFlags.Ephemeral
  });
}

async function logDecision(client, settings, guild, application, action, staffId) {
  if (!settings.logChannelId) return;

  const channel = await guild.channels
    .fetch(settings.logChannelId)
    .catch(() => null);

  if (!channel || !channel.isTextBased()) return;

  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# Registro de parceria\n` +
      `**Servidor:** ${application.server}\n` +
      `**Solicitante:** <@${application.userId}>\n` +
      `**Ação:** ${action}\n` +
      `**Responsável:** <@${staffId}>\n` +
      `**Protocolo:** \`${application.id}\``
    )
  );

  await channel.send({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }
  });
}

async function publishAcceptedPartnership(guild, settings, application) {
  if (!settings.publicationChannelId) return false;

  const channel = await guild.channels
    .fetch(settings.publicationChannelId)
    .catch(() => null);

  if (!channel || !channel.isTextBased()) return false;

  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# Nova parceria!\n` +
      `**${application.server}**\n\n` +
      `${application.message}\n\n` +
      `**Convite:** ${application.invite}`
    )
  );

  await channel.send({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }
  });

  return true;
}

async function handlePartnershipInteraction(interaction, client) {
  if (!interaction.guild) return false;

  const settings = getPartnershipSettings(client, interaction.guild.id);

  if (interaction.isButton()) {
    if (interaction.customId === IDS.OPEN) {
      if (!settings.enabled) {
        await interaction.reply({
          content: "O sistema de parcerias está desativado.",
          flags: MessageFlags.Ephemeral
        });
        return true;
      }

      await interaction.showModal(makeApplicationModal());
      return true;
    }

    const [action, applicationId] = interaction.customId.split(":");

    if (![IDS.APPROVE, IDS.REJECT, IDS.CLOSE].includes(action)) {
      return false;
    }

    const application = settings.applications[applicationId];

    if (!application) {
      await interaction.reply({
        content: "Solicitação não encontrada.",
        flags: MessageFlags.Ephemeral
      });
      return true;
    }

    if (!isStaff(interaction.member, settings)) {
      await interaction.reply({
        content: "Somente a equipe responsável pode analisar parcerias.",
        flags: MessageFlags.Ephemeral
      });
      return true;
    }

    if (application.status !== "pending") {
      await interaction.reply({
        content: "Esta solicitação já foi analisada.",
        flags: MessageFlags.Ephemeral
      });
      return true;
    }

    if (action === IDS.CLOSE) {
      application.status = "closed";
    } else if (action === IDS.APPROVE) {
      application.status = "approved";

      await publishAcceptedPartnership(
        interaction.guild,
        settings,
        application
      );
    } else {
      application.status = "rejected";
    }

    application.reviewedBy = interaction.user.id;
    application.reviewedAt = Date.now();

    save(client);

    await logDecision(
      client,
      settings,
      interaction.guild,
      application,
      application.status,
      interaction.user.id
    );

    const updated = new ContainerBuilder();

    updated.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# Solicitação analisada\n` +
        `**Servidor:** ${application.server}\n` +
        `**Status:** ${application.status}\n` +
        `**Responsável:** <@${interaction.user.id}>`
      )
    );

    await interaction.update({
      components: [updated],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    });

    const applicant = await client.users
      .fetch(application.userId)
      .catch(() => null);

    if (applicant) {
      await applicant.send({
        components: [
          new ContainerBuilder().addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `# Resultado da parceria\n` +
              `Sua solicitação para **${application.server}** foi: **${application.status}**.`
            )
          )
        ],
        flags: MessageFlags.IsComponentsV2
      }).catch(() => null);
    }

    return true;
  }

  if (
    interaction.isModalSubmit() &&
    interaction.customId === IDS.FORM
  ) {
    await submitApplication(interaction, client);
    return true;
  }

  return false;
}

module.exports = {
  getPartnershipSettings,
  publishPartnershipPanel,
  handlePartnershipInteraction
};
