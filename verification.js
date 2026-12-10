
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags,
  PermissionsBitField
} = require("discord.js");

const { saveData } = require("./config");

const EMOJI = {
  success: "<:certo:1580339742539522199>",
  error: "<:erro:1580339754694611015>",
  lock: "<:cadeado:1580339740803338300>",
  config: "<:config:1580339747845574887>",
  loading: "<a:load:1552508772432347189>"
};

function getSettings(client, guildId) {
  if (!client.data.guilds) client.data.guilds = {};
  if (!client.data.guilds[guildId]) client.data.guilds[guildId] = {};

  const guild = client.data.guilds[guildId];

  if (!guild.verification) {
    guild.verification = {
      enabled: false,
      roleId: null,
      staffRoleId: null,
      logChannelId: null,
      panelChannelId: null,
      panelMessageId: null,
      codes: [],
      requests: {},
      history: []
    };
  }

  const settings = guild.verification;

  settings.codes ||= [];
  settings.requests ||= {};
  settings.history ||= [];

  return settings;
}

function persist(client) {
  try {
    saveData(client.data);
    return true;
  } catch (error) {
    console.error("[ZYPhor] Erro ao salvar verificação:", error);
    return false;
  }
}

function makeContainer(title, description, error = false) {
  const container = new ContainerBuilder().addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `${error ? EMOJI.error : EMOJI.success} **${title}**\n${description}`
    )
  );

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2
  };
}

function createCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";

  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }

  return code;
}

function createPanelComponents() {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("zyphor_verify_code")
        .setLabel("Usar código")
        .setStyle(ButtonStyle.Secondary)
        .setEmoji("🔐"),

      new ButtonBuilder()
        .setCustomId("zyphor_verify_person")
        .setLabel("Escolher uma pessoa")
        .setStyle(ButtonStyle.Secondary)
        .setEmoji("👤")
    )
  ];
}

async function publishPanel(channel, settings) {
  const container = new ContainerBuilder().addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# ${EMOJI.lock} Verificação\n` +
      "Conclua a verificação para receber acesso ao servidor.\n\n" +
      "Escolha uma das opções abaixo. Se precisar de análise da equipe, sua solicitação ficará pendente até uma decisão."
    )
  );

  const message = await channel.send({
    components: [container, ...createPanelComponents()],
    flags: MessageFlags.IsComponentsV2
  });

  settings.panelChannelId = channel.id;
  settings.panelMessageId = message.id;

  return message;
}

async function logDecision(guild, settings, user, moderator, action, reason) {
  if (!settings.logChannelId) return;

  const channel = await guild.channels.fetch(settings.logChannelId).catch(() => null);
  if (!channel || !channel.isTextBased()) return;

  const container = new ContainerBuilder().addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `## ${EMOJI.config} Registro de verificação\n` +
      `**Membro:** ${user.tag || user.id}\n` +
      `**Decisão:** ${action}\n` +
      `**Responsável:** ${moderator.tag || moderator.id}\n` +
      `**Motivo:** ${reason || "Não informado"}\n` +
      `**Data:** <t:${Math.floor(Date.now() / 1000)}:F>`
    )
  );

  await channel.send({
    components: [container],
    flags: MessageFlags.IsComponentsV2
  }).catch(() => null);
}

async function createRequest(interaction, settings, method) {
  const existing = settings.requests[interaction.user.id];

  if (existing?.status === "pending") {
    await interaction.reply({
      ...makeContainer(
        "Solicitação pendente",
        "Você já possui uma solicitação aguardando análise da equipe.",
        true
      ),
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
    });
    return;
  }

  settings.requests[interaction.user.id] = {
    userId: interaction.user.id,
    method,
    status: "pending",
    createdAt: Date.now(),
    reviewedBy: null,
    reason: null
  };

  persist(interaction.client);

  await interaction.reply({
    ...makeContainer(
      "Solicitação enviada",
      "Sua solicitação foi registrada e está aguardando a análise da equipe."
    ),
    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
  });
}

