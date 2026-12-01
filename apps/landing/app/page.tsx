import { CommandsSection } from '../components/CommandsSection';
import { DashboardPreview } from '../components/DashboardPreview';
import { Faq } from '../components/Faq';
import { FinalCta } from '../components/FinalCta';
import { Features } from '../components/Features';
import { Hero } from '../components/Hero';
import { HowItWorks } from '../components/HowItWorks';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { browserApiBaseUrl, dashboardUrl, getCommands, getMeta, getStats } from '../lib/api';

export default async function LandingPage(): Promise<React.JSX.Element> {
    const [meta, stats, commands] = await Promise.all([getMeta(), getStats(), getCommands()]);
    const dashboard = dashboardUrl();

    return (
        <div className="page">
            <SiteHeader inviteUrl={meta.inviteUrl} dashboardUrl={dashboard} />
            <main>
                <Hero inviteUrl={meta.inviteUrl} dashboardUrl={dashboard} stats={stats} apiBaseUrl={browserApiBaseUrl()} />
                <Features />
                <DashboardPreview dashboardUrl={dashboard} />
                <CommandsSection commands={commands} />
                <HowItWorks inviteUrl={meta.inviteUrl} dashboardUrl={dashboard} />
                <Faq />
                <FinalCta inviteUrl={meta.inviteUrl} dashboardUrl={dashboard} />
            </main>
            <SiteFooter inviteUrl={meta.inviteUrl} dashboardUrl={dashboard} />
        </div>
    );
}
