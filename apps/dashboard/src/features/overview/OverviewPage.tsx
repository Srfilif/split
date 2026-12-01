import { Link, useParams } from 'react-router-dom';
import { useModules, useOverview } from '../../api/queries';
import { Icon, moduleIcon } from '../../components/Icon';
import { Badge, Card, ErrorBox, PageTitle, Spinner } from '../../components/ui';

export function OverviewPage(): React.JSX.Element {
    const { guildId = '' } = useParams();
    const overview = useOverview(guildId);
    const modules = useModules();

    if (overview.isPending) return <Spinner />;
    if (overview.error) return <ErrorBox error={overview.error} retry={() => void overview.refetch()} />;

    const { guild, structure, configs } = overview.data;
    const moduleList = modules.data ?? [];
    const activeCount = moduleList.filter(
        (module) => (configs[module.id] as { enabled?: unknown } | null)?.enabled === true,
    ).length;
    const percent = moduleList.length > 0 ? Math.round((activeCount / moduleList.length) * 100) : 0;
    const stats = [
        { label: 'Canales de texto', value: structure.channels.length },
        { label: 'Roles', value: structure.roles.length },
        { label: 'Categorías', value: structure.categories.length },
    ];

    return (
        <div>
            <PageTitle title={guild.name} subtitle="Activa y ajusta los módulos de tu servidor." />
            <Card className="mb-4">
                <div className="flex items-end justify-between gap-4">
                    <div>
                        <p className="text-sm text-muted">Módulos activos</p>
                        <p className="font-display text-3xl font-bold text-white">
                            {activeCount}
                            <span className="text-lg text-muted"> / {moduleList.length}</span>
                        </p>
                    </div>
                    <p className="text-sm text-muted">{percent}% configurado</p>
                </div>
                <div
                    className="mt-3 h-2 overflow-hidden rounded-full bg-raised"
                    role="progressbar"
                    aria-valuenow={percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Módulos activos"
                >
                    <div
                        className="h-full rounded-full bg-gradient-to-r from-brand to-accent transition-[width] duration-500"
                        style={{ width: `${percent}%` }}
                    />
                </div>
            </Card>
            <dl className="mb-8 grid gap-4 sm:grid-cols-3">
                {stats.map((stat) => (
                    <Card key={stat.label}>
                        <dd className="font-display text-3xl font-bold text-white">{stat.value}</dd>
                        <dt className="mt-1 text-sm text-muted">{stat.label}</dt>
                    </Card>
                ))}
            </dl>
            <h2 className="mb-3 font-display text-lg font-semibold text-white">Módulos</h2>
            <ul className="grid gap-4 sm:grid-cols-2">
                {(modules.data ?? []).map((module) => {
                    const enabled = (configs[module.id] as { enabled?: unknown } | null)?.enabled;
                    return (
                        <li key={module.id}>
                            <Link
                                to={module.id === 'tickets' ? 'tickets' : `modules/${module.id}`}
                                className="card card-link flex h-full gap-4"
                            >
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand/15 text-brand-soft">
                                    <Icon name={moduleIcon(module.id)} />
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="flex items-center justify-between gap-2">
                                        <span className="font-semibold text-white">{module.name}</span>
                                        {typeof enabled === 'boolean' ? (
                                            <Badge tone={enabled ? 'on' : 'off'}>
                                                {enabled ? 'Activo' : 'Inactivo'}
                                            </Badge>
                                        ) : null}
                                    </span>
                                    <span className="mt-1 block text-sm text-muted">{module.description}</span>
                                </span>
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
