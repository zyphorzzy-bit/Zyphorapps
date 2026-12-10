const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionFlagsBits,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} = require("discord.js");

const PREFIX = "zyphor_vipvoice";
const DEFAULT_LIMIT = 0;

function getSettings(client, guildId) {
  client.data.guilds ??= {};
  client.data.guilds[guildId] ??= {};

  const guild = client.data.guilds[guildId];

  guild.vipVoice ??= {
    enabled: false,
    categoryId: null,
    lobbyChannelId: null,
    vipRoleIds: [],
    defaultLimit: DEFAULT_LIMIT,
    rooms: {}
  };

  const settings = guild.vipVoice;

  settings.vipRoleIds ??= [];
  settings.rooms ??= {};
  settings.defaultLimit ??= DEFAULT_LIMIT;

  return settings;
}

async function save(client) {
  if (typeof client.saveData === "function") {
    await client.saveData();
  }
}

function hasVipRole(member, settings) {
  if (!member || !settings.vipRoleIds.length) return false;

  return settings.vipRoleIds.some(roleId =>
    member.roles.cache.has(roleId)
  );
}

function isRoomOwner(member, room) {
  return member.id === room.ownerId;
}

function makePanel(room) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`${PREFIX}:rename:${room.channelId}`)
      .setLabel("Renomear")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`${PREFIX}:limit:${room.channelId}`)
      .setLabel("Limite")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`${PREFIX}:lock:${room.channelId}`)
      .setLabel(room.locked ? "Desbloquear" : "Bloquear")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`${PREFIX}:delete:${room.channelId}`)
      .setLabel("Excluir sala")
      .setStyle(ButtonStyle.Secondary)
  );

  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        "## Painel da sua sala VIP\n" +
        "Gerencie sua sala pelos controles abaixo.\n\n" +
        `**Dono:** <@${room.ownerId}>\n` +
        `**Estado:** ${room.locked ? "Bloqueada" : "Desbloqueada"}`
      )
    )
    .addSeparatorComponents(new SeparatorBuilder());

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

async function createRoom(interaction, client) {
  const guild = interaction.guild;
  const member = interaction.member;
  const settings = getSettings(client, guild.id);

  if (!settings.enabled) {
    return sendPrivate(interaction, "O sistema de salas VIP está desativado neste servidor.");
  }

  if (!hasVipRole(member, settings)) {
    return sendPrivate(interaction, "Você precisa ter o cargo VIP configurado para criar uma sala.");
  }

  const existing = Object.values(settings.rooms).find(
    room => room.ownerId === member.id
  );

  if (existing) {
    const channel = guild.channels.cache.get(existing.channelId);

    if (channel) {
      return sendPrivate(
        interaction,
        `Você já possui uma sala: ${channel}.`
      );
    }

    delete settings.rooms[existing.channelId];
    await save(client);
  }

  let category = null;

  if (settings.categoryId) {
    category = guild.channels.cache.get(settings.categoryId);

    if (!category || category.type !== ChannelType.GuildCategory) {
      category = null;
    }
  }

  const channel = await guild.channels.create({
    name: `sala-${member.user.username}`
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "")
      .slice(0, 90),
    type: ChannelType.GuildVoice,
    parent: category?.id ?? undefined,
    userLimit: settings.defaultLimit,
    permissionOverwrites: [
      {
        id: guild.roles.everyone.id,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect]
      },
      {
        id: member.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.Connect,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.MoveMembers
        ]
      },
      {
        id: client.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.Connect,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.MoveMembers
        ]
      }
    ]
  });

  const room = {
    channelId: channel.id,
    ownerId: member.id,
    locked: false,
    createdAt: Date.now()
  };

  settings.rooms[channel.id] = room;
  await save(client);

  try {
    await channel.send(makePanel(room));
  } catch (error) {
    console.error("[VIPVOICE] Não foi possível enviar o painel:", error);
  }

  await sendPrivate(
    interaction,
    `Sua sala VIP foi criada: ${channel}`
  );
}

