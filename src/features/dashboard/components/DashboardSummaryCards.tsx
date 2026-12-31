import type { ReactNode } from 'react';
import type { DashboardData } from '../types/dashboard';

type DashboardSummaryCardsProps = {
    dashboard: DashboardData;
};

function formatNumber(value: number): string {
    return new Intl.NumberFormat('fa-IR').format(value);
}

function formatAmount(value: number): string {
    return new Intl.NumberFormat('fa-IR', {
        maximumFractionDigits: 2,
    }).format(value);
}

type SummaryCardProps = {
    label: string;
    value: string;
    hint?: string;
    tone?: 'blue' | 'green' | 'orange' | 'red' | 'slate';
};

const toneClasses = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-emerald-50 text-emerald-600',
    orange: 'bg-amber-50 text-amber-700',
    red: 'bg-red-50 text-red-700',
    slate: 'bg-slate-100 text-slate-600',
};

function SummaryCard({ label, value, hint, tone = 'blue' }: SummaryCardProps) {
    return (
        <article className="dashboard-card group min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[var(--ds-shadow-card)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[var(--ds-shadow-card-hover)] sm:p-5">
            <div className="flex min-w-0 items-start justify-between gap-3">
                <span className="min-w-0 text-sm font-medium leading-6 text-slate-600">{label}</span>
                <span
                    aria-hidden="true"
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${toneClasses[tone]}`}
                >
                    {tone === 'green' ? '✓' : tone === 'red' ? '!' : tone === 'orange' ? '◷' : '↗'}
                </span>
            </div>
            <strong className="mt-3 block break-words text-xl font-bold tabular-nums tracking-tight text-slate-900 sm:mt-4 sm:text-2xl">
                {value}
            </strong>
            {hint ? <span className="mt-1 block text-xs leading-5 text-slate-500">{hint}</span> : null}
        </article>
    );
}

type MetricGroupProps = {
    title: string;
    description: string;
    children: ReactNode;
    columns?: string;
};

function MetricGroup({ title, description, children, columns = 'xl:grid-cols-5' }: MetricGroupProps) {
    return (
        <section aria-label={title} className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                <h2 className="text-sm font-bold text-slate-800 sm:text-base">{title}</h2>
                <p className="text-xs text-slate-500">{description}</p>
            </div>
            <div className={`grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 ${columns}`}>
                {children}
            </div>
        </section>
    );
}

export function DashboardSummaryCards({ dashboard }: DashboardSummaryCardsProps) {
    return (
        <div className="space-y-7">
            <MetricGroup title="نمای کلی کسب‌وکار" description="خلاصه فروش و سفارش‌ها">
                <SummaryCard
                    label="فروش امروز"
                    value={formatAmount(dashboard.sales.today)}
                    hint="تومان"
                    tone="blue"
                />
                <SummaryCard
                    label="فروش ماه"
                    value={formatAmount(dashboard.sales.month)}
                    hint="تومان"
                    tone="green"
                />
                <SummaryCard
                    label="فروش سال"
                    value={formatAmount(dashboard.sales.year)}
                    hint="تومان"
                    tone="blue"
                />
                <SummaryCard
                    label="سفارش امروز"
                    value={formatNumber(dashboard.orders.today)}
                    hint="سفارش"
                    tone="blue"
                />
                <SummaryCard
                    label="مطالبات"
                    value={formatAmount(dashboard.receivables.total)}
                    hint="تومان"
                    tone="orange"
                />
            </MetricGroup>

            <MetricGroup title="موارد نیازمند پیگیری" description="وضعیت‌هایی که بررسی یا اقدام می‌خواهند">
                <SummaryCard
                    label="سفارش‌های در انتظار تأیید"
                    value={formatNumber(dashboard.orders.pending)}
                    hint="نیازمند بررسی"
                    tone="orange"
                />
                <SummaryCard
                    label="آماده ارسال"
                    value={formatNumber(dashboard.deliveries.ready_to_ship)}
                    hint="در صف ارسال"
                    tone="blue"
                />
                <SummaryCard
                    label="مشتریان بدهکار"
                    value={formatNumber(dashboard.receivables.debtors_count)}
                    hint="دارای مانده بدهکار"
                    tone="orange"
                />
                <SummaryCard
                    label="مرجوعی در انتظار بررسی"
                    value={formatNumber(dashboard.returns.pending)}
                    hint="نیازمند بررسی"
                    tone="red"
                />
                <SummaryCard
                    label="نزدیک به انقضا"
                    value={formatNumber(dashboard.inventory.near_expire_batches)}
                    hint="بچ‌های تا ۹۰ روز آینده"
                    tone="orange"
                />
            </MetricGroup>

            <MetricGroup
                title="شاخص‌های عملیاتی"
                description="پرداخت، ویزیت و وضعیت موجودی"
                columns="xl:grid-cols-4"
            >
                <SummaryCard
                    label="پرداخت تأییدشده امروز"
                    value={formatAmount(dashboard.payments.today)}
                    hint="تومان"
                    tone="green"
                />
                <SummaryCard
                    label="پرداخت‌های در انتظار تأیید"
                    value={formatAmount(dashboard.payments.pending_today)}
                    hint={`${formatNumber(dashboard.payments.pending_count)} مورد`}
                    tone="orange"
                />
                <SummaryCard
                    label="ارسال در انتظار"
                    value={formatNumber(dashboard.deliveries.pending)}
                    tone="orange"
                />
                <SummaryCard
                    label="ویزیت امروز"
                    value={formatNumber(dashboard.visits.today)}
                    tone="blue"
                />
                <SummaryCard
                    label="نمونه امروز"
                    value={formatNumber(dashboard.samples.today)}
                    tone="blue"
                />
                <SummaryCard
                    label="موجودی کل"
                    value={formatNumber(dashboard.inventory.quantity)}
                    tone="slate"
                />
                <SummaryCard
                    label="موجودی رزرو شده"
                    value={formatNumber(dashboard.inventory.reserved_quantity)}
                    tone="slate"
                />
                <SummaryCard
                    label="بچ‌های منقضی"
                    value={formatNumber(dashboard.inventory.expired_batches)}
                    tone="red"
                />
            </MetricGroup>
        </div>
    );
}
