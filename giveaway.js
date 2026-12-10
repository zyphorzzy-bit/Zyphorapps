
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MessageFlags,
  PermissionsBitField
} = require("discord.js");

const { saveData } = require("./config");

const JOIN_ID = "zyphor_giveaway_join";
const CREATE_ID = "zyphor_giveaway_create";

function getGiveawayData(client, guildId) {
  const guildData = client.data.guilds[guildId];

  if (!guildData.giveaways) {
    guildData.giveaways = {
      enabled: false,
      items: {},
      history: []
    };
  }

  const data = guildData.giveaways;

  if (!data.items) data.items = {};
  if (!Array.isArray(data.history)) data.history = [];

  return data;
}

function save(client) {
  saveData(client.data);
}

function parseDuration(value) {
  const match = String(value).trim().match(/^(\d+)(m|h|d)$/i);

  if (!match) return null;

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();

  if (amount < 1) return null;

  const multiplier = {
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000
  }[unit];

  const duration = amount * multiplier;

  if (duration < 60 * 1000 || duration > 30 * 24 * 60 * 60 * 1000) {
    return null;
  }

  return duration;
}

function makeGiveawayContainer(giveaway) {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# Sorteio: ${giveaway.prize}\n` +
      `${giveaway.description || "Participe para concorrer!"}\n\n` +
      `**Organizador:** <@${giveaway.hostId}>\n` +
      `**Vencedores:** ${giveaway.winnerCount}\n` +
      `**Participantes:** ${giveaway.participants.length}\n` +
      `**Encerramento:** <t:${Math.floor(giveaway.endsAt / 1000)}:R>\n` +
      `**Status:** ${giveaway.ended ? "Encerrado" : "Aberto"}`
    )
  );

  container.addSeparatorComponents(new SeparatorBuilder());

  return container;
}

function makeGiveawayButtons(id, ended = false) {
  const row = new ActionRowBuilder();

  row.addComponents(
    new ButtonBuilder()
      .setCustomId(`${JOIN_ID}:${id}`)
      .setLabel(ended ? "Sorteio encerrado" : "Participar")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(ended)
  );

  return row;
}

function createGiveawayModal() {
  const modal = new ModalBuilder()
    .setCustomId("zyphor_giveaway_modal")
    .setTitle("Criar sorteio");

  const prize = new TextInputBuilder()
    .setCustomId("prize")
    .setLabel("Prêmio")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(100)
    .setRequired(true);

  const description = new TextInputBuilder()
    .setCustomId("description")
    .setLabel("Descrição")
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(1000)
    .setRequired(false);

  const duration = new TextInputBuilder()
    .setCustomId("duration")
    .setLabel("Duração (exemplo: 30m, 2h, 1d)")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(10)
    .setRequired(true);

  const winners = new TextInputBuilder()
    .setCustomId("winners")
    .setLabel("Quantidade de vencedores")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(2)
    .setRequired(true);

  const channel = new TextInputBuilder()
    .setCustomId("channel")
    .setLabel("ID do canal de publicação")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(25)
    .setRequired(true);

  modal.addComponents(
    new ActionRowBuilder().addComponents(prize),
    new ActionRowBuilder().addComponents(description),
    new ActionRowBuilder().addComponents(duration),
    new ActionRowBuilder().addComponents(winners),
    new ActionRowBuilder().addComponents(channel)
  );

  return modal;
}

