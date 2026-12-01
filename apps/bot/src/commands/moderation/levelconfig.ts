import { SlashCommandBuilder, PermissionFlagsBits, ChannelType } from 'discord.js';
import levelService from '../../services/levelService.js';
import EmbedUtils from '../../utils/embeds.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('levelconfig')
        .setDescription('⚙️ Configura el sistema de niveles del servidor')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand((sc) => sc.setName('mostrar').setDescription('Ver la configuración actual'))
        .addSubcommand((sc) =>
            sc
                .setName('estado')
                .setDescription('Activar o desactivar el sistema')
                .addBooleanOption((o) => o.setName('activo').setDescription('¿Sistema activado?').setRequired(true)),
        )
        .addSubcommand((sc) =>
            sc
                .setName('xp')
                .setDescription('XP otorgada por mensaje (base: 15)')
                .addIntegerOption((o) =>
                    o
                        .setName('cantidad')
                        .setDescription('Entre 1 y 500')
                        .setRequired(true)
                        .setMinValue(1)
                        .setMaxValue(500),
                ),
        )
        .addSubcommand((sc) =>
            sc
                .setName('cooldown')
                .setDescription('Segundos de espera entre XP (base: 60)')
                .addIntegerOption((o) =>
                    o
                        .setName('segundos')
                        .setDescription('Entre 0 y 3600')
                        .setRequired(true)
                        .setMinValue(0)
                        .setMaxValue(3600),
                ),
        )
        .addSubcommand((sc) =>
            sc
                .setName('anuncio')
                .setDescription('Canal donde anunciar subidas de nivel (vacío = canal actual)')
                .addChannelOption((o) =>
                    o
                        .setName('canal')
                        .setDescription('Canal de anuncios')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(false),
                ),
        )
        .addSubcommand((sc) =>
            sc
                .setName('ignorar_rol')
                .setDescription('Los roles ignorados no acumulan XP')
                .addRoleOption((o) => o.setName('rol').setDescription('Rol a ignorar').setRequired(true)),
        )
        .addSubcommand((sc) =>
            sc
                .setName('permitir_rol')
                .setDescription('Vuelve a dar XP a un rol ignorado')
                .addRoleOption((o) => o.setName('rol').setDescription('Rol a permitir').setRequired(true)),
        )
        .addSubcommand((sc) =>
            sc
                .setName('ignorar_canal')
                .setDescription('Los canales ignorados no acumulan XP')
                .addChannelOption((o) =>
                    o
                        .setName('canal')
                        .setDescription('Canal a ignorar')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true),
                ),
        )
        .addSubcommand((sc) =>
            sc
                .setName('permitir_canal')
                .setDescription('Vuelve a dar XP en un canal ignorado')
                .addChannelOption((o) =>
                    o
                        .setName('canal')
                        .setDescription('Canal a permitir')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true),
                ),
        )
        .addSubcommand((sc) =>
            sc
                .setName('recompensa_agregar')
                .setDescription('Asigna un rol como recompensa al alcanzar un nivel')
                .addIntegerOption((o) =>
                    o
                        .setName('nivel')
                        .setDescription('Nivel de la recompensa')
                        .setRequired(true)
                        .setMinValue(1)
                        .setMaxValue(500),
                )
                .addRoleOption((o) => o.setName('rol').setDescription('Rol a otorgar').setRequired(true)),
        )
        .addSubcommand((sc) =>
            sc
                .setName('recompensa_quitar')
                .setDescription('Elimina la recompensa de un nivel')
                .addIntegerOption((o) =>
                    o
                        .setName('nivel')
                        .setDescription('Nivel de la recompensa')
                        .setRequired(true)
                        .setMinValue(1)
                        .setMaxValue(500),
                ),
        )
        .addSubcommand((sc) => sc.setName('recompensas').setDescription('Lista las recompensas configuradas')),

    async execute(interaction) {
        await interaction.deferReply();
        const sub = interaction.options.getSubcommand();

        try {
            switch (sub) {
                case 'mostrar':
                    return await _show(interaction);
                case 'estado':
                    return await _setEnabled(interaction);
                case 'xp':
                    return await _setXp(interaction);
                case 'cooldown':
                    return await _setCooldown(interaction);
                case 'anuncio':
                    return await _setAnnounceChannel(interaction);
                case 'ignorar_rol':
                    return await _ignoreRole(interaction, true);
                case 'permitir_rol':
                    return await _ignoreRole(interaction, false);
                case 'ignorar_canal':
                    return await _ignoreChannel(interaction, true);
                case 'permitir_canal':
                    return await _ignoreChannel(interaction, false);
                case 'recompensa_agregar':
                    return await _addReward(interaction);
                case 'recompensa_quitar':
                    return await _removeReward(interaction);
                case 'recompensas':
                    return await _listRewards(interaction);
            }
        } catch (err) {
            Logger.error(`[levelconfig] ${err.message}`);
            await interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('Error', 'No se pudo actualizar la configuración.')],
            });
        }
    },
};

