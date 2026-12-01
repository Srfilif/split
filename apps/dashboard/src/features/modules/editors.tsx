import type { GuildStructure } from '@split/contracts';
import { textToNullableNumber, textToNumber } from './values';

const inputClass =
    'w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-white placeholder:text-muted focus:border-blurple focus:outline-none';
const smallButton = 'rounded-lg border border-line px-2 py-1 text-xs hover:bg-surface';

interface LevelRewardRow {
    level: number;
    roleId: string;
}

function asRewardList(value: unknown): LevelRewardRow[] {
    if (!Array.isArray(value)) return [];
    return value
        .filter((item): item is { level: unknown; roleId: unknown } => typeof item === 'object' && item !== null)
        .filter((item) => typeof item.level === 'number' && typeof item.roleId === 'string')
        .map((item) => ({ level: item.level as number, roleId: item.roleId as string }));
}

export function LevelRewardsEditor(props: {
    value: unknown;
    roles: GuildStructure['roles'];
    onChange: (value: unknown) => void;
}): React.JSX.Element {
    const rows = asRewardList(props.value);
    const setRows = (next: LevelRewardRow[]): void => props.onChange(next);
    const addRow = (): void => {
        const max = rows.reduce((top, row) => Math.max(top, row.level), 0);
        setRows([...rows, { level: max + 1, roleId: props.roles[0]?.id ?? '' }]);
    };

    return (
        <div className="space-y-2">
            {rows.map((row, index) => (
                <div key={`${row.level}-${index}`} className="flex items-center gap-2">
                    <input
                        type="number"
                        aria-label="Nivel"
                        value={row.level}
                        min={1}
                        max={200}
                        onChange={(event) => {
                            const level = textToNumber(event.target.value) ?? row.level;
                            setRows(rows.map((entry, i) => (i === index ? { ...entry, level } : entry)));
                        }}
                        className={`${inputClass} w-24`}
                    />
                    <select
                        aria-label="Rol"
                        value={row.roleId}
                        onChange={(event) => {
                            const roleId = event.target.value;
                            setRows(rows.map((entry, i) => (i === index ? { ...entry, roleId } : entry)));
                        }}
                        className={inputClass}
                    >
                        <option value="">Elegir rol…</option>
                        {props.roles.map((role) => (
                            <option key={role.id} value={role.id}>
                                @ {role.name}
                            </option>
                        ))}
                    </select>
                    <button
                        type="button"
                        aria-label="Quitar recompensa"
                        onClick={() => setRows(rows.filter((_, i) => i !== index))}
                        className={smallButton}
                    >
                        ✕
                    </button>
                </div>
            ))}
            <button type="button" onClick={addRow} className={smallButton}>
                + Añadir recompensa
            </button>
        </div>
    );
}

interface ShopItemRow {
    id?: number;
    name: string;
    description: string | null;
    price: number;
    roleId: string | null;
    stock: number | null;
    available: boolean;
}

function asItemList(value: unknown): ShopItemRow[] {
    if (!Array.isArray(value)) return [];
    const rows: ShopItemRow[] = [];
    for (const item of value) {
        if (typeof item !== 'object' || item === null) continue;
        const entry = item as Record<string, unknown>;
        if (typeof entry.name !== 'string' || typeof entry.price !== 'number') continue;
        rows.push({
            ...(typeof entry.id === 'number' ? { id: entry.id } : {}),
            name: entry.name,
            description: typeof entry.description === 'string' ? entry.description : null,
            price: entry.price,
            roleId: typeof entry.roleId === 'string' ? entry.roleId : null,
            stock: typeof entry.stock === 'number' ? entry.stock : null,
            available: entry.available !== false,
        });
    }
    return rows;
}

