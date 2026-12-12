import { Jugador } from "../../hg/clases.js";
import {
  agregarJugador,
  reiniciarContador,
  reiniciarJugadoresFake,
  calcularVivos,
  sleep,
  copiarJugadores,
  formarEquipo,
  imprimirTeams,
  rondaLoot,
  rondaAtaque,
  mostrarTeams,
  randomHexColor,
  shuffleJugadores,
  chequearSonMismoEquipo,
  generarEmbedTexto,
  generarEmbedDescripcion,
  limpiarTeams,
  encontrarGanador,
  displayTeamByTeam,
  displayWinnerTeam,
  sumarProbabilidad,
  getBotPermissionNames,
  logDiscordApiError,
  logDiscordOperation
} from "../../utils.js";
import {
  InteractionResponseType,
  InteractionResponseFlags,
  MessageComponentTypes,
  ButtonStyleTypes
} from "discord-interactions";
import {
  Client,
  Message,
  EmbedBuilder
} from "discord.js"
import { mostrarKills } from "../../hg/utils.js"
import { clearGuildPlayLanguage, getGuildPlayLanguage, getPartidaActiva, getTimerPorGuild, setPartidaActiva } from "../../app.js"
import { getModeLabel, tPlay } from "../play_i18n.js";
import logger from "../../logger.js";
import { desactivarComando } from "../commands/play.js"

const guildGameStates = new Map();

function getGuildIdFromReq(req) {
  return req.body.guild_id || req.body.channel?.guild_id || "global";
}

export function getGuildGameState(guildId) {
  if (!guildGameStates.has(guildId)) {
    guildGameStates.set(guildId, {
      players: [],
      modoK: 0,
      slowMode: false,
      contador: 0,
      teams: [],
    });
  }

  return guildGameStates.get(guildId);
}

export function resetGuildGameState(guildId) {
  if (!guildId) return;

  const gameState = getGuildGameState(guildId);
  gameState.players = [];
  gameState.modoK = 0;
  gameState.slowMode = false;
  gameState.contador = 0;
  gameState.teams = [];
}

//const client = new Client();