async function createGiveaway(interaction, client) {
  const data = getGiveawayData(client, interaction.guild.id);

  if (!data.enabled) {
    await interaction.reply({
      content: "O sistema de sorteios está desativado.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  if (!interaction.member.permissions.has(
    PermissionsBitField.Flags.ManageGuild
  )) {
    await interaction.reply({
      content: "Você não tem permissão para criar sorteios.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const prize = interaction.fields.getTextInputValue("prize").trim();
  const description = interaction.fields.getTextInputValue("description").trim();
  const duration = parseDuration(
    interaction.fields.getTextInputValue("duration")
  );
  const winnerCount = Number(
    interaction.fields.getTextInputValue("winners")
  );
  const channelId = interaction.fields.getTextInputValue("channel").trim();

  if (!duration) {
    await interaction.reply({
      content: "Duração inválida. Use formatos como 30m, 2h ou 1d.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  if (!Number.isInteger(winnerCount) || winnerCount < 1 || winnerCount > 20) {
    await interaction.reply({
      content: "A quantidade de vencedores deve ser entre 1 e 20.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const channel = await interaction.guild.channels
    .fetch(channelId)
    .catch(() => null);

  if (!channel || !channel.isTextBased()) {
    await interaction.reply({
      content: "Canal de publicação inválido.",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const id = `${Date.now()}-${interaction.user.id}`;

  const giveaway = {
    id,
    prize,
    description,
    hostId: interaction.user.id,
    channelId,
    messageId: null,
    winnerCount,
    participants: [],
    createdAt: Date.now(),
    endsAt: Date.now() + duration,
    ended: false,
    winners: []
  };

  const message = await channel.send({
    components: [
      makeGiveawayContainer(giveaway),
      makeGiveawayButtons(id)
    ],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }
  });

  giveaway.messageId = message.id;
  data.items[id] = giveaway;

  save(client);

  await interaction.reply({
    content: `Sorteio publicado em ${channel}.`,
    flags: MessageFlags.Ephemeral
  });
}

async function refreshGiveawayMessage(client, guildId, giveaway) {
  const channel = await client.channels
    .fetch(giveaway.channelId)
    .catch(() => null);

  if (!channel || !channel.isTextBased()) return;

  const message = await channel.messages
    .fetch(giveaway.messageId)
    .catch(() => null);

  if (!message) return;

  await message.edit({
    components: [
      makeGiveawayContainer(giveaway),
      makeGiveawayButtons(giveaway.id, giveaway.ended)
    ],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }
  }).catch(() => null);
}

function chooseWinners(participants, count) {
  const pool = [...participants];
  const winners = [];

  while (pool.length && winners.length < count) {
    const index = Math.floor(Math.random() * pool.length);
    winners.push(pool.splice(index, 1)[0]);
  }

  return winners;
}

async function endGiveaway(client, guildId, giveaway) {
  if (giveaway.ended) return;

  giveaway.ended = true;
  giveaway.winners = chooseWinners(
    giveaway.participants,
    giveaway.winnerCount
  );
  giveaway.finishedAt = Date.now();

  const data = getGiveawayData(client, guildId);

  data.history.push({
    id: giveaway.id,
    prize: giveaway.prize,
    winners: giveaway.winners,
    participants: giveaway.participants.length,
    finishedAt: giveaway.finishedAt
  });

  data.history = data.history.slice(-100);

  save(client);

  await refreshGiveawayMessage(client, guildId, giveaway);

  const channel = await client.channels
    .fetch(giveaway.channelId)
    .catch(() => null);

  if (channel && channel.isTextBased()) {
    const winnerText = giveaway.winners.length
      ? giveaway.winners.map(id => `<@${id}>`).join(", ")
      : "Nenhum participante.";

    await channel.send({
      components: [
        new ContainerBuilder().addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `# Resultado do sorteio\n` +
            `**Prêmio:** ${giveaway.prize}\n` +
            `**Vencedores:** ${winnerText}\n` +
            `**Participantes:** ${giveaway.participants.length}`
          )
        )
      ],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: {
        users: giveaway.winners
      }
    });
  }
}

async function processExpiredGiveaways(client) {
  for (const [guildId, guildData] of Object.entries(client.data.guilds)) {
    const data = guildData.giveaways;

    if (!data?.items) continue;

    for (const giveaway of Object.values(data.items)) {
      if (!giveaway.ended && Date.now() >= giveaway.endsAt) {
        await endGiveaway(client, guildId, giveaway);
      }
    }
  }
}

async function rerollGiveaway(client, guildId, giveawayId, actor) {
  const data = getGiveawayData(client, guildId);
  const giveaway = data.items[giveawayId];

  if (!giveaway || !giveaway.ended) {
    throw new Error("Sorteio não encontrado ou ainda aberto.");
  }

  const winners = chooseWinners(
    giveaway.participants.filter(id =>
      !giveaway.winners.includes(id)
    ),
    giveaway.winnerCount
  );

  if (!winners.length) {
    throw new Error("Não existem outros participantes para um novo sorteio.");
  }

  giveaway.winners = winners;
  giveaway.rerolledBy = actor.id;
  giveaway.rerolledAt = Date.now();

  save(client);

  await refreshGiveawayMessage(client, guildId, giveaway);

  return winners;
}

async function handleGiveawayInteraction(interaction, client) {
  if (!interaction.guild) return false;

  const data = getGiveawayData(client, interaction.guild.id);

  if (interaction.isButton()) {
    if (interaction.customId === CREATE_ID) {
      await interaction.showModal(createGiveawayModal());
      return true;
    }

    const [action, id] = interaction.customId.split(":");

    if (action !== JOIN_ID) return false;

    const giveaway = data.items[id];

    if (!giveaway || giveaway.ended) {
      await interaction.reply({
        content: "Este sorteio já foi encerrado.",
        flags: MessageFlags.Ephemeral
      });
      return true;
    }

    if (Date.now() >= giveaway.endsAt) {
      await endGiveaway(client, interaction.guild.id, giveaway);

      await interaction.reply({
        content: "O prazo deste sorteio terminou.",
        flags: MessageFlags.Ephemeral
      });
      return true;
    }

    const index = giveaway.participants.indexOf(interaction.user.id);

    if (index === -1) {
      giveaway.participants.push(interaction.user.id);
    } else {
      giveaway.participants.splice(index, 1);
    }

    save(client);

    await refreshGiveawayMessage(
      client,
      interaction.guild.id,
      giveaway
    );

    await interaction.reply({
      content: index === -1
        ? "Sua participação foi registrada!"
        : "Sua participação foi cancelada.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  if (
    interaction.isModalSubmit() &&
    interaction.customId === "zyphor_giveaway_modal"
  ) {
    await createGiveaway(interaction, client);
    return true;
  }

  return false;
}

function startGiveawayScheduler(client) {
  if (client.giveawaySchedulerStarted) return;

  client.giveawaySchedulerStarted = true;

  processExpiredGiveaways(client).catch(console.error);

  setInterval(() => {
    processExpiredGiveaways(client).catch(console.error);
  }, 30 * 1000);
}

module.exports = {
  getGiveawayData,
  createGiveaway,
  endGiveaway,
  processExpiredGiveaways,
  rerollGiveaway,
  handleGiveawayInteraction,
  startGiveawayScheduler
};
