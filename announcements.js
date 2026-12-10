
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MessageFlags,
  PermissionsBitField
} = require("discord.js");

const { saveData } = require("./config");

const OPEN_ID = "zyphor_announcement_open";
const CHANNEL_ID = "zyphor_announcement_channel";
const PREVIEW_ID = "zyphor_announcement_preview";
const PUBLISH_ID = "zyphor_announcement_publish";
const CANCEL_ID = "zyphor_announcement_cancel";

function getAnnouncementData(client, guildId) {
  const guildData = client.data.guilds[guildId];

  if (!guildData.announcements) {
    guildData.announcements = {
      enabled: false,
      history: {},
      drafts: {}
    };
  }

  const data = guildData.announcements;

  if (!data.history) data.history = {};
  if (!data.drafts) data.drafts = {};

  return data;
}

function save(client) {
  saveData(client.data);
}

function isManager(interaction) {
  return interaction.memberPermissions?.has(
    PermissionsBitField.Flags.ManageGuild
  );
}

function announcementContainer(draft, preview = false) {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# ${draft.title}\n${draft.description || " "}`
    )
  );

  if (draft.image) {
    container.addSeparatorComponents(new SeparatorBuilder());

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `[Abrir imagem](${draft.image})`
      )
    );
  }

  if (draft.mention) {
    container.addSeparatorComponents(new SeparatorBuilder());

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `**Menção:** ${draft.mention}`
      )
    );
  }

  if (preview) {
    container.addSeparatorComponents(new SeparatorBuilder());

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        "Prévia do anúncio — ainda não publicado."
      )
    );
  }

  return container;
}

function createAnnouncementModal() {
  const modal = new ModalBuilder()
    .setCustomId("zyphor_announcement_modal")
    .setTitle("Criar anúncio");

  const title = new TextInputBuilder()
    .setCustomId("title")
    .setLabel("Título")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(150)
    .setRequired(true);

  const description = new TextInputBuilder()
    .setCustomId("description")
    .setLabel("Mensagem do anúncio")
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(3500)
    .setRequired(true);

  const image = new TextInputBuilder()
    .setCustomId("image")
    .setLabel("URL da imagem (opcional)")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(500)
    .setRequired(false);

  const mention = new TextInputBuilder()
    .setCustomId("mention")
    .setLabel("@everyone, @here ou ID de cargo (opcional)")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(30)
    .setRequired(false);

  modal.addComponents(
    new ActionRowBuilder().addComponents(title),
    new ActionRowBuilder().addComponents(description),
    new ActionRowBuilder().addComponents(image),
    new ActionRowBuilder().addComponents(mention)
  );

  return modal;
}

function channelPicker() {
  return new ActionRowBuilder().addComponents(
    new ChannelSelectMenuBuilder()
      .setCustomId(CHANNEL_ID)
      .setPlaceholder("Escolha onde publicar")
      .setChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      .setMinValues(1)
      .setMaxValues(1)
  );
}

function previewButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(PUBLISH_ID)
      .setLabel("Publicar")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(CANCEL_ID)
      .setLabel("Cancelar")
      .setStyle(ButtonStyle.Secondary)
  );
}

function validImageUrl(value) {
  if (!value) return true;

  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      /\.(png|jpe?g|gif|webp)(\?.*)?$/i.test(url.pathname + url.search)
    );
  } catch {
    return false;
  }
}

function getAllowedMention(interaction, value) {
  if (!value) return null;

  const input = value.trim();

  if (input === "@everyone" || input === "@here") {
    if (!interaction.memberPermissions.has(
      PermissionsBitField.Flags.MentionEveryone
    )) {
      return null;
    }

    return input;
  }

  const roleId = input.replace(/[<@&>]/g, "");

  if (!/^\d{17,20}$/.test(roleId)) return null;

  const role = interaction.guild.roles.cache.get(roleId);

  if (!role || role.managed || role.id === interaction.guild.id) {
    return null;
  }

  if (
    !interaction.memberPermissions.has(
      PermissionsBitField.Flags.MentionEveryone
    )
  ) {
    return null;
  }

  return `<@&${role.id}>`;
}

