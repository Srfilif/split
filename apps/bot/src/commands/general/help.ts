import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import type { APIEmbedField } from 'discord.js';
import EmbedUtils from '../../utils/embeds.js';

// Límites de embeds de Discord
interface HelpCommand {
    data: { name: string; description?: string };
}

const FIELD_VALUE_LIMIT = 1024;
const MAX_FIELDS = 25;

export default {
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('Muestra la lista de comandos disponibles')
        .addStringOption((option) =>
            option.setName('comando').setDescription('Obtener información específica de un comando').setRequired(false),
        ),

    cooldown: 5, // 5 segundos de cooldown

    async execute(interaction) {
        const specificCommand = interaction.options.getString('comando');

        if (specificCommand) {
            await this.showSpecificCommand(interaction, specificCommand);
        } else {
            await this.showGeneralHelp(interaction);
        }
    },

    async showSpecificCommand(interaction, commandName) {
        const command = interaction.client.commands.get(commandName.toLowerCase());

        if (!command) {
            const errorEmbed = EmbedUtils.createErrorEmbed(
                'Comando no encontrado',
                `El comando \`${commandName}\` no existe. Usa \`/help\` para ver todos los comandos disponibles.`,
            );

            return await interaction.reply({ embeds: [errorEmbed], flags: MessageFlags.Ephemeral });
        }

        const commandEmbed = EmbedUtils.createInfoEmbed(
            `📖 Información del comando: /${command.data.name}`,
            command.data.description || 'Sin descripción disponible',
        );

        // Agregar campos adicionales
        const fields: APIEmbedField[] = [
            {
                name: '📂 Categoría',
                value: command.category || 'General',
                inline: true,
            },
            {
                name: '⏱️ Cooldown',
                value: `${command.cooldown || 3} segundos`,
                inline: true,
            },
        ];

        // Agregar opciones si las tiene
        if (command.data.options && command.data.options.length > 0) {
            const options = command.data.options
                .map((option) => {
                    const required = option.required ? '**[Requerido]**' : '*[Opcional]*';
                    return `\`${option.name}\` - ${option.description} ${required}`;
                })
                .join('\n');

            fields.push(..._chunkField('⚙️ Opciones', options));
        }

        // Agregar permisos si los tiene
        if (command.permissions && command.permissions.length > 0) {
            fields.push({
                name: '🔒 Permisos necesarios',
                value: command.permissions.join(', '),
                inline: false,
            });
        }

        commandEmbed.addFields(fields);

        await interaction.reply({ embeds: [commandEmbed] });
    },

    async showGeneralHelp(interaction) {
        const commands = interaction.client.commands;

        if (!commands || commands.size === 0) {
            const errorEmbed = EmbedUtils.createWarningEmbed(
                'Sin comandos',
                'No hay comandos disponibles en este momento.',
            );

            return await interaction.reply({ embeds: [errorEmbed], flags: MessageFlags.Ephemeral });
        }

        // Agrupar comandos por categoría
        const categories: Record<string, HelpCommand[]> = {};
        commands.forEach((command) => {
            const category = command.category || 'General';
            if (!categories[category]) {
                categories[category] = [];
            }
            categories[category].push(command);
        });

        // Crear embed principal
        const helpEmbed = EmbedUtils.createInfoEmbed(
            '📚 Lista de Comandos',
            `¡Hola ${interaction.user.username}! Aquí tienes todos los comandos disponibles.\n` +
                `Usa \`/help <comando>\` para obtener información detallada de un comando específico.`,
        );

        // Agregar categorías como campos (divididos si superan el límite de 1024 caracteres)
        const fields: APIEmbedField[] = [];
        Object.keys(categories).forEach((categoryName) => {
            const categoryCommands = categories[categoryName];
            const commandList = categoryCommands
                .map((cmd) => `\`/${cmd.data.name}\` - ${cmd.data.description || 'Sin descripción'}`)
                .join('\n');

            fields.push(..._chunkField(`📂 ${categoryName} (${categoryCommands.length})`, commandList));
        });

        // Discord permite máximo 25 campos por embed; recortamos con aviso si hiciera falta
        if (fields.length > MAX_FIELDS - 3) {
            const kept = fields.slice(0, MAX_FIELDS - 4);
            kept.push({
                name: '⚠️ Demasiados comandos',
                value: 'La lista es muy larga para mostrarla completa aquí. Usa `/help <comando>` para consultar comandos concretos.',
                inline: false,
            });
            fields.length = 0;
            fields.push(...kept);
        }

        helpEmbed.addFields(...fields);

        // Agregar información adicional
        helpEmbed.addFields(
            {
                name: '📊 Estadísticas',
                value:
                    `**Total de comandos:** ${commands.size}\n **Categorías:** ${Object.keys(categories).length}`,
                inline: true,
            },
            {
                name: '🔗 Enlaces útiles',
                value:
                    `[Servidor de soporte](https://discord.gg/ejemplo)\n` +
                    `[Invitar bot](https://discord.com/oauth2/authorize?client_id=${interaction.client.user.id}&scope=bot%20applications.commands)`,
                inline: true,
            },
            {
                name: '💡 Consejos',
                value:
                    '• Usa `/ping` para verificar la latencia\n' +
                    '• Los comandos tienen cooldown para evitar spam\n' +
                    '• Algunos comandos requieren permisos especiales',
                inline: false,
            },
        );

        await interaction.reply({ embeds: [helpEmbed] });
    },
};

/**
 * Divide un texto largo en varios campos que respetan el límite de 1024
 * caracteres por valor de campo de embed. Divide por salto de línea cuando
 * es posible para no cortar un comando por la mitad.
 * @param {string} name
 * @param {string} text
 * @returns {Array<{name: string, value: string, inline: boolean}>}
 */
function _chunkField(name, text): APIEmbedField[] {
    if (text.length <= FIELD_VALUE_LIMIT) {
        return [{ name, value: text, inline: false }];
    }

    const fields: APIEmbedField[] = [];
    const lines = text.split('\n');
    let current = '';

    for (const line of lines) {
        // Si una sola línea ya excede el límite, la cortamos de forma forzada
        if (line.length > FIELD_VALUE_LIMIT) {
            if (current) {
                fields.push({ name: _chunkName(name, fields.length), value: current, inline: false });
                current = '';
            }
            for (let i = 0; i < line.length; i += FIELD_VALUE_LIMIT) {
                fields.push({
                    name: _chunkName(name, fields.length),
                    value: line.slice(i, i + FIELD_VALUE_LIMIT),
                    inline: false,
                });
            }
            continue;
        }

        if (`${current}\n${line}`.length > FIELD_VALUE_LIMIT) {
            fields.push({ name: _chunkName(name, fields.length), value: current, inline: false });
            current = line;
        } else {
            current = current ? `${current}\n${line}` : line;
        }
    }

    if (current) {
        fields.push({ name: _chunkName(name, fields.length), value: current, inline: false });
    }

    return fields;
}

function _chunkName(baseName, index) {
    return index === 0 ? baseName : `${baseName} (${index + 1})`;
}
