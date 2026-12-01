import type { FieldDescriptor, GuildStructure } from '@split/contracts';
import { Field } from '../../components/ui';
import { stringListToText, textToNumber, textToStringList } from './values';
import { LevelRewardsEditor, LoggerConfigsEditor, ShopItemsEditor } from './editors';

const inputClass =
    'w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-white placeholder:text-muted focus:border-blurple focus:outline-none';

interface FieldProps {
    field: FieldDescriptor;
    value: unknown;
    onChange: (value: unknown) => void;
    structure: GuildStructure;
}

function asStringArray(value: unknown): string[] {
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function MultiChecklist(props: {
    options: Array<{ id: string; name: string }>;
    selected: string[];
    onChange: (value: string[]) => void;
}): React.JSX.Element {
    const toggle = (id: string): void => {
        if (props.selected.includes(id)) props.onChange(props.selected.filter((entry) => entry !== id));
        else props.onChange([...props.selected, id]);
    };
    if (props.options.length === 0) {
        return <p className="text-sm text-muted">No hay opciones disponibles.</p>;
    }
    return (
        <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-line bg-surface p-2">
            {props.options.map((option) => (
                <label
                    key={option.id}
                    className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-elevated"
                >
                    <input
                        type="checkbox"
                        checked={props.selected.includes(option.id)}
                        onChange={() => toggle(option.id)}
                        className="h-4 w-4 accent-[#5865F2]"
                    />
                    <span className="truncate text-zinc-200">{option.name}</span>
                </label>
            ))}
        </div>
    );
}

export function ModuleField(props: FieldProps): React.JSX.Element {
    const { field, value, onChange, structure } = props;

    switch (field.type) {
        case 'toggle':
            return (
                <Field label={field.label} help={field.help}>
                    <label className="flex cursor-pointer items-center gap-3">
                        <input
                            type="checkbox"
                            checked={value === true}
                            onChange={(event) => onChange(event.target.checked)}
                            className="h-5 w-5 accent-[#5865F2]"
                        />
                        <span className="text-sm text-zinc-300">{value === true ? 'Activado' : 'Desactivado'}</span>
                    </label>
                </Field>
            );
        case 'text':
            return (
                <Field label={field.label} help={field.help}>
                    <input
                        type="text"
                        value={typeof value === 'string' ? value : ''}
                        maxLength={field.maxLength}
                        onChange={(event) => onChange(event.target.value)}
                        className={inputClass}
                    />
                </Field>
            );
        case 'textarea':
            return (
                <Field label={field.label} help={field.help}>
                    <textarea
                        value={typeof value === 'string' ? value : ''}
                        maxLength={field.maxLength}
                        rows={3}
                        onChange={(event) => onChange(event.target.value)}
                        className={inputClass}
                    />
                </Field>
            );
        case 'number':
            return (
                <Field label={field.label} help={field.help}>
                    <input
                        type="number"
                        value={typeof value === 'number' ? value : ''}
                        min={field.min}
                        max={field.max}
                        onChange={(event) => onChange(textToNumber(event.target.value))}
                        className={inputClass}
                    />
                </Field>
            );
        case 'select':
            return (
                <Field label={field.label} help={field.help}>
                    <select
                        value={typeof value === 'string' ? value : ''}
                        onChange={(event) => onChange(event.target.value)}
                        className={inputClass}
                    >
                        {(field.options ?? []).map((option) => (
                            <option key={option} value={option}>
                                {option}
                            </option>
                        ))}
                    </select>
                </Field>
            );
        case 'color':
            return (
                <Field label={field.label} help={field.help}>
                    <div className="flex items-center gap-3">
                        <input
                            type="color"
                            value={typeof value === 'string' && value.startsWith('#') ? value : '#5865F2'}
                            onChange={(event) => onChange(event.target.value)}
                            className="h-10 w-14 cursor-pointer rounded-lg border border-line bg-surface p-1"
                        />
                        <span className="text-sm text-muted">{typeof value === 'string' ? value : ''}</span>
                    </div>
                </Field>
            );
        case 'channel':
            return (
                <Field label={field.label} help={field.help}>
                    <select
                        value={typeof value === 'string' ? value : ''}
                        onChange={(event) => onChange(event.target.value)}
                        className={inputClass}
                    >
                        <option value="">Ninguno</option>
                        {structure.channels.map((channel) => (
                            <option key={channel.id} value={channel.id}>
                                # {channel.name}
                            </option>
                        ))}
                    </select>
                </Field>
            );
        case 'category':
            return (
                <Field label={field.label} help={field.help}>
                    <select
                        value={typeof value === 'string' ? value : ''}
                        onChange={(event) => onChange(event.target.value)}
                        className={inputClass}
                    >
                        <option value="">Ninguna</option>
                        {structure.categories.map((category) => (
                            <option key={category.id} value={category.id}>
                                {category.name}
                            </option>
                        ))}
                    </select>
                </Field>
            );
        case 'role':
            return (
                <Field label={field.label} help={field.help}>
                    <select
                        value={typeof value === 'string' ? value : ''}
                        onChange={(event) => onChange(event.target.value)}
                        className={inputClass}
                    >
                        <option value="">Ninguno</option>
                        {structure.roles.map((role) => (
                            <option key={role.id} value={role.id}>
                                @ {role.name}
                            </option>
                        ))}
                    </select>
                </Field>
            );
        case 'roles-multi':
            return (
                <Field label={field.label} help={field.help}>
                    <MultiChecklist options={structure.roles} selected={asStringArray(value)} onChange={onChange} />
                </Field>
            );
        case 'channels-multi':
            return (
                <Field label={field.label} help={field.help}>
                    <MultiChecklist options={structure.channels} selected={asStringArray(value)} onChange={onChange} />
                </Field>
            );
        case 'string-list':
            return (
                <Field label={field.label} help={field.help}>
                    <textarea
                        value={stringListToText(value)}
                        rows={4}
                        onChange={(event) => onChange(textToStringList(event.target.value))}
                        className={inputClass}
                    />
                </Field>
            );
        case 'custom':
            if (field.custom === 'levelRewards') {
                return (
                    <Field label={field.label} help={field.help}>
                        <LevelRewardsEditor value={value} roles={structure.roles} onChange={onChange} />
                    </Field>
                );
            }
            if (field.custom === 'shopItems') {
                return (
                    <Field label={field.label} help={field.help}>
                        <ShopItemsEditor value={value} roles={structure.roles} onChange={onChange} />
                    </Field>
                );
            }
            if (field.custom === 'loggerConfigs') {
                return (
                    <Field label={field.label} help={field.help}>
                        <LoggerConfigsEditor
                            value={value}
                            channels={structure.channels}
                            events={field.events ?? []}
                            onChange={onChange}
                        />
                    </Field>
                );
            }
            return (
                <Field label={field.label} help={field.help}>
                    <p className="text-sm text-muted">Editor no soportado: {field.custom ?? '(sin tipo)'}</p>
                </Field>
            );
        default:
            return (
                <Field label={field.label} help={field.help}>
                    <p className="text-sm text-muted">Campo no soportado.</p>
                </Field>
            );
    }
}
