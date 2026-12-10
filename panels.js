
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ChannelSelectMenuBuilder,
  RoleSelectMenuBuilder,
  ChannelType,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags
} = require("discord.js");

const OWNER_ID = "1533306874513068093";

const EMOJIS = {
  left: { id: "1580339789218189434", name: "voltare" },
  right: { id: "1580339787485679676", name: "voltard" },
  config: { id: "1552010601688080457", name: "config" }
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
  client.data.guilds ??= {};
  client.data.guilds[guildId] ??= {};

  const guild = client.data.guilds[guildId];

  guild.settings ??= {};
  guild.settings.systems ??= {};
  guild.settings.systemsConfig ??= {};
  guild.settings.systemsAppearance ??= {};
  guild.settings.configAccess ??= { users: [], roles: [] };

  guild.settings.configAccess.users ??= [];
  guild.settings.configAccess.roles ??= [];

  for (const key of Object.keys(SYSTEMS)) {
    if (typeof guild.settings.systems[key] !== "boolean") {
      guild.settings.systems[key] = false;
    }

    guild.settings.systemsConfig[key] ??= {
      channelId: null,
      roleId: null
    };

    guild.settings.systemsAppearance[key] ??= {
      title: SYSTEMS[key],
      description: "",
      imageUrl: ""
    };
  }

  return guild;
}

function getRoleIds(member) {
  if (member?.roles?.cache) {
    return [...member.roles.cache.keys()];
  }

  return [];
}

function canConfigure(interaction, guildData) {
  if (interaction.user.id === OWNER_ID) return true;

  if (
    interaction.memberPermissions?.has("Administrator") ||
    interaction.memberPermissions?.has("ManageGuild")
  ) return true;

  const access = guildData.settings.configAccess;
  const roles = getRoleIds(interaction.member);

  return (
    access.users.includes(interaction.user.id) ||
    access.roles.some(id => roles.includes(id))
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

function navigation(view) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("zyphor:home")
      .setEmoji(EMOJIS.left)
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("zyphor:previous")
      .setEmoji(EMOJIS.left)
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("zyphor:next")
      .setEmoji(EMOJIS.right)
      .setStyle(ButtonStyle.Secondary)
  );
}

function systemButtons(system, enabled) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`zyphor:enable:${system}`)
      .setLabel("Ativar")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(enabled),

    new ButtonBuilder()
      .setCustomId(`zyphor:disable:${system}`)
      .setLabel("Desativar")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(!enabled),

    new ButtonBuilder()
      .setCustomId(`zyphor:configure:${system}`)
      .setLabel("Configurar")
      .setEmoji(EMOJIS.config)
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`zyphor:edit:${system}`)
      .setLabel("Editar")
      .setStyle(ButtonStyle.Secondary)
  );
}