async function openRoomModal(interaction, action, channelId) {
  const modal = new ModalBuilder()
    .setCustomId(`${PREFIX}:modal:${action}:${channelId}`)
    .setTitle(action === "rename" ? "Renomear sala" : "Alterar limite");

  const input = new TextInputBuilder()
    .setCustomId("value")
    .setRequired(true)
    .setStyle(TextInputStyle.Short);

  if (action === "rename") {
    input
      .setLabel("Novo nome")
      .setMinLength(2)
      .setMaxLength(90);
  } else {
    input
      .setLabel("Limite de participantes (0 a 99)")
      .setMinLength(1)
      .setMaxLength(2);
  }

  modal.addComponents(
    new ActionRowBuilder().addComponents(input)
  );

  await interaction.showModal(modal);
}

async function handleRoomButton(interaction, client) {
  const [, , action, channelId] = interaction.customId.split(":");
  const settings = getSettings(client, interaction.guild.id);
  const room = settings.rooms[channelId];

  if (!room) {
    return sendPrivate(interaction, "Essa sala não está mais registrada.");
  }

  if (!isRoomOwner(interaction.member, room)) {
    return sendPrivate(interaction, "Somente o dono desta sala pode controlá-la.");
  }

  const channel = interaction.guild.channels.cache.get(channelId);

  if (!channel || channel.type !== ChannelType.GuildVoice) {
    delete settings.rooms[channelId];
    await save(client);
    return sendPrivate(interaction, "A sala não existe mais. O registro foi corrigido.");
  }

  if (action === "rename" || action === "limit") {
    return openRoomModal(interaction, action, channelId);
  }

  if (action === "lock") {
    room.locked = !room.locked;

    await channel.permissionOverwrites.edit(
      interaction.guild.roles.everyone.id,
      {
        Connect: room.locked ? false : null
      }
    );

    await save(client);

    return sendPrivate(
      interaction,
      room.locked ? "Sala bloqueada." : "Sala desbloqueada."
    );
  }

  if (action === "delete") {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    delete settings.rooms[channelId];
    await save(client);

    await channel.delete("Sala VIP excluída pelo proprietário.");

    return interaction.editReply("Sua sala VIP foi excluída.");
  }
}

async function handleRoomModal(interaction, client) {
  const [, , action, channelId] = interaction.customId.split(":");
  const settings = getSettings(client, interaction.guild.id);
  const room = settings.rooms[channelId];

  if (!room || !isRoomOwner(interaction.member, room)) {
    return sendPrivate(interaction, "Você não tem permissão para editar essa sala.");
  }

  const channel = interaction.guild.channels.cache.get(channelId);

  if (!channel) {
    delete settings.rooms[channelId];
    await save(client);
    return sendPrivate(interaction, "A sala não existe mais.");
  }

  const value = interaction.fields.getTextInputValue("value").trim();

  if (action === "rename") {
    if (value.length < 2 || value.length > 90) {
      return sendPrivate(interaction, "O nome precisa ter entre 2 e 90 caracteres.");
    }

    await channel.setName(value);
    return sendPrivate(interaction, "Nome da sala atualizado.");
  }

  if (action === "limit") {
    const limit = Number(value);

    if (!Number.isInteger(limit) || limit < 0 || limit > 99) {
      return sendPrivate(interaction, "Informe um limite entre 0 e 99. Use 0 para ilimitado.");
    }

    await channel.setUserLimit(limit);
    return sendPrivate(interaction, "Limite de participantes atualizado.");
  }
}