async function createDraft(interaction, client) {
  const data = getAnnouncementData(client, interaction.guild.id);

  if (!data.enabled) {
    await interaction.reply({
      content: "O sistema de anúncios está desativado.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  if (!isManager(interaction)) {
    await interaction.reply({
      content: "Você não tem permissão para criar anúncios.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const title = interaction.fields.getTextInputValue("title").trim();
  const description = interaction.fields.getTextInputValue("description").trim();
  const image = interaction.fields.getTextInputValue("image").trim();
  const mentionInput = interaction.fields.getTextInputValue("mention").trim();

  if (image && !validImageUrl(image)) {
    await interaction.reply({
      content: "A URL da imagem é inválida. Use um link HTTPS de imagem.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  let mention = null;

  if (mentionInput) {
    mention = getAllowedMention(interaction, mentionInput);

    if (!mention) {
      await interaction.reply({
        content: "Menção inválida ou você não tem permissão para usá-la.",
        flags: MessageFlags.Ephemeral
      });
      return;
    }
  }

  const id = `${Date.now()}-${interaction.user.id}`;

  data.drafts[id] = {
    id,
    title,
    description,
    image: image || null,
    mention,
    creatorId: interaction.user.id,
    channelId: null,
    createdAt: Date.now()
  };

  save(client);

  await interaction.reply({
    components: [
      announcementContainer(data.drafts[id], true),
      channelPicker()
    ],
    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
  });

  const reply = await interaction.fetchReply();

  data.drafts[id].previewMessageId = reply.id;
  save(client);
}

async function publishAnnouncement(interaction, client, draft) {
  const channel = await interaction.guild.channels
    .fetch(draft.channelId)
    .catch(() => null);

  if (!channel || !channel.isTextBased()) {
    throw new Error("Canal não encontrado.");
  }

  const botMember = interaction.guild.members.me;

  if (
    !channel.permissionsFor(botMember)?.has([
      PermissionsBitField.Flags.ViewChannel,
      PermissionsBitField.Flags.SendMessages
    ])
  ) {
    throw new Error("Não tenho permissão para publicar nesse canal.");
  }

  const allowedMentions = {
    parse: [],
    roles: [],
    users: []
  };

  if (draft.mention === "@everyone" || draft.mention === "@here") {
    allowedMentions.parse.push(
      draft.mention === "@everyone" ? "everyone" : "everyone"
    );
  } else if (draft.mention?.startsWith("<@&")) {
    const roleId = draft.mention.match(/\d{17,20}/)?.[0];

    if (roleId) allowedMentions.roles.push(roleId);
  }

  const components = [
    announcementContainer(draft)
  ];

  if (draft.image) {
    const imageContainer = new ContainerBuilder();

    imageContainer.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `[Imagem do anúncio](${draft.image})`
      )
    );

    components.push(imageContainer);
  }

  const message = await channel.send({
    components,
    flags: MessageFlags.IsComponentsV2,
    allowedMentions
  });

  const data = getAnnouncementData(client, interaction.guild.id);

  data.history[message.id] = {
    messageId: message.id,
    channelId: channel.id,
    title: draft.title,
    creatorId: draft.creatorId,
    publishedAt: Date.now()
  };

  delete data.drafts[draft.id];

  save(client);

  return message;
}

async function handleAnnouncementInteraction(interaction, client) {
  if (!interaction.guild) return false;

  const data = getAnnouncementData(client, interaction.guild.id);

  if (interaction.isButton()) {
    if (interaction.customId === OPEN_ID) {
      if (!isManager(interaction)) {
        await interaction.reply({
          content: "Você não tem permissão para criar anúncios.",
          flags: MessageFlags.Ephemeral
        });
        return true;
      }

      await interaction.showModal(createAnnouncementModal());
      return true;
    }

    if (
      interaction.customId === PUBLISH_ID ||
      interaction.customId === CANCEL_ID
    ) {
      if (!isManager(interaction)) {
        await interaction.reply({
          content: "Você não tem permissão para fazer isso.",
          flags: MessageFlags.Ephemeral
        });
        return true;
      }

      const draft = Object.values(data.drafts).find(
        item => item.previewMessageId === interaction.message.id
      );

      if (!draft || draft.creatorId !== interaction.user.id) {
        await interaction.reply({
          content: "Este rascunho não pertence a você ou expirou.",
          flags: MessageFlags.Ephemeral
        });
        return true;
      }

      if (interaction.customId === CANCEL_ID) {
        delete data.drafts[draft.id];
        save(client);

        await interaction.update({
          components: [
            new ContainerBuilder().addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                "Anúncio cancelado."
              )
            )
          ],
          flags: MessageFlags.IsComponentsV2
        });

        return true;
      }

      await interaction.deferUpdate();

      try {
        const message = await publishAnnouncement(
          interaction,
          client,
          draft
        );

        await interaction.editReply({
          components: [
            new ContainerBuilder().addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `Anúncio publicado com sucesso em <#${message.channelId}>.`
              )
            )
          ],
          flags: MessageFlags.IsComponentsV2
        });
      } catch (error) {
        await interaction.followUp({
          content: `Não foi possível publicar: ${error.message}`,
          flags: MessageFlags.Ephemeral
        });
      }

      return true;
    }
  }

  if (interaction.isModalSubmit()) {
    if (interaction.customId !== "zyphor_announcement_modal") {
      return false;
    }

    await createDraft(interaction, client);
    return true;
  }

  if (
    interaction.isChannelSelectMenu() &&
    interaction.customId === CHANNEL_ID
  ) {
    const draft = Object.values(data.drafts).find(
      item => item.previewMessageId === interaction.message.id
    );

    if (!draft || draft.creatorId !== interaction.user.id) {
      await interaction.reply({
        content: "Este rascunho não pertence a você ou expirou.",
        flags: MessageFlags.Ephemeral
      });
      return true;
    }

    draft.channelId = interaction.values[0];
    save(client);

    await interaction.update({
      components: [
        announcementContainer(draft, true),
        channelPicker(),
        previewButtons()
      ],
      flags: MessageFlags.IsComponentsV2
    });

    return true;
  }

  return false;
}

function createAnnouncementPanel() {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      "# Anúncios do servidor\n" +
      "Crie anúncios personalizados e publique no canal escolhido."
    )
  );

  return [
    container,
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(OPEN_ID)
        .setLabel("Criar anúncio")
        .setStyle(ButtonStyle.Secondary)
    )
  ];
}

module.exports = {
  getAnnouncementData,
  createAnnouncementPanel,
  createAnnouncementModal,
  handleAnnouncementInteraction,
  publishAnnouncement
};
