import { useParams } from 'react-router-dom';
import { useState } from 'react';
import { moduleDescriptorSchema } from '@split/contracts';
import type { FieldDescriptor } from '@split/contracts';
import { useModuleConfig, useModules, useOverview, useSaveModule } from '../../api/queries';
import { Card, ErrorBox, GhostButton, PageTitle, PrimaryButton, Spinner } from '../../components/ui';
import { LevelsEditor } from '../levels/LevelsEditor';
import { MessageEditor } from '../messages/MessageEditor';
import { sanitizeTemplate } from '../messages/template';
import { ModuleField } from './fields';

interface FormState {
    moduleId: string;
    values: Record<string, unknown>;
    dirty: boolean;
}

function descriptorFields(modules: unknown, moduleId: string): FieldDescriptor[] | null {
    if (!Array.isArray(modules)) return null;
    const raw = modules.find(
        (entry): entry is { id: unknown } =>
            typeof entry === 'object' && entry !== null && (entry as { id: unknown }).id === moduleId,
    );
    if (!raw) return null;
    const parsed = moduleDescriptorSchema.safeParse(raw);
    return parsed.success ? [...parsed.data.fields] : null;
}

export function ModulePage(): React.JSX.Element {
    const { guildId = '', moduleId = '' } = useParams();
    const modules = useModules();
    const configQuery = useModuleConfig(guildId, moduleId, modules.data !== undefined);
    const overview = useOverview(guildId);
    const save = useSaveModule(guildId, moduleId);
    const [form, setForm] = useState<FormState | null>(null);

    const messageKind = moduleId === 'welcome' || moduleId === 'goodbye' ? moduleId : null;
    const fields = modules.data ? descriptorFields(modules.data, moduleId) : null;
    const config = configQuery.data as Record<string, unknown> | undefined;
    if ((!form || form.moduleId !== moduleId) && config && fields) {
        setForm({ moduleId, values: { ...config }, dirty: false });
    }

    if (modules.isPending || configQuery.isPending || overview.isPending) return <Spinner />;
    const loadError = modules.error ?? configQuery.error ?? overview.error;
    if (loadError) {
        return (
            <ErrorBox
                error={loadError}
                retry={() => {
                    void modules.refetch();
                    void configQuery.refetch();
                    void overview.refetch();
                }}
            />
        );
    }
    if (!fields || !form || !overview.data) {
        return (
            <Card>
                <p className="text-sm text-muted">Módulo desconocido.</p>
            </Card>
        );
    }

    const setValue = (key: string, value: unknown): void => {
        save.reset();
        setForm({ moduleId, values: { ...form.values, [key]: value }, dirty: true });
    };

    const onSubmit = (event: React.FormEvent): void => {
        event.preventDefault();
        const payload: Record<string, unknown> = {};
        for (const field of fields) {
            if (field.key in form.values) payload[field.key] = form.values[field.key];
        }
        if (messageKind && 'template' in form.values) payload.template = sanitizeTemplate(form.values.template);
        // El editor de niveles tiene campos que no están en el descriptor: el servidor ignora los desconocidos.
        if (moduleId === 'levels') {
            Object.assign(payload, form.values);
            if ('announceTemplate' in form.values)
                payload.announceTemplate = sanitizeTemplate(form.values.announceTemplate);
        }
        save.mutate(payload, {
            onSuccess: () => setForm({ moduleId, values: { ...form.values }, dirty: false }),
        });
    };

    const moduleName = modules.data?.find((entry) => entry.id === moduleId)?.name ?? moduleId;

    const description = modules.data?.find((entry) => entry.id === moduleId)?.description;

    return (
        <form onSubmit={onSubmit} className="pb-24">
            <PageTitle title={moduleName} subtitle={description} />
            {moduleId === 'levels' ? (
                <LevelsEditor
                    guildName={overview.data.guild.name}
                    values={form.values}
                    structure={overview.data.structure}
                    onChange={setValue}
                />
            ) : messageKind ? (
                <MessageEditor
                    kind={messageKind}
                    guildName={overview.data.guild.name}
                    values={form.values}
                    structure={overview.data.structure}
                    onChange={setValue}
                />
            ) : (
                <Card className="max-w-3xl space-y-6">
                    {fields.map((field) => (
                        <ModuleField
                            key={field.key}
                            field={field}
                            value={form.values[field.key]}
                            onChange={(value) => setValue(field.key, value)}
                            structure={overview.data.structure}
                        />
                    ))}
                </Card>
            )}
            {save.error ? (
                <div className="mt-4">
                    <ErrorBox error={save.error} />
                </div>
            ) : null}
            <div
                className={`fixed inset-x-0 bottom-0 z-20 border-t border-line/70 bg-surface/95 backdrop-blur transition-transform lg:left-[17rem] ${
                    form.dirty || save.isSuccess ? 'translate-y-0' : 'translate-y-full'
                }`}
            >
                <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
                    <p className="text-sm" role="status">
                        {form.dirty ? (
                            <span className="text-amber">Tienes cambios sin guardar</span>
                        ) : (
                            <span className="text-green">Guardado correctamente</span>
                        )}
                    </p>
                    <div className="flex items-center gap-2">
                        {form.dirty ? (
                            <GhostButton
                                type="button"
                                onClick={() => {
                                    save.reset();
                                    setForm({ moduleId, values: { ...config }, dirty: false });
                                }}
                            >
                                Descartar
                            </GhostButton>
                        ) : null}
                        <PrimaryButton type="submit" disabled={!form.dirty || save.isPending}>
                            {save.isPending ? 'Guardando…' : 'Guardar cambios'}
                        </PrimaryButton>
                    </div>
                </div>
            </div>
        </form>
    );
}
