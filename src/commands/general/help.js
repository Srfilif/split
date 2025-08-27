const { SlashCommandBuilder } = require('discord.js');
const EmbedUtils = require('../../utils/embeds');
const config = require('../../config/config.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('Muestra la lista de comandos disponibles')
        .addStringOption(option =>
            option.setName('comando')
                .setDescription('Obtener información específica de un comando')
                .setRequired(false)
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
                `El comando \`${commandName}\` no existe. Usa \`/help\` para ver todos los comandos disponibles.`
            );
            
            return await interaction.reply({ embeds: [errorEmbed], ephemeral: true });
        }

        const commandEmbed = EmbedUtils.createInfoEmbed(
            `📖 Información del comando: /${command.data.name}`,
            command.data.description || 'Sin descripción disponible'
        );

        // Agregar campos adicionales
        const fields = [
            {
                name: '📂 Categoría',
                value: command.category || 'General',
                inline: true
            },
            {
                name: '⏱️ Cooldown',
                value: `${command.cooldown || 3} segundos`,
                inline: true
            }
        ];

        // Agregar opciones si las tiene
        if (command.data.options && command.data.options.length > 0) {
            const options = command.data.options.map(option => {
                const required = option.required ? '**[Requerido]**' : '*[Opcional]*';
                return `\`${option.name}\` - ${option.description} ${required}`;
            }).join('\n');

            fields.push({
                name: '⚙️ Opciones',
                value: options,
                inline: false
            });
        }

        // Agregar permisos si los tiene
        if (command.permissions && command.permissions.length > 0) {
            fields.push({
                name: '🔒 Permisos necesarios',
                value: command.permissions.join(', '),
                inline: false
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
                'No hay comandos disponibles en este momento.'
            );
            
            return await interaction.reply({ embeds: [errorEmbed], ephemeral: true });
        }

        // Agrupar comandos por categoría
        const categories = {};
        commands.forEach(command => {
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
            `Usa \`/help <comando>\` para obtener información detallada de un comando específico.`
        );

        // Agregar categorías como campos
        Object.keys(categories).forEach(categoryName => {
            const categoryCommands = categories[categoryName];
            const commandList = categoryCommands.map(cmd => 
                `\`/${cmd.data.name}\` - ${cmd.data.description || 'Sin descripción'}`
            ).join('\n');

            helpEmbed.addFields({
                name: `📂 ${categoryName} (${categoryCommands.length})`,
                value: commandList,
                inline: false
            });
        });

        // Agregar información adicional
        helpEmbed.addFields(
            {
                name: '📊 Estadísticas',
                value: `**Total de comandos:** ${commands.size}\n` +
                       `**Categorías:** ${Object.keys(categories).length}`,
                inline: true
            },
            {
                name: '🔗 Enlaces útiles',
                value: '[Servidor de soporte](https://discord.gg/ejemplo)\n' +
                       '[Invitar bot](https://discord.com/oauth2/authorize?client_id=' + interaction.client.user.id + '&scope=bot%20applications.commands)',
                inline: true
            },
            {
                name: '💡 Consejos',
                value: '• Usa `/ping` para verificar la latencia\n' +
                       '• Los comandos tienen cooldown para evitar spam\n' +
                       '• Algunos comandos requieren permisos especiales',
                inline: false
            }
        );

        await interaction.reply({ embeds: [helpEmbed] });
    }
};