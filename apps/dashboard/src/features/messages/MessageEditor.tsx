import type { FieldDescriptor, GuildStructure, MessageTemplate } from '@split/contracts';
import { Card, Field, Switch } from '../../components/ui';
import { ModuleField } from '../modules/fields';
import { BlocksEditor } from './BlocksEditor';
import { ButtonsEditor } from './ButtonsEditor';
import { ImageEditor } from './ImageEditor';
import { editableTemplate } from './template';
import { sampleResolver, PLACEHOLDERS } from './sample';
import { TemplatePreview } from './TemplatePreview';

interface Props {
    kind: 'welcome' | 'goodbye' | 'levels' | 'ticket';
    guildName: string;
    values: Record<string, unknown>;
    structure: GuildStructure;
    onChange: (key: string, value: unknown) => void;
}

const TEXT = {
    welcome: {
        channelHelp: 'Canal donde se envía el mensaje de bienvenida.',
        fallback: '{user.mention} ¡bienvenid@ a **{server.name}**!',
    },
    ticket: {
        channelHelp: '',
        fallback: 'Haz clic en el botón de abajo para crear un ticket.',
    },
    levels: {
        channelHelp: '',
        fallback: '{user.mention} alcanzó el **nivel {level}** 🎉',
    },
    goodbye: {
        channelHelp: 'Canal donde se envía el mensaje de despedida.',
        fallback: '👋 {user.name} salió del servidor. Ahora somos {server.members}.',
    },
} as const;

const str = (value: unknown): string => (typeof value === 'string' ? value : '');

function field(
    key: string,
    label: string,
    type: FieldDescriptor['type'],
    extra: Partial<FieldDescriptor> = {},
): FieldDescriptor {
    return { key, label, type, ...extra } as FieldDescriptor;
}