function buildPanel(client, guildId, view = { section: "home" }) {
  const guildData = getGuildData(client, guildId);
  const guildName = client.guilds.cache.get(guildId)?.name || "Servidor";

  if (view.section === "home") {
    const options = Object.entries(SYSTEMS).map(([value, label]) => ({
      label,
      value,
      description: `Abrir configurações de ${label}`
    }));

    options.push({
      label: "Permissões do painel",
      value: "permissions",
      description: "Gerenciar quem pode usar o /config"
    });

    const menu = new StringSelectMenuBuilder()
      .setCustomId("zyphor:select")
      .setPlaceholder("Selecione uma categoria")
      .addOptions(options);

    const status = Object.entries(SYSTEMS).map(([key, name]) => {
      const active = guildData.settings.systems[key];
      return `${active ? "🟢" : "⚫"} **${name}:** ${active ? "Ativado" : "Desativado"}`;
    });

    return makeContainer(
      "ZYPhor — Configurações",
      [
        `Servidor: **${guildName}**`,
        "",
        "Selecione um sistema para abrir os controles.",
        "",
        ...status,
        "",
        "-# As alterações são salvas no data.json."
      ].join("\n"),
      [new ActionRowBuilder().addComponents(menu)]
    );
  }

  if (view.section === "permissions") {
    const access = guildData.settings.configAccess;

    return makeContainer(
      "Permissões do painel",
      [
        "Escolha pessoas e cargos autorizados a usar o `/config`.",
        "",
        `**Pessoas:** ${access.users.length ? access.users.map(id => `<@${id}>`).join(", ") : "Nenhuma"}`,
        `**Cargos:** ${access.roles.length ? access.roles.map(id => `<@&${id}>`).join(", ") : "Nenhum"}`
      ].join("\n"),
      [
        new ActionRowBuilder().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId("zyphor:permission-action")
            .setPlaceholder("Gerenciar acessos")
            .addOptions([
              { label: "Limpar pessoas autorizadas", value: "clear-users" },
              { label: "Limpar cargos autorizados", value: "clear-roles" }
            ])
        ),
        new ActionRowBuilder().addComponents(
          new ChannelSelectMenuBuilder()
            .setCustomId("zyphor:unused-channel")
            .setPlaceholder(" ")
            .setDisabled(true)
        ),
        navigation(view)
      ].filter(row => row.components.length)
    );
  }

  const system = view.section;

  if (!SYSTEMS[system]) {
    return makeContainer("ZYPhor", "Categoria não encontrada.");
  }

  const enabled = guildData.settings.systems[system];
  const config = guildData.settings.systemsConfig[system];
  const appearance = guildData.settings.systemsAppearance[system];

  return makeContainer(
    SYSTEMS[system],
    [
      `Servidor: **${guildName}**`,
      "",
      `**Estado:** ${enabled ? "Ativado" : "Desativado"}`,
      `**Canal configurado:** ${config.channelId ? `<#${config.channelId}>` : "Não definido"}`,
      `**Cargo configurado:** ${config.roleId ? `<@&${config.roleId}>` : "Não definido"}`,
      "",
      `**Título:** ${appearance.title || "Padrão"}`,
      `**Descrição:** ${appearance.description || "Padrão"}`,
      "",
      "Escolha uma das quatro ações abaixo."
    ].join("\n"),
    [
      systemButtons(system, enabled),
      navigation(view)
    ]
  );
}

async function save(client) {
  if (typeof client.saveData === "function") {
    await client.saveData();
  }
}

