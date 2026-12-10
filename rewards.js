
function getSettings(client, guildId) {
  client.data.guilds ??= {};
  client.data.guilds[guildId] ??= {};

  const guild = client.data.guilds[guildId];

  guild.rewards ??= {
    enabled: false,
    rewards: {},
    claimed: {}
  };

  guild.rewards.rewards ??= {};
  guild.rewards.claimed ??= {};

  return guild.rewards;
}

async function save(client) {
  if (typeof client.saveData === "function") {
    await client.saveData();
  }
}

function normalizeLevel(level) {
  const value = Number(level);

  if (!Number.isInteger(value) || value < 1 || value > 10000) {
    throw new Error("O nível precisa ser um número inteiro entre 1 e 10000.");
  }

  return value;
}

async function addReward(client, guildId, level, roleId) {
  const settings = getSettings(client, guildId);
  const normalizedLevel = normalizeLevel(level);

  if (typeof roleId !== "string" || !roleId) {
    throw new Error("Cargo inválido.");
  }

  settings.rewards[String(normalizedLevel)] = {
    level: normalizedLevel,
    roleId,
    createdAt: Date.now()
  };

  await save(client);
  return settings.rewards[String(normalizedLevel)];
}

async function removeReward(client, guildId, level) {
  const settings = getSettings(client, guildId);
  const normalizedLevel = normalizeLevel(level);

  const removed = delete settings.rewards[String(normalizedLevel)];

  await save(client);
  return removed;
}

function getRewards(client, guildId) {
  const settings = getSettings(client, guildId);

  return Object.values(settings.rewards)
    .sort((a, b) => a.level - b.level);
}

function getMemberLevel(memberId, guildData) {
  const ranking = guildData?.ranking ?? {};
  const profile = ranking.users?.[memberId] ?? {};

  return Number(profile.level ?? 0);
}

async function deliverReward(member, reward, settings) {
  const role = member.guild.roles.cache.get(reward.roleId);

  if (!role) {
    return {
      success: false,
      reason: "O cargo configurado não existe mais."
    };
  }

  if (member.roles.cache.has(role.id)) {
    return {
      success: true,
      reason: "O membro já possui o cargo."
    };
  }

  if (!role.editable) {
    return {
      success: false,
      reason: "O cargo está acima do cargo do bot ou não pode ser gerenciado."
    };
  }

  await member.roles.add(role, `Recompensa por alcançar o nível ${reward.level}.`);

  return {
    success: true,
    reason: "Cargo entregue."
  };
}

async function checkMemberRewards(member, client) {
  const settings = getSettings(client, member.guild.id);

  if (!settings.enabled) return [];

  const guildData = client.data.guilds?.[member.guild.id];
  const level = getMemberLevel(member.id, guildData);

  const delivered = [];

  for (const reward of getRewards(client, member.guild.id)) {
    if (level < reward.level) continue;

    const key = `${member.id}:${reward.level}`;

    if (settings.claimed[key]) continue;

    const result = await deliverReward(member, reward, settings);

    if (result.success) {
      settings.claimed[key] = {
        roleId: reward.roleId,
        deliveredAt: Date.now()
      };
    }

    delivered.push({
      level: reward.level,
      ...result
    });
  }

  await save(client);
  return delivered;
}

async function configure(client, guildId, options = {}) {
  const settings = getSettings(client, guildId);

  if (typeof options.enabled === "boolean") {
    settings.enabled = options.enabled;
  }

  await save(client);
  return settings;
}

function registerRewards(client) {
  client.on("guildMemberAdd", async member => {
    try {
      await checkMemberRewards(member, client);
    } catch (error) {
      console.error("[REWARDS] Erro ao verificar recompensas:", error);
    }
  });
}

module.exports = {
  registerRewards,
  configure,
  getSettings,
  addReward,
  removeReward,
  getRewards,
  checkMemberRewards
};
