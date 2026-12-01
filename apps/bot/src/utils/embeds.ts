import { EmbedBuilder, type ColorResolvable, type GuildMember } from 'discord.js';
import config from '../config/config.json';

/** Footer de marca; el icono se muestra solo si BRAND_FOOTER_ICON_URL apunta a un PNG público (p. ej. https://<landing>/brand/embed-footer-64.png). */
function brandFooter() {
    const iconURL = process.env.BRAND_FOOTER_ICON_URL;
    return { text: config.embedFooter ?? '', ...(iconURL ? { iconURL } : {}) };
}

class EmbedUtils {
    static createBasicEmbed(title, description, color: string = config.defaultColor) {
        return new EmbedBuilder()
            .setTitle(title)
            .setDescription(description)
            .setColor(color as ColorResolvable)
            .setTimestamp()
            .setFooter(brandFooter());
    }

    static createSuccessEmbed(title, description) {
        return new EmbedBuilder()
            .setTitle(`✅ ${title}`)
            .setDescription(description)
            .setColor('#34D399')
            .setTimestamp()
            .setFooter(brandFooter());
    }

    static createErrorEmbed(title, description) {
        return new EmbedBuilder()
            .setTitle(`❌ ${title}`)
            .setDescription(description)
            .setColor('#F87171')
            .setTimestamp()
            .setFooter(brandFooter());
    }

    static createWarningEmbed(title, description) {
        return new EmbedBuilder()
            .setTitle(`⚠️ ${title}`)
            .setDescription(description)
            .setColor('#FBBF24')
            .setTimestamp()
            .setFooter(brandFooter());
    }

    static createInfoEmbed(title, description) {
        return new EmbedBuilder()
            .setTitle(`ℹ️ ${title}`)
            .setDescription(description)
            .setColor(config.defaultColor as ColorResolvable)
            .setTimestamp()
            .setFooter(brandFooter());
    }

    static createUserInfoEmbed(user, member: GuildMember | null = null) {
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
            .setFooter(brandFooter());

        if (member) {
            embed.addFields(
                {
                    name: '📥 Se unió al servidor',
                    value: `<t:${Math.floor((member.joinedTimestamp as number) / 1000)}:F>`,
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
            .setColor('#34D399')
            .addFields(
                { name: '👥 Miembros totales', value: `${member.guild.memberCount}`, inline: true },
                { name: '📅 Te uniste', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true },
            )
            .setTimestamp()
            .setFooter(brandFooter());
    }
}

export default EmbedUtils;
