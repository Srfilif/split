import { PermissionFlagsBits, SlashCommandBuilder, type ChatInputCommandInteraction } from 'discord.js';
import customCommandService from '../../services/customCommandService.js';
import EmbedUtils from '../../utils/embeds.js';

const ERRORS: Record<string, string> = {
    INVALID_NAME: 'Nombre inválido: usa 1-32 caracteres entre a-z, 0-9, `_` o `-`.',
    RESERVED_NAME: 'Ese nombre está reservado.',
    EMPTY_RESPONSE: 'La respuesta no puede estar vacía.',
    RESPONSE_TOO_LONG: 'La respuesta supera los 2000 caracteres.',
    LIMIT_REACHED: 'Este servidor alcanzó el límite de 50 comandos personalizados.',
    ALREADY_EXISTS: 'Ya existe un comando con ese nombre.',
    NOT_FOUND: 'No existe un comando con ese nombre.',
};

export default {
    data: new SlashCommandBuilder()
        .setName('customcommand')
        .setDescription('Comandos personalizados del servidor (se usan con !nombre)')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setDMPermission(false)
        .addSubcommand((s) =>
            s
                .setName('crear')
                .setDescription('Crea un comando. Variables: {user}, {username}, {server}')
                .addStringOption((o) =>
                    o.setName('nombre').setDescription('Nombre (sin !)').setRequired(true).setMaxLength(32),
                )
                .addStringOption((o) =>
                    o.setName('respuesta').setDescription('Texto de respuesta').setRequired(true).setMaxLength(2000),
                ),
        )
        .addSubcommand((s) =>
            s
                .setName('eliminar')
                .setDescription('Elimina un comando')
                .addStringOption((o) =>
                    o.setName('nombre').setDescription('Nombre (sin !)').setRequired(true).setMaxLength(32),
                ),
        )
        .addSubcommand((s) => s.setName('lista').setDescription('Lista los comandos del servidor')),

    category: 'Moderación',
    cooldown: 3,

    async execute(interaction: ChatInputCommandInteraction<'cached'>) {
        await interaction.deferReply({ flags: 64 });
        const core = customCommandService.core;
        const guildId = interaction.guildId;
        const sub = interaction.options.getSubcommand();

        if (sub === 'lista') {
            const list = await core.finder.list(guildId);
            const text = list.length
                ? list.map((c) => `\`!${c.name}\``).join(' · ')
                : 'No hay comandos. Crea uno con `/customcommand crear`.';
            return interaction.editReply({
                embeds: [EmbedUtils.createInfoEmbed(`Comandos personalizados (${list.length})`, text)],
            });
        }

        const name = interaction.options.getString('nombre', true);
        const result =
            sub === 'crear'
                ? await core.create.execute({
                      guildId,
                      name,
                      response: interaction.options.getString('respuesta', true),
                      createdBy: interaction.user.id,
                  })
                : await core.remove.execute({ guildId, name });

        if (!result.ok) {
            return interaction.editReply({
                embeds: [EmbedUtils.createErrorEmbed('No se pudo', ERRORS[result.error] ?? result.error)],
            });
        }
        const label = sub === 'crear' ? 'Comando creado' : 'Comando eliminado';
        const shown = typeof result.value === 'string' ? result.value : result.value.name;
        return interaction.editReply({ embeds: [EmbedUtils.createSuccessEmbed(label, `\`!${shown}\``)] });
    },
};
