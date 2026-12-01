// sendupdate.js
import type { GuildMember } from 'discord.js';
import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';
import fs from 'fs';
import path from 'path';
import Logger from '../../utils/logger.js';

// Solo los IDs en OWNER_IDS pueden usar este comando (separados por coma)
const OWNER_IDS = (process.env.OWNER_IDS || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

export default {
    data: new SlashCommandBuilder()
        .setName('sendupdate')
        .setDescription('Envía un update a los owners de los servidores.')
        .addStringOption((option) =>
            option.setName('archivo').setDescription('El archivo de update (ej: 2025-08-29.md)').setRequired(true),
        ),
    category: 'Admin',
    cooldown: 10,

    async execute(interaction) {
        // Solo para el dueño del bot
        if (OWNER_IDS.length === 0 || !OWNER_IDS.includes(interaction.user.id)) {
            return interaction.reply({ content: '❌ Este comando es solo para el dueño del bot.', flags: 64 });
        }

        // Sanitizar el nombre: sin rutas, solo .md (evita leer .env u otros archivos)
        const fileName = interaction.options.getString('archivo');
        const safeName = path.basename(fileName);
        if (safeName !== fileName || !safeName.endsWith('.md')) {
            return interaction.reply({
                content: '❌ Nombre de archivo inválido. Debe ser un archivo `.md` de la carpeta updates.',
                flags: 64,
            });
        }

        const updatesPath = path.join(__dirname, '../../updates');
        const filePath = path.join(updatesPath, safeName);

        // Doble guarda: el archivo debe quedar dentro de updates/
        if (!filePath.startsWith(updatesPath + path.sep) || !fs.existsSync(filePath)) {
            return interaction.reply({ content: `❌ El archivo **${safeName}** no existe.`, flags: 64 });
        }

        const content = fs.readFileSync(filePath, 'utf8');

        // Embed del update en sí
        const updateEmbed = new EmbedBuilder()
            .setTitle(`📢 Update - ${fileName.replace('.md', '')}`)
            .setDescription(`\`\`\`md\n${content.slice(0, 4000)}\n\`\`\``)
            .setColor('Blue');

        // Embed de progreso
        let enviados = 0;
        let fallidos = 0;
        // Total owners únicos (se calcula tras recorrer los guilds)

        const progressEmbed = new EmbedBuilder()
            .setTitle(`📨 Enviando update - ${fileName}`)
            .setDescription(`Enviados: ${enviados}\nFallidos: ${fallidos}\nTotal Owners únicos: calculando...`)
            .setColor('Yellow');

        const statusMsg = await interaction.reply({ embeds: [progressEmbed], fetchReply: true });

        // Obtener owners únicos (para que si tienen 3 servers, reciban solo 1 mensaje)
        const uniqueOwners = new Map<string, GuildMember>();
        for (const [, guild] of interaction.client.guilds.cache) {
            try {
                const owner = await guild.fetchOwner();
                if (!uniqueOwners.has(owner.id)) {
                    uniqueOwners.set(owner.id, owner);
                }
            } catch (err) {
                Logger.error(`No se pudo obtener owner de ${guild.name}:`, err.message);
            }
        }

        const total = uniqueOwners.size;

        // Actualizar el embed con el total real
        progressEmbed.setDescription(`Enviados: ${enviados}\nFallidos: ${fallidos}\nTotal Owners únicos: ${total}`);
        await statusMsg.edit({ embeds: [progressEmbed] });

        // Enviar a cada owner único
        for (const [, owner] of uniqueOwners) {
            try {
                await owner.send({ embeds: [updateEmbed] });
                enviados++;
            } catch (err) {
                Logger.error(`No se pudo enviar DM a ${owner.user.tag}:`, err.message);
                fallidos++;
            }

            // Actualizar embed en vivo
            progressEmbed.setDescription(`Enviados: ${enviados}\nFallidos: ${fallidos}\nTotal Owners únicos: ${total}`);
            await statusMsg.edit({ embeds: [progressEmbed] });

            // Pequeño delay opcional para no spamear Discord API
            await new Promise((res) => {
                setTimeout(res, 1000);
            });
        }

        // Finalizar
        progressEmbed.setColor('Green').setTitle(`✅ Update enviado - ${fileName}`);
        await statusMsg.edit({ embeds: [progressEmbed] });
    },
};
