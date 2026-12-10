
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
      console.error("[ZYPhor] Erro no comando /config:", error);
    }
  });
}

function registerSecuritySystems() {
  antiNuke.registerAntiNuke(client);
  antiBot.registerAntiBot(client);
  antiRaid.registerAntiRaid(client);
  rewards.registerRewards(client);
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

      giveaway.startGiveawayScheduler(client);

      try {
        await client.saveData();
      } catch (error) {
        console.error("[ZYPhor] Erro ao salvar dados:", error);
      }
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
