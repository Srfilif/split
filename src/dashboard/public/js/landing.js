/* Landing de Split: stats y comandos en vivo */
(async function () {
    const fmt = n => (n ?? 0).toLocaleString('es');

    function fmtUptime(ms) {
        if (!ms) return '—';
        const s = Math.floor(ms / 1000);
        const d = Math.floor(s / 86400);
        const h = Math.floor((s % 86400) / 3600);
        const m = Math.floor((s % 3600) / 60);
        if (d > 0) return `${d}d ${h}h`;
        if (h > 0) return `${h}h ${m}m`;
        return `${m}m`;
    }

    try {
        const meta = await (await fetch('/api/public/meta')).json();
        if (meta.inviteUrl) {
            document.querySelectorAll('[data-invite]').forEach(a => {
                a.href = meta.inviteUrl;
                a.target = '_blank';
                a.rel = 'noopener';
            });
        }
    } catch { /* la landing funciona sin API */ }

    try {
        const stats = await (await fetch('/api/public/stats')).json();
        document.getElementById('stat-guilds').textContent = fmt(stats.guilds);
        document.getElementById('stat-users').textContent = fmt(stats.users);
        document.getElementById('stat-commands').textContent = fmt(stats.commands);
        document.getElementById('stat-state').textContent = stats.online ? 'En línea' : 'Fuera de línea';
        document.getElementById('status-dot').className = `dot ${stats.online ? 'on' : 'off'}`;
        document.getElementById('status-online').textContent = stats.online ? 'En línea' : 'Fuera de línea';
        document.getElementById('status-ping').textContent = stats.ping != null ? `${stats.ping} ms` : '—';
        document.getElementById('status-uptime').textContent = fmtUptime(stats.uptimeMs);
        document.getElementById('status-exec').textContent = fmt(stats.commandsExecuted);
    } catch {
        document.getElementById('stat-state').textContent = 'Desconocido';
    }

    try {
        const { categories } = await (await fetch('/api/public/commands')).json();
        const box = document.getElementById('cmd-cats');
        const cats = Object.entries(categories ?? {});
        if (cats.length === 0) {
            box.innerHTML = '<p class="loading">El bot no está conectado ahora mismo.</p>';
            return;
        }
        box.innerHTML = '';
        const labels = {
            general: 'General', moderation: 'Moderación', roleplay: 'Roleplay',
            fun: 'Diversión', anime: 'Anime', utils: 'Utilidades', owner: 'Propietario', debug: 'Debug',
        };
        for (const [cat, cmds] of cats.sort((a, b) => b[1].length - a[1].length)) {
            const div = document.createElement('div');
            div.className = 'cmd-cat';
            const sample = cmds.slice(0, 5).map(c => `/${c.name}`).join(' · ');
            div.innerHTML = `<h3></h3><span class="count"></span><code></code>`;
            div.querySelector('h3').textContent = labels[cat] ?? cat;
            div.querySelector('.count').textContent = `${cmds.length} comandos`;
            div.querySelector('code').textContent = sample;
            box.appendChild(div);
        }
    } catch {
        document.getElementById('cmd-cats').innerHTML = '<p class="loading">No se pudieron cargar los comandos.</p>';
    }
})();
