import {
  InteractionResponseType,
  MessageComponentTypes,
  ButtonStyleTypes,
  InteractionResponseFlags
} from "discord-interactions"
import {
  randomHexColor,
  limpiarTeams,
  reiniciarContador,
  reiniciarJugadoresFake
} from "../../utils.js"
import { getGuildGameState, limpiarPlayersPorGuild, messagePlay_2 } from "../message_component/play.js"
import { EmbedBuilder, PermissionsBitField, Routes } from "discord.js";
import {
  clearGuildPlayLanguage, getGuildPlayLanguage, getPartidaActiva, getCollectedMessagePorGuild, setGuildPlayLanguage,
  setPartidaActiva, setGameCreator, clearGameCreator, clearCollectedMessagePorGuild, setCollectedMessagePorGuild,
  clearPlayMessageFetcherPorGuild, setPlayMessageFetcherPorGuild,
  setGameChannelPorGuild, clearGameChannelPorGuild,
  setTimerPorGuild,
  clearTimerPorGuild
} from "../../app.js"
import { getModeLabel, tPlay } from "../play_i18n.js";
import { Timer } from "../../hg/clases.js";
import logger from "../../logger.js";

function getDiscordErrorDetails(error) {
  return {
    name: error.name,
    message: error.message,
    code: error.code,
    status: error.status,
    method: error.method,
    url: error.url
  };
}

function getPermissionFlags(permissions) {
  if (!permissions) return null;

  return {
    viewChannel: permissions.has(PermissionsBitField.Flags.ViewChannel),
    sendMessages: permissions.has(PermissionsBitField.Flags.SendMessages),
    readMessageHistory: permissions.has(PermissionsBitField.Flags.ReadMessageHistory),
    sendMessagesInThreads: permissions.has(PermissionsBitField.Flags.SendMessagesInThreads)
  };
}

function getBotChannelPermissions(channel, client) {
  if (typeof channel.permissionsFor !== "function") return null;

  return getPermissionFlags(channel.permissionsFor(client.user));
}

export function play4(req, res, partidaActiva, client) {
  let color = randomHexColor();
  if (partidaActiva.activa == 0) {

    partidaActiva.activa = 1;
    //console.log(req.body);
    //setTimeout(desactivarComando(req,client),3000);
    // Send a message into the channel where command was triggered from
    return res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: "Se ha iniciado una nueva partida de Los Juegos del Hambre",

        // Buttons are inside of action rows
        components: [
          {
            type: MessageComponentTypes.ACTION_ROW,
            components: [
              {
                type: MessageComponentTypes.BUTTON,
                // Value for your app to identify the button
                custom_id: "my_button",
                label: "Unirse a la batalla",
                style: ButtonStyleTypes.PRIMARY
              },
              {
                type: MessageComponentTypes.BUTTON,
                // Value for your app to identify the button
                custom_id: "my_button_begin",
                label: "Comenzar",
                style: ButtonStyleTypes.SUCCESS
              }
            ],
          },
        ],

        embeds: [new EmbedBuilder()
          .setColor(color)
          .setDescription(`Jugadores unidos`)
          .setFooter({ text: 'RobbieBot 2026 — Lynn & Yugito', iconURL: 'https://cdn.top.gg/teams/855310968584753152/3e377abbe4e44f5ef1babbd6f8484e5a387c08cdc4bbb763c6e22a6c0eb1b663.webp' })
        ],

      },
    });

    //enviar

  } else {

    res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: `Ya hay una partida en curso`,
        flags: InteractionResponseFlags.EPHEMERAL
      }
    })

  }
  //await setTimeout(10000);

  /*  const timeout = 3000;
    const buttonIndex = data.components.findIndex(component => component.custom_id === 'my_button');
      setTimeout(() => {
        // disable the button
        console.log(buttonIndex);
          data.components[buttonIndex].disabled = true;
        }, timeout);*/
}