// ─────────────────────────────────────────────
// Utilidades
// ─────────────────────────────────────────────

function _parseIds(json) {
    return Array.isArray(json) ? json.filter((id) => typeof id === 'string') : [];
}

// ─────────────────────────────────────────────
// Subcomandos
// ─────────────────────────────────────────────

async function _show(interaction) {
    const s = await levelService.getSettings(interaction.guildId);
    const rewards = await levelService.listRewards(interaction.guildId);

    const noXpRoles = _parseIds(s.noXpRoles);
    const noXpChannels = _parseIds(s.noXpChannels);

    const rewardsText =
        rewards.length > 0
            ? rewards.map((r) => `• Nivel **${r.level}** → <@&${r.roleId}>`).join('\n')
            : '*Sin recompensas configuradas*';

    await interaction.editReply({
        embeds: [
            EmbedUtils.createInfoEmbed('⚙️ Configuración de niveles', 'Estado actual del sistema').addFields(
                { name: '🔘 Estado', value: s.enabled ? '✅ Activado' : '❌ Desactivado', inline: true },
                { name: '⭐ XP por mensaje', value: `${s.xpPerMessage}`, inline: true },
                { name: '⏱️ Cooldown', value: `${s.cooldownSeconds}s`, inline: true },
                {
                    name: '📢 Canal de anuncios',
                    value: s.announceChannelId ? `<#${s.announceChannelId}>` : 'Canal actual',
                    inline: true,
                },
                {
                    name: '🚫 Roles ignorados',
                    value: noXpRoles.length > 0 ? noXpRoles.map((id) => `<@&${id}>`).join(', ') : '*Ninguno*',
                    inline: true,
                },
                {
                    name: '🚫 Canales ignorados',
                    value: noXpChannels.length > 0 ? noXpChannels.map((id) => `<#${id}>`).join(', ') : '*Ninguno*',
                    inline: true,
                },
                { name: '🎁 Recompensas', value: rewardsText, inline: false },
            ),
        ],
    });
}

async function _setEnabled(interaction) {
    const enabled = interaction.options.getBoolean('activo');
    await levelService.updateSettings(interaction.guildId, { enabled });
    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                'Estado actualizado',
                enabled ? '✅ Sistema de niveles **activado**.' : '❌ Sistema de niveles **desactivado**.',
            ),
        ],
    });
}

async function _setXp(interaction) {
    const amount = interaction.options.getInteger('cantidad');
    await levelService.updateSettings(interaction.guildId, { xpPerMessage: amount });
    await interaction.editReply({
        embeds: [EmbedUtils.createSuccessEmbed('XP actualizada', `Ahora cada mensaje otorga **${amount} XP**.`)],
    });
}

async function _setCooldown(interaction) {
    const seconds = interaction.options.getInteger('segundos');
    await levelService.updateSettings(interaction.guildId, { cooldownSeconds: seconds });
    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                'Cooldown actualizado',
                seconds === 0
                    ? '⚡ XP otorgada en **cada mensaje** (sin cooldown).'
                    : `⏱️ Cooldown de **${seconds} segundos** entre XP.`,
            ),
        ],
    });
}

