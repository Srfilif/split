import { EmbedBuilder, type ColorResolvable } from 'discord.js';
import config from '../config/config.json';

class EmbedUtils {
    static createBasicEmbed(title, description, color: any = config.defaultColor) {
        return new EmbedBuilder()
            .setTitle(title)
            .setDescription(description)
            .setColor(color)
            .setTimestamp()
            .setFooter({ text: config.embedFooter ?? '' });
    }

    static createSuccessEmbed(title, description) {
        return new EmbedBuilder()
            .setTitle(`✅ ${title}`)
            .setDescription(description)
            .setColor('#00ff00')
            .setTimestamp()
            .setFooter({ text: config.embedFooter ?? '' });
    }

    static createErrorEmbed(title, description) {
        return new EmbedBuilder()
            .setTitle(`❌ ${title}`)
            .setDescription(description)
            .setColor('#ff0000')
            .setTimestamp()
            .setFooter({ text: config.embedFooter ?? '' });
    }

    static createWarningEmbed(title, description) {
        return new EmbedBuilder()
            .setTitle(`⚠️ ${title}`)
            .setDescription(description)
            .setColor('#ffff00')
            .setTimestamp()
            .setFooter({ text: config.embedFooter ?? '' });
    }

    static createInfoEmbed(title, description) {
        return new EmbedBuilder()
            .setTitle(`ℹ️ ${title}`)
            .setDescription(description)
            .setColor(config.defaultColor as ColorResolvable)
            .setTimestamp()
            .setFooter({ text: config.embedFooter ?? '' });
    }

    static createUserInfoEmbed(user, member: any = null) {
        const embed = new EmbedBuilder()
            .setTitle(`📋 Información de ${user.displayName || user.username}`)
            .setThumbnail(user.displayAvatarURL({ dynamic: true, size: 256 }))
            .setColor(config.defaultColor as ColorResolvable)
            .addFields(
                { name: '👤 Usuario', value: `${user.tag}`, inline: true },
                { name: '🆔 ID', value: user.id, inline: true },
                { name: '📅 Cuenta creada', value: `<t:${Math.floor(user.createdTimestamp / 1000)}:F>`, inline: false },
            )
            .setTimestamp()
            .setFooter({ text: config.embedFooter ?? '' });

        if (member) {
            embed.addFields(
                {
                    name: '📥 Se unió al servidor',
                    value: `<t:${Math.floor(member.joinedTimestamp / 1000)}:F>`,
                    inline: false,
                },
                {
                    name: '🎭 Roles',
                    value:
                        member.roles.cache
                            .filter((role) => role.name !== '@everyone')
                            .map((role) => role.toString())
                            .join(', ') || 'Sin roles',
                    inline: false,
                },
            );
        }

        return embed;
    }

    static createWelcomeEmbed(member) {
        return new EmbedBuilder()
            .setTitle(`🎉 ¡Bienvenido/a ${member.user.username}!`)
            .setDescription(
                `¡Hola ${member}! Bienvenido/a a **${member.guild.name}**\n\nEsperamos que disfrutes tu estancia aquí. ¡No olvides leer las reglas!`,
            )
            .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
            .setColor('#00ff00')
            .addFields(
                { name: '👥 Miembros totales', value: `${member.guild.memberCount}`, inline: true },
                { name: '📅 Te uniste', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true },
            )
            .setTimestamp()
            .setFooter({ text: config.embedFooter ?? '' });
    }
}

export default EmbedUtils;