export function play6(req, res, partidaActiva, client) {
  let color = randomHexColor();
  const channel = client.channels.cache.get(`${req.body.channel_id}`);
  if (partidaActiva.activa == 0) {

    partidaActiva.activa = 1;
    //console.log(req.body);
    //setTimeout(desactivarComando(req,client),3000);
    // Send a message into the channel where command was triggered from
    res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: "Se ha iniciado una nueva partida de Los Juegos del Hambre",

      },
    })

    channel.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      components: [
        {
          type: MessageComponentTypes.ACTION_ROW,
          components: [
            {
              type: MessageComponentTypes.BUTTON,
              // Value for your app to identify the button
              custom_id: "my_button",
              label: "Unirse a la batalla",
              style: ButtonStyleTypes.PRIMARY
            },
            {
              type: MessageComponentTypes.BUTTON,
              // Value for your app to identify the button
              custom_id: "my_button_begin",
              label: "Comenzar",
              style: ButtonStyleTypes.SUCCESS
            }
          ],
        },
      ],

      embeds: [new EmbedBuilder()
        .setColor(color)
        .setDescription(`Jugadores unidos`)
        .setFooter({ text: 'RobbieBot 2026 — Lynn & Yugito', iconURL: 'https://cdn.top.gg/teams/855310968584753152/3e377abbe4e44f5ef1babbd6f8484e5a387c08cdc4bbb763c6e22a6c0eb1b663.webp' })
      ]
    }
    );

    //enviar

  } else {

    res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: `Ya hay una partida en curso`,
        flags: InteractionResponseFlags.EPHEMERAL
      }
    })

  }
  //await setTimeout(10000);

  /*  const timeout = 3000;
    const buttonIndex = data.components.findIndex(component => component.custom_id === 'my_button');
      setTimeout(() => {
        // disable the button
        console.log(buttonIndex);
          data.components[buttonIndex].disabled = true;
        }, timeout);*/
}

const sendMessage = async (res, message) => {
  try {
    const sentMessage = await new Promise((resolve, reject) => {
      res.status(200).send(message, (error, sentMessage) => {
        if (error) {
          reject(error);
        } else {
          resolve(sentMessage);
        }
      });
    });
    const messageId = sentMessage.id;
    // console.log(`Sent message with ID ${messageId}`);
  } catch (error) {
    console.error(`Error sending message: ${error}`);
  }
}


///ESTE SI!!!!!!!!!!!!!!
///
///
///
///
export async function play(req, res, client, selectedLanguage, autoStartDelay = 600000) {
  let color = randomHexColor();
  let idTimeout;
  const unixTimestamp = Math.floor((Date.now()+autoStartDelay) / 1000);
  const channelId = req.body.channel_id;
  const cachedChannel = client.channels.cache.get(channelId);

  const channel = cachedChannel ?? await client.channels.fetch(channelId).catch(error => {
        logger.error("Failed to resolve channel for /play", {
          interactionId: req.body.id,
          guildId: req.body.guild_id,
          channelId,
          error: getDiscordErrorDetails(error)
        });
        return null;
    });

  if (!channel) {
      logger.error("Could not resolve channel for /play", {
        interactionId: req.body.id,
        guildId: req.body.guild_id,
        channelId
      });
      return;
  }

  const guildId = req.body.guild_id || req.body.channel?.guild_id || channel?.guildId || "global";
  const language = selectedLanguage || getGuildPlayLanguage(guildId);
  const botPermissions = getBotChannelPermissions(channel, client);
  const appPermissions = req.body.app_permissions == null
    ? null
    : new PermissionsBitField(BigInt(req.body.app_permissions));

  logger.info("Resolved channel for /play", {
    interactionId: req.body.id,
    guildId,
    channelId: channel.id,
    channelType: channel.type,
    resolution: cachedChannel ? "cache" : "rest",
    appPermissions: req.body.app_permissions ?? null,
    appPermissionFlags: getPermissionFlags(appPermissions),
    botPermissions
  });

  setGuildPlayLanguage(language, guildId);

  if (getPartidaActiva(guildId) == 0) {

    let messagee = await res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: tPlay(language, "game_started", { time: unixTimestamp }),

        // Buttons are inside of action rows
        components: [
          {
            type: MessageComponentTypes.ACTION_ROW,
            components: [
              {
                type: MessageComponentTypes.BUTTON,
                // Value for your app to identify the button
                custom_id: "my_button",
                label: tPlay(language, "join_button"),
                style: ButtonStyleTypes.PRIMARY
              },
              {
                type: MessageComponentTypes.BUTTON,
                // Value for your app to identify the button
                custom_id: "my_button_begin",
                label: tPlay(language, "begin_button"),
                style: ButtonStyleTypes.SUCCESS
              },
              {
                type: MessageComponentTypes.BUTTON,
                // Value for your app to identify the button
                custom_id: "my_button_slow_mode",
                label: getModeLabel(language, false),
                style: ButtonStyleTypes.SECONDARY
              }
            ],
          },
        ],

        embeds: [new EmbedBuilder()
          .setColor(color)
          .setDescription(tPlay(language, "joined_players"))
          .setFooter({ text: 'RobbieBot 2026 — Lynn & Yugito', iconURL: 'https://cdn.top.gg/teams/855310968584753152/3e377abbe4e44f5ef1babbd6f8484e5a387c08cdc4bbb763c6e22a6c0eb1b663.webp' })
        ],

      },
    })

    setPartidaActiva(1, guildId);
    setGameCreator(req.body.member.user.id, guildId);
    setGameChannelPorGuild(channel.id, guildId);

    const timer = new Timer();
    setTimerPorGuild(timer, guildId);
    timer.startTimer(async function () {
      const message = getCollectedMessagePorGuild(guildId);
      await timerCallback(req, client, channel, idTimeout, guildId, message);
    }, autoStartDelay);

    let message;
    let messageFetchFailed = false;
    let pendingMessageFetch;
    const fetchOriginalMessage = async () => {
      if (pendingMessageFetch) return pendingMessageFetch;

      const request = client.rest.get(
        Routes.webhookMessage(req.body.application_id, req.body.token, "@original"),
        { auth: false }
      );
      pendingMessageFetch = request;

      try {
        return await request;
      } finally {
        if (pendingMessageFetch === request) {
          pendingMessageFetch = null;
        }
      }
    };
    setPlayMessageFetcherPorGuild(fetchOriginalMessage, guildId);

    try {
      message = await fetchOriginalMessage();
    } catch (error) {
      logger.error("Failed to fetch the original /play message", {
        interactionId: req.body.id,
        guildId,
        error: getDiscordErrorDetails(error)
      });
      messageFetchFailed = true;
    }

    if (getPartidaActiva(guildId) === 0) {
      return messagee;
    }

    if (message?.id) {
      setCollectedMessagePorGuild(message, guildId);
      clearPlayMessageFetcherPorGuild(guildId);
    } else if (!messageFetchFailed) {
      logger.error("Discord returned an invalid original /play message", {
        interactionId: req.body.id,
        guildId
      });
    }

    logger.info("Game planned", {
      guildId,
      autoStartDelay,
      unixTimestamp
    });

    return messagee;

  } else {

    return res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: tPlay(language, "already_running"),
        flags: InteractionResponseFlags.EPHEMERAL
      }
    })

  }

}

