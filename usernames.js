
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
  MessageFlags
} = require("discord.js");

const PREFIX = "zyphor_usernames";

function getSettings(client, guildId) {
  client.data.guilds ??= {};
  client.data.guilds[guildId] ??= {};

  const guild = client.data.guilds[guildId];

  guild.usernames ??= {
    enabled: false,
    channelId: null,
    cooldownMs: 60000,
    history: {},
    requests: {}
  };

  guild.usernames.history ??= {};
  guild.usernames.requests ??= {};

  return guild.usernames;
}

async function save(client) {
  if (typeof client.saveData === "function") {
    await client.saveData();
  }
}

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function generateNames(options = {}) {
  const style = options.style || "mixed";
  const quantity = Math.max(1, Math.min(10, Number(options.quantity) || 5));

  const words = [
    "zy", "nova", "dark", "pixel", "ghost",
    "storm", "frost", "night", "void", "echo",
    "raven", "shadow", "spark", "cloud", "zen"
  ];

  const numbers = [
    "07", "13", "21", "27", "99",
    "404", "777", "808", "01", "x"
  ];

  const results = new Set();

  while (results.size < quantity) {
    const first = randomItem(words);
    const second = randomItem(words);
    const number = randomItem(numbers);

    let name;

    if (style === "short") {
      name = `${first}${number}`.slice(0, 12);
    } else if (style === "numbers") {
      name = `${first}${Math.floor(Math.random() * 9000) + 1000}`;
    } else if (style === "exclusive") {
      name = `${first}_${second}`;
    } else if (style === "long") {
      name = `${first}_${second}_${number}`;
    } else {
      const formats = [
        `${first}${number}`,
        `${first}_${second}`,
        `${second}${number}`,
        `${first}.${second}`,
        `${first}_${number}`
      ];

      name = randomItem(formats);
    }

    results.add(name.toLowerCase());
  }

  return [...results];
}

function makePanel() {
  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        "## Gerador de nomes\n" +
        "Gere sugestões de nomes curtos, longos, exclusivos ou com números.\n\n" +
        "As sugestões não garantem disponibilidade."
      )
    )
    .addSeparatorComponents(new SeparatorBuilder());

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`${PREFIX}:generate`)
      .setLabel("Gerar nomes")
      .setStyle(ButtonStyle.Secondary)
  );

  return {
    components: [container, row],
    flags: MessageFlags.IsComponentsV2
  };
}

function makeResult(names) {
  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        "## Sugestões geradas\n\n" +
        names.map((name, index) => `**${index + 1}.** \`${name}\``).join("\n") +
        "\n\nVerifique manualmente se o nome está disponível."
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        "O gerador não reserva nomes nem acessa contas."
      )
    );

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2
  };
}

function openGeneratorModal(interaction) {
  const modal = new ModalBuilder()
    .setCustomId(`${PREFIX}:modal`)
    .setTitle("Gerar nomes");

  const style = new TextInputBuilder()
    .setCustomId("style")
    .setLabel("Estilo: short, numbers, exclusive, long ou mixed")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setValue("mixed")
    .setMaxLength(12);

  const quantity = new TextInputBuilder()
    .setCustomId("quantity")
    .setLabel("Quantidade (1 a 10)")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setValue("5")
    .setMaxLength(2);

  modal.addComponents(
    new ActionRowBuilder().addComponents(style),
    new ActionRowBuilder().addComponents(quantity)
  );

  return interaction.showModal(modal);
}

async function handleGenerate(interaction, client) {
  const settings = getSettings(client, interaction.guild.id);

  if (!settings.enabled) {
    return interaction.reply({
      content: "O gerador de nomes está desativado.",
      flags: MessageFlags.Ephemeral
    });
  }

  const lastRequest = settings.requests[interaction.user.id] || 0;
  const remaining = settings.cooldownMs - (Date.now() - lastRequest);

  if (remaining > 0) {
    return interaction.reply({
      content: `Aguarde ${Math.ceil(remaining / 1000)} segundos para gerar novamente.`,
      flags: MessageFlags.Ephemeral
    });
  }

  return openGeneratorModal(interaction);
}

async function handleModal(interaction, client) {
  const settings = getSettings(client, interaction.guild.id);

  if (!settings.enabled) {
    return interaction.reply({
      content: "O gerador está desativado.",
      flags: MessageFlags.Ephemeral
    });
  }

  const style = interaction.fields.getTextInputValue("style")
    .trim()
    .toLowerCase();

  const quantity = Number(
    interaction.fields.getTextInputValue("quantity").trim()
  );

  const allowedStyles = [
    "short",
    "numbers",
    "exclusive",
    "long",
    "mixed"
  ];

  if (!allowedStyles.includes(style)) {
    return interaction.reply({
      content: "Estilo inválido. Escolha short, numbers, exclusive, long ou mixed.",
      flags: MessageFlags.Ephemeral
    });
  }

  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
    return interaction.reply({
      content: "A quantidade precisa ser entre 1 e 10.",
      flags: MessageFlags.Ephemeral
    });
  }

  const names = generateNames({ style, quantity });

  settings.requests[interaction.user.id] = Date.now();

  settings.history[interaction.user.id] ??= [];
  settings.history[interaction.user.id].push({
    names,
    style,
    createdAt: Date.now()
  });

  settings.history[interaction.user.id] =
    settings.history[interaction.user.id].slice(-20);

  await save(client);

  return interaction.reply({
    ...makeResult(names),
    flags: MessageFlags.Ephemeral
  });
}

async function handleInteraction(interaction, client) {
  if (!interaction.guild) return;

  if (
    interaction.isButton() &&
    interaction.customId === `${PREFIX}:generate`
  ) {
    return handleGenerate(interaction, client);
  }

  if (
    interaction.isModalSubmit() &&
    interaction.customId === `${PREFIX}:modal`
  ) {
    return handleModal(interaction, client);
  }
}

async function configure(client, guildId, options = {}) {
  const settings = getSettings(client, guildId);

  if (typeof options.enabled === "boolean") {
    settings.enabled = options.enabled;
  }

  if ("channelId" in options) {
    settings.channelId = options.channelId;
  }

  if (Number.isInteger(options.cooldownMs)) {
    settings.cooldownMs = Math.max(
      10000,
      Math.min(3600000, options.cooldownMs)
    );
  }

  await save(client);
  return settings;
}

async function publishPanel(channel) {
  if (!channel?.isTextBased()) {
    throw new Error("Canal de texto inválido.");
  }

  return channel.send(makePanel());
}

function registerUsernames(client) {
  client.on("interactionCreate", async interaction => {
    try {
      await handleInteraction(interaction, client);
    } catch (error) {
      console.error("[USERNAMES] Erro:", error);

      if (interaction.isRepliable()) {
        const payload = {
          content: "Ocorreu um erro no gerador de nomes.",
          flags: MessageFlags.Ephemeral
        };

        if (interaction.deferred || interaction.replied) {
          await interaction.followUp(payload).catch(() => {});
        } else {
          await interaction.reply(payload).catch(() => {});
        }
      }
    }
  });
}

module.exports = {
  registerUsernames,
  configure,
  getSettings,
  generateNames,
  makePanel,
  publishPanel,
  handleInteraction
};
