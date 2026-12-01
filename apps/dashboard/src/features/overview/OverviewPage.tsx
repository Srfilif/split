import { Link, useParams } from 'react-router-dom';
import { useModules, useOverview } from '../../api/queries';
import { Card, ErrorBox, PageTitle, Spinner } from '../../components/ui';

function statusDot(config: unknown): React.JSX.Element {
    const enabled = (config as { enabled?: unknown } | null)?.enabled;
    const color = enabled === true ? 'bg-green' : enabled === false ? 'bg-line' : 'bg-blurple';
    return <span className={`inline-block h-2.5 w-2.5 rounded-full ${color}`} aria-hidden />;
}

export function OverviewPage(): React.JSX.Element {
    const { guildId = '' } = useParams();
    const overview = useOverview(guildId);
    const modules = useModules();

    if (overview.isPending) return <Spinner />;
    if (overview.error) return <ErrorBox error={overview.error} retry={() => void overview.refetch()} />;

    const { structure, configs } = overview.data;

    return (
        <div>
            <PageTitle title="Resumen" />
            <div className="mb-6 grid gap-3 sm:grid-cols-3">
                <Card>
                    <p className="text-2xl font-bold text-white">{structure.channels.length}</p>
                    <p className="text-sm text-muted">Canales de texto</p>
                </Card>
                <Card>
                    <p className="text-2xl font-bold text-white">{structure.roles.length}</p>
                    <p className="text-sm text-muted">Roles</p>
                </Card>
                <Card>
                    <p className="text-2xl font-bold text-white">{structure.categories.length}</p>
                    <p className="text-sm text-muted">Categorías</p>
                </Card>
            </div>
            <h2 className="mb-3 text-lg font-semibold text-white">Módulos</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
                {(modules.data ?? []).map((module) => (
                    <li key={module.id}>
                        <Link
                            to={`modules/${module.id}`}
                            className="block rounded-xl border border-line bg-elevated p-4 hover:border-blurple"
                        >
                            <p className="flex items-center gap-2 font-semibold text-white">
                                {statusDot(configs[module.id])}
                                {module.name}
                            </p>
                            <p className="mt-1 text-sm text-muted">{module.description}</p>
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    );
}
