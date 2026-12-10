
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
  SeparatorBuilder
} = require("discord.js");

const { saveData } = require("./config");

const IDS = {
  PUBLISH: "zyphor_ig_publish",
  LIKE: "zyphor_ig_like",
  EDIT: "zyphor_ig_edit",
  DELETE: "zyphor_ig_delete",
  DESCRIPTION: "zyphor_ig_description"
};

function getIGSettings(client, guildId) {
  const guildData = client.data.guilds[guildId];

  if (!guildData.instagram) {
    guildData.instagram = {
      enabled: false,
      channelId: null,
      webhookId: null,
      webhookToken: null,
      cooldown: 300,
      posts: {},
      likes: {},
      emojis: {
        like: "❤️",
        comment: "💬"
      }
    };
  }

  const settings = guildData.instagram;

  if (!settings.posts) settings.posts = {};
  if (!settings.likes) settings.likes = {};

  return settings;
}

function save(client) {
  saveData(client.data);
}

function isManager(member) {
  return member.permissions.has(
    PermissionsBitField.Flags.Administrator
  );
}

function makeIGPanel() {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      "# ZYPhor IG\n" +
      "Compartilhe imagens e vídeos com a comunidade.\n" +
      "Envie sua publicação e ela será apresentada no feed."
    )
  );

  container.addSeparatorComponents(new SeparatorBuilder());

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(IDS.PUBLISH)
      .setLabel("Publicar")
      .setStyle(ButtonStyle.Secondary)
  );

  return { container, row };
}

async function publishIGPanel(channel) {
  const { container, row } = makeIGPanel();

  return channel.send({
    components: [container, row],
    flags: MessageFlags.IsComponentsV2
  });
}

function makePublishModal() {
  const modal = new ModalBuilder()
    .setCustomId("zyphor_ig_publish_modal")
    .setTitle("Nova publicação");

  const description = new TextInputBuilder()
    .setCustomId("description")
    .setLabel("Descrição da publicação")
    .setPlaceholder("Escreva algo sobre sua publicação...")
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(1000)
    .setRequired(false);

  modal.addComponents(
    new ActionRowBuilder().addComponents(description)
  );

  return modal;
}

function makeEditModal(postId, description) {
  const modal = new ModalBuilder()
    .setCustomId(`${IDS.DESCRIPTION}:${postId}`)
    .setTitle("Editar publicação");

  const field = new TextInputBuilder()
    .setCustomId("description")
    .setLabel("Descrição")
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(1000)
    .setRequired(false)
    .setValue(description || " ");

  modal.addComponents(
    new ActionRowBuilder().addComponents(field)
  );

  return modal;
}

function makePostContainer(post, emoji, likes) {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# Publicação de ${post.username}\n` +
      `${post.description || "Sem descrição."}\n\n` +
      `**Curtidas:** ${likes}\n` +
      `**Publicado por:** <@${post.userId}>`
    )
  );

  container.addSeparatorComponents(new SeparatorBuilder());

  return container;
}

function makePostButtons(postId, emoji) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`${IDS.LIKE}:${postId}`)
      .setLabel("Curtir")
      .setEmoji(emoji)
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`${IDS.EDIT}:${postId}`)
      .setLabel("Editar")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`${IDS.DELETE}:${postId}`)
      .setLabel("Excluir")
      .setStyle(ButtonStyle.Secondary)
  );
}

async function getWebhook(client, settings) {
  if (settings.webhookId && settings.webhookToken) {
    const webhook = await client.fetchWebhook(
      settings.webhookId,
      { token: settings.webhookToken }
    ).catch(() => null);

    if (webhook) return webhook;
  }

  const channel = await client.channels.fetch(settings.channelId);

  if (!channel || channel.type !== ChannelType.GuildText) {
    throw new Error("Canal do IG inválido.");
  }

  const webhook = await channel.createWebhook({
    name: "ZYPhor IG"
  });

  settings.webhookId = webhook.id;
  settings.webhookToken = webhook.token;

  save(client);

  return webhook;
}

function getAttachments(message) {
  return [...message.attachments.values()]
    .filter(file => {
      const type = file.contentType || "";
      return type.startsWith("image/") || type.startsWith("video/");
    })
    .slice(0, 4);
}

