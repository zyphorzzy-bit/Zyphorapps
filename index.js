
const {
  Client,
  GatewayIntentBits,
  Partials
} = require("discord.js");

const {
  loadData,
  saveData
} = require("./config");

const commands = require("./commands");
const events = require("./events");
const moderation = require("./moderation");

const antiNuke = require("./antinuke");
const antiBot = require("./antibot");
const antiRaid = require("./antiraid");
const rewards = require("./rewards");
const giveaway = require("./giveaway");

const TOKEN = process.env.DISCORD_TOKEN;

if (!TOKEN) {
  console.error("[ZYPhor] DISCORD_TOKEN não foi configurado.");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.DirectMessages
  ],
  partials: [
    Partials.Channel,
    Partials.Message,
    Partials.User
  ]
});

try {
  client.data = loadData();
} catch (error) {
  console.error("[ZYPhor] Erro ao carregar os dados:", error);
  process.exit(1);
}

client.ownerId = client.data.global.ownerId;

client.saveData = async function () {
  return saveData(client.data);
};

function registerMessageCommands() {
  client.on("messageCreate", async message => {
    try {
      if (message.author.bot) return;

      const prefix = client.data.global.prefix || "z.";

      if (message.content.startsWith(prefix)) {
        const content = message.content
          .slice(prefix.length)
          .trim();

        if (content) {
          const args = content.split(/\s+/);
          const command = args.shift().toLowerCase();

          const handled = await moderation.handleModeration(
            client,
            message,
            command,
            args
          );

          if (handled) return;
        }
      }

      await commands.handleMessage(client, message);

    } catch (error) {
      console.error("[ZYPhor] Erro nos comandos:", error);
    }
  });
}

function registerCommandInteractions() {
  client.on("interactionCreate", async interaction => {
    try {
      await commands.handleInteraction(client, interaction);
    } catch (error) {
      console.error("[ZYPhor] Erro nas interações:", error);
    }
  });
}

function registerSecuritySystems() {
  antiNuke.registerAntiNuke(client);
  antiBot.registerAntiBot(client);
  antiRaid.registerAntiRaid(client);
  rewards.registerRewards(client);
}

function startRotatingStatus() {
  if (typeof commands.updateBotStatus !== "function") {
    console.error("[ZYPhor] Sistema de status não encontrado.");
    return;
  }

  const global = client.data.global;

  if (!global.status) {
    global.status = {
      enabled: true,
      current: 0,
      messages: [
        "Use /config para configurar",
        "Use z.help para ver os comandos",
        "Protegendo sua comunidade",
        "Melhorando seu servidor",
        "Novidades chegando...",
        "Diversão e segurança para todos",
        "Seu servidor, suas regras",
        "ZYPhor cuidando de tudo"
      ]
    };
  }

  if (!Array.isArray(global.status.messages)) {
    global.status.messages = ["Melhorando seu servidor"];
  }

  if (global.status.messages.length === 0) {
    global.status.messages.push("Melhorando seu servidor");
  }

  commands.updateBotStatus(client);

  if (client.statusInterval) {
    clearInterval(client.statusInterval);
  }

  client.statusInterval = setInterval(async () => {
    try {
      const status = client.data.global.status;

      if (!status.enabled || !status.messages.length) return;

      status.current =
        (Number(status.current || 0) + 1) %
        status.messages.length;

      await commands.updateBotStatus(client);
      await client.saveData();

    } catch (error) {
      console.error("[ZYPhor] Erro ao atualizar status:", error);
    }
  }, 60 * 1000);

  if (client.statusInterval.unref) {
    client.statusInterval.unref();
  }
}

async function start() {
  try {
    events.registerEvents(client);

    registerMessageCommands();
    registerCommandInteractions();
    registerSecuritySystems();

    client.once("ready", async () => {
      console.log("--------------------------------");
      console.log(`[ZYPhor] Conectado como ${client.user.tag}`);
      console.log(`[ZYPhor] Servidores: ${client.guilds.cache.size}`);
      console.log("--------------------------------");

      try {
        await commands.registerSlashCommands(client);
      } catch (error) {
        console.error("[ZYPhor] Erro ao registrar /config:", error);
      }

      startRotatingStatus();

      giveaway.startGiveawayScheduler(client);

      try {
        await client.saveData();
      } catch (error) {
        console.error("[ZYPhor] Erro ao salvar dados:", error);
      }
    });

    client.on("guildCreate", async () => {
      console.log(
        `[ZYPhor] Novo servidor. Total: ${client.guilds.cache.size}`
      );
      await client.saveData().catch(() => {});
    });

    client.on("guildDelete", async () => {
      console.log(
        `[ZYPhor] Saiu de um servidor. Total: ${client.guilds.cache.size}`
      );
      await client.saveData().catch(() => {});
    });

    client.on("error", error => {
      console.error("[ZYPhor] Erro do Discord:", error);
    });

    await client.login(TOKEN);

  } catch (error) {
    console.error("[ZYPhor] Falha ao iniciar:", error);
    process.exit(1);
  }
}

process.on("unhandledRejection", error => {
  console.error("[ZYPhor] Erro não tratado:", error);
});

start();
