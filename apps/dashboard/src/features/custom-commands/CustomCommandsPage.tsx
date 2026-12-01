import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useCreateCustomCommand, useCustomCommands, useDeleteCustomCommand } from '../../api/queries';
import { Card, ErrorBox, Field, GhostButton, PageTitle, PrimaryButton, Spinner } from '../../components/ui';

const INPUT = 'w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-white';

export function CustomCommandsPage(): React.JSX.Element {
    const { guildId = '' } = useParams();
    const list = useCustomCommands(guildId);
    const create = useCreateCustomCommand(guildId);
    const remove = useDeleteCustomCommand(guildId);
    const [name, setName] = useState('');
    const [response, setResponse] = useState('');

    if (list.isPending) return <Spinner />;
    if (list.error) return <ErrorBox error={list.error} retry={() => void list.refetch()} />;

    const { commands, limit } = list.data;
    const submit = (event: React.FormEvent): void => {
        event.preventDefault();
        create.mutate(
            { name, response },
            {
                onSuccess: () => {
                    setName('');
                    setResponse('');
                },
            },
        );
    };

    return (
        <div className="space-y-6">
            <PageTitle
                title="Comandos personalizados"
                subtitle={`Los miembros los usan escribiendo !nombre. ${commands.length}/${limit} creados. Variables: {user} {username} {server}`}
            />
            <Card>
                <form onSubmit={submit} className="space-y-4">
                    <Field label="Nombre" help="1-32 caracteres: a-z, 0-9, _ o -">
                        <input
                            className={INPUT}
                            value={name}
                            maxLength={33}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="reglas"
                        />
                    </Field>
                    <Field label="Respuesta">
                        <textarea
                            className={INPUT}
                            rows={3}
                            value={response}
                            maxLength={2000}
                            onChange={(e) => setResponse(e.target.value)}
                            placeholder="Hola {user}, bienvenido a {server}"
                        />
                    </Field>
                    {create.error ? <ErrorBox error={create.error} /> : null}
                    <PrimaryButton type="submit" disabled={create.isPending || !name.trim() || !response.trim()}>
                        Crear comando
                    </PrimaryButton>
                </form>
            </Card>
            {commands.length === 0 ? (
                <p className="text-sm text-muted">Aún no hay comandos personalizados.</p>
            ) : (
                <ul className="space-y-2">
                    {commands.map((command) => (
                        <li key={command.id}>
                            <Card className="flex items-start justify-between gap-4">
                                <div className="min-w-0">
                                    <p className="font-mono font-semibold text-white">{`!${command.name}`}</p>
                                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-zinc-300">
                                        {command.response}
                                    </p>
                                </div>
                                <GhostButton onClick={() => remove.mutate(command.name)}>Eliminar</GhostButton>
                            </Card>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