export async function messagePlay_1(req, res, client) {
  const guildId = getGuildIdFromReq(req);
  const language = getGuildPlayLanguage(guildId);
  const gameState = getGuildGameState(guildId);
  const players = gameState.players;
  let newPlayer;
  let color;
  let nick;
  let jugadoresUnidos = "";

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

  const channel = client.channels.cache.get(req.body.channel_id) ?? await client.channels.fetch(req.body.channel_id).catch(err => {
        console.warn("No se pudo obtener el canal al intentar unir a un jugador:", err.message);
        return null;
    });

  if (!channel) {
      return res.send({
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: {
              content: "❌ Hubo un error al intentar unirte a la partida. Es posible que el canal original ya no exista.",
              flags: InteractionResponseFlags.EPHEMERAL
          }
      });
  }

  //channel.send(`Hay ${cantidadArmas()} armas registradas.`);

  if (req.body.member.user.avatar != null) {
    if (req.body.member.avatar != null) {
      newPlayer = new Jugador(nick, req.body.member.user.id, req.body.member.avatar);
      newPlayer.tieneOtraFoto = 1;
    } else {
      newPlayer = new Jugador(nick, req.body.member.user.id, req.body.member.user.avatar);
    }
  }//si tiene discriminador 0, es que ya migro al username nuevo
  else if (req.body.member.user.discriminator == 0) {  //esto despues va a cambiar porque lo van a quitar el 0
    let user_id = BigInt(req.body.member.user.id);
    let avatar = ((user_id >> 22n) % 6n).toString();

    //let avatar = (((user_id)>>22)%6).toString();

    newPlayer = new Jugador(nick, req.body.member.user.id, avatar);

    //sino, tiene username viejo con discriminador de 4 digitos
  } else {
    let lastNumber = (req.body.member.user.discriminator).slice(-1);
    lastNumber = (parseInt(lastNumber) % 5).toString();
    //console.log(`>>numero ${lastNumber}`);
    newPlayer = new Jugador(nick, req.body.member.user.id, lastNumber);
  }

  // console.log(newPlayer);

  let isAlreadyIn = players.some(j => j.id == newPlayer.id);
  if (players.length >= 8 && !isAlreadyIn) {
    return res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: tPlay(language, "game_full"),
        flags: InteractionResponseFlags.EPHEMERAL
      }
    });
  }

  let resultado = 0;

  if(getPartidaActiva(guildId) === 2) {
    return res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: tPlay(language, "already_running"),
        flags: InteractionResponseFlags.EPHEMERAL
      }
    });
  } else {
    resultado = agregarJugador(res, newPlayer, players);
  }

  for (let i = 0; i < players.length; i++) {
    let jugadorIterado = players[i];
    jugadoresUnidos = jugadoresUnidos.concat(jugadorIterado.getNombre());
    jugadoresUnidos = jugadoresUnidos.concat('\n');
  }

  if (resultado === 1) {
    color = randomHexColor();
    channel.messages.edit(req.body.message.id, {
      embeds:
        [new EmbedBuilder()
          .setColor(color)
          .setDescription(tPlay(language, "joined_count", {
            count: players.length,
            playersList: jugadoresUnidos,
          }))
          .setTimestamp()
          .setFooter({ text: 'RobbieBot 2026 — Lynn & Yugito', iconURL: 'https://cdn.top.gg/teams/855310968584753152/3e377abbe4e44f5ef1babbd6f8484e5a387c08cdc4bbb763c6e22a6c0eb1b663.webp' })
        ],
    }).catch(err => {
        console.warn("No se pudo editar el mensaje de la partida al agregar jugador: ", err.message);
    });

    await res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: { content: tPlay(language, "joined_battle", { nick }) }, // 🎃
    });
  }
  else {
    await res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: tPlay(language, "already_joined"),
        flags: InteractionResponseFlags.EPHEMERAL
      }
    })
  }
};

