import {
  ArrowRight,
  BarChart3,
  Database,
  Globe,
  Shield,
  Sparkles,
  Workflow,
} from 'lucide-react';

const partners = ['DATACO', 'SAFEGUARD', 'GLOBALNET', 'NEXUS', 'TECHCORE'];

const features = [
  {
    title: 'System Integration',
    description:
      'Connect your existing stack with a high-throughput API layer. MT System bridges the gap between siloed platforms.',
    icon: Workflow,
  },
  {
    title: 'Real-time Analytics',
    description:
      'Transform raw movement logs into actionable insights instantly. Monitor transfer health and throughput in one place.',
    icon: BarChart3,
  },
  {
    title: 'Secure Storage',
    description:
      'Enterprise-grade encryption and strict access controls protect every file from source through archival.',
    icon: Shield,
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#f4f6fb] text-[#0f172a]">
      <header className="border-b border-[#dbe2ee] bg-[#f7f8fc]">
        <div className="mx-auto flex h-16 w-full max-w-none items-center justify-between px-4 md:px-8 xl:px-10">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#dfe7ff]">
              <Sparkles className="  text-[#0f3bab]" />
            </div>
            <span className="text-[18px] font-semibold tracking-tight text-[#123088]">MT System</span>
          </div>

          <nav className="hidden items-center gap-10 md:flex">
            {['Features', 'Pricing', 'About'].map((item) => (
              <a
                key={item}
                href="#"
                className="text-[15px] font-medium text-[#4b5565] transition-colors hover:text-[#133fae]"
              >
                {item}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <a href="/login" className="hidden rounded-md px-4 py-2 text-sm font-semibold text-[#374151] transition-colors hover:bg-[#edf2ff] sm:inline-flex">
              Sign In
            </a>
            <a
              href="/signup"
              className="rounded-md bg-[#123eb1] px-5 py-2 text-sm font-semibold text-white shadow-[0_8px_20px_-14px_#123eb1] transition-all hover:bg-[#0f3597]"
            >
              Sign Up
            </a>
          </div>
        </div>
      </header>

      <div className="min-h-[calc(100vh-4rem)] flex flex-col">
      <section className="relative overflow-hidden border-b border-[#dbe2ee] bg-[#f7f8fc] flex-1">
        <div
          className="absolute inset-0 opacity-70"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(151,165,189,0.26) 1px, transparent 0)',
            backgroundSize: '22px 22px',
          }}
        />

        <div className="relative mx-auto grid w-full max-w-none items-stretch gap-8 px-4 pt-12 pb-8 md:grid-cols-2 md:px-8 md:pt-14 md:pb-10 xl:px-10">
          <div className="max-w-xl flex h-full flex-col justify-between">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#d6dded] bg-[#eef2ff] px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#2846a3]">
                <span className="inline-block h-2 w-2 rounded-full bg-[#2f57cb]" />
                New: AI-powered orchestration
              </div>

              <h1 className="text-4xl font-semibold leading-tight text-[#111d35] md:text-[52px]">
                Empowering Your
                <span className="block text-[#133fae]">Business Systems</span>
              </h1>

              <p className="mt-8 max-w-lg text-[20px] leading-8 text-[#475467]">
                Optimize workflow efficiency and scale your operations with MT System&apos;s
                unified infrastructure management. Built for enterprise reliability.
              </p>

              <div className="mt-10 flex flex-wrap gap-3">
                <button className="rounded-md bg-[#113ba9] px-8 py-3 text-base font-semibold text-white shadow-[0_16px_28px_-18px_#123eb1] transition-all hover:bg-[#0f3495]">
                  Get Started
                </button>
                <button className="inline-flex items-center gap-2 rounded-md border border-[#3552a8] bg-transparent px-8 py-3 text-base font-semibold text-[#143a9b] transition-colors hover:bg-[#ecf1ff]">
                  Learn More
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-8 flex items-end gap-8">
              <div>
                <p className="text-2xl font-semibold text-[#123fb0]">99.9%</p>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#667085]">Uptime SLA</p>
              </div>
              <div>
                <p className="text-2xl font-semibold text-[#123fb0]">24/7</p>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#667085]">Expert Support</p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center md:justify-end">
            <div className="w-full max-w-lg rounded-lg border border-[#d8dfec] bg-white p-2.5 shadow-[0_24px_44px_-36px_rgba(30,41,59,0.75)]">
              <div className="rounded-md border border-[#dfe4ef] bg-gradient-to-br from-[#eff3fb] via-white to-[#e9eef8] p-5">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#1f3677]">
                    <Database className="h-4 w-4" />
                    <span className="text-sm font-semibold">MT Infrastructure Console</span>
                  </div>
                  <div className="h-2 w-2 rounded-full bg-emerald-500" />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-md border border-[#e2e8f6] bg-white p-2.5">
                    <p className="text-xs font-semibold text-[#6b7280]">Nodes</p>
                    <p className="mt-1 text-lg font-semibold text-[#0f2f83]">128</p>
                  </div>
                  <div className="rounded-md border border-[#e2e8f6] bg-white p-2.5">
                    <p className="text-xs font-semibold text-[#6b7280]">Latency</p>
                    <p className="mt-1 text-lg font-semibold text-[#0f2f83]">21ms</p>
                  </div>
                  <div className="rounded-md border border-[#e2e8f6] bg-white p-2.5">
                    <p className="text-xs font-semibold text-[#6b7280]">Errors</p>
                    <p className="mt-1 text-lg font-semibold text-emerald-600">0.02%</p>
                  </div>
                </div>

                <div className="mt-3 rounded-md border border-[#e2e8f6] bg-white p-3">
                  <div className="mb-2.5 flex items-center justify-between text-xs font-semibold text-[#64748b]">
                    <span>File Throughput</span>
                    <span className="text-[#0f2f83]">Last 24h</span>
                  </div>
                  <div className="h-20 rounded-md bg-gradient-to-t from-[#dce6ff] to-[#f7faff] p-2">
                    <div className="flex h-full items-end justify-between gap-2">
                      {[42, 68, 56, 78, 70, 90, 84].map((v, idx) => (
                        <div
                          key={idx}
                          className="w-full rounded-t bg-gradient-to-b from-[#3f63c9] to-[#183f9f]"
                          style={{ height: `${v}%` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-[#dbe2ee] bg-[#eef2f7] py-6 mt-auto">
        <div className="mx-auto w-full max-w-none px-4 md:px-8 xl:px-10">
          <p className="text-center text-[15px] font-semibold uppercase tracking-[0.34em] text-[#6b7280]">
            Trusted by industry leaders
          </p>
          <div className="mt-4 grid grid-cols-2 gap-4 text-center sm:grid-cols-3 md:grid-cols-5">
            {partners.map((partner) => (
              <p key={partner} className="text-2xl font-semibold tracking-wide text-[#5f6677]">
                {partner}
              </p>
            ))}
          </div>
        </div>
      </section>
      </div>

      <section className="bg-[#f4f6fb] py-10">
        <div className="mx-auto w-full max-w-none px-4 md:px-8 xl:px-10">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-[#17233a] md:text-4xl">
              Engineered for Modern Enterprise
            </h2>
            <p className="mt-3 text-[15px] text-[#4b5565]">
              Our comprehensive suite helps you manage complex file operations
              with precision, speed, and confidence.
            </p>
          </div>

          <div className="mt-7 grid gap-5 md:grid-cols-3">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.title}
                  className="rounded-lg border border-[#cfd7e7] bg-[#f7f9fc] p-5 transition-all hover:-translate-y-1 hover:shadow-[0_22px_35px_-28px_rgba(15,23,42,0.85)]"
                >
                  <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-md bg-[#d9e4ff]">
                    <Icon className="h-5 w-5 text-[#1c45b6]" />
                  </div>
                  <h3 className="text-xl font-semibold text-[#1b253b]">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#4b5565]">{feature.description}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>


      <section className="bg-[#f4f6fb] pb-16">
        <div className="mx-auto w-full max-w-none px-4 md:px-8 xl:px-10">
          <div className="rounded-lg bg-gradient-to-b from-[#1d45ba] to-[#15379f] px-6 py-14 text-center text-white md:px-10">
            <h2 className="text-4xl font-semibold tracking-tight md:text-5xl">Ready to optimize?</h2>
            <p className="mx-auto mt-4 max-w-2xl text-base text-[#b8c9ff]">
              Join 2,000+ companies using MT System to power core infrastructure.
              Start your 14-day free trial today.
            </p>

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <button className="rounded-md bg-[#0f2f83] px-8 py-4 text-sm font-semibold text-white transition-colors hover:bg-[#0b2362]">
                Start Free Trial
              </button>
              <button className="rounded-md border border-[#6587ea] bg-[#2a52c5] px-8 py-4 text-sm font-semibold text-white transition-colors hover:bg-[#355fd6]">
                Talk to Sales
              </button>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#dbe2ee] bg-[#f7f8fc]">
        <div className="mx-auto w-full max-w-none px-4 py-12 md:px-8 xl:px-10">
          <div className="grid gap-8 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div>
              <div className="mb-3 flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#dfe7ff]">
                  <Sparkles className="h-4 w-4 text-[#0c2668]" />
                </div>
                <span className="text-[28px] font-semibold tracking-tight text-[#123088]">MT System</span>
              </div>
              <p className="max-w-xs text-sm font-bold leading-6 text-[#5f6677]">
                Empowering modern enterprises with resilient infrastructure and
                intelligent systems.
              </p>
              <div className="mt-4 flex items-center gap-3 text-[#5f6677]">
                <Globe className="h-4 w-4" />
                <ArrowRight className="h-4 w-4" />
                <Database className="h-4 w-4" />
              </div>
            </div>

            <FooterColumn
              title="Product"
              links={['Features', 'Integration', 'Enterprise', 'Pricing']}
            />
            <FooterColumn
              title="Resources"
              links={['Documentation', 'API Reference', 'Community', 'Status']}
            />
            <FooterColumn
              title="Legal & Support"
              links={['Privacy Policy', 'Terms of Service', 'Contact Us', 'Support Portal']}
            />
          </div>
        </div>

        <div className="border-t border-[#e1e6f2] px-4 py-5 text-sm text-[#6b7280] md:px-8 xl:px-10">
          <div className="mx-auto w-full max-w-none">© 2024 MT System. All rights reserved.</div>
        </div>
      </footer>
    </div>
  );
}

function FooterColumn({ title, links }) {
  return (
    <div>
      <h4 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[#2f384c]">{title}</h4>
      <ul className="space-y-4">
        {links.map((link) => (
          <li key={link}>
            <a href="#" className="text-md text-[#5f6677] transition-colors hover:text-[#173f9f]">
              {link}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
