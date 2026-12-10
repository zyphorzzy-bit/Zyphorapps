
const fs = require("node:fs");
const path = require("node:path");

const DATA_PATH = path.join(__dirname, "data.json");

const DEFAULT_DATA = {
  version: 1,

  global: {
    ownerId: "1533306874513068093",
    prefix: "z.",

    status: {
      enabled: true,
      messages: [
        "Melhorando seu servidor",
        "Protegendo sua comunidade",
        "Cuidando do seu servidor",
        "Use z.help para conhecer meus comandos"
      ]
    },

    blacklist: {},

    logs: {
      guildId: null,
      channelId: null
    }
  },

  guilds: {},
  users: {},
  instagramPosts: {},
  verificationCodes: {},
  partnerships: {},
  giveaways: {},
  cleanupQueues: {},
  usernameSuggestions: {},

  statistics: {
    totalCommands: 0,
    totalMessages: 0,
    startedAt: null
  }
};

function isObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function mergeDefaults(defaults, current) {
  if (!isObject(defaults)) {
    return current === undefined
      ? structuredClone(defaults)
      : current;
  }

  const result = isObject(current)
    ? { ...current }
    : {};

  for (const [key, defaultValue] of Object.entries(defaults)) {
    if (result[key] === undefined) {
      result[key] = structuredClone(defaultValue);
    } else if (isObject(defaultValue)) {
      result[key] = mergeDefaults(
        defaultValue,
        result[key]
      );
    }
  }

  return result;
}

function loadData() {
  if (!fs.existsSync(DATA_PATH)) {
    fs.writeFileSync(
      DATA_PATH,
      JSON.stringify(DEFAULT_DATA, null, 2),
      "utf8"
    );

    return structuredClone(DEFAULT_DATA);
  }

  let parsed;

  try {
    const content = fs.readFileSync(DATA_PATH, "utf8");
    parsed = JSON.parse(content);
  } catch (error) {
    throw new Error(
      `Não foi possível ler o data.json. Verifique o JSON antes de iniciar. Motivo: ${error.message}`
    );
  }

  if (!isObject(parsed)) {
    throw new Error(
      "O data.json precisa conter um objeto JSON válido."
    );
  }

  return ensureDataStructure(parsed);
}

function ensureDataStructure(data) {
  if (!isObject(data)) {
    throw new TypeError("Os dados recebidos são inválidos.");
  }

  const merged = mergeDefaults(DEFAULT_DATA, data);

  if (!isObject(merged.guilds)) merged.guilds = {};
  if (!isObject(merged.users)) merged.users = {};
  if (!isObject(merged.global.blacklist)) {
    merged.global.blacklist = {};
  }

  return merged;
}

function saveData(data) {
  if (!isObject(data)) {
    throw new TypeError(
      "Não foi possível salvar: os dados são inválidos."
    );
  }

  const safeData = ensureDataStructure(data);

  const temporaryPath = `${DATA_PATH}.tmp`;

  try {
    fs.writeFileSync(
      temporaryPath,
      JSON.stringify(safeData, null, 2),
      "utf8"
    );

    fs.renameSync(temporaryPath, DATA_PATH);

    return true;
  } catch (error) {
    try {
      if (fs.existsSync(temporaryPath)) {
        fs.unlinkSync(temporaryPath);
      }
    } catch {}

    throw new Error(
      `Erro ao salvar data.json: ${error.message}`
    );
  }
}

module.exports = {
  DATA_PATH,
  DEFAULT_DATA,
  loadData,
  saveData,
  ensureDataStructure
};
