
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  UserSelectMenuBuilder,
  RoleSelectMenuBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags
} = require("discord.js");

const OWNER_ID = "1533306874513068093";

const EMOJIS = {
  left: { id: "1580339789218189434", name: "voltare" },
  right: { id: "1580339787485679676", name: "voltard" }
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
  if (!client.data.guilds) client.data.guilds = {};

  if (!client.data.guilds[guildId]) {
    client.data.guilds[guildId] = {};
  }

  const guild = client.data.guilds[guildId];

  if (!guild.settings) guild.settings = {};
  if (!guild.members) guild.members = {};
  if (!guild.warnings) guild.warnings = {};

  if (!guild.settings.systems) {
    guild.settings.systems = {};
  }

  if (!guild.settings.configAccess) {
    guild.settings.configAccess = {
      users: [],
      roles: []
    };
  }

  if (!Array.isArray(guild.settings.configAccess.users)) {
    guild.settings.configAccess.users = [];
  }

  if (!Array.isArray(guild.settings.configAccess.roles)) {
    guild.settings.configAccess.roles = [];
  }

  for (const key of Object.keys(SYSTEMS)) {
    if (typeof guild.settings.systems[key] !== "boolean") {
      guild.settings.systems[key] = false;
    }
  }

  return guild;
}

function getMemberRoleIds(member) {
  if (!member) return [];

  if (member.roles?.cache) {
    return [...member.roles.cache.keys()];
  }

  if (Array.isArray(member.roles)) {
    return member.roles;
  }

  return [];
}

function canConfigure(interaction, guildData) {
  if (interaction.user.id === OWNER_ID) return true;

  if (
    interaction.memberPermissions?.has("Administrator") ||
    interaction.memberPermissions?.has("ManageGuild")
  ) {
    return true;
  }

  const access = guildData.settings.configAccess;
  const roleIds = getMemberRoleIds(interaction.member);

  return (
    access.users.includes(interaction.user.id) ||
    access.roles.some(id => roleIds.includes(id))
  );
}

