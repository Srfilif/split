/* Dashboard de Split: selección de servidor + formularios por módulo */
(function () {
    'use strict';

    const app = document.getElementById('app');
    const toastEl = document.getElementById('toast');
    let toastTimer = null;
    let inviteUrl = '#';

    function toast(msg, kind) {
        toastEl.textContent = msg;
        toastEl.className = `toast show ${kind ?? ''}`;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => { toastEl.className = 'toast'; }, 3500);
    }

    async function api(path, opts) {
        const res = await fetch(path, {
            ...opts,
            headers: { 'Content-Type': 'application/json', ...(opts?.headers ?? {}) },
        });
        if (res.status === 401) {
            showLogin();
            throw new Error('Sesión expirada');
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? `Error ${res.status}`);
        return data;
    }

    function el(tag, cls, text) {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text !== undefined) e.textContent = text;
        return e;
    }

    // ── Login ──────────────────────────────────

    function showLogin() {
        document.getElementById('header-user').style.display = 'none';
        app.innerHTML = '';
        const box = el('div', 'login-box');
        box.appendChild(el('h1', null, 'Configura tu servidor'));
        box.appendChild(el('p', null, 'Inicia sesión con Discord para gestionar los servidores donde tengas el permiso «Gestionar servidor».'));
        const btn = el('a', 'btn', 'Iniciar sesión con Discord');
        btn.href = '/auth/login';
        box.appendChild(btn);
        app.appendChild(box);
    }

    // ── Lista de servidores ────────────────────

    function guildIconUrl(g) {
        if (g.icon) return `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=96`;
        return null;
    }

    async function showGuilds(user) {
        setHeaderUser(user);
        app.innerHTML = '';
        const title = el('div', 'page-title');
        title.appendChild(el('h1', null, 'Tus servidores'));
        title.appendChild(el('p', null, 'Elige un servidor para configurar el bot.'));
        app.appendChild(title);
        const loading = el('p', 'loading', 'Cargando servidores…');
        app.appendChild(loading);

        let guilds;
        try {
            ({ guilds } = await api('/api/guilds'));
        } catch (err) {
            loading.textContent = `No se pudieron cargar los servidores: ${err.message}`;
            return;
        }
        loading.remove();

        if (guilds.length === 0) {
            app.appendChild(el('p', null, 'No tienes permiso de gestión en ningún servidor.'));
            return;
        }
        const grid = el('div', 'guild-grid');
        for (const g of guilds) {
            const card = el('button', 'guild-card');
            const avatar = el('div', 'guild-avatar');
            const icon = guildIconUrl(g);
            if (icon) {
                const img = document.createElement('img');
                img.src = icon;
                img.alt = '';
                img.loading = 'lazy';
                avatar.appendChild(img);
            } else {
                avatar.textContent = (g.name ?? '?').trim().charAt(0).toUpperCase();
            }
            card.appendChild(avatar);
            const info = el('div');
            info.appendChild(el('h3', null, g.name));
            const badge = el('span', `badge ${g.botIn ? 'ok' : 'warn'}`, g.botIn ? 'Bot activo' : 'Sin bot');
            info.appendChild(badge);
            if (!g.botIn) {
                info.appendChild(el('br'));
                const inv = el('a', 'invite-link', 'Invitar al bot');
                inv.href = inviteUrl;
                inv.target = '_blank';
                inv.rel = 'noopener';
                inv.addEventListener('click', ev => ev.stopPropagation());
                info.appendChild(inv);
                card.disabled = true;
            } else {
                card.addEventListener('click', () => showGuild(g.id));
            }
            card.appendChild(info);
            grid.appendChild(card);
        }
        app.appendChild(grid);
    }

    function setHeaderUser(user) {
        document.getElementById('header-user').style.display = 'flex';
        document.getElementById('user-name').textContent = user.globalName ?? user.username;
        const avatar = document.getElementById('user-avatar');
        avatar.src = user.avatar
            ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64`
            : '';
        avatar.alt = '';
    }

    // ── Detalle de servidor ────────────────────

    function channelOptions(structure) {
        return structure.channels.map(c => ({ value: c.id, label: `#${c.name}` }));
    }

    function buildField(field, value, structure, state) {
        const wrap = el('div', 'field');
        const set = v => { state[field.key] = v; };

        const addHelp = () => {
            if (field.help) wrap.appendChild(el('div', 'help', field.help));
        };

        switch (field.type) {
            case 'toggle': {
                const row = el('label', 'check-row');
                const input = document.createElement('input');
                input.type = 'checkbox';
                input.checked = Boolean(value);
                input.addEventListener('change', () => set(input.checked));
                row.appendChild(input);
                row.appendChild(document.createTextNode(field.label));
                wrap.appendChild(row);
                set(Boolean(value));
                break;
            }
            case 'text': {
                wrap.appendChild(el('label', null, field.label));
                const input = document.createElement('input');
                input.type = 'text';
                input.value = value ?? '';
                if (field.maxLength) input.maxLength = field.maxLength;
                input.addEventListener('input', () => set(input.value));
                wrap.appendChild(input);
                set(value ?? null);
                break;
            }
            case 'textarea':
            case 'string-list': {
                wrap.appendChild(el('label', null, field.label));
                const input = document.createElement('textarea');
                input.value = Array.isArray(value) ? value.join('\n') : (value ?? '');
                if (field.maxLength) input.maxLength = field.maxLength;
                input.addEventListener('input', () => {
                    set(field.type === 'string-list'
                        ? input.value.split('\n').map(s => s.trim()).filter(Boolean)
                        : input.value);
                });
                wrap.appendChild(input);
                set(field.type === 'string-list' ? (Array.isArray(value) ? value : []) : (value ?? null));
                break;
            }
            case 'number': {
                wrap.appendChild(el('label', null, field.label));
                const input = document.createElement('input');
                input.type = 'number';
                input.value = value ?? '';
                if (field.min !== undefined) input.min = field.min;
                if (field.max !== undefined) input.max = field.max;
                input.addEventListener('input', () => set(input.value === '' ? null : Number(input.value)));
                wrap.appendChild(input);
                set(value ?? null);
                break;
            }
            case 'color': {
                wrap.appendChild(el('label', null, field.label));
                const input = document.createElement('input');
                input.type = 'color';
                input.value = /^#[0-9a-f]{6}$/i.test(value ?? '') ? value : '#5865f2';
                input.addEventListener('input', () => set(input.value));
                wrap.appendChild(input);
                set(input.value);
                break;
            }
            case 'channel':
            case 'category':
            case 'role':
            case 'select': {
                wrap.appendChild(el('label', null, field.label));
                const select = document.createElement('select');
                const opts = field.type === 'channel' ? channelOptions(structure)
                    : field.type === 'category' ? structure.categories.map(c => ({ value: c.id, label: c.name }))
                    : field.type === 'role' ? structure.roles.map(r => ({ value: r.id, label: `@${r.name}` }))
                    : (field.options ?? []).map(o => ({ value: o, label: o }));
                const empty = document.createElement('option');
                empty.value = '';
                empty.textContent = field.type === 'select' ? '—' : '(ninguno)';
                select.appendChild(empty);
                for (const o of opts) {
                    const op = document.createElement('option');
                    op.value = o.value;
                    op.textContent = o.label;
                    select.appendChild(op);
                }
                select.value = value ?? '';
                select.addEventListener('change', () => set(select.value === '' ? null : select.value));
                wrap.appendChild(select);
                set(value ?? null);
                break;
            }
            case 'channels-multi':
            case 'roles-multi': {
                wrap.appendChild(el('label', null, field.label));
                const all = field.type === 'channels-multi'
                    ? structure.channels.map(c => ({ value: c.id, label: `#${c.name}` }))
                    : structure.roles.map(r => ({ value: r.id, label: `@${r.name}` }));
                const byId = new Map(all.map(o => [o.value, o.label]));
                const selected = new Set(Array.isArray(value) ? value : []);
                const box = el('div', 'multi-box');
                const render = () => {
                    box.innerHTML = '';
                    for (const id of selected) {
                        const tag = el('span', 'multi-tag', byId.get(id) ?? id);
                        const x = el('button', null, '×');
                        x.type = 'button';
                        x.setAttribute('aria-label', 'Quitar');
                        x.addEventListener('click', () => { selected.delete(id); set([...selected]); render(); });
                        tag.appendChild(x);
                        box.appendChild(tag);
                    }
                    if (selected.size === 0) box.appendChild(el('span', 'help', 'Ninguno seleccionado'));
                };
                const select = document.createElement('select');
                const empty = document.createElement('option');
                empty.value = '';
                empty.textContent = 'Añadir…';
                select.appendChild(empty);
                for (const o of all) {
                    const op = document.createElement('option');
                    op.value = o.value;
                    op.textContent = o.label;
                    select.appendChild(op);
                }
                select.addEventListener('change', () => {
                    if (select.value) { selected.add(select.value); set([...selected]); render(); }
                    select.value = '';
                });
                wrap.appendChild(select);
                wrap.appendChild(box);
                set([...selected]);
                render();
                break;
            }
            case 'custom': {
                wrap.appendChild(el('label', null, field.label));
                if (field.custom === 'levelRewards') buildRewardsEditor(wrap, value, structure, set);
                else if (field.custom === 'loggerConfigs') buildLoggerEditor(wrap, value, structure, field.events ?? [], set);
                else if (field.custom === 'shopItems') buildShopEditor(wrap, value, structure, set);
                break;
            }
            default:
                wrap.appendChild(el('div', 'help', `Tipo no soportado: ${field.type}`));
        }
        addHelp();
        return wrap;
    }

    function tableShell(headers) {
        const table = document.createElement('table');
        table.className = 'rows-table';
        const thead = document.createElement('thead');
        const tr = document.createElement('tr');
        for (const h of headers) tr.appendChild(el('th', null, h));
        thead.appendChild(tr);
        table.appendChild(thead);
        const tbody = document.createElement('tbody');
        table.appendChild(tbody);
        return { table, tbody };
    }

    function roleSelect(structure, current) {
        const select = document.createElement('select');
        const empty = document.createElement('option');
        empty.value = '';
        empty.textContent = '(ninguno)';
        select.appendChild(empty);
        for (const r of structure.roles) {
            const op = document.createElement('option');
            op.value = r.id;
            op.textContent = `@${r.name}`;
            select.appendChild(op);
        }
        select.value = current ?? '';
        return select;
    }

    function channelSelect(structure, current) {
        const select = document.createElement('select');
        for (const c of structure.channels) {
            const op = document.createElement('option');
            op.value = c.id;
            op.textContent = `#${c.name}`;
            select.appendChild(op);
        }
        if (current) select.value = current;
        return select;
    }

    function buildRewardsEditor(wrap, value, structure, set) {
        const rows = Array.isArray(value) ? value.map(r => ({ level: r.level, roleId: r.roleId })) : [];
        const { table, tbody } = tableShell(['Nivel', 'Rol', '']);
        const render = () => {
            tbody.innerHTML = '';
            rows.sort((a, b) => a.level - b.level);
            rows.forEach((row, idx) => {
                const tr = document.createElement('tr');
                const tdLevel = document.createElement('td');
                const levelInput = document.createElement('input');
                levelInput.type = 'number';
                levelInput.min = '1';
                levelInput.max = '200';
                levelInput.value = row.level;
                levelInput.addEventListener('input', () => { row.level = Number(levelInput.value); set(rows); });
                tdLevel.appendChild(levelInput);
                const tdRole = document.createElement('td');
                const sel = roleSelect(structure, row.roleId);
                sel.addEventListener('change', () => { row.roleId = sel.value || null; set(rows); });
                tdRole.appendChild(sel);
                const tdDel = document.createElement('td');
                const del = el('button', 'row-del', '×');
                del.type = 'button';
                del.setAttribute('aria-label', 'Eliminar');
                del.addEventListener('click', () => { rows.splice(idx, 1); set(rows); render(); });
                tdDel.appendChild(del);
                tr.append(tdLevel, tdRole, tdDel);
                tbody.appendChild(tr);
            });
            if (rows.length === 0) {
                const tr = document.createElement('tr');
                const td = document.createElement('td');
                td.colSpan = 3;
                td.textContent = 'Sin recompensas. Añade la primera con el botón de abajo.';
                tr.appendChild(td);
                tbody.appendChild(tr);
            }
        };
        const add = el('button', 'btn secondary small add-row', '+ Añadir recompensa');
        add.type = 'button';
        add.addEventListener('click', () => { rows.push({ level: 5, roleId: null }); set(rows); render(); });
        wrap.append(table, add);
        set(rows);
        render();
    }

    function buildLoggerEditor(wrap, value, structure, events, set) {
        const rows = Array.isArray(value) ? value.map(r => ({ event: r.event, channelId: r.channelId, enabled: r.enabled !== false })) : [];
        const labelOf = new Map(events.map(e => [e.value, e.label]));
        const { table, tbody } = tableShell(['Evento', 'Canal', 'Activo', '']);
        const render = () => {
            tbody.innerHTML = '';
            rows.forEach((row, idx) => {
                const tr = document.createElement('tr');
                const tdEvent = document.createElement('td');
                tdEvent.textContent = labelOf.get(row.event) ?? row.event;
                const tdChannel = document.createElement('td');
                const sel = channelSelect(structure, row.channelId);
                sel.addEventListener('change', () => { row.channelId = sel.value; set(rows); });
                tdChannel.appendChild(sel);
                const tdOn = document.createElement('td');
                const check = document.createElement('input');
                check.type = 'checkbox';
                check.checked = row.enabled;
                check.addEventListener('change', () => { row.enabled = check.checked; set(rows); });
                tdOn.appendChild(check);
                const tdDel = document.createElement('td');
                const del = el('button', 'row-del', '×');
                del.type = 'button';
                del.setAttribute('aria-label', 'Eliminar');
                del.addEventListener('click', () => { rows.splice(idx, 1); set(rows); render(); });
                tdDel.appendChild(del);
                tr.append(tdEvent, tdChannel, tdOn, tdDel);
                tbody.appendChild(tr);
            });
            if (rows.length === 0) {
                const tr = document.createElement('tr');
                const td = document.createElement('td');
                td.colSpan = 4;
                td.textContent = 'Ningún evento configurado.';
                tr.appendChild(td);
                tbody.appendChild(tr);
            }
        };
        const addRow = el('div');
        addRow.style.cssText = 'display:flex;gap:8px;margin-top:10px;';
        const eventSel = document.createElement('select');
        eventSel.style.cssText = 'flex:1;background:#101216;border:1px solid var(--border);color:var(--text);border-radius:6px;padding:7px 9px;font:inherit;font-size:13.5px;';
        for (const e of events) {
            if (rows.some(r => r.event === e.value)) continue;
            const op = document.createElement('option');
            op.value = e.value;
            op.textContent = e.label;
            eventSel.appendChild(op);
        }
        const add = el('button', 'btn secondary small', '+ Añadir evento');
        add.type = 'button';
        add.addEventListener('click', () => {
            if (!eventSel.value) return;
            rows.push({ event: eventSel.value, channelId: structure.channels[0]?.id ?? null, enabled: true });
            set(rows);
            render();
            eventSel.querySelector(`option[value="${eventSel.value}"]`)?.remove();
        });
        addRow.append(eventSel, add);
        wrap.append(table, addRow);
        set(rows);
        render();
    }

    function buildShopEditor(wrap, value, structure, set) {
        const rows = Array.isArray(value) ? value.map(r => ({ ...r })) : [];
        const { table, tbody } = tableShell(['Nombre', 'Precio', 'Rol', 'Stock', 'Visible', '']);
        const render = () => {
            tbody.innerHTML = '';
            rows.forEach((row, idx) => {
                const tr = document.createElement('tr');
                const tdName = document.createElement('td');
                const nameInput = document.createElement('input');
                nameInput.type = 'text';
                nameInput.value = row.name ?? '';
                nameInput.placeholder = 'Nombre';
                nameInput.addEventListener('input', () => { row.name = nameInput.value; set(rows); });
                tdName.appendChild(nameInput);
                const tdPrice = document.createElement('td');
                const priceInput = document.createElement('input');
                priceInput.type = 'number';
                priceInput.min = '1';
                priceInput.value = row.price ?? '';
                priceInput.addEventListener('input', () => { row.price = Number(priceInput.value); set(rows); });
                tdPrice.appendChild(priceInput);
                tdPrice.style.minWidth = '90px';
                const tdRole = document.createElement('td');
                const sel = roleSelect(structure, row.roleId);
                sel.addEventListener('change', () => { row.roleId = sel.value || null; set(rows); });
                tdRole.appendChild(sel);
                const tdStock = document.createElement('td');
                const stockInput = document.createElement('input');
                stockInput.type = 'number';
                stockInput.min = '0';
                stockInput.placeholder = '∞';
                stockInput.value = row.stock ?? '';
                stockInput.addEventListener('input', () => { row.stock = stockInput.value === '' ? null : Number(stockInput.value); set(rows); });
                tdStock.appendChild(stockInput);
                tdStock.style.minWidth = '70px';
                const tdVis = document.createElement('td');
                const check = document.createElement('input');
                check.type = 'checkbox';
                check.checked = row.available !== false;
                check.addEventListener('change', () => { row.available = check.checked; set(rows); });
                tdVis.appendChild(check);
                const tdDel = document.createElement('td');
                const del = el('button', 'row-del', '×');
                del.type = 'button';
                del.setAttribute('aria-label', 'Eliminar');
                del.addEventListener('click', () => { rows.splice(idx, 1); set(rows); render(); });
                tdDel.appendChild(del);
                tr.append(tdName, tdPrice, tdRole, tdStock, tdVis, tdDel);
                tbody.appendChild(tr);
            });
            if (rows.length === 0) {
                const tr = document.createElement('tr');
                const td = document.createElement('td');
                td.colSpan = 6;
                td.textContent = 'La tienda está vacía.';
                tr.appendChild(td);
                tbody.appendChild(tr);
            }
        };
        const add = el('button', 'btn secondary small add-row', '+ Añadir item');
        add.type = 'button';
        add.addEventListener('click', () => { rows.push({ name: '', price: 100, roleId: null, stock: null, available: true }); set(rows); render(); });
        wrap.append(table, add);
        set(rows);
        render();
    }

    async function showGuild(guildId) {
        app.innerHTML = '';
        app.appendChild(el('p', 'loading', 'Cargando configuración…'));

        let modules, overview;
        try {
            [{ modules }, overview] = await Promise.all([
                api('/api/modules'),
                api(`/api/guilds/${guildId}/overview`),
            ]);
        } catch (err) {
            app.innerHTML = '';
            app.appendChild(el('p', null, `No se pudo cargar el servidor: ${err.message}`));
            const back = el('button', 'btn secondary small', '← Volver');
            back.addEventListener('click', () => location.reload());
            app.appendChild(back);
            return;
        }

        app.innerHTML = '';
        const title = el('div', 'page-title');
        const back = el('button', 'btn secondary small', '← Servidores');
        back.style.marginBottom = '12px';
        back.addEventListener('click', async () => {
            const { user } = await api('/auth/me');
            showGuilds(user);
        });
        title.appendChild(back);
        const row = el('div', 'title-row');
        const avatar = el('div', 'guild-avatar');
        const icon = guildIconUrl(overview.guild);
        if (icon) {
            const img = document.createElement('img');
            img.src = icon;
            img.alt = '';
            avatar.appendChild(img);
        } else {
            avatar.textContent = (overview.guild.name ?? '?').trim().charAt(0).toUpperCase();
        }
        const text = el('div');
        text.appendChild(el('h1', null, overview.guild.name));
        const memberInfo = overview.guild.memberCount != null ? ` · ${overview.guild.memberCount} miembros` : '';
        text.appendChild(el('p', null, `Configuración del bot${memberInfo}. Los cambios se guardan por módulo.`));
        row.append(avatar, text);
        title.appendChild(row);
        app.appendChild(title);

        const layout = el('div', 'dash-layout');
        const nav = el('nav', 'module-nav');
        const panel = el('div', 'panel');
        layout.append(nav, panel);
        app.appendChild(layout);

        let active = modules[0]?.id;
        const states = {};

        function renderModule(id) {
            active = id;
            const mod = modules.find(m => m.id === id);
            const config = overview.configs[id] ?? {};
            const state = {};
            nav.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.module === id));
            panel.innerHTML = '';
            panel.appendChild(el('h2', null, mod.name));
            panel.appendChild(el('p', 'desc', mod.description));
            if (config === null) {
                panel.appendChild(el('p', null, 'No se pudo leer este módulo. Revisa los logs del servidor.'));
                return;
            }
            for (const field of mod.fields) {
                panel.appendChild(buildField(field, config[field.key], overview.structure, state));
            }
            if (id === 'tickets' && typeof config.openTickets === 'number') {
                panel.appendChild(el('p', 'save-hint', `Tickets abiertos ahora mismo: ${config.openTickets}`));
            }
            if (id === 'suggestions' && config.counts) {
                panel.appendChild(el('p', 'save-hint',
                    `Pendientes: ${config.counts.PENDING} · Aprobadas: ${config.counts.APPROVED} · Rechazadas: ${config.counts.REJECTED}`));
            }
            states[id] = state;

            const bar = el('div', 'save-bar');
            const save = el('button', 'btn', 'Guardar cambios');
            const hint = el('span', 'save-hint', 'Solo se guarda este módulo.');
            save.addEventListener('click', async () => {
                save.disabled = true;
                hint.textContent = 'Guardando…';
                try {
                    const { config: saved } = await api(`/api/guilds/${guildId}/${id}`, {
                        method: 'PUT',
                        body: JSON.stringify(states[id]),
                    });
                    overview.configs[id] = saved;
                    updateDots();
                    toast('Cambios guardados', 'ok');
                    hint.textContent = 'Guardado correctamente.';
                } catch (err) {
                    toast(err.message, 'error');
                    hint.textContent = 'Revisa los campos marcados.';
                } finally {
                    save.disabled = false;
                }
            });
            bar.append(save, hint);
            panel.appendChild(bar);
        }

        function updateDots() {
            nav.querySelectorAll('button').forEach(b => {
                const dot = b.querySelector('.state');
                if (dot) dot.classList.toggle('on', Boolean(overview.configs[b.dataset.module]?.enabled));
            });
        }

        for (const mod of modules) {
            const btn = el('button');
            btn.dataset.module = mod.id;
            btn.appendChild(el('span', null, mod.name));
            btn.appendChild(el('span', 'state'));
            btn.addEventListener('click', () => renderModule(mod.id));
            nav.appendChild(btn);
        }
        updateDots();
        if (active) renderModule(active);
    }

    // ── Arranque ───────────────────────────────

    document.getElementById('logout-btn').addEventListener('click', async () => {
        await fetch('/auth/logout', { method: 'POST' }).catch(() => {});
        showLogin();
    });

    (async function init() {
        try {
            const meta = await (await fetch('/api/public/meta')).json();
            if (meta.inviteUrl) inviteUrl = meta.inviteUrl;
        } catch { /* opcional */ }
        try {
            const { user } = await api('/auth/me');
            await showGuilds(user);
        } catch {
            showLogin();
        }
    })();
})();