export async function timerCallback(req, client, channel, msgid, guildId, message) {
  logger.info("Auto-start timer fired", {
    interactionId: req.body.id,
    guildId,
    channelId: channel.id,
    messageId: message?.id ?? null,
    channelType: channel.type,
    playerCount: getGuildGameState(guildId).players.length,
    appPermissionsAtPlay: req.body.app_permissions ?? null,
    botPermissionsFromCache: getBotChannelPermissions(channel, client)
  });
  messagePlay_2(req, client, message?.id ?? null, { autoPlay: true, channel }).catch(error => {
    logger.error("Auto-start failed with an unexpected error", {
      interactionId: req.body.id,
      guildId,
      channelId: channel.id,
      messageId: message?.id ?? null,
      error: getDiscordErrorDetails(error)
    });
  });
  clearTimerPorGuild(guildId);
}

export async function play7(req, res, partidaActiva, client) {
  const channel = client.channels.cache.get(`${req.body.channel_id}`);
  let color = randomHexColor();
  let result;
  if (partidaActiva.activa == 0) {

    partidaActiva.activa = 1;

    // Send a message into the channel where command was triggered from
    result = res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: "Se ha iniciado una nueva partida de Los Juegos del Hambre",

        // Buttons are inside of action rows
        components: [
          {
            type: MessageComponentTypes.ACTION_ROW,
            components: [
              {
                type: MessageComponentTypes.BUTTON,
                // Value for your app to identify the button
                custom_id: "my_button",
                label: "Unirse a la batalla",
                style: ButtonStyleTypes.PRIMARY
              },
              {
                type: MessageComponentTypes.BUTTON,
                // Value for your app to identify the button
                custom_id: "my_button_begin",
                label: "Comenzar",
                style: ButtonStyleTypes.SUCCESS
              }
            ],
          },
        ],

        embeds: [new EmbedBuilder()
          .setColor(color)
          .setDescription(`Jugadores unidos`)
          .setFooter({ text: 'RobbieBot 2026 — Lynn & Yugito', iconURL: 'https://cdn.top.gg/teams/855310968584753152/3e377abbe4e44f5ef1babbd6f8484e5a387c08cdc4bbb763c6e22a6c0eb1b663.webp' })
        ],

      },
    });

    //console.log(result.req.body);

    //enviar

  } else {

    res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: `Ya hay una partida en curso`,
        flags: InteractionResponseFlags.EPHEMERAL
      }
    })

  }
  //await setTimeout(10000);

  /*  const timeout = 3000;
    const buttonIndex = data.components.findIndex(component => component.custom_id === 'my_button');
      setTimeout(() => {
        // disable the button
        console.log(buttonIndex);
          data.components[buttonIndex].disabled = true;
        }, timeout);*/
  //console.log(result);

  /*setTimeout(async function () { await desactivarComando(req,client,result.req.body.id,partidaActiva);
             },3000);*/

  /*client.on('ready', async () => {
  try {
    const channel = await client.channels.fetch('channel_id');
    console.log(`Fetched channel: ${channel.name}`);
  } catch (error) {
    console.error(error);
  }
});*/

  //const message = await channel.messages.fetch(res.id);
  //console.log(message);
  return result;
}