export async function messagePlay_2(req, client, messageID, { res, autoPlay = false, channel: existingChannel } = {}) {
  const gameId = crypto.randomUUID();

  const guildId = getGuildIdFromReq(req);
  const language = getGuildPlayLanguage(guildId);
  const trigger = autoPlay ? "timeout" : "begin-button";
  const discordContext = {
    command: "play",
    trigger,
    guildId,
    channelId: req.body.channel_id,
    appPermissions: req.body.app_permissions
  };
  const gameState = getGuildGameState(guildId);
  const players = gameState.players;
  let resultado;
  let component;
  let color;
  let embed;
  let embed2;
  let embed3;

  const userId = autoPlay
    ? req.body.member.user.id
    : req.body.message.interaction.user.id;

  const channel = existingChannel ?? client.channels.cache.get(req.body.channel_id) ?? await client.channels.fetch(req.body.channel_id).catch(err => {
      logDiscordApiError(err, {
        ...discordContext,
        operation: "fetch-channel",
        httpMethod: "GET"
      });
      return null;
  });

  if (!channel) {
      if (autoPlay) {
        logger.error("Automatic game start aborted because the bot cannot access the channel", {
          ...discordContext,
          operation: "resolve-channel",
          botPermissions: getBotPermissionNames(req.body.app_permissions)
        });
        return;
      }

      logger.error("Manual game start could not resolve its channel", {
        ...discordContext,
        operation: "resolve-channel",
        botPermissions: getBotPermissionNames(req.body.app_permissions)
      });

      return res.send({
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: {
              content: "❌ Hubo un error crítico: el canal parece haber sido eliminado. Intenta iniciar el juego nuevamente con /play.",
              flags: InteractionResponseFlags.EPHEMERAL
          }
      });
  }

  const logGameDiscordOperation = (operation, promise) => logDiscordOperation(promise, {
    ...discordContext,
    operation,
    httpMethod: operation === "disable-start-buttons" ? "PATCH" : "POST",
    channel,
    appPermissions: req.body.app_permissions
  });

  if (userId === req.body.member.user.id && players.length >= 2 && gameState.modoK == 0) {      //luego >=2

    let modo = getModeLabel(language, gameState.slowMode);

    channel.messages.edit(messageID, {
      components: [
        {
          type: MessageComponentTypes.ACTION_ROW,
          components: [
            {
              type: MessageComponentTypes.BUTTON,
              custom_id: "my_button",
              label: tPlay(language, "join_button"),
              style: ButtonStyleTypes.PRIMARY,
              disabled: true
            },
            {
              type: MessageComponentTypes.BUTTON,
              custom_id: "my_button_begin",
              label: tPlay(language, "begin_button"),
              style: ButtonStyleTypes.SUCCESS,
              disabled: true
            },
            {
              type: MessageComponentTypes.BUTTON,
              custom_id: "my_button_slow_mode",
              label: modo,
              style: ButtonStyleTypes.SECONDARY,
              disabled: true
            }
          ],
        },
      ]
    }).catch(err => {
        logDiscordApiError(err, {
          ...discordContext,
          operation: "disable-start-buttons",
          httpMethod: "PATCH",
          channelId: channel.id,
          messageId: messageID,
          channel,
          appPermissions: req.body.app_permissions
        });
    });

    logger.info("Game started", {
      gameId,
      guildId,
      players: players.length,
      trigger,
      botPermissions: getBotPermissionNames(req.body.app_permissions, channel)
    });

    await logGameDiscordOperation("send-game-start-notice", channel.send({
      content: tPlay(language, "battle_coming")
    }));

    setPartidaActiva(2, guildId);

    const timer = getTimerPorGuild(guildId);
    if(timer) {
      timer.stopTimer();
    }

    /////////////////////////////////



    //////////////////////////////////

    let cantidadConVida = calcularVivos(players);
    // console.log(`Hay ${cantidadConVida} jugadores con vida`);
    /*channel.send({
          embeds: [ new EmbedBuilder()
          .setColor(color)
          .setTitle(`Hay ${cantidadConVida} jugadores con vida.`)
          .setFooter({ text: 'RobertBot 2023 — Lynn & Yugito', iconURL: 'https://i.imgur.com/AfFp7pu.png'})
        ]
     }); */
    color = randomHexColor();
    embed = generarEmbedTexto(color, tPlay(language, "alive_count", { count: cantidadConVida }));
    logGameDiscordOperation("send-alive-count", channel.send({ embeds: [embed] }));

    //Inicio del juego

    //ronda de formar equipos
    //crearJugadoresFake(players);

    let copia1 = copiarJugadores(players)
    formarEquipo(copia1, gameState.teams);


    await sleep(2000);

    //mostrar equipos 1 a 1
    await displayTeamByTeam(channel, guildId, players, gameState.teams);

    //mostrar equipos
    imprimirTeams(gameState.teams);
    mostrarTeams(channel, guildId, players, gameState.teams);

    cantidadConVida = calcularVivos(players);

    //primera ronda de loot
    //for(let loop = 0;loop<5;loop++){
    for (let i = 0; i < cantidadConVida; i++) {
      if (getPartidaActiva(guildId) == 0) { return; }
      await sleep(10000);
      let jugador = players[i];
      let evento = `Ronda inicial de Loot - ${jugador.getNombre()}`;
      //            let json = createObject(evento, [jugador], [jugador.getID()], /* Modificar */[1] /*   */, [jugador.getHP], [0], [""], [""]);
      //            let message = channel.send(json.evento);
      await sleep(2000);
      //message.edit("Editado");
      // console.log(evento);
      await rondaLoot(req, jugador, players, channel, 1, language, gameState.slowMode, gameState.teams);
    }
    await sleep(2000);
    mostrarTeams(channel, guildId, players, gameState.teams);
    //}

    color = randomHexColor();
    cantidadConVida = calcularVivos(players);
    //console.log();
    /*channel.send({
            embeds: [ new EmbedBuilder()
            .setColor(color)
            .setTitle(`Quedan ${cantidadConVida} jugadores con vida.`)
            .setFooter({ text: 'RobertBot 2023 — Lynn & Yugito', iconURL: 'https://i.imgur.com/AfFp7pu.png'})
          ]
    });*/
    await sleep(2000);
    let pluralSByLanguage = language === "es" ? "es" : "s";
    embed = generarEmbedTexto(color, tPlay(language, "remaining_count", {
      count: cantidadConVida,
      pluralN: cantidadConVida != 1 ? "n" : "",
      pluralEs: cantidadConVida != 1 ? pluralSByLanguage : "",
    }));
    logGameDiscordOperation("send-remaining-count", channel.send({ embeds: [embed] }));

    let nroRonda = 1;
    let nroEvento = 0;
    let danioSuma = 50;

    //setearPistolaATodos(players);

    await sleep(10000);
    whileGrande:
    while (cantidadConVida > 1) {
      // console.log(`• Ronda ${nroRonda}.`);
      shuffleJugadores(players);      //por cada ronda, reordeno la lista para que ataquen en orden random
      for (let j = 0; j < players.length; j++) {

        if (getPartidaActiva(guildId) == 0) { return; }

        cantidadConVida = calcularVivos(players);

        if (cantidadConVida == 3) {   //si quedan 3 jugadores y son del mismo team, termina el juego
          let check = chequearSonMismoEquipo(players);
          if (check.length == 3) {
            await sleep(3000);

            logger.info("Game finished succesfully", {
              gameId,
              guildId,
              winners: `${check[0].getNombre()}, ${check[1].getNombre()} y ${check[2].getNombre()}`
            });

            displayWinnerTeam(channel, check[0].getTeam(), guildId, players);
            await sleep(3000);
            // console.log(` Los ganadores son ${check[0].getNombre()}, ${check[1].getNombre()} y ${check[2].getNombre()}`);  //despues hacerlo imagen
            embed = generarEmbedTexto(color, tPlay(language, "winners_three", {
              a: check[0].getNombre(),
              b: check[1].getNombre(),
              c: check[2].getNombre(),
            }));
            logGameDiscordOperation("send-winners-message", channel.send({ embeds: [embed] }));
            let finalKills = mostrarKills(players);
            embed2 = generarEmbedDescripcion(color, finalKills);
            await sleep(1000);
            logGameDiscordOperation("send-final-kills", channel.send({ embeds: [embed2] }));
            break whileGrande;
          }

        }

        if (cantidadConVida == 2) {   //si quedan 2 jugadores y son del mismo team, termina el juego
          let check = chequearSonMismoEquipo(players);
          if (check.length == 2) {
            await sleep(3000);

            logger.info("Game finished succesfully", {
              gameId,
              guildId,
              winners: `${check[0].getNombre()} y ${check[1].getNombre()}`
            });

            displayWinnerTeam(channel, check[0].getTeam(), guildId, players);
            await sleep(3000);
            // console.log(` Los ganadores son ${check[0].getNombre()} y ${check[1].getNombre()}`);
            embed = generarEmbedTexto(color, tPlay(language, "winners_two", {
              a: check[0].getNombre(),
              b: check[1].getNombre(),
            }));
            logGameDiscordOperation("send-winners-message", channel.send({ embeds: [embed] }));
            let finalKills = mostrarKills(players);
            embed2 = generarEmbedDescripcion(color, finalKills);
            await sleep(1000);
            logGameDiscordOperation("send-final-kills", channel.send({ embeds: [embed2] }));
            break whileGrande;
          }

        }
        let jugador = players[j];
        if (cantidadConVida <= 1) {
          break whileGrande;
        }
        if (jugador.alive == 1) {
          await sleep(9000);  //este se hace siempre    10000
          nroEvento++;
          // console.log(`Turno de ${jugador.getNombre()}`);
          let probabilidad = Math.random();

          if (jugador.getArma() == null) {
            //si el jugador no tiene arma, tiene 80% de chances de lootear
            if (probabilidad < 0.80) {
              // console.log(`> Loot`);
              await rondaLoot(req, jugador, players, channel, nroEvento, language, gameState.slowMode, gameState.teams);
            } else {
              // console.log(`> Ataque`);
              let copia = copiarJugadores(players);
              await rondaAtaque(req, jugador, copia, cantidadConVida, channel, players, nroEvento, language, gameState.slowMode, gameState.teams);  //le mando una copia para que los que atacan sigan un orden, pero los que reciben el ataque sean random                      
            }
          }
          //si el jugador tiene arma, tiene 80% de chances de atacar
          else {
            if (probabilidad < 0.2 - sumarProbabilidad(nroEvento, players.length, 20, gameState.slowMode)) {
              // console.log(`> Loot`);
              await rondaLoot(req, jugador, players, channel, nroEvento, language, gameState.slowMode, gameState.teams);
            } else {
              // console.log(`> Ataque`);
              let copia = copiarJugadores(players);
              await rondaAtaque(req, jugador, copia, cantidadConVida, channel, players, nroEvento, language, gameState.slowMode, gameState.teams);  //le mando una copia para que los que atacan sigan un orden, pero los que reciben el ataque sean random
            }
          }
        }
      }
      nroRonda++;

      cantidadConVida = calcularVivos(players);

      /*await sleep(1000); 
      console.log(`Quedan ${cantidadConVida} jugadores con vida.`);
      embed = generarEmbedTexto(color, `Quedan ${cantidadConVida} jugadores con vida.`);
      channel.send({embeds:[embed]});

      imprimirTeams(gameState.teams);
      mostrarTeams(channel, guildId);*/

      if (nroRonda >= 4) {        //mas daño hacen las armas cuantas mas rondas hayan pasado
        for (let contador = 0; contador < players.length; contador++) {
          let playerRonda = players[contador];
          if (playerRonda.getArma() && (playerRonda.getAlive() == 1)) {
            // console.log(`danio antes ${playerRonda.getArma()["danio"]}`);
            playerRonda.getArma().danio += danioSuma + (players.length * 10);
            // console.log(`danio despues ${playerRonda.getArma()["danio"]}`);
          }
        }
        danioSuma += 25;
      }
    }//fin whileGrande

    if (cantidadConVida == 1) {
      await sleep(3000);
      let ganador = encontrarGanador(players);

      logger.info("Game finished succesfully", {
        gameId,
        guildId,
        winners: `${ganador.getNombre()}`
      });

      displayWinnerTeam(channel, ganador.getTeam(), guildId, players);
      await sleep(3000);
      // console.log(` El ganador es ${ganador.getNombre()}`);
      embed = generarEmbedTexto(color, tPlay(language, "winner_one", { name: ganador.getNombre() }));
      let finalKills = mostrarKills(players);
      embed2 = generarEmbedDescripcion(color, finalKills);
      logGameDiscordOperation("send-winner-summary", channel.send({ embeds: [embed, embed2] }));
      embed3 = generarEmbedDescripcion(color, tPlay(language, "play_final_message"));

      await sleep(1000);
      logGameDiscordOperation("send-final-message", channel.send({ embeds: [embed3] }));
    }

    if (cantidadConVida < 1) {
      await sleep(3000);

      logger.info("Game finished succesfully", {
        gameId,
        guildId,
        winners: `No winners`
      });

      // console.log(` Parece que esta vez no hubo ganadores...`);
      embed = generarEmbedTexto(color, tPlay(language, "no_winners"));
      logGameDiscordOperation("send-no-winner-message", channel.send({ embeds: [embed] }));
      await sleep(3000);
      let finalKills = mostrarKills(players);
      // console.log(`final kills: ${finalKills}`);
      embed2 = generarEmbedDescripcion(color, finalKills);
      // console.log(`embed2: ${embed2}`)
      logGameDiscordOperation("send-final-kills", channel.send({ embeds: [embed2] }));
    }

    //mostrarResultados(players);


    console.log(`Total de eventos = ${nroEvento}`);

    /* do{
       await sleep(2000);
       //resultado = funcionEventos();
       resultado = funcionRetornaJson();
       //console.log(req.body);
       channel.send(mostrarEvento(req,resultado,channel));
     }           
     while (resultado != -1);
     */


    //vaciar variables
    //players = [];
    resetGuildGameState(guildId);
    reiniciarContador(gameState);
    reiniciarJugadoresFake();
    limpiarTeams(gameState.teams);
    setPartidaActiva(0, guildId);
    clearGuildPlayLanguage(guildId);

    /////////////////////////////////


  } else if (userId === req.body.member.user.id && players.length < 2) {
    if (!autoPlay) {
      await res.send({
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          content: tPlay(language, "need_two_players"),
          flags: InteractionResponseFlags.EPHEMERAL
        }
      })
    } else {
      await desactivarComando(channel.id, messageID, guildId, client, req.body.app_permissions);
      await logGameDiscordOperation("send-timeout-insufficient-players", channel.send({
        content: tPlay(language, "need_two_players")
      }));
    }

  } else if (userId != req.body.member.user.id && req.body.member.user.id == "435210238711300107") {
    gameState.modoK = 1;
    if(!autoPlay) {
      await res.send({
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          content: tPlay(language, "mode_k_enabled"),
          flags: InteractionResponseFlags.EPHEMERAL
        }
      })
    } else {
      await logGameDiscordOperation("send-timeout-mode-notice", channel.send({
        content: tPlay(language, "mode_k_enabled")
      }));
    }

  } else if (userId === req.body.member.user.id && players.length >= 1 && gameState.modoK == 1) {


    let modo = getModeLabel(language, gameState.slowMode);

    logGameDiscordOperation("disable-start-buttons", channel.messages.edit(messageID, {
      components: [
        {
          type: MessageComponentTypes.ACTION_ROW,
          components: [
            {
              type: MessageComponentTypes.BUTTON,
              custom_id: "my_button",
              label: tPlay(language, "join_button"),
              style: ButtonStyleTypes.PRIMARY,
              disabled: true
            },
            {
              type: MessageComponentTypes.BUTTON,
              custom_id: "my_button_begin",
              label: tPlay(language, "begin_button"),
              style: ButtonStyleTypes.SUCCESS,
              disabled: true
            },
            {
              type: MessageComponentTypes.BUTTON,
              custom_id: "my_button_slow_mode",
              label: modo,
              style: ButtonStyleTypes.SECONDARY,
              disabled: true
            }
          ],
        },
      ]
    }));

    await logGameDiscordOperation("send-mode-k-game-start-notice", channel.send({
      content: tPlay(language, "game_starting"),
    }));

    setPartidaActiva(2, guildId);
    color = randomHexColor();
    embed = generarEmbedTexto(color, tPlay(language, "mode_k_win"));
    setPartidaActiva(0, guildId);
    clearGuildPlayLanguage(guildId);
    resetGuildGameState(guildId);
    reiniciarContador(gameState);
    reiniciarJugadoresFake();
    limpiarTeams(gameState.teams);
    logGameDiscordOperation("send-mode-k-result", channel.send({ embeds: [embed] }));

  } else {
    if(!autoPlay) {
      await res.send({
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          content: tPlay(language, "no_permission_start_battle"),
          flags: InteractionResponseFlags.EPHEMERAL
        }
      })
    } else{
      await logGameDiscordOperation("send-timeout-start-denied-notice", channel.send({
        content: tPlay(language, "no_permission_start_battle"),
      }));
    }
  }
};

