import { InteractionResponseType, InteractionResponseFlags, MessageComponentTypes, ButtonStyleTypes } from "discord-interactions";
import { PermissionsBitField } from "discord.js";
import {
  clearGuildPlayLanguage, getGuildPlayLanguage, setPartidaActiva, getGameCreator, clearGameCreator,
  getGameChannelPorGuild, getCollectedMessagePorGuild, getPartidaActiva, clearCollectedMessagePorGuild, clearGameChannelPorGuild,
  clearPlayMessageFetcherPorGuild, getPlayMessageFetcherPorGuild, setCollectedMessagePorGuild,
  getTimerPorGuild,
  clearTimerPorGuild
} from "../../app.js";
import { getGuildGameState, resetGuildGameState } from "../message_component/play.js";
import { reiniciarContador, reiniciarJugadoresFake, limpiarTeams } from "../../utils.js";
import { tPlay } from "../play_i18n.js";
import { limpiarPlayersPorGuild } from "../message_component/play.js"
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
  if (typeof channel?.permissionsFor !== "function") return null;

  return getPermissionFlags(channel.permissionsFor(client.user));
}

function hasStopPermission(req, guildId) {
  const isCreator = req.body.member?.user?.id === getGameCreator(guildId);
  if (isCreator) return true;

  const permissions = req.body.member?.permissions;
  if (!permissions) return false;

  const permissionValue = BigInt(permissions);
  const admin = BigInt(PermissionsBitField.Flags.Administrator);
  const manageGuild = BigInt(PermissionsBitField.Flags.ManageGuild);

  return (permissionValue & admin) !== 0n || (permissionValue & manageGuild) !== 0n;
}

function limpiarConstantesYMaps(guildId) {
  let state = getGuildGameState(guildId);
  const timer = getTimerPorGuild(guildId);
  
  if(timer){
    timer.stopTimer();
  }

  clearTimerPorGuild(guildId);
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

// funcion duplicada de play.js, pero es lo que hay para una beta
async function desactivarComando(msgid, guildId, client, interactionId) {
  logger.info("Cleaning up stopped game", {
    interactionId,
    guildId,
    channelId: getGameChannelPorGuild(guildId),
    messageId: msgid
  });
  //const messageFetched = await channel.messages.fetch(msgid);
  //console.log(messageFetched.components);
  if (getPartidaActiva(guildId) === 1) {  //si es 1 está en espera, si es 2 ya comenzó
    const language = getGuildPlayLanguage(guildId);

    const savedChannelId = getGameChannelPorGuild(guildId);
    if (!savedChannelId) {
        logger.error("Stop cleanup skipped because no game channel is stored", {
          guildId,
          messageId: msgid
        });
        limpiarConstantesYMaps(guildId)
        return;
    }

    const cachedChannel = client.channels.cache.get(savedChannelId);
    const channelSource = cachedChannel ? "cache" : "rest";
    const channel = cachedChannel ?? await client.channels.fetch(savedChannelId).catch(error => {
        logger.error("Failed to resolve channel during stop cleanup", {
          guildId,
          channelId: savedChannelId,
          messageId: msgid,
          resolution: "rest",
          error: getDiscordErrorDetails(error)
        });
        limpiarConstantesYMaps(guildId);
        return null;
    });

    if (!channel) {
        logger.error("Stop cleanup skipped because the channel is unavailable", {
          guildId,
          channelId: savedChannelId,
          messageId: msgid
        });
        limpiarConstantesYMaps(guildId)
        return;
    }

    if (!msgid) {
        logger.error("Stop cleanup skipped because no game message is stored", {
          interactionId,
          guildId,
          channelId: savedChannelId
        });
        limpiarConstantesYMaps(guildId);
        return;
    }

    logger.info("Resolved channel during stop cleanup", {
      guildId,
      channelId: savedChannelId,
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
        logger.error("Failed to edit message during stop cleanup", {
          guildId,
          channelId: savedChannelId,
          messageId: msgid,
          error: getDiscordErrorDetails(error)
        });
    }
  }

  limpiarConstantesYMaps(guildId);
}

export async function stop(req, res, client) {
  const guildId = req.body.guild_id || req.body.channel?.guild_id || "global";
  const language = getGuildPlayLanguage(guildId);
  const interactionId = req.body.id;
  const channelId = req.body.channel_id || getGameChannelPorGuild(guildId) || null;
  const appPermissions = req.body.app_permissions == null
    ? null
    : new PermissionsBitField(BigInt(req.body.app_permissions));
  let nick;
  if (hasStopPermission(req, guildId)) {

    if (req.body.member.nick == null) {
      if (req.body.member.user.global_name == null) {
        //el nombre en la guild y global son nulos. Uso su username
        nick = req.body.member.user.username;
      } else {
        //el nombre en la guild es nulo, uso su nombre global
        nick = req.body.member.user.global_name;
      }
    } else {
      //uso el nombre en la guild
      nick = req.body.member.nick;
    }

    const collectedMessage = getCollectedMessagePorGuild(guildId);
    let messageId = collectedMessage?.id ?? null;

    logger.info("Game stop requested", {
      interactionId,
      guildId,
      channelId,
      messageId,
      stoppedById: req.body.member?.user?.id,
      stoppedBy: nick,
      gameCreatorId: getGameCreator(guildId),
      partidaActiva: getPartidaActiva(guildId),
      appPermissions: req.body.app_permissions ?? null,
      appPermissionFlags: getPermissionFlags(appPermissions)
    });

    res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: tPlay(language, "stop_by_staff", { nick }),
      }
    });

    const timer = getTimerPorGuild(guildId);
    if (timer) {
      timer.stopTimer();
    }

    if (!messageId) {
      const fetchPlayMessage = getPlayMessageFetcherPorGuild(guildId);
      if (fetchPlayMessage) {
        try {
          const message = await fetchPlayMessage();
          if (message?.id) {
            setCollectedMessagePorGuild(message, guildId);
            messageId = message.id;
          }
        } catch (error) {
          logger.error("Failed to recover the original /play message during stop cleanup", {
            interactionId,
            guildId,
            channelId,
            error: getDiscordErrorDetails(error)
          });
        }
      }
    }

    await desactivarComando(messageId, guildId, client, interactionId);
    resetGuildGameState(guildId);

  } else {
    logger.warn("Game stop denied", {
      interactionId,
      guildId,
      channelId,
      deniedUserId: req.body.member?.user?.id,
      appPermissions: req.body.app_permissions ?? null,
      appPermissionFlags: getPermissionFlags(appPermissions)
    });

    res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: tPlay(language, "stop_no_permission"),
        flags: InteractionResponseFlags.EPHEMERAL
      }
    });
  }
};