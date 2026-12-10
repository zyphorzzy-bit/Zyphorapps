
const {
  ChannelType,
  PermissionsBitField,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags
} = require("discord.js");

const { saveData } = require("./config");

const CREATE_BUTTON = "zyphor_vipvoice_create";
const RENAME_BUTTON = "zyphor_vipvoice_rename";
const LIMIT_BUTTON = "zyphor_vipvoice_limit";
const LOCK_BUTTON = "zyphor_vipvoice_lock";
const UNLOCK_BUTTON = "zyphor_vipvoice_unlock";
const DELETE_BUTTON = "zyphor_vipvoice_delete";

function getSettings(client, guildId) {
  const guildData = client.data.guilds[guildId];

  if (!guildData.vipVoice) {
    guildData.vipVoice = {
      enabled: false,
      categoryId: null,
      lobbyChannelId: null,
      rooms: {},
      defaultLimit: 0
    };
  }

  const settings = guildData.vipVoice;

  if (!settings.rooms) settings.rooms = {};
  if (!Number.isInteger(settings.defaultLimit)) {
    settings.defaultLimit = 0;
  }

  return settings;
}

function save(client) {
  saveData(client.data);
}

function makeControlPanel() {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      "# Controle da sua sala VIP\n" +
      "Use os botões abaixo para administrar sua sala."
    )
  );

  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(RENAME_BUTTON)
      .setLabel("Alterar nome")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(LIMIT_BUTTON)
      .setLabel("Limite")
      .setStyle(ButtonStyle.Secondary)
  );

  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(LOCK_BUTTON)
      .setLabel("Bloquear")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(UNLOCK_BUTTON)
      .setLabel("Desbloquear")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(DELETE_BUTTON)
      .setLabel("Excluir sala")
      .setStyle(ButtonStyle.Secondary)
  );

  return [container, row1, row2];
}

function createPanel() {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      "# Salas VIP\n" +
      "Entre no canal de criação para receber sua sala privada."
    )
  );

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(CREATE_BUTTON)
      .setLabel("Criar minha sala")
      .setStyle(ButtonStyle.Secondary)
  );

  return [container, row];
}

async function createRoom(member, client) {
  const guild = member.guild;
  const settings = getSettings(client, guild.id);

  if (!settings.enabled) {
    throw new Error("O sistema de salas VIP está desativado.");
  }

  const existing = Object.values(settings.rooms).find(
    room => room.ownerId === member.id
  );

  if (existing) {
    const oldChannel = await guild.channels
      .fetch(existing.channelId)
      .catch(() => null);

    if (oldChannel) return oldChannel;

    delete settings.rooms[existing.channelId];
    save(client);
  }

  const category = settings.categoryId
    ? await guild.channels.fetch(settings.categoryId).catch(() => null)
    : null;

  if (settings.categoryId && (!category || category.type !== ChannelType.GuildCategory)) {
    throw new Error("A categoria configurada não existe.");
  }

  const channel = await guild.channels.create({
    name: `sala-${member.user.username}`
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .slice(0, 90),
    type: ChannelType.GuildVoice,
    parent: category?.id || undefined,
    userLimit: settings.defaultLimit,
    permissionOverwrites: [
      {
        id: guild.id,
        deny: [PermissionsBitField.Flags.Connect]
      },
      {
        id: member.id,
        allow: [
          PermissionsBitField.Flags.ViewChannel,
          PermissionsBitField.Flags.Connect,
          PermissionsBitField.Flags.ManageChannels,
          PermissionsBitField.Flags.MoveMembers
        ]
      },
      {
        id: client.user.id,
        allow: [
          PermissionsBitField.Flags.ViewChannel,
          PermissionsBitField.Flags.Connect,
          PermissionsBitField.Flags.ManageChannels,
          PermissionsBitField.Flags.MoveMembers
        ]
      }
    ],
    reason: `Sala VIP criada para ${member.user.tag}`
  });

  settings.rooms[channel.id] = {
    channelId: channel.id,
    ownerId: member.id,
    locked: false,
    createdAt: Date.now()
  };

  save(client);

  await channel.permissionOverwrites.edit(member.id, {
    ViewChannel: true,
    Connect: true,
    ManageChannels: true,
    MoveMembers: true
  });

  return channel;
}

function getOwnedRoom(client, guildId, userId) {
  const settings = getSettings(client, guildId);

  return Object.values(settings.rooms).find(
    room => room.ownerId === userId
  ) || null;
}

async function getRoomForInteraction(interaction, client) {
  const room = getOwnedRoom(
    client,
    interaction.guild.id,
    interaction.user.id
  );

  if (!room) {
    await interaction.reply({
      content: "Você não possui uma sala VIP registrada.",
      flags: MessageFlags.Ephemeral
    });

    return null;
  }

  const channel = await interaction.guild.channels
    .fetch(room.channelId)
    .catch(() => null);

  if (!channel) {
    delete getSettings(client, interaction.guild.id).rooms[room.channelId];
    save(client);

    await interaction.reply({
      content: "Sua sala não existe mais.",
      flags: MessageFlags.Ephemeral
    });

    return null;
  }

  return { room, channel };
}