export async function messageSlowMode(req, res, client) {
  const guildId = getGuildIdFromReq(req);
  const language = getGuildPlayLanguage(guildId);
  const gameState = getGuildGameState(guildId);

  if (req.body.message.interaction.user.id === req.body.member.user.id) {
    gameState.slowMode = !gameState.slowMode;

    const channel = client.channels.cache.get(req.body.channel_id) ?? await client.channels.fetch(req.body.channel_id).catch(err => {
        console.warn("No se pudo obtener el canal para el Slow Mode: ", err.message);
        return null;
    });

    if (!channel) {
        return res.send({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
                content: "❌ No se pudo cambiar el modo. El canal ya no es accesible.",
                flags: InteractionResponseFlags.EPHEMERAL
            }
        });
    }

    let modo = getModeLabel(language, gameState.slowMode);

    channel.messages.edit(req.body.message.id, {
      components: [
        {
          type: MessageComponentTypes.ACTION_ROW,
          components: [
            {
              type: MessageComponentTypes.BUTTON,
              custom_id: "my_button",
              label: tPlay(language, "join_button"),
              style: ButtonStyleTypes.PRIMARY,
            },
            {
              type: MessageComponentTypes.BUTTON,
              custom_id: "my_button_begin",
              label: tPlay(language, "begin_button"),
              style: ButtonStyleTypes.SUCCESS,
            },
            {
              type: MessageComponentTypes.BUTTON,
              custom_id: "my_button_slow_mode",
              label: modo,
              style: ButtonStyleTypes.SECONDARY,
            }
          ],
        },
      ]
    }).catch(err => {
        // Protegemos el bot por si justo borraron el mensaje al hacer clic en el botón
        console.warn("No se pudo editar el mensaje del Slow Mode: ", err.message);
    });

    await res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: tPlay(language, "mode_changed", {
          mode: gameState.slowMode ? tPlay(language, "slow_mode") : tPlay(language, "fast_mode"),
        })
      },
    });

  } else {
    await res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: tPlay(language, "no_permission_change_mode"),
        flags: InteractionResponseFlags.EPHEMERAL
      }
    })
  }
}