export function play2(req, res, partidaActiva, client) {
  let color = randomHexColor();
  let result;
  if (partidaActiva.activa == 0) {

    partidaActiva.activa = 1;
    // console.log(req.body);
    //setTimeout(desactivarComando(req,client),3000);
    // Send a message into the channel where command was triggered from
    result = res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: "Se ha iniciado una nueva partida de Los Juegos del Hambre",

        // Buttons are inside of action rows
        components: [
          {
            type: MessageComponentTypes.ACTION_ROW,
            components: [
              {
                type: MessageComponentTypes.BUTTON,
                // Value for your app to identify the button
                custom_id: "my_button",
                label: "Unirse a la batalla",
                style: ButtonStyleTypes.PRIMARY
              },
              {
                type: MessageComponentTypes.BUTTON,
                // Value for your app to identify the button
                custom_id: "my_button_begin",
                label: "Comenzar",
                style: ButtonStyleTypes.SUCCESS
              }
            ],
          },
        ],

        embeds: [new EmbedBuilder()
          .setColor(color)
          .setDescription(`Jugadores unidos`)
          .setFooter({ text: 'RobbieBot 2026 — Lynn & Yugito', iconURL: 'https://cdn.top.gg/teams/855310968584753152/3e377abbe4e44f5ef1babbd6f8484e5a387c08cdc4bbb763c6e22a6c0eb1b663.webp' })
        ],

      },
    }).then((msg) => {

      setTimeout(msg.edit(req.body.message.id, {
        components: [
          {
            type: MessageComponentTypes.ACTION_ROW,
            components: [
              {
                type: MessageComponentTypes.BUTTON,
                custom_id: "my_button",
                label: "Unirse a la batalla",
                style: ButtonStyleTypes.PRIMARY,
                disabled: true
              },
              {
                type: MessageComponentTypes.BUTTON,
                custom_id: "my_button_begin",
                label: "Comenzar",
                style: ButtonStyleTypes.SUCCESS,
                disabled: true
              }
            ],
          },
        ]
      }), 3000);
    });

    //enviar

  } else {

    res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: `Ya hay una partida en curso`,
        flags: InteractionResponseFlags.EPHEMERAL
      }
    })

  }

  return result;

}

async function desactivarComando1(req, client, msgid) {
  const channel = client.channels.cache.get(`${req.body.channel_id}`);
  //const messageFetched = Array.from(await channel.messages.fetch({ limit: 1 }));
  const messageFetched = await channel.messages.fetch({ limit: 1 });
  //console.log(req.body);
  // console.log(messageFetched.keys().next().value);
  channel.messages.edit(messageFetched.keys().next().value, {
    components: [
      {
        type: MessageComponentTypes.ACTION_ROW,
        components: [
          {
            type: MessageComponentTypes.BUTTON,
            custom_id: "my_button",
            label: "Unirse a la batalla",
            style: ButtonStyleTypes.PRIMARY,
            disabled: true
          },
          {
            type: MessageComponentTypes.BUTTON,
            custom_id: "my_button_begin",
            label: "Comenzar",
            style: ButtonStyleTypes.SUCCESS,
            disabled: true
          }
        ],
      },
    ]
  });

}

