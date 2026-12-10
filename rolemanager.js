
const {
  PermissionsBitField,
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags
} = require("discord.js");

const { saveData } = require("./config");

function getRoleManagerData(client, guildId) {
  const guildData = client.data.guilds[guildId];

  if (!guildData.roleManager) {
    guildData.roleManager = {
      enabled: false,
      roles: {},
      history: []
    };
  }

  const data = guildData.roleManager;

  if (!data.roles) data.roles = {};
  if (!Array.isArray(data.history)) data.history = [];

  return data;
}

function save(client) {
  saveData(client.data);
}

function isAuthorized(member) {
  return member.permissions.has(
    PermissionsBitField.Flags.ManageRoles
  ) || member.permissions.has(
    PermissionsBitField.Flags.Administrator
  );
}

function getRoleConfiguration(client, guildId, roleId) {
  const data = getRoleManagerData(client, guildId);

  if (!data.roles[roleId]) {
    data.roles[roleId] = {
      enabled: false,
      limit: 0,
      assignedByBot: true
    };
  }

  return data.roles[roleId];
}

async function countMembersWithRole(guild, roleId) {
  await guild.members.fetch();

  return guild.members.cache.filter(member =>
    member.roles.cache.has(roleId)
  ).size;
}

async function configureRole(client, guildId, roleId, options = {}) {
  const data = getRoleConfiguration(client, guildId, roleId);

  if (typeof options.enabled === "boolean") {
    data.enabled = options.enabled;
  }

  if (options.limit !== undefined) {
    const limit = Number(options.limit);

    if (!Number.isInteger(limit) || limit < 0) {
      throw new Error("O limite deve ser zero ou um número inteiro positivo.");
    }

    data.limit = limit;
  }

  save(client);

  return data;
}

async function assignRole(client, member, roleId, actor) {
  const guild = member.guild;
  const data = getRoleManagerData(client, guild.id);

  if (!data.enabled) {
    throw new Error("O gerenciador de cargos está desativado.");
  }

  if (!actor || !isAuthorized(actor)) {
    throw new Error("Você não tem permissão para gerenciar cargos.");
  }

  const config = data.roles[roleId];

  if (!config || !config.enabled) {
    throw new Error("Este cargo não está configurado para distribuição.");
  }

  const role = await guild.roles.fetch(roleId).catch(() => null);

  if (!role || role.id === guild.id || !role.editable) {
    throw new Error("O bot não consegue gerenciar este cargo.");
  }

  if (member.roles.cache.has(roleId)) {
    throw new Error("Este membro já possui o cargo.");
  }

  if (config.limit > 0) {
    const currentCount = await countMembersWithRole(guild, roleId);

    if (currentCount >= config.limit) {
      throw new Error("O limite de membros deste cargo foi atingido.");
    }
  }

  await member.roles.add(role, `Cargo distribuído por ${actor.user.tag}`);

  data.history.push({
    action: "add",
    roleId,
    userId: member.id,
    actorId: actor.id,
    date: Date.now()
  });

  data.history = data.history.slice(-300);

  save(client);

  return true;
}

async function removeRole(client, member, roleId, actor) {
  const guild = member.guild;
  const data = getRoleManagerData(client, guild.id);

  if (!actor || !isAuthorized(actor)) {
    throw new Error("Você não tem permissão para gerenciar cargos.");
  }

  const role = await guild.roles.fetch(roleId).catch(() => null);

  if (!role || role.id === guild.id || !role.editable) {
    throw new Error("O bot não consegue gerenciar este cargo.");
  }

  if (!member.roles.cache.has(roleId)) {
    throw new Error("Este membro não possui esse cargo.");
  }

  await member.roles.remove(role, `Cargo removido por ${actor.user.tag}`);

  data.history.push({
    action: "remove",
    roleId,
    userId: member.id,
    actorId: actor.id,
    date: Date.now()
  });

  data.history = data.history.slice(-300);

  save(client);

  return true;
}

async function getRoleStatus(client, guild, roleId) {
  const data = getRoleManagerData(client, guild.id);
  const config = data.roles[roleId];

  if (!config) {
    throw new Error("Cargo não configurado.");
  }

  const role = await guild.roles.fetch(roleId).catch(() => null);

  if (!role) {
    throw new Error("Cargo não encontrado.");
  }

  const current = await countMembersWithRole(guild, roleId);

  return {
    roleId,
    name: role.name,
    enabled: config.enabled,
    limit: config.limit,
    current,
    available: config.limit > 0
      ? Math.max(0, config.limit - current)
      : null
  };
}

async function handleRoleManagerCommand(message, client, args) {
  if (!message.guild) return false;

  if (args[0] !== "status" || !args[1]) {
    return false;
  }

  if (!isAuthorized(message.member)) {
    await message.reply("Você não tem permissão para consultar cargos.");
    return true;
  }

  try {
    const roleId = args[1].replace(/[<@&>]/g, "");

    const status = await getRoleStatus(
      client,
      message.guild,
      roleId
    );

    const container = new ContainerBuilder();

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# Gerenciador de cargos\n` +
        `**Cargo:** <@&${status.roleId}>\n` +
        `**Ativo:** ${status.enabled ? "Sim" : "Não"}\n` +
        `**Membros atuais:** ${status.current}\n` +
        `**Limite:** ${status.limit || "Sem limite"}\n` +
        `**Vagas disponíveis:** ${status.available ?? "Ilimitadas"}`
      )
    );

    await message.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    });

  } catch (error) {
    await message.reply(`Erro: ${error.message}`);
  }

  return true;
}

module.exports = {
  getRoleManagerData,
  configureRole,
  assignRole,
  removeRole,
  getRoleStatus,
  handleRoleManagerCommand
};
