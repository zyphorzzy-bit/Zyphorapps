
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags
} = require("discord.js");

const ONLINE = {
  name: "Online",
  id: "1552007801017204736",
  animated: true
};

const ALERTA = {
  name: "alerta",
  id: "1552007804569653360",
  animated: true
};

const LOAD = {
  name: "load",
  id: "1552508772432347189",
  animated: true
};

const SYSTEMS = {
  ai: "ZYPhor AI",
  security: "Segurança",
  moderation: "Moderação",
  ranking: "Ranking",
  tickets: "Tickets",
  verification: "Verificação",
  logs: "Logs",
  partnerships: "Parcerias"
};

function getGuildData(client, guildId) {
  if (!client.data.guilds[guildId]) {
    client.data.guilds[guildId] = {
      settings: {},
      members: {},
      warnings: {}
    };
  }

  const guild = client.data.guilds[guildId];

  if (!guild.settings) guild.settings = {};
  if (!guild.members) guild.members = {};
  if (!guild.warnings) guild.warnings = {};

  if (!guild.settings.systems) {
    guild.settings.systems = {};
  }

  for (const key of Object.keys(SYSTEMS)) {
    if (typeof guild.settings.systems[key] !== "boolean") {
      guild.settings.systems[key] = false;
    }
  }

  return guild;
}

function buildPanel(client, guildId) {
  const guildData = getGuildData(client, guildId);
  const systems = guildData.settings.systems;

  const lines = Object.entries(SYSTEMS).map(([key, name]) => {
    const enabled = systems[key];

    return `${enabled ? ONLINE.id ? "<a:Online:1552007801017204736>" : "●" : "<a:alerta:1552007804569653360>"} **${name}:** ${enabled ? "Ativado" : "Desativado"}`;
  });

  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        [
          "# <:config:1580339747845574887> Configuração do ZYPhor",
          `Servidor: **${client.guilds.cache.get(guildId)?.name || guildId}**`,
          "",
          "Selecione um sistema para alterar sua configuração.",
          "",
          ...lines,
          "",
          "-# As alterações são salvas automaticamente no data.json."
        ].join("\n")
      )
    );

  const buttons = Object.entries(SYSTEMS).map(([key, name]) => {
    const enabled = systems[key];

    return new ButtonBuilder()
      .setCustomId(`zyphor:toggle:${key}`)
      .setLabel(name)
      .setEmoji(enabled ? ONLINE : ALERTA)
      .setStyle(ButtonStyle.Secondary);
  });

  const rows = [];

  for (let i = 0; i < buttons.length; i += 4) {
    rows.push(
      new ActionRowBuilder().addComponents(
        buttons.slice(i, i + 4)
      )
    );
  }

  for (const row of rows) {
    container.addActionRowComponents(row);
  }

  return container;
}

async function openConfigPanel(client, interaction) {
  const guild = interaction.guild;

  if (!guild) {
    return interaction.reply({
      content: "Este painel só funciona dentro de um servidor.",
      ephemeral: true
    });
  }

  if (
    !interaction.memberPermissions?.has("Administrator") &&
    !interaction.memberPermissions?.has("ManageGuild")
  ) {
    return interaction.reply({
      content: "Você não tem permissão para configurar este servidor.",
      ephemeral: true
    });
  }

  getGuildData(client, guild.id);

  await interaction.reply({
    components: [buildPanel(client, guild.id)],
    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
  });

  const panelMessage = await interaction.fetchReply();

  const collector = panelMessage.createMessageComponentCollector({
    time: 15 * 60 * 1000
  });

  collector.on("collect", async (buttonInteraction) => {
    try {
      if (buttonInteraction.user.id !== interaction.user.id) {
        return buttonInteraction.reply({
          content: "Este painel pertence a quem o abriu.",
          ephemeral: true
        });
      }

      if (
        !buttonInteraction.memberPermissions?.has("Administrator") &&
        !buttonInteraction.memberPermissions?.has("ManageGuild")
      ) {
        return buttonInteraction.reply({
          content: "Você não tem permissão para alterar esta configuração.",
          ephemeral: true
        });
      }

      const parts = buttonInteraction.customId.split(":");

      if (parts[0] !== "zyphor" || parts[1] !== "toggle") {
        return;
      }

      const system = parts[2];

      if (!Object.prototype.hasOwnProperty.call(SYSTEMS, system)) {
        return buttonInteraction.reply({
          content: "Sistema não encontrado.",
          ephemeral: true
        });
      }

      const guildData = getGuildData(client, guild.id);

      guildData.settings.systems[system] =
        !guildData.settings.systems[system];

      await client.saveData();

      await buttonInteraction.update({
        components: [buildPanel(client, guild.id)]
      });

    } catch (error) {
      console.error("[ZYPhor] Erro no painel:", error);

      if (!buttonInteraction.replied && !buttonInteraction.deferred) {
        await buttonInteraction.reply({
          content: "Não foi possível salvar a alteração.",
          ephemeral: true
        }).catch(() => {});
      }
    }
  });

  collector.on("end", async () => {
    console.log(
      `[ZYPhor] Painel de configuração encerrado em ${guild.id}.`
    );
  });
}

module.exports = {
  openConfigPanel,
  buildPanel,
  getGuildData,
  SYSTEMS
};