async function handleVipVoiceInteraction(interaction, client) {
  if (!interaction.guild) return false;

  if (interaction.isButton()) {
    if (interaction.customId === CREATE_BUTTON) {
      try {
        const channel = await createRoom(
          interaction.member,
          client
        );

        await interaction.reply({
          content: `Sua sala VIP foi criada: ${channel}`,
          flags: MessageFlags.Ephemeral
        });
      } catch (error) {
        await interaction.reply({
          content: error.message,
          flags: MessageFlags.Ephemeral
        });
      }

      return true;
    }

    const actions = [
      RENAME_BUTTON,
      LIMIT_BUTTON,
      LOCK_BUTTON,
      UNLOCK_BUTTON,
      DELETE_BUTTON
    ];

    if (!actions.includes(interaction.customId)) return false;

    const result = await getRoomForInteraction(interaction, client);

    if (!result) return true;

    const { room, channel } = result;

    if (interaction.customId === RENAME_BUTTON) {
      const modal = new (require("discord.js").ModalBuilder)()
        .setCustomId("zyphor_vipvoice_rename_modal")
        .setTitle("Alterar nome da sala");

      const input = new (require("discord.js").TextInputBuilder)()
        .setCustomId("name")
        .setLabel("Novo nome")
        .setStyle(require("discord.js").TextInputStyle.Short)
        .setMinLength(2)
        .setMaxLength(90)
        .setRequired(true);

      modal.addComponents(
        new ActionRowBuilder().addComponents(input)
      );

      await interaction.showModal(modal);
      return true;
    }

    if (interaction.customId === LIMIT_BUTTON) {
      const modal = new (require("discord.js").ModalBuilder)()
        .setCustomId("zyphor_vipvoice_limit_modal")
        .setTitle("Limite de participantes");

      const input = new (require("discord.js").TextInputBuilder)()
        .setCustomId("limit")
        .setLabel("Digite um número de 0 a 99 (0 = ilimitado)")
        .setStyle(require("discord.js").TextInputStyle.Short)
        .setMaxLength(2)
        .setRequired(true);

      modal.addComponents(
        new ActionRowBuilder().addComponents(input)
      );

      await interaction.showModal(modal);
      return true;
    }

    if (interaction.customId === LOCK_BUTTON) {
      await channel.permissionOverwrites.edit(
        interaction.guild.id,
        { Connect: false }
      );

      room.locked = true;
      save(client);

      await interaction.reply({
        content: "Sua sala foi bloqueada.",
        flags: MessageFlags.Ephemeral
      });

      return true;
    }

    if (interaction.customId === UNLOCK_BUTTON) {
      await channel.permissionOverwrites.edit(
        interaction.guild.id,
        { Connect: true }
      );

      room.locked = false;
      save(client);

      await interaction.reply({
        content: "Sua sala foi desbloqueada.",
        flags: MessageFlags.Ephemeral
      });

      return true;
    }

    if (interaction.customId === DELETE_BUTTON) {
      await interaction.reply({
        content: "Excluindo sua sala...",
        flags: MessageFlags.Ephemeral
      });

      delete getSettings(client, interaction.guild.id).rooms[channel.id];
      save(client);

      await channel.delete("Dono excluiu a própria sala VIP.");
      return true;
    }
  }

  if (interaction.isModalSubmit()) {
    if (
      interaction.customId !== "zyphor_vipvoice_rename_modal" &&
      interaction.customId !== "zyphor_vipvoice_limit_modal"
    ) {
      return false;
    }

    const result = await getRoomForInteraction(interaction, client);

    if (!result) return true;

    const { channel } = result;

    if (interaction.customId === "zyphor_vipvoice_rename_modal") {
      const name = interaction.fields.getTextInputValue("name").trim();

      if (name.length < 2 || name.length > 90) {
        await interaction.reply({
          content: "O nome deve ter entre 2 e 90 caracteres.",
          flags: MessageFlags.Ephemeral
        });
        return true;
      }

      await channel.setName(name);

      await interaction.reply({
        content: "Nome da sala atualizado.",
        flags: MessageFlags.Ephemeral
      });

      return true;
    }

    const limit = Number(
      interaction.fields.getTextInputValue("limit")
    );

    if (!Number.isInteger(limit) || limit < 0 || limit > 99) {
      await interaction.reply({
        content: "O limite deve ser um número entre 0 e 99.",
        flags: MessageFlags.Ephemeral
      });
      return true;
    }

    await channel.setUserLimit(limit);

    await interaction.reply({
      content: limit === 0
        ? "Sua sala agora está sem limite."
        : `Limite atualizado para ${limit} participantes.`,
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  return false;
}

async function handleVoiceRoomState(oldState, newState, client) {
  const member = newState.member || oldState.member;

  if (!member || member.user.bot) return;

  const settings = getSettings(client, member.guild.id);
  const room = Object.values(settings.rooms).find(
    item => item.ownerId === member.id
  );

  if (!room) return;

  const channel = await member.guild.channels
    .fetch(room.channelId)
    .catch(() => null);

  if (!channel) {
    delete settings.rooms[room.channelId];
    save(client);
    return;
  }

  if (oldState.channelId === channel.id && newState.channelId !== channel.id) {
    const remaining = channel.members.filter(
      voiceMember => !voiceMember.user.bot
    );

    if (remaining.size === 0) {
      delete settings.rooms[channel.id];
      save(client);

      await channel.delete("Sala VIP vazia após saída do proprietário.")
        .catch(() => null);
    }
  }
}

async function setupVipVoicePanel(channel, client) {
  const settings = getSettings(client, channel.guild.id);

  if (!settings.enabled) {
    throw new Error("Ative o sistema de salas VIP antes de publicar o painel.");
  }

  return channel.send({
    components: createPanel(),
    flags: MessageFlags.IsComponentsV2
  });
}

module.exports = {
  getSettings,
  createPanel,
  makeControlPanel,
  createRoom,
  getOwnedRoom,
  handleVipVoiceInteraction,
  handleVoiceRoomState,
  setupVipVoicePanel
};