async function _setAnnounceChannel(interaction) {
    const channel = interaction.options.getChannel('canal');
    await levelService.updateSettings(interaction.guildId, { announceChannelId: channel?.id ?? null });
    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                'Canal de anuncios',
                channel
                    ? `📢 Las subidas de nivel se anunciarán en ${channel}.`
                    : '📢 Las subidas de nivel se anunciarán en el **canal donde ocurran**.',
            ),
        ],
    });
}

async function _ignoreRole(interaction, ignore) {
    const role = interaction.options.getRole('rol');
    const s = await levelService.getSettings(interaction.guildId);
    const current = _parseIds(s.noXpRoles);

    const updated = ignore ? [...new Set([...current, role.id])] : current.filter((id) => id !== role.id);

    await levelService.updateSettings(interaction.guildId, { noXpRoles: updated });

    await interaction.editReply({
        embeds: [
            ignore
                ? EmbedUtils.createSuccessEmbed('Rol ignorado', `🚫 ${role} ya **no acumula XP**.`)
                : EmbedUtils.createSuccessEmbed('Rol permitido', `✅ ${role} vuelve a **acumular XP**.`),
        ],
    });
}

async function _ignoreChannel(interaction, ignore) {
    const channel = interaction.options.getChannel('canal');
    const s = await levelService.getSettings(interaction.guildId);
    const current = _parseIds(s.noXpChannels);

    const updated = ignore ? [...new Set([...current, channel.id])] : current.filter((id) => id !== channel.id);

    await levelService.updateSettings(interaction.guildId, { noXpChannels: updated });

    await interaction.editReply({
        embeds: [
            ignore
                ? EmbedUtils.createSuccessEmbed('Canal ignorado', `🚫 ${channel} ya **no acumula XP**.`)
                : EmbedUtils.createSuccessEmbed('Canal permitido', `✅ ${channel} vuelve a **acumular XP**.`),
        ],
    });
}

async function _addReward(interaction) {
    const level = interaction.options.getInteger('nivel');
    const role = interaction.options.getRole('rol');

    if (!role || role.managed || role.id === interaction.guild.id)
        return interaction.editReply({
            embeds: [EmbedUtils.createErrorEmbed('Rol inválido', 'No puedo asignar ese rol (integrado o @everyone).')],
        });
    if (role.position >= interaction.guild.members.me.roles.highest.position)
        return interaction.editReply({
            embeds: [EmbedUtils.createErrorEmbed('Rol inválido', 'Ese rol está por encima de mi rol más alto.')],
        });

    await levelService.addReward(interaction.guildId, level, role.id);
    await interaction.editReply({
        embeds: [
            EmbedUtils.createSuccessEmbed(
                'Recompensa guardada',
                `🎁 Al alcanzar el **nivel ${level}**, los usuarios recibirán ${role}.`,
            ),
        ],
    });
}

async function _removeReward(interaction) {
    const level = interaction.options.getInteger('nivel');
    const result = await levelService.removeReward(interaction.guildId, level);

    await interaction.editReply({
        embeds: [
            result.count > 0
                ? EmbedUtils.createSuccessEmbed(
                      'Recompensa eliminada',
                      `Se quitó la recompensa del **nivel ${level}**.`,
                  )
                : EmbedUtils.createWarningEmbed(
                      'No encontrada',
                      `No hay recompensa configurada para el **nivel ${level}**.`,
                  ),
        ],
    });
}

async function _listRewards(interaction) {
    const rewards = await levelService.listRewards(interaction.guildId);

    await interaction.editReply({
        embeds: [
            EmbedUtils.createInfoEmbed(
                '🎁 Recompensas por nivel',
                rewards.length > 0
                    ? rewards.map((r) => `• Nivel **${r.level}** → <@&${r.roleId}>`).join('\n')
                    : '*Sin recompensas configuradas. Usa `/levelconfig recompensa_agregar`.*',
            ),
        ],
    });
}
