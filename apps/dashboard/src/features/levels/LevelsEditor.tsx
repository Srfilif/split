import type { FieldDescriptor, GuildStructure } from '@split/contracts';
import { Card, Field, Switch } from '../../components/ui';
import { MessageEditor } from '../messages/MessageEditor';
import { ModuleField } from '../modules/fields';
import { RankCardEditor } from './RankCardEditor';

interface Props {
    guildName: string;
    values: Record<string, unknown>;
    structure: GuildStructure;
    onChange: (key: string, value: unknown) => void;
}

const RATES = [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3] as const;
const ANNOUNCE_MODES = [
    { id: 'DISABLED', label: 'Desactivado' },
    { id: 'CURRENT', label: 'Canal donde habla' },
    { id: 'CHANNEL', label: 'Canal específico' },
    { id: 'DM', label: 'Mensaje directo' },
] as const;

function field(key: string, label: string, type: FieldDescriptor['type'], extra: Partial<FieldDescriptor> = {}): FieldDescriptor {
    return { key, label, type, ...extra } as FieldDescriptor;
}

function Section(props: { title: string; help: string; children: React.ReactNode }): React.JSX.Element {
    return (
        <Card className="space-y-5">
            <div>
                <h2 className="font-semibold text-white">{props.title}</h2>
                <p className="text-sm text-muted">{props.help}</p>
            </div>
            {props.children}
        </Card>
    );
}

function Choice<T extends string>(props: {
    label: string;
    value: T;
    options: ReadonlyArray<{ id: T; label: string; help?: string }>;
    onChange: (value: T) => void;
}): React.JSX.Element {
    return (
        <Field label={props.label}>
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={props.label}>
                {props.options.map((option) => (
                    <button
                        key={option.id}
                        type="button"
                        role="radio"
                        aria-checked={props.value === option.id}
                        onClick={() => props.onChange(option.id)}
                        className={`rounded-lg border p-3 text-left transition-colors ${
                            props.value === option.id ? 'border-brand bg-brand/10' : 'border-line/70 hover:border-brand-soft/50'
                        }`}
                    >
                        <span className="block text-sm font-semibold text-white">{option.label}</span>
                        {option.help ? <span className="mt-0.5 block text-xs text-muted">{option.help}</span> : null}
                    </button>
                ))}
            </div>
        </Field>
    );
}

function ToggleRow(props: { label: string; help: string; checked: boolean; onChange: (value: boolean) => void }): React.JSX.Element {
    return (
        <div className="flex items-center justify-between gap-4">
            <div>
                <p className="text-sm font-medium text-white">{props.label}</p>
                <p className="text-xs text-muted">{props.help}</p>
            </div>
            <Switch checked={props.checked} onChange={props.onChange} label={props.label} />
        </div>
    );
}