async function handleVerificationInteraction(interaction) {
  if (!interaction.isButton() && !interaction.isModalSubmit()) return false;

  const settings = getSettings(interaction.client, interaction.guildId);

  if (interaction.customId === "zyphor_verify_code") {
    const modal = new ModalBuilder()
      .setCustomId("zyphor_verify_code_modal")
      .setTitle("Código de verificação");

    const input = new TextInputBuilder()
      .setCustomId("verification_code")
      .setLabel("Digite seu código")
      .setPlaceholder("Exemplo: ABCD1234")
      .setStyle(TextInputStyle.Short)
      .setMaxLength(10)
      .setRequired(true);

    modal.addComponents(new ActionRowBuilder().addComponents(input));

    await interaction.showModal(modal);
    return true;
  }

  if (interaction.customId === "zyphor_verify_person") {
    await createRequest(interaction, settings, "manual");
    return true;
  }

  if (interaction.customId === "zyphor_verify_code_modal") {
    const entered = interaction.fields
      .getTextInputValue("verification_code")
      .trim()
      .toUpperCase();

    const code = settings.codes.find(item =>
      item.value === entered &&
      item.enabled !== false &&
      (!item.expiresAt || item.expiresAt > Date.now()) &&
      (item.maxUses === 0 || item.uses < item.maxUses)
    );

    if (!code) {
      await interaction.reply({
        ...makeContainer(
          "Código inválido",
          "Esse código não existe, expirou ou atingiu o limite de usos.",
          true
        ),
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
      });
      return true;
    }

    const member = await interaction.guild.members.fetch(interaction.user.id);
    const role = settings.roleId
      ? await interaction.guild.roles.fetch(settings.roleId).catch(() => null)
      : null;

    if (!role) {
      await interaction.reply({
        ...makeContainer(
          "Configuração incompleta",
          "A equipe ainda não configurou o cargo de verificado.",
          true
        ),
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
      });
      return true;
    }

    await member.roles.add(role, "Verificação por código");

    code.uses++;
    settings.history.push({
      userId: member.id,
      action: "approved_code",
      code: code.value,
      timestamp: Date.now()
    });

    persist(interaction.client);

    await interaction.reply({
      ...makeContainer(
        "Verificação concluída",
        `Você recebeu o cargo **${role.name}**.`
      ),
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
    });

    await logDecision(
      interaction.guild,
      settings,
      interaction.user,
      interaction.client.user,
      "Aprovado por código",
      "Código válido"
    );

    return true;
  }

  if (
    interaction.customId.startsWith("zyphor_verify_approve:") ||
    interaction.customId.startsWith("zyphor_verify_reject:")
  ) {
    const isApproval = interaction.customId.startsWith("zyphor_verify_approve:");
    const userId = interaction.customId.split(":")[1];

    const member = await interaction.guild.members.fetch(interaction.user.id);
    const staffRole = settings.staffRoleId
      ? await interaction.guild.roles.fetch(settings.staffRoleId).catch(() => null)
      : null;

    const authorized =
      member.permissions.has(PermissionsBitField.Flags.ManageGuild) ||
      (staffRole && member.roles.cache.has(staffRole.id));

    if (!authorized) {
      await interaction.reply({
        ...makeContainer("Sem permissão", "Somente a equipe autorizada pode decidir solicitações.", true),
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
      });
      return true;
    }

    const request = settings.requests[userId];

    if (!request || request.status !== "pending") {
      await interaction.reply({
        ...makeContainer("Solicitação indisponível", "Essa solicitação já foi analisada ou não existe.", true),
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
      });
      return true;
    }

    const target = await interaction.guild.members.fetch(userId).catch(() => null);

    if (isApproval && !target) {
      await interaction.reply({
        ...makeContainer("Membro não encontrado", "O membro não está mais no servidor.", true),
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
      });
      return true;
    }

    if (isApproval) {
      const role = settings.roleId
        ? await interaction.guild.roles.fetch(settings.roleId).catch(() => null)
        : null;

      if (!role) {
        await interaction.reply({
          ...makeContainer("Cargo não configurado", "Configure o cargo de verificado antes de aprovar.", true),
          flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
        });
        return true;
      }

      await target.roles.add(role, "Verificação aprovada pela equipe");
      request.status = "approved";
    } else {
      request.status = "rejected";
    }

    request.reviewedBy = interaction.user.id;
    request.reviewedAt = Date.now();

    settings.history.push({
      userId,
      action: request.status,
      moderatorId: interaction.user.id,
      timestamp: Date.now()
    });

    persist(interaction.client);

    await interaction.update({
      ...makeContainer(
        isApproval ? "Solicitação aprovada" : "Solicitação recusada",
        `Membro: <@${userId}>\nResponsável: <@${interaction.user.id}>`
      ),
      components: [
        new ContainerBuilder().addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${isApproval ? "Aprovado" : "Recusado"}\nMembro: <@${userId}>\nResponsável: <@${interaction.user.id}>`
          )
        )
      ],
      flags: MessageFlags.IsComponentsV2
    });

    const user = await interaction.client.users.fetch(userId).catch(() => null);

    if (user) {
      await user.send(
        isApproval
          ? `Sua verificação no servidor **${interaction.guild.name}** foi aprovada.`
          : `Sua solicitação de verificação no servidor **${interaction.guild.name}** foi recusada.`
      ).catch(() => null);
    }

    await logDecision(
      interaction.guild,
      settings,
      user || { id: userId, tag: userId },
      interaction.user,
      isApproval ? "Aprovado manualmente" : "Recusado",
      "Análise da equipe"
    );

    return true;
  }

  return false;
}

async function handleVerificationMessage(client, message, args) {
  if (!message.guild || !message.member) return false;

  const settings = getSettings(client, message.guild.id);

  if (args[0] === "painel") {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
      await message.reply(makeContainer("Sem permissão", "Você precisa de Gerenciar Servidor.", true));
      return true;
    }

    const channel = message.mentions.channels.first();

    if (!channel || !channel.isTextBased()) {
      await message.reply(makeContainer("Canal inválido", "Mencione o canal onde o painel será publicado.", true));
      return true;
    }

    const panel = await publishPanel(channel, settings);
    persist(client);

    await message.reply(makeContainer("Painel publicado", `Painel criado em <#${panel.channelId}>.`));
    return true;
  }

  if (args[0] === "codigo") {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
      await message.reply(makeContainer("Sem permissão", "Você precisa de Gerenciar Servidor.", true));
      return true;
    }

    const amount = Math.max(1, Math.min(Number(args[1]) || 1, 20));
    const maxUses = Math.max(0, Number(args[2]) || 1);
    const generated = [];

    for (let i = 0; i < amount; i++) {
      let value;

      do {
        value = createCode();
      } while (settings.codes.some(code => code.value === value));

      settings.codes.push({
        value,
        uses: 0,
        maxUses,
        enabled: true,
        createdAt: Date.now(),
        expiresAt: null
      });

      generated.push(value);
    }

    persist(client);

    await message.reply(
      makeContainer(
        "Códigos criados",
        `**Quantidade:** ${amount}\n**Usos por código:** ${maxUses === 0 ? "Ilimitado" : maxUses}\n\n${generated.map(code => `\`${code}\``).join("\n")}`
      )
    );

    return true;
  }

  if (args[0] === "cargo") {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
      await message.reply(makeContainer("Sem permissão", "Você precisa de Gerenciar Servidor.", true));
      return true;
    }

    const role = message.mentions.roles.first();

    if (!role) {
      await message.reply(makeContainer("Cargo inválido", "Mencione o cargo que será dado aos membros verificados.", true));
      return true;
    }

    settings.roleId = role.id;
    persist(client);

    await message.reply(makeContainer("Cargo configurado", `Cargo de verificação: **${role.name}**.`));
    return true;
  }

  if (args[0] === "equipe") {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
      await message.reply(makeContainer("Sem permissão", "Você precisa de Gerenciar Servidor.", true));
      return true;
    }

    const role = message.mentions.roles.first();

    if (!role) {
      await message.reply(makeContainer("Cargo inválido", "Mencione o cargo autorizado a analisar verificações.", true));
      return true;
    }

    settings.staffRoleId = role.id;
    persist(client);

    await message.reply(makeContainer("Equipe configurada", `Cargo autorizado: **${role.name}**.`));
    return true;
  }

  if (args[0] === "logs") {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
      await message.reply(makeContainer("Sem permissão", "Você precisa de Gerenciar Servidor.", true));
      return true;
    }

    const channel = message.mentions.channels.first();

    if (!channel || !channel.isTextBased()) {
      await message.reply(makeContainer("Canal inválido", "Mencione o canal de logs.", true));
      return true;
    }

    settings.logChannelId = channel.id;
    persist(client);

    await message.reply(makeContainer("Logs configurados", `Registros serão enviados para ${channel}.`));
    return true;
  }

  return false;
}

async function handleVerification(client, message, command, args) {
  if (command !== "verificacao" && command !== "verificação") return false;
  return handleVerificationMessage(client, message, args);
}

module.exports = {
  getSettings,
  createCode,
  publishPanel,
  handleVerification,
  handleVerificationMessage,
  handleVerificationInteraction
};
