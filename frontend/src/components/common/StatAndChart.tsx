import React from 'react';
import { LucideIcon, TrendingUp, TrendingDown } from 'lucide-react';
import { Card } from '../common/UI';

interface PageHeaderProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ title, description, action }) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
      <div>
        <h1 className="text-2xl font-bold text-text tracking-tight">{title}</h1>
        {description && <p className="text-sm text-muted mt-1">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
  trend?: { value: string; positive: boolean } | null;
  accent?: 'purple' | 'emerald' | 'amber' | 'blue';
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  sublabel,
  icon: Icon,
  trend,
}) => {
  return (
    <Card className="transition-colors duration-150">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted">{label}</p>
          <p className="text-[28px] sm:text-[32px] font-extrabold text-text mt-1.5 tracking-tight leading-none">
            {value}
          </p>
        </div>
        <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-primary-soft text-primary">
          <Icon className="w-5 h-5" />
        </div>
      </div>
      {(sublabel || trend) && (
        <div className="mt-3 pt-3 border-t border-border flex items-center justify-between gap-2 text-xs">
          {sublabel && <span className="text-muted truncate">{sublabel}</span>}
          {trend && (
            <span
              className={`inline-flex items-center gap-1 font-medium shrink-0 ${
                trend.positive ? 'text-success' : 'text-danger'
              }`}
            >
              {trend.positive ? (
                <TrendingUp className="w-3.5 h-3.5" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5" />
              )}
              {trend.value}
            </span>
          )}
        </div>
      )}
    </Card>
  );
};

interface ChartCardProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const ChartCard: React.FC<ChartCardProps> = ({
  title,
  subtitle,
  action,
  children,
  className = '',
}) => {
  return (
    <Card className={`flex flex-col ${className}`}>
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-bold text-text">{title}</h3>
          {subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="flex-1 w-full min-h-[240px]">{children}</div>
    </Card>
  );
};