function makeContainer(title, description, rows = []) {
  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${title}\n${description}`
      )
    );

  for (const row of rows) {
    container.addActionRowComponents(row);
  }

  return container;
}

function makeNavigation(view) {
  const row = new ActionRowBuilder();

  row.addComponents(
    new ButtonBuilder()
      .setCustomId("zyphor:back")
      .setEmoji(EMOJIS.left)
      .setStyle(ButtonStyle.Secondary)
  );

  if (view.section !== "home") {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId("zyphor:previous")
        .setEmoji(EMOJIS.left)
        .setStyle(ButtonStyle.Secondary)
    );

    row.addComponents(
      new ButtonBuilder()
        .setCustomId("zyphor:next")
        .setEmoji(EMOJIS.right)
        .setStyle(ButtonStyle.Secondary)
    );
  }

  return row;
}

function buildPanel(client, guildId, view = { section: "home", page: 0 }) {
  const guildData = getGuildData(client, guildId);
  const guildName = client.guilds.cache.get(guildId)?.name || guildId;

  const systemOptions = Object.entries(SYSTEMS).map(([key, name]) => ({
    label: name,
    value: key,
    description: `Configurar ${name}`
  }));

  systemOptions.push({
    label: "Permissões do painel",
    value: "permissions",
    description: "Escolher quem pode usar o /config"
  });

  const systemMenu = new StringSelectMenuBuilder()
    .setCustomId("zyphor:select")
    .setPlaceholder("Selecione o que deseja configurar")
    .addOptions(systemOptions);

  const rows = [
    new ActionRowBuilder().addComponents(systemMenu)
  ];

  if (view.section === "home") {
    const statusLines = Object.entries(SYSTEMS).map(([key, name]) => {
      const enabled = guildData.settings.systems[key];

      return `**${name}:** ${enabled ? "Ativado" : "Desativado"}`;
    });

    return makeContainer(
      "ZYPhor — Configurações",
      [
        `Servidor: **${guildName}**`,
        "",
        "Escolha uma categoria no menu abaixo.",
        "",
        ...statusLines,
        "",
        "-# As alterações são salvas automaticamente."
      ].join("\n"),
      rows
    );
  }

  if (view.section === "permissions") {
    const access = guildData.settings.configAccess;

    rows.push(
      new ActionRowBuilder().addComponents(
        new UserSelectMenuBuilder()
          .setCustomId("zyphor:adduser")
          .setPlaceholder("Adicionar pessoa autorizada")
          .setMinValues(1)
          .setMaxValues(1)
      )
    );

    rows.push(
      new ActionRowBuilder().addComponents(
        new RoleSelectMenuBuilder()
          .setCustomId("zyphor:addrole")
          .setPlaceholder("Adicionar cargo autorizado")
          .setMinValues(1)
          .setMaxValues(1)
      )
    );

    rows.push(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId("zyphor:clearaccess")
          .setPlaceholder("Gerenciar permissões")
          .addOptions([
            {
              label: "Remover todas as pessoas",
              value: "users"
            },
            {
              label: "Remover todos os cargos",
              value: "roles"
            }
          ])
      )
    );

    rows.push(makeNavigation(view));

    return makeContainer(
      "Permissões do /config",
      [
        "Escolha pessoas ou cargos que poderão configurar este servidor.",
        "",
        `**Pessoas autorizadas:** ${access.users.length}`,
        access.users.length
          ? access.users.map(id => `<@${id}>`).join(", ")
          : "Nenhuma pessoa adicionada.",
        "",
        `**Cargos autorizados:** ${access.roles.length}`,
        access.roles.length
          ? access.roles.map(id => `<@&${id}>`).join(", ")
          : "Nenhum cargo adicionado.",
        "",
        "-# O acesso ao painel global z.painel continua exclusivo do dono global."
      ].join("\n"),
      rows
    );
  }

  if (Object.prototype.hasOwnProperty.call(SYSTEMS, view.section)) {
    const name = SYSTEMS[view.section];
    const enabled = guildData.settings.systems[view.section];

    rows.push(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`zyphor:status:${view.section}`)
          .setPlaceholder("Escolha o estado do sistema")
          .addOptions([
            {
              label: "Ativar",
              value: "on",
              description: `Ativar ${name}`,
              default: enabled
            },
            {
              label: "Desativar",
              value: "off",
              description: `Desativar ${name}`,
              default: !enabled
            }
          ])
      )
    );

    rows.push(makeNavigation(view));

    return makeContainer(
      `Configurar — ${name}`,
      [
        `Servidor: **${guildName}**`,
        "",
        `**Estado atual:** ${enabled ? "Ativado" : "Desativado"}`,
        "",
        "Use o menu para alterar o estado deste sistema.",
        "",
        "-# As alterações são salvas automaticamente."
      ].join("\n"),
      rows
    );
  }

  return makeContainer(
    "ZYPhor — Configurações",
    "Categoria não encontrada.",
    [makeNavigation({ section: "home" })]
  );
}

async function saveAndUpdate(client, interaction, guildId, view) {
  await client.saveData();

  await interaction.editReply({
    components: [buildPanel(client, guildId, view)]
  });
}

async function openConfigPanel(client, interaction) {
  const guild = interaction.guild;

  if (!guild) {
    return interaction.reply({
      content: "Este painel só funciona dentro de um servidor.",
      ephemeral: true
    });
  }

  const guildData = getGuildData(client, guild.id);

  if (!canConfigure(interaction, guildData)) {
    return interaction.reply({
      content: "Você não tem permissão para configurar este servidor.",
      ephemeral: true
    });
  }

  const view = {
    section: "home",
    page: 0
  };

  await interaction.reply({
    components: [buildPanel(client, guild.id, view)],
    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
  });

  const panelMessage = await interaction.fetchReply();

  const collector = panelMessage.createMessageComponentCollector({
    time: 15 * 60 * 1000
  });

  collector.on("collect", async component => {
    try {
      if (component.user.id !== interaction.user.id) {
        return component.reply({
          content: "Este painel pertence a quem o abriu.",
          ephemeral: true
        });
      }

      const currentData = getGuildData(client, guild.id);

      if (!canConfigure(component, currentData)) {
        return component.reply({
          content: "Você não tem permissão para alterar esta configuração.",
          ephemeral: true
        });
      }

      await component.deferUpdate();

      const id = component.customId;

      if (id === "zyphor:back") {
        view.section = "home";
        view.page = 0;
      }

      else if (id === "zyphor:previous") {
        const keys = [...Object.keys(SYSTEMS), "permissions"];
        const index = keys.indexOf(view.section);
        view.section = keys[(index - 1 + keys.length) % keys.length];
      }

      else if (id === "zyphor:next") {
        const keys = [...Object.keys(SYSTEMS), "permissions"];
        const index = keys.indexOf(view.section);
        view.section = keys[(index + 1) % keys.length];
      }

      else if (id === "zyphor:select") {
        const selected = component.values[0];

        if (
          selected !== "permissions" &&
          !Object.prototype.hasOwnProperty.call(SYSTEMS, selected)
        ) {
          return saveAndUpdate(client, component, guild.id, view);
        }

        view.section = selected;
      }

      else if (id.startsWith("zyphor:status:")) {
        const system = id.split(":")[2];
        const value = component.values[0];

        if (!Object.prototype.hasOwnProperty.call(SYSTEMS, system)) {
          return saveAndUpdate(client, component, guild.id, view);
        }

        currentData.settings.systems[system] = value === "on";
      }

      else if (id === "zyphor:adduser") {
        const userId = component.values[0];

        if (!currentData.settings.configAccess.users.includes(userId)) {
          currentData.settings.configAccess.users.push(userId);
        }
      }

      else if (id === "zyphor:addrole") {
        const roleId = component.values[0];

        if (!currentData.settings.configAccess.roles.includes(roleId)) {
          currentData.settings.configAccess.roles.push(roleId);
        }
      }

      else if (id === "zyphor:clearaccess") {
        const type = component.values[0];

        if (type === "users") {
          currentData.settings.configAccess.users = [];
        }

        if (type === "roles") {
          currentData.settings.configAccess.roles = [];
        }
      }

      await saveAndUpdate(client, component, guild.id, view);

    } catch (error) {
      console.error("[ZYPhor] Erro no painel de configuração:", error);

      await component.editReply({
        components: [
          makeContainer(
            "Erro ao salvar",
            "Não foi possível salvar essa alteração. Tente novamente."
          )
        ]
      }).catch(() => {});
    }
  });

  collector.on("end", () => {
    console.log(
      `[ZYPhor] Painel de configuração encerrado em ${guild.id}.`
    );
  });
}

module.exports = {
  openConfigPanel,
  buildPanel,
  getGuildData,
  canConfigure,
  SYSTEMS
};
