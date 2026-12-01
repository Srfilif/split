import { ChannelType, PermissionFlagsBits, SlashCommandBuilder, type ChatInputCommandInteraction } from 'discord.js';
import reactionRoleService from '../../services/reactionRoleService.js';
import EmbedUtils from '../../utils/embeds.js';

const ERRORS: Record<string, string> = {
    PANEL_NOT_FOUND: 'No existe un panel con ese ID en este servidor.',
    PANEL_FULL: 'El panel ya tiene el máximo de 25 roles.',
    ROLE_ALREADY_IN_PANEL: 'Ese rol ya está en el panel.',
    ROLE_NOT_IN_PANEL: 'Ese rol no está en el panel.',
};

const fail = (interaction: ChatInputCommandInteraction<'cached'>, error: string) =>
    interaction.editReply({ embeds: [EmbedUtils.createErrorEmbed('No se pudo', ERRORS[error] ?? error)] });

export default {
    data: new SlashCommandBuilder()
        .setName('reactionrole')
        .setDescription('Paneles de roles por botón')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
        .setDMPermission(false)
        .addSubcommand((s) =>
            s
                .setName('crear')
                .setDescription('Crea un panel y lo publica en un canal')
                .addStringOption((o) =>
                    o.setName('titulo').setDescription('Título del panel').setRequired(true).setMaxLength(100),
                )
                .addChannelOption((o) =>
                    o
                        .setName('canal')
                        .setDescription('Canal donde publicarlo')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true),
                )
                .addStringOption((o) => o.setName('descripcion').setDescription('Descripción').setMaxLength(1000)),
        )
        .addSubcommand((s) =>
            s
                .setName('agregar')
                .setDescription('Agrega un rol (botón) a un panel')
                .addIntegerOption((o) => o.setName('panel').setDescription('ID del panel').setRequired(true))
                .addRoleOption((o) => o.setName('rol').setDescription('Rol a asignar').setRequired(true))
                .addStringOption((o) =>
                    o
                        .setName('etiqueta')
                        .setDescription('Texto del botón (por defecto, el nombre del rol)')
                        .setMaxLength(80),
                )
                .addStringOption((o) => o.setName('emoji').setDescription('Emoji del botón')),
        )
        .addSubcommand((s) =>
            s
                .setName('quitar')
                .setDescription('Quita un rol de un panel')
                .addIntegerOption((o) => o.setName('panel').setDescription('ID del panel').setRequired(true))
                .addRoleOption((o) => o.setName('rol').setDescription('Rol a quitar').setRequired(true)),
        )
        .addSubcommand((s) =>
            s
                .setName('eliminar')
                .setDescription('Elimina un panel y su mensaje')
                .addIntegerOption((o) => o.setName('panel').setDescription('ID del panel').setRequired(true)),
        )
        .addSubcommand((s) => s.setName('lista').setDescription('Lista los paneles del servidor')),

    category: 'Moderación',
    cooldown: 3,

    async execute(interaction: ChatInputCommandInteraction<'cached'>) {
        await interaction.deferReply({ flags: 64 });
        const core = reactionRoleService.core;
        const guildId = interaction.guildId;
        const sub = interaction.options.getSubcommand();

        if (sub === 'crear') {
            const channel = interaction.options.getChannel('canal', true);
            if (!channel.isTextBased() || channel.isDMBased()) {
                return fail(interaction, 'El canal debe ser de texto.');
            }
            const panel = await core.createPanel.execute({
                guildId,
                channelId: channel.id,
                title: interaction.options.getString('titulo', true),
                description: interaction.options.getString('descripcion'),
            });
            await reactionRoleService.publish(panel, channel);
            return interaction.editReply({
                embeds: [
                    EmbedUtils.createSuccessEmbed(
                        'Panel creado',
                        `ID **${panel.id}** en <#${channel.id}>. Añade roles con \`/reactionrole agregar panel:${panel.id}\`.`,
                    ),
                ],
            });
        }

        if (sub === 'lista') {
            const panels = await core.finder.list(guildId);
            const text = panels.length
                ? panels.map((p) => `**#${p.id}** ${p.title} — <#${p.channelId}> (${p.items.length} roles)`).join('\n')
                : 'No hay paneles. Crea uno con `/reactionrole crear`.';
            return interaction.editReply({ embeds: [EmbedUtils.createInfoEmbed('Paneles de roles', text)] });
        }

        const panelId = interaction.options.getInteger('panel', true);

        if (sub === 'eliminar') {
            const result = await core.deletePanel.execute({ guildId, panelId });
            if (!result.ok) return fail(interaction, result.error);
            const channel = interaction.guild.channels.cache.get(result.value.channelId);
            if (channel?.isTextBased() && result.value.messageId) {
                await channel.messages.delete(result.value.messageId).catch(() => {});
            }
            return interaction.editReply({
                embeds: [EmbedUtils.createSuccessEmbed('Panel eliminado', `Panel #${panelId} eliminado.`)],
            });
        }

        const role = interaction.options.getRole('rol', true);
        const result =
            sub === 'agregar'
                ? await core.addRole.execute({
                      guildId,
                      panelId,
                      roleId: role.id,
                      label: interaction.options.getString('etiqueta') ?? role.name,
                      emoji: interaction.options.getString('emoji'),
                  })
                : await core.removeRole.execute({ guildId, panelId, roleId: role.id });
        if (!result.ok) return fail(interaction, result.error);

        const channel = interaction.guild.channels.cache.get(result.value.channelId);
        if (channel?.isTextBased()) await reactionRoleService.publish(result.value, channel);
        return interaction.editReply({
            embeds: [
                EmbedUtils.createSuccessEmbed(
                    'Panel actualizado',
                    `Panel #${panelId}: ${result.value.items.length} roles.`,
                ),
            ],
        });
    },
};