export function LevelsEditor(props: Props): React.JSX.Element {
    const { values, structure, onChange } = props;
    const mode = (values.announceMode as string | undefined) ?? 'CURRENT';
    const rate = typeof values.xpRate === 'number' ? values.xpRate : 1;
    const num = (key: string, fallback: number): number => (typeof values[key] === 'number' ? (values[key] as number) : fallback);

    // El anuncio reutiliza el editor de mensajes con claves propias del módulo.
    const messageValues = {
        message: values.announceMessage,
        embedEnabled: values.announceEmbedEnabled,
        template: values.announceTemplate,
        embedColor: '#34D399',
    };
    const onMessageChange = (key: string, value: unknown): void => {
        if (key === 'message') onChange('announceMessage', value);
        else if (key === 'embedEnabled') onChange('announceEmbedEnabled', value);
        else if (key === 'template') onChange('announceTemplate', value);
    };

    return (
        <div className="space-y-6">
            <Card>
                <ToggleRow
                    label="Sistema de niveles"
                    help="Los miembros ganan XP con sus mensajes y suben de nivel."
                    checked={values.enabled === true}
                    onChange={(value) => onChange('enabled', value)}
                />
            </Card>

            <Section
                title="Importar niveles"
                help="Trae los niveles desde MEE6. Reemplaza todos los niveles actuales."
            >
                <p className="text-sm text-muted">
                    Ejecuta <code className="rounded bg-raised px-1.5 font-mono text-white">/levelimport</code> en Discord
                    (requiere permiso de administrador). El ranking del servidor debe ser público en MEE6 y verás una
                    confirmación antes de reemplazar nada.
                </p>
            </Section>

            <Section title="Anuncios" help="El mensaje que reciben los miembros al subir de nivel.">
                <Choice
                    label="Dónde se publica"
                    value={mode as (typeof ANNOUNCE_MODES)[number]['id']}
                    options={ANNOUNCE_MODES}
                    onChange={(value) => onChange('announceMode', value)}
                />
                {mode === 'CHANNEL' ? (
                    <ModuleField
                        field={field('announceChannelId', 'Canal de anuncios', 'channel')}
                        value={values.announceChannelId}
                        onChange={(value) => onChange('announceChannelId', value)}
                        structure={structure}
                    />
                ) : null}
                {mode !== 'DISABLED' ? (
                    <MessageEditor
                        kind="levels"
                        guildName={props.guildName}
                        values={messageValues}
                        structure={structure}
                        onChange={onMessageChange}
                    />
                ) : null}
            </Section>

            <Section title="Recompensas" help="Los roles que ganan los miembros al subir de nivel.">
                <Choice
                    label="Tipo de recompensas de rol"
                    value={(values.rewardMode as 'STACK' | 'REPLACE' | undefined) ?? 'STACK'}
                    options={[
                        { id: 'STACK', label: 'Acumular roles', help: 'Conserva los roles de niveles anteriores.' },
                        { id: 'REPLACE', label: 'Eliminar roles', help: 'Solo se mantiene la recompensa más alta.' },
                    ]}
                    onChange={(value) => onChange('rewardMode', value)}
                />
                <ToggleRow
                    label="Quitar el rol al bajar de nivel"
                    help="Elimina los roles de un usuario que ya no tiene el nivel requerido."
                    checked={values.removeOnLevelDown === true}
                    onChange={(value) => onChange('removeOnLevelDown', value)}
                />
                <ModuleField
                    field={field('rewards', 'Roles por nivel', 'custom', { custom: 'levelRewards' })}
                    value={values.rewards}
                    onChange={(value) => onChange('rewards', value)}
                    structure={structure}
                />
            </Section>

            <Section title="Comportamiento" help="Cómo ganan XP los miembros.">
                <Field label={`Tasa de XP: x${rate}`} help="Multiplica la XP de mensajes y de voz.">
                    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Tasa de XP">
                        {RATES.map((option) => (
                            <button
                                key={option}
                                type="button"
                                role="radio"
                                aria-checked={rate === option}
                                onClick={() => onChange('xpRate', option)}
                                className={`rounded-lg border px-3 py-1.5 text-sm transition-colors ${
                                    rate === option ? 'border-brand bg-brand/10 text-white' : 'border-line/70 text-muted hover:border-brand-soft/50'
                                }`}
                            >
                                x{option}
                            </button>
                        ))}
                    </div>
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="XP base por mensaje">
                        <input
                            type="number"
                            className="input"
                            min={1}
                            max={100}
                            value={num('xpPerMessage', 15)}
                            onChange={(event) => onChange('xpPerMessage', Number(event.target.value))}
                        />
                    </Field>
                    <Field label="Cooldown (segundos)">
                        <input
                            type="number"
                            className="input"
                            min={5}
                            max={3600}
                            value={num('cooldownSeconds', 60)}
                            onChange={(event) => onChange('cooldownSeconds', Number(event.target.value))}
                        />
                    </Field>
                </div>
                <Choice
                    label="Roles"
                    value={(values.noXpRolesMode as 'deny' | 'allow' | undefined) ?? 'deny'}
                    options={[
                        { id: 'deny', label: 'Bloquear los seleccionados', help: 'Estos roles no ganan XP.' },
                        { id: 'allow', label: 'Solo los seleccionados', help: 'Solo estos roles ganan XP.' },
                    ]}
                    onChange={(value) => onChange('noXpRolesMode', value)}
                />
                <ModuleField
                    field={field('noXpRoles', 'Roles', 'roles-multi')}
                    value={values.noXpRoles}
                    onChange={(value) => onChange('noXpRoles', value)}
                    structure={structure}
                />
                <Choice
                    label="Canales"
                    value={(values.noXpChannelsMode as 'deny' | 'allow' | undefined) ?? 'deny'}
                    options={[
                        { id: 'deny', label: 'Bloquear los seleccionados', help: 'Estos canales no dan XP.' },
                        { id: 'allow', label: 'Solo los seleccionados', help: 'Solo estos canales dan XP.' },
                    ]}
                    onChange={(value) => onChange('noXpChannelsMode', value)}
                />
                <ModuleField
                    field={field('noXpChannels', 'Canales', 'channels-multi')}
                    value={values.noXpChannels}
                    onChange={(value) => onChange('noXpChannels', value)}
                    structure={structure}
                />
                <ToggleRow
                    label="Reiniciar al salir"
                    help="Borra la experiencia de los miembros cuando abandonan el servidor."
                    checked={values.resetOnLeave === true}
                    onChange={(value) => onChange('resetOnLeave', value)}
                />
                <ToggleRow
                    label="XP de voz"
                    help="XP por minuto en canales de voz. No ganan los AFK, ensordecidos ni quienes están solos."
                    checked={values.voiceXpEnabled === true}
                    onChange={(value) => onChange('voiceXpEnabled', value)}
                />
                {values.voiceXpEnabled === true ? (
                    <Field label="XP por minuto de voz">
                        <input
                            type="number"
                            className="input max-w-40"
                            min={1}
                            max={100}
                            value={num('voiceXpPerMinute', 5)}
                            onChange={(event) => onChange('voiceXpPerMinute', Number(event.target.value))}
                        />
                    </Field>
                ) : null}
            </Section>

            <Section title="Tarjeta de rango" help="La tarjeta que ven los usuarios al usar /rank.">
                <RankCardEditor
                    value={values.rankCard as never}
                    onChange={(card) => onChange('rankCard', card)}
                />
            </Section>
        </div>
    );
}