async function openConfigPanel(client, interaction) {
  if (!interaction.guild) {
    return interaction.reply({
      content: "Este painel só funciona dentro de um servidor.",
      flags: MessageFlags.Ephemeral
    });
  }

  const guildId = interaction.guild.id;
  const guildData = getGuildData(client, guildId);

  if (!canConfigure(interaction, guildData)) {
    return interaction.reply({
      content: "Você não tem permissão para configurar este servidor.",
      flags: MessageFlags.Ephemeral
    });
  }

  const view = { section: "home" };

  await interaction.reply({
    components: [buildPanel(client, guildId, view)],
    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
  });

  const message = await interaction.fetchReply();

  const collector = message.createMessageComponentCollector({
    time: 15 * 60 * 1000
  });

  collector.on("collect", async component => {
    try {
      if (component.user.id !== interaction.user.id) {
        return component.reply({
          content: "Este painel pertence a quem o abriu.",
          flags: MessageFlags.Ephemeral
        });
      }

      const data = getGuildData(client, guildId);

      if (!canConfigure(component, data)) {
        return component.reply({
          content: "Você não tem permissão para isso.",
          flags: MessageFlags.Ephemeral
        });
      }

      const id = component.customId;

      if (id === "zyphor:home") {
        view.section = "home";
        await component.update({
          components: [buildPanel(client, guildId, view)]
        });
        return;
      }

      if (id === "zyphor:select") {
        view.section = component.values[0];
        await component.update({
          components: [buildPanel(client, guildId, view)]
        });
        return;
      }

      if (id === "zyphor:previous" || id === "zyphor:next") {
        const keys = [...Object.keys(SYSTEMS), "permissions"];
        let index = keys.indexOf(view.section);
        index += id.endsWith("next") ? 1 : -1;
        view.section = keys[(index + keys.length) % keys.length];

        await component.update({
          components: [buildPanel(client, guildId, view)]
        });
        return;
      }

      if (id.startsWith("zyphor:enable:")) {
        const system = id.split(":")[2];
        if (!SYSTEMS[system]) return;

        data.settings.systems[system] = true;
        await save(client);

        await component.update({
          components: [buildPanel(client, guildId, view)]
        });
        return;
      }

      if (id.startsWith("zyphor:disable:")) {
        const system = id.split(":")[2];
        if (!SYSTEMS[system]) return;

        data.settings.systems[system] = false;
        await save(client);

        await component.update({
          components: [buildPanel(client, guildId, view)]
        });
        return;
      }

      if (id.startsWith("zyphor:configure:")) {
        const system = id.split(":")[2];
        if (!SYSTEMS[system]) return;

        const row1 = new ActionRowBuilder().addComponents(
          new ChannelSelectMenuBuilder()
            .setCustomId(`zyphor:set-channel:${system}`)
            .setPlaceholder("Escolher canal")
            .addChannelTypes(ChannelType.GuildText)
        );

        const row2 = new ActionRowBuilder().addComponents(
          new RoleSelectMenuBuilder()
            .setCustomId(`zyphor:set-role:${system}`)
            .setPlaceholder("Escolher cargo")
        );

        await component.update({
          components: [
            makeContainer(
              `Configurar — ${SYSTEMS[system]}`,
              "Escolha o canal e o cargo que este sistema deverá usar.",
              [row1, row2, navigation(view)]
            )
          ]
        });
        return;
      }

      if (id.startsWith("zyphor:set-channel:")) {
        const system = id.split(":")[2];
        if (!SYSTEMS[system]) return;

        data.settings.systemsConfig[system].channelId =
          component.values[0];

        await save(client);

        await component.update({
          components: [buildPanel(client, guildId, view)]
        });
        return;
      }

      if (id.startsWith("zyphor:set-role:")) {
        const system = id.split(":")[2];
        if (!SYSTEMS[system]) return;

        data.settings.systemsConfig[system].roleId =
          component.values[0];

        await save(client);

        await component.update({
          components: [buildPanel(client, guildId, view)]
        });
        return;
      }

      if (id.startsWith("zyphor:edit:")) {
        const system = id.split(":")[2];
        if (!SYSTEMS[system]) return;

        const appearance = data.settings.systemsAppearance[system];

        const modal = new ModalBuilder()
          .setCustomId(`zyphor:edit-modal:${system}`)
          .setTitle(`Editar ${SYSTEMS[system]}`)
          .addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId("title")
                .setLabel("Título")
                .setStyle(TextInputStyle.Short)
                .setRequired(false)
                .setMaxLength(100)
                .setValue(appearance.title || "")
            ),
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId("description")
                .setLabel("Descrição")
                .setStyle(TextInputStyle.Paragraph)
                .setRequired(false)
                .setMaxLength(1000)
                .setValue(appearance.description || "")
            ),
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId("image")
                .setLabel("URL da imagem")
                .setStyle(TextInputStyle.Short)
                .setRequired(false)
                .setMaxLength(500)
                .setValue(appearance.imageUrl || "")
            )
          );

        await component.showModal(modal);

        const submitted = await component.awaitModalSubmit({
          time: 5 * 60 * 1000,
          filter: item => item.user.id === interaction.user.id
        }).catch(() => null);

        if (!submitted) return;

        const title = submitted.fields.getTextInputValue("title").trim();
        const description = submitted.fields.getTextInputValue("description").trim();
        const imageUrl = submitted.fields.getTextInputValue("image").trim();

        if (imageUrl && !/^https?:\/\/\S+$/i.test(imageUrl)) {
          await submitted.reply({
            content: "A URL da imagem é inválida.",
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        appearance.title = title || SYSTEMS[system];
        appearance.description = description;
        appearance.imageUrl = imageUrl;

        await save(client);

        await submitted.reply({
          content: "Edição salva no arquivo de dados.",
          flags: MessageFlags.Ephemeral
        });

        await interaction.editReply({
          components: [buildPanel(client, guildId, view)]
        }).catch(() => {});
        return;
      }

      if (id === "zyphor:permission-action") {
        const action = component.values[0];

        if (action === "clear-users") {
          data.settings.configAccess.users = [];
        }

        if (action === "clear-roles") {
          data.settings.configAccess.roles = [];
        }

        await save(client);

        await component.update({
          components: [buildPanel(client, guildId, view)]
        });
        return;
      }

    } catch (error) {
      console.error("[ZYPhor] Erro no painel:", error);

      if (!component.replied && !component.deferred) {
        await component.reply({
          content: "Ocorreu um erro ao executar essa ação.",
          flags: MessageFlags.Ephemeral
        }).catch(() => {});
      }
    }
  });

  collector.on("end", () => {
    console.log(`[ZYPhor] Painel encerrado: ${guildId}`);
  });
}

module.exports = {
  openConfigPanel,
  buildPanel,
  getGuildData,
  canConfigure,
  SYSTEMS
};
