import { useParams } from 'react-router-dom';
import { useOverview, useReactionRoles } from '../../api/queries';
import { Card, ErrorBox, PageTitle, Spinner } from '../../components/ui';

export function ReactionRolesPage(): React.JSX.Element {
    const { guildId = '' } = useParams();
    const panels = useReactionRoles(guildId);
    const overview = useOverview(guildId);

    if (panels.isPending) return <Spinner />;
    if (panels.error) return <ErrorBox error={panels.error} retry={() => void panels.refetch()} />;

    const roleName = (id: string): string => overview.data?.structure.roles.find((role) => role.id === id)?.name ?? id;

    return (
        <div className="space-y-6">
            <PageTitle
                title="Reaction roles"
                subtitle="Paneles de roles por botón. Se crean y editan en Discord con /reactionrole."
            />
            {panels.data.panels.length === 0 ? (
                <p className="text-sm text-muted">Aún no hay paneles. Crea uno con /reactionrole crear.</p>
            ) : (
                <ul className="space-y-3">
                    {panels.data.panels.map((panel) => (
                        <li key={panel.id}>
                            <Card>
                                <p className="font-semibold text-white">{`#${panel.id} · ${panel.title}`}</p>
                                {panel.description ? (
                                    <p className="mt-1 text-sm text-zinc-300">{panel.description}</p>
                                ) : null}
                                <div className="mt-3 flex flex-wrap gap-2">
                                    {panel.items.map((item) => (
                                        <span
                                            key={item.roleId}
                                            className="rounded-full border border-line px-3 py-1 text-xs text-zinc-200"
                                        >
                                            {`${item.emoji ?? ''} ${item.label} → ${roleName(item.roleId)}`.trim()}
                                        </span>
                                    ))}
                                </div>
                            </Card>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