export function ShopItemsEditor(props: {
    value: unknown;
    roles: GuildStructure['roles'];
    onChange: (value: unknown) => void;
}): React.JSX.Element {
    const rows = asItemList(props.value);
    const setRows = (next: ShopItemRow[]): void => props.onChange(next);
    const patchRow = (index: number, patch: Partial<ShopItemRow>): void => {
        setRows(rows.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)));
    };

    return (
        <div className="space-y-3">
            {rows.map((row, index) => (
                <div key={row.id ?? `new-${index}`} className="space-y-2 rounded-lg border border-line p-3">
                    <div className="grid gap-2 sm:grid-cols-2">
                        <input
                            type="text"
                            aria-label="Nombre"
                            placeholder="Nombre"
                            value={row.name}
                            maxLength={100}
                            onChange={(event) => patchRow(index, { name: event.target.value })}
                            className={inputClass}
                        />
                        <input
                            type="number"
                            aria-label="Precio"
                            placeholder="Precio"
                            value={row.price}
                            min={1}
                            onChange={(event) =>
                                patchRow(index, { price: textToNumber(event.target.value) ?? row.price })
                            }
                            className={inputClass}
                        />
                    </div>
                    <input
                        type="text"
                        aria-label="Descripción"
                        placeholder="Descripción (opcional)"
                        value={row.description ?? ''}
                        maxLength={500}
                        onChange={(event) =>
                            patchRow(index, { description: event.target.value === '' ? null : event.target.value })
                        }
                        className={inputClass}
                    />
                    <div className="grid gap-2 sm:grid-cols-3">
                        <select
                            aria-label="Rol"
                            value={row.roleId ?? ''}
                            onChange={(event) =>
                                patchRow(index, { roleId: event.target.value === '' ? null : event.target.value })
                            }
                            className={inputClass}
                        >
                            <option value="">Sin rol</option>
                            {props.roles.map((role) => (
                                <option key={role.id} value={role.id}>
                                    @ {role.name}
                                </option>
                            ))}
                        </select>
                        <input
                            type="number"
                            aria-label="Stock (vacío = ilimitado)"
                            placeholder="Stock ∞"
                            value={row.stock ?? ''}
                            min={0}
                            onChange={(event) => patchRow(index, { stock: textToNullableNumber(event.target.value) })}
                            className={inputClass}
                        />
                        <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-300">
                            <input
                                type="checkbox"
                                checked={row.available}
                                onChange={(event) => patchRow(index, { available: event.target.checked })}
                                className="h-4 w-4 accent-[#5865F2]"
                            />
                            Disponible
                        </label>
                    </div>
                    <button
                        type="button"
                        onClick={() => setRows(rows.filter((_, i) => i !== index))}
                        className={smallButton}
                    >
                        Quitar item
                    </button>
                </div>
            ))}
            <button
                type="button"
                onClick={() =>
                    setRows([
                        ...rows,
                        { name: '', description: null, price: 100, roleId: null, stock: null, available: true },
                    ])
                }
                className={smallButton}
            >
                + Añadir item
            </button>
        </div>
    );
}

interface LoggerConfigRow {
    event: string;
    channelId: string;
    enabled: boolean;
}

function asConfigList(value: unknown): LoggerConfigRow[] {
    if (!Array.isArray(value)) return [];
    const rows: LoggerConfigRow[] = [];
    for (const item of value) {
        if (typeof item !== 'object' || item === null) continue;
        const entry = item as Record<string, unknown>;
        if (typeof entry.event !== 'string' || typeof entry.channelId !== 'string') continue;
        rows.push({ event: entry.event, channelId: entry.channelId, enabled: entry.enabled !== false });
    }
    return rows;
}

export function LoggerConfigsEditor(props: {
    value: unknown;
    channels: GuildStructure['channels'];
    events: Array<{ value: string; label: string }>;
    onChange: (value: unknown) => void;
}): React.JSX.Element {
    const rows = asConfigList(props.value);
    const setRows = (next: LoggerConfigRow[]): void => props.onChange(next);
    const addRow = (): void => {
        const used = new Set(rows.map((row) => row.event));
        const next = props.events.find((event) => !used.has(event.value)) ?? props.events[0];
        if (!next) return;
        setRows([...rows, { event: next.value, channelId: props.channels[0]?.id ?? '', enabled: true }]);
    };

    return (
        <div className="space-y-2">
            {rows.map((row, index) => (
                <div key={`${row.event}-${index}`} className="flex flex-wrap items-center gap-2">
                    <select
                        aria-label="Evento"
                        value={row.event}
                        onChange={(event) => {
                            const nextEvent = event.target.value;
                            setRows(rows.map((entry, i) => (i === index ? { ...entry, event: nextEvent } : entry)));
                        }}
                        className={`${inputClass} min-w-40 flex-1`}
                    >
                        {props.events.map((event) => (
                            <option key={event.value} value={event.value}>
                                {event.label}
                            </option>
                        ))}
                    </select>
                    <select
                        aria-label="Canal"
                        value={row.channelId}
                        onChange={(event) => {
                            const channelId = event.target.value;
                            setRows(rows.map((entry, i) => (i === index ? { ...entry, channelId } : entry)));
                        }}
                        className={`${inputClass} min-w-40 flex-1`}
                    >
                        <option value="">Elegir canal…</option>
                        {props.channels.map((channel) => (
                            <option key={channel.id} value={channel.id}>
                                # {channel.name}
                            </option>
                        ))}
                    </select>
                    <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-300">
                        <input
                            type="checkbox"
                            checked={row.enabled}
                            onChange={(event) => {
                                const enabled = event.target.checked;
                                setRows(rows.map((entry, i) => (i === index ? { ...entry, enabled } : entry)));
                            }}
                            className="h-4 w-4 accent-[#5865F2]"
                        />
                        Activo
                    </label>
                    <button
                        type="button"
                        aria-label="Quitar evento"
                        onClick={() => setRows(rows.filter((_, i) => i !== index))}
                        className={smallButton}
                    >
                        ✕
                    </button>
                </div>
            ))}
            <button type="button" onClick={addRow} className={smallButton}>
                + Añadir evento
            </button>
        </div>
    );
}
