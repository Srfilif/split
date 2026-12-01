import { useParams } from 'react-router-dom';
import { useState } from 'react';
import { moduleDescriptorSchema } from '@split/contracts';
import type { FieldDescriptor } from '@split/contracts';
import { useModuleConfig, useModules, useOverview, useSaveModule } from '../../api/queries';
import { Card, ErrorBox, GhostButton, PageTitle, PrimaryButton, Spinner } from '../../components/ui';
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
        save.mutate(payload, {
            onSuccess: () => setForm({ moduleId, values: { ...form.values }, dirty: false }),
        });
    };

    const moduleName = modules.data?.find((entry) => entry.id === moduleId)?.name ?? moduleId;

    return (
        <div>
            <PageTitle title={moduleName} />
            <form onSubmit={onSubmit} className="space-y-5">
                {fields.map((field) => (
                    <ModuleField
                        key={field.key}
                        field={field}
                        value={form.values[field.key]}
                        onChange={(value) => setValue(field.key, value)}
                        structure={overview.data.structure}
                    />
                ))}
                {save.error ? <ErrorBox error={save.error} /> : null}
                {save.isSuccess && !form.dirty ? (
                    <p className="text-sm text-green" role="status">
                        Guardado correctamente.
                    </p>
                ) : null}
                <div className="flex items-center gap-3">
                    <PrimaryButton type="submit" disabled={!form.dirty || save.isPending}>
                        {save.isPending ? 'Guardando…' : 'Guardar cambios'}
                    </PrimaryButton>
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
                </div>
            </form>
        </div>
    );
}