function FormatTabs(props: {
    value: MessageTemplate['format'];
    onChange: (value: MessageTemplate['format']) => void;
}): React.JSX.Element {
    const options = [
        { id: 'classic', label: 'Mensajes y Embeds', help: 'Texto normal o embed clásico.' },
        { id: 'components', label: 'Componentes', help: 'Bloques de texto, imágenes y separadores.' },
    ] as const;
    return (
        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Formato del mensaje">
            {options.map((option) => (
                <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={props.value === option.id}
                    onClick={() => props.onChange(option.id)}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                        props.value === option.id
                            ? 'border-brand bg-brand/10'
                            : 'border-line/70 hover:border-brand-soft/50'
                    }`}
                >
                    <span className="block text-sm font-semibold text-white">{option.label}</span>
                    <span className="mt-0.5 block text-xs text-muted">{option.help}</span>
                </button>
            ))}
        </div>
    );
}

export function MessageEditor(props: Props): React.JSX.Element {
    const { values, structure, onChange, kind } = props;
    const template = editableTemplate(values.template);
    const text = TEXT[kind];
    const resolve = sampleResolver(props.guildName);

    const setTemplate = (patch: Partial<MessageTemplate>): void => onChange('template', { ...template, ...patch });
    const setFormat = (format: MessageTemplate['format']): void => {
        const blocks =
            format === 'components' && template.blocks.length === 0
                ? [{ type: 'text' as const, content: str(values.message) || text.fallback }]
                : template.blocks;
        onChange('template', { ...template, format, blocks });
    };
    const embedEnabled = values.embedEnabled === true;
    const message = str(values.message);

    return (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
            <div className="space-y-6">
                {kind === 'welcome' || kind === 'goodbye' ? (
                    <Card className="space-y-5">
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <h2 className="font-semibold text-white">
                                    {kind === 'welcome' ? 'Mensaje de bienvenida' : 'Mensaje de despedida'}
                                </h2>
                                <p className="text-sm text-muted">Se envía automáticamente cuando corresponda.</p>
                            </div>
                            <Switch
                                checked={values.enabled === true}
                                onChange={(value) => onChange('enabled', value)}
                                label="Activado"
                            />
                        </div>
                        <ModuleField
                            field={field('channelId', 'Canal', 'channel', { help: text.channelHelp })}
                            value={values.channelId}
                            onChange={(value) => onChange('channelId', value)}
                            structure={structure}
                        />
                    </Card>
                ) : null}

                <Card className="space-y-5">
                    <h2 className="font-semibold text-white">Mensaje</h2>
                    <FormatTabs value={template.format} onChange={setFormat} />

                    {template.format === 'classic' ? (
                        <div className="space-y-5">
                            <Field label="Contenido" help={`Placeholders: ${PLACEHOLDERS.join(' ')}`}>
                                <textarea
                                    className="input min-h-28 resize-y"
                                    maxLength={2000}
                                    value={message}
                                    onChange={(event) => onChange('message', event.target.value)}
                                />
                                <span className="mt-1 block text-right text-xs text-muted">
                                    {message.length} / 2000
                                </span>
                            </Field>
                            <div className="flex items-center gap-3">
                                <Switch
                                    checked={embedEnabled}
                                    onChange={(value) => onChange('embedEnabled', value)}
                                    label="Usar embed"
                                />
                                <span className="text-sm text-zinc-200">Mostrar dentro de un embed</span>
                            </div>
                            {embedEnabled ? (
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <ModuleField
                                        field={field('embedColor', 'Color', 'color')}
                                        value={values.embedColor}
                                        onChange={(v) => onChange('embedColor', v)}
                                        structure={structure}
                                    />
                                    <ModuleField
                                        field={field('embedTitle', 'Título', 'text', { maxLength: 256 })}
                                        value={values.embedTitle}
                                        onChange={(v) => onChange('embedTitle', v)}
                                        structure={structure}
                                    />
                                    <ModuleField
                                        field={field('embedImageUrl', 'Imagen (URL)', 'text', { maxLength: 500 })}
                                        value={values.embedImageUrl}
                                        onChange={(v) => onChange('embedImageUrl', v)}
                                        structure={structure}
                                    />
                                    <ModuleField
                                        field={field('embedThumbnailUrl', 'Miniatura (URL)', 'text', {
                                            maxLength: 500,
                                        })}
                                        value={values.embedThumbnailUrl}
                                        onChange={(v) => onChange('embedThumbnailUrl', v)}
                                        structure={structure}
                                    />
                                    <div className="sm:col-span-2">
                                        <ModuleField
                                            field={field('embedFooter', 'Pie', 'text', { maxLength: 256 })}
                                            value={values.embedFooter}
                                            onChange={(v) => onChange('embedFooter', v)}
                                            structure={structure}
                                        />
                                    </div>
                                </div>
                            ) : null}
                        </div>
                    ) : (
                        <div className="space-y-5">
                            <BlocksEditor blocks={template.blocks} onChange={(blocks) => setTemplate({ blocks })} />
                            <Field label="Color de acento" help="Borde lateral del contenedor.">
                                <input
                                    type="color"
                                    className="h-10 w-14 cursor-pointer rounded-lg border border-line bg-bg p-1"
                                    value={template.accentColor ?? '#7C5CFF'}
                                    onChange={(event) => setTemplate({ accentColor: event.target.value })}
                                />
                            </Field>
                        </div>
                    )}
                </Card>

                {kind === 'welcome' || kind === 'goodbye' ? (
                    <Card>
                        <ImageEditor value={template.image} onChange={(image) => setTemplate({ image })} />
                    </Card>
                ) : null}

                <Card className="space-y-4">
                    <div>
                        <h2 className="font-semibold text-white">Botones</h2>
                        <p className="text-sm text-muted">Hasta 5 botones de enlace debajo del mensaje.</p>
                    </div>
                    <ButtonsEditor buttons={template.buttons} onChange={(buttons) => setTemplate({ buttons })} />
                </Card>

                {kind === 'welcome' ? (
                    <Card className="space-y-5">
                        <h2 className="font-semibold text-white">Al entrar</h2>
                        <ModuleField
                            field={field('autoRoleId', 'Autorol', 'role', { help: 'Rol otorgado al entrar.' })}
                            value={values.autoRoleId}
                            onChange={(v) => onChange('autoRoleId', v)}
                            structure={structure}
                        />
                        <div className="flex items-center gap-3">
                            <Switch
                                checked={values.dmEnabled === true}
                                onChange={(value) => onChange('dmEnabled', value)}
                                label="DM de bienvenida"
                            />
                            <span className="text-sm text-zinc-200">Enviar un mensaje directo al nuevo miembro</span>
                        </div>
                        {values.dmEnabled === true ? (
                            <ModuleField
                                field={field('dmMessage', 'Mensaje del DM', 'textarea', { maxLength: 2000 })}
                                value={values.dmMessage}
                                onChange={(v) => onChange('dmMessage', v)}
                                structure={structure}
                            />
                        ) : null}
                    </Card>
                ) : null}
            </div>

            <aside className="xl:sticky xl:top-20 xl:self-start">
                <h2 className="mb-2 text-sm font-semibold text-muted">Vista previa</h2>
                <TemplatePreview
                    template={template}
                    message={message || text.fallback}
                    embedEnabled={embedEnabled}
                    embedColor={str(values.embedColor) || '#7C5CFF'}
                    embedTitle={str(values.embedTitle)}
                    embedImageUrl={str(values.embedImageUrl)}
                    embedThumbnailUrl={str(values.embedThumbnailUrl)}
                    embedFooter={str(values.embedFooter)}
                    resolve={resolve}
                />
            </aside>
        </div>
    );
}