async function publishPost(interaction, client, description) {
  const settings = getIGSettings(client, interaction.guild.id);

  if (!settings.enabled || !settings.channelId) {
    await interaction.reply({
      content: "O ZYPhor IG não está configurado neste servidor.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const now = Date.now();
  const lastPost = settings.posts[interaction.user.id]?.lastPost || 0;

  if (
    !isManager(interaction.member) &&
    now - lastPost < settings.cooldown * 1000
  ) {
    const remaining = Math.ceil(
      (settings.cooldown * 1000 - (now - lastPost)) / 1000
    );

    await interaction.reply({
      content: `Aguarde ${remaining} segundos para publicar novamente.`,
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const message = await interaction.channel.messages.fetch(
    interaction.message?.id
  ).catch(() => null);

  const attachments = message ? getAttachments(message) : [];

  if (!attachments.length) {
    await interaction.reply({
      content: "Para publicar, envie sua mídia no canal configurado do IG e use o painel de publicação.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  await interaction.reply({
    content: "Publicação recebida.",
    flags: MessageFlags.Ephemeral
  });
}

async function createPostFromMessage(message, client, description = "") {
  const settings = getIGSettings(client, message.guild.id);

  if (!settings.enabled || !settings.channelId) return false;

  const attachments = getAttachments(message);

  if (!attachments.length) return false;

  const now = Date.now();
  const lastPost = settings.posts[message.author.id]?.lastPost || 0;

  if (
    now - lastPost < settings.cooldown * 1000 &&
    message.author.id !== client.data.global.ownerId
  ) {
    return false;
  }

  const webhook = await getWebhook(client, settings);

  const postId = `${Date.now()}_${message.author.id}`;

  const files = attachments.map(file => ({
    attachment: file.url,
    name: file.name
  }));

  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# Publicação de ${message.author.username}\n` +
      `${description || "Sem descrição."}\n\n` +
      `**Publicado por:** <@${message.author.id}>`
    )
  );

  const sent = await webhook.send({
    username: message.author.username,
    avatarURL: message.author.displayAvatarURL(),
    content: `<@${message.author.id}>`,
    files,
    components: [
      container,
      makePostButtons(postId, settings.emojis.like)
    ],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: {
      users: [message.author.id]
    },
    wait: true
  });

  settings.posts[postId] = {
    id: postId,
    userId: message.author.id,
    username: message.author.username,
    description,
    webhookMessageId: sent.id,
    channelId: settings.channelId,
    createdAt: now,
    lastPost: now
  };

  settings.posts[message.author.id] = {
    ...(settings.posts[message.author.id] || {}),
    lastPost: now
  };

  settings.likes[postId] = [];

  save(client);

  await message.delete().catch(() => null);

  return true;
}

async function handleIGInteraction(interaction, client) {
  if (!interaction.guild) return false;

  const settings = getIGSettings(client, interaction.guild.id);

  if (interaction.isButton()) {
    if (interaction.customId === IDS.PUBLISH) {
      await interaction.showModal(makePublishModal());
      return true;
    }

    const [action, postId] = interaction.customId.split(":");

    const post = settings.posts[postId];

    if (!post) {
      await interaction.reply({
        content: "Esta publicação não está mais disponível.",
        flags: MessageFlags.Ephemeral
      });
      return true;
    }

    if (action === IDS.LIKE) {
      const likes = settings.likes[postId] || [];
      const index = likes.indexOf(interaction.user.id);

      if (index === -1) likes.push(interaction.user.id);
      else likes.splice(index, 1);

      settings.likes[postId] = likes;

      save(client);

      await interaction.reply({
        content: index === -1
          ? "Você curtiu esta publicação."
          : "Sua curtida foi removida.",
        flags: MessageFlags.Ephemeral
      });

      return true;
    }

    if (action === IDS.EDIT) {
      if (post.userId !== interaction.user.id &&
          !isManager(interaction.member)) {
        await interaction.reply({
          content: "Somente o autor ou a administração pode editar esta publicação.",
          flags: MessageFlags.Ephemeral
        });
        return true;
      }

      await interaction.showModal(
        makeEditModal(postId, post.description)
      );

      return true;
    }

    if (action === IDS.DELETE) {
      if (post.userId !== interaction.user.id &&
          !isManager(interaction.member)) {
        await interaction.reply({
          content: "Somente o autor ou a administração pode excluir esta publicação.",
          flags: MessageFlags.Ephemeral
        });
        return true;
      }

      const webhook = await getWebhook(client, settings);

      await webhook.deleteMessage(post.webhookMessageId)
        .catch(() => null);

      delete settings.posts[postId];
      delete settings.likes[postId];

      save(client);

      await interaction.reply({
        content: "Publicação excluída.",
        flags: MessageFlags.Ephemeral
      });

      return true;
    }
  }

  if (interaction.isModalSubmit()) {
    if (interaction.customId === "zyphor_ig_publish_modal") {
      await interaction.reply({
        content: "Envie a imagem ou vídeo no canal configurado do IG. A publicação será processada quando o sistema estiver conectado ao evento de mensagens.",
        flags: MessageFlags.Ephemeral
      });

      return true;
    }

    if (interaction.customId.startsWith(`${IDS.DESCRIPTION}:`)) {
      const postId = interaction.customId.split(":")[1];
      const post = settings.posts[postId];

      if (!post) {
        await interaction.reply({
          content: "Publicação não encontrada.",
          flags: MessageFlags.Ephemeral
        });
        return true;
      }

      if (post.userId !== interaction.user.id &&
          !isManager(interaction.member)) {
        await interaction.reply({
          content: "Você não pode editar esta publicação.",
          flags: MessageFlags.Ephemeral
        });
        return true;
      }

      post.description = interaction.fields
        .getTextInputValue("description");

      save(client);

      await interaction.reply({
        content: "Descrição atualizada. A atualização visual do feed será conectada na integração final.",
        flags: MessageFlags.Ephemeral
      });

      return true;
    }
  }

  return false;
}

async function handleIGMessage(message, client) {
  if (!message.guild || message.author.bot) return false;

  const settings = getIGSettings(client, message.guild.id);

  if (!settings.enabled || message.channel.id !== settings.channelId) {
    return false;
  }

  if (!getAttachments(message).length) return false;

  return createPostFromMessage(message, client);
}

module.exports = {
  getIGSettings,
  publishIGPanel,
  handleIGInteraction,
  handleIGMessage,
  createPostFromMessage
};