async function handleVoiceRoomState(oldState, newState, client) {
  const guild = newState.guild ?? oldState.guild;
  if (!guild) return;

  const settings = getSettings(client, guild.id);
  const channelId = oldState.channelId;

  if (!channelId || channelId === newState.channelId) return;

  const room = settings.rooms[channelId];
  if (!room) return;

  const channel = guild.channels.cache.get(channelId);

  if (!channel) {
    delete settings.rooms[channelId];
    await save(client);
    return;
  }

  // A sala permanece enquanto houver alguém nela.
  // Quando ficar vazia, é removida automaticamente.
  if (channel.members.size === 0) {
    delete settings.rooms[channelId];
    await save(client);

    await channel.delete("Sala VIP vazia.");
  }
}

async function handleInteraction(interaction, client) {
  if (!interaction.guild) return;

  if (interaction.isButton()) {
    if (interaction.customId === `${PREFIX}:create`) {
      return createRoom(interaction, client);
    }

    if (interaction.customId.startsWith(`${PREFIX}:`)) {
      return handleRoomButton(interaction, client);
    }
  }

  if (
    interaction.isModalSubmit() &&
    interaction.customId.startsWith(`${PREFIX}:modal:`)
  ) {
    return handleRoomModal(interaction, client);
  }
}

function createPanel() {
  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        "## Salas VIP\n" +
        "Crie sua própria sala de voz e gerencie suas configurações.\n\n" +
        "A criação é liberada somente para membros com o cargo VIP configurado pela administração."
      )
    )
    .addSeparatorComponents(new SeparatorBuilder());

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`${PREFIX}:create`)
      .setLabel("Criar sala VIP")
      .setStyle(ButtonStyle.Secondary)
  );

  return {
    components: [container, row],
    flags: MessageFlags.IsComponentsV2
  };
}

async function setupVipVoicePanel(channel, client) {
  if (!channel || !channel.isTextBased()) {
    throw new Error("Canal inválido para publicar o painel VIP.");
  }

  return channel.send(createPanel());
}

async function setVipRoles(client, guildId, roleIds) {
  const settings = getSettings(client, guildId);

  const validRoles = roleIds.filter(roleId =>
    client.guilds.cache.get(guildId)?.roles.cache.has(roleId)
  );

  settings.vipRoleIds = [...new Set(validRoles)];
  await save(client);

  return settings.vipRoleIds;
}

async function configure(client, guildId, options = {}) {
  const settings = getSettings(client, guildId);

  if (typeof options.enabled === "boolean") {
    settings.enabled = options.enabled;
  }

  if ("categoryId" in options) {
    settings.categoryId = options.categoryId;
  }

  if ("lobbyChannelId" in options) {
    settings.lobbyChannelId = options.lobbyChannelId;
  }

  if (Array.isArray(options.vipRoleIds)) {
    await setVipRoles(client, guildId, options.vipRoleIds);
  }

  if (Number.isInteger(options.defaultLimit)) {
    settings.defaultLimit = Math.max(0, Math.min(99, options.defaultLimit));
  }

  await save(client);
  return settings;
}

function registerVipVoice(client) {
  client.on("interactionCreate", async interaction => {
    try {
      await handleInteraction(interaction, client);
    } catch (error) {
      console.error("[VIPVOICE] Erro na interação:", error);

      if (interaction.isRepliable()) {
        const message = "Ocorreu um erro ao executar essa ação.";

        if (interaction.deferred || interaction.replied) {
          await interaction.followUp({
            content: message,
            flags: MessageFlags.Ephemeral
          }).catch(() => {});
        } else {
          await interaction.reply({
            content: message,
            flags: MessageFlags.Ephemeral
          }).catch(() => {});
        }
      }
    }
  });

  client.on("voiceStateUpdate", async (oldState, newState) => {
    try {
      await handleVoiceRoomState(oldState, newState, client);
    } catch (error) {
      console.error("[VIPVOICE] Erro ao verificar sala:", error);
    }
  });
}

module.exports = {
  registerVipVoice,
  createPanel,
  setupVipVoicePanel,
  configure,
  setVipRoles,
  getSettings,
  handleInteraction,
  handleVoiceRoomState
};