export async function messageJoin(req, res, client) {
  let guildId = getGuildIdFromReq(req);
  const language = getGuildPlayLanguage(guildId);
  const gameState = getGuildGameState(guildId);
  const players = gameState.players;
  let newPlayer;
  let nick;
  if (req.body.member.nick == null) {
    nick = req.body.member.user.username;
  } else {
    nick = req.body.member.nick;
  }
  //console.log(req.body);
  if (req.body.member.user.avatar != null) {
    if (req.body.member.avatar != null) {
      newPlayer = new Jugador(nick, req.body.member.user.id, req.body.member.avatar);
      newPlayer.tieneOtraFoto = 1;
    } else {
      newPlayer = new Jugador(nick, req.body.member.user.id, req.body.member.user.avatar);
    }
  } else {
    let lastNumber = (req.body.member.user.discriminator).slice(-1);
    lastNumber = (parseInt(lastNumber) % 5).toString();
    // console.log(`>>numero ${lastNumber}`);
    newPlayer = new Jugador(nick, req.body.member.user.id, lastNumber);
  }

  // console.log(newPlayer);
  let resultado = agregarJugador(res, newPlayer, players);
  if (resultado === 1) {
    await res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: { content: tPlay(language, "joined_battle", { nick }) }, //🎃
    });
  }
  else {
    await res.send({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: tPlay(language, "already_joined"),
        flags: InteractionResponseFlags.EPHEMERAL
      }
    })
  }
}

export function limpiarPlayers() {
  for (const gameState of guildGameStates.values()) {
    gameState.players = [];
  }
  console.log("Limpiando players en todas las guilds...");
}

export function limpiarPlayersPorGuild(guildId) {
  if (!guildId) return;
  const gameState = getGuildGameState(guildId);
  gameState.players = [];
  console.log(`Limpiando players de guild ${guildId}...`);
}