async function desactivarComando2(req, client, msgid, partidaActiva) {
  const channel = client.channels.cache.get(`${req.body.channel_id}`);
  //const messageFetched = Array.from(await channel.messages.fetch({ limit: 1 }));
  const messageFetched = await channel.messages.fetch({ limit: 1 });
  //const botLastMessage = messagesFetched.find(msg => msg.author.id === '1067669524192702464');

  //console.log(messageFetched.id);
  //console.log(botLastMessage.keys().next().value);
  channel.messages.edit(messageFetched.keys().next().value, {
    content: "Se ha acabado el tiempo de espera. Por favor inicia una nueva partida.",

    // Buttons are inside of action rows
    components: [
      {
        type: MessageComponentTypes.ACTION_ROW,
        components: [
          {
            type: MessageComponentTypes.BUTTON,
            // Value for your app to identify the button
            custom_id: "my_button",
            label: "Unirse a la batalla",
            style: ButtonStyleTypes.PRIMARY,
            disabled: true
          },
          {
            type: MessageComponentTypes.BUTTON,
            // Value for your app to identify the button
            custom_id: "my_button_begin",
            label: "Comenzar",
            style: ButtonStyleTypes.SUCCESS,
            disabled: true
          }
        ],
      },
    ]
  });
  partidaActiva.activa = 0;
}

function limpiarConstantesYMaps(guildId) {
    let state = getGuildGameState(guildId);
    limpiarPlayersPorGuild(guildId);
    reiniciarContador(state);
    limpiarTeams(state.teams);
    reiniciarJugadoresFake();
    setPartidaActiva(0, guildId);
    clearGameCreator(guildId);
    clearGuildPlayLanguage(guildId);
    clearCollectedMessagePorGuild(guildId);
    clearPlayMessageFetcherPorGuild(guildId);
    clearGameChannelPorGuild(guildId);
}

export async function desactivarComando(channelId, msgid, guildId, client, existingChannel) {
  logger.info("Cleaning up timed-out game", { guildId, channelId, messageId: msgid });
  //const messageFetched = await channel.messages.fetch(msgid);
  //console.log(messageFetched.components);
  if (getPartidaActiva(guildId) === 1) {  //si es 1 está en espera, si es 2 ya comenzó
    const language = getGuildPlayLanguage(guildId);
    const cachedChannel = client.channels.cache.get(channelId);
    const channelSource = existingChannel ? "existing-object" : cachedChannel ? "cache" : "rest";
    const channel = existingChannel ?? cachedChannel ?? await client.channels.fetch(channelId).catch(error => {
      logger.error("Failed to resolve channel during timeout cleanup", {
        guildId,
        channelId,
        messageId: msgid,
        resolution: "rest",
        error: getDiscordErrorDetails(error)
      });
      return null;
    });

    if (!channel) {
      logger.error("Timeout cleanup skipped because the channel is unavailable", {
        guildId,
        channelId,
        messageId: msgid,
        existingChannelProvided: Boolean(existingChannel)
      });
      limpiarConstantesYMaps(guildId);
      return;
    }

    logger.info("Resolved channel during timeout cleanup", {
      guildId,
      channelId,
      messageId: msgid,
      resolution: channelSource,
      channelType: channel.type,
      botPermissionsFromCache: getBotChannelPermissions(channel, client)
    });

    try {
      await channel.messages.edit(msgid, {
      content: tPlay(language, "wait_timeout"),

      // Buttons are inside of action rows
      components: [
        {
          type: MessageComponentTypes.ACTION_ROW,
          components: [
            {
              type: MessageComponentTypes.BUTTON,
              // Value for your app to identify the button
              custom_id: "my_button",
              label: tPlay(language, "join_button"),
              style: ButtonStyleTypes.PRIMARY,
              disabled: true
            },
            {
              type: MessageComponentTypes.BUTTON,
              // Value for your app to identify the button
              custom_id: "my_button_begin",
              label: tPlay(language, "begin_button"),
              style: ButtonStyleTypes.SUCCESS,
              disabled: true
            }
          ],
        },
      ]
      });
    } catch (error) {
      logger.error("Failed to edit timeout message", {
        guildId,
        channelId,
        messageId: msgid,
        error: getDiscordErrorDetails(error)
      });
    }

  limpiarConstantesYMaps(guildId);
  }
}


export function partidaEnCurso(req, res, client) {
  const guildId = req.body.guild_id || req.body.channel?.guild_id || "global";
  const language = getGuildPlayLanguage(guildId);
  res.send({
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      content: tPlay(language, "already_running"),
      flags: InteractionResponseFlags.EPHEMERAL
    }
  })
}