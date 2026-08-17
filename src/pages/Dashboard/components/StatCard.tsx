import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string;
  icon: React.ReactNode;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  color?: 'primary' | 'secondary' | 'accent' | 'success' | 'warning' | 'error';
}

const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  icon,
  trend = 'neutral',
  trendValue,
  color = 'primary',
}) => {
  const colorClasses = {
    primary: 'bg-[#f3eadf] text-[#6e5f4f]',
    secondary: 'bg-[#efe3d2] text-[#776552]',
    accent: 'bg-accent-50 text-accent-600 dark:bg-accent-900/30 dark:text-accent-500',
    success: 'bg-green-50 text-green-600 dark:bg-green-900/30 dark:text-green-400',
    warning: 'bg-orange-50 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400',
    error: 'bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400',
  };

  const renderTrendIndicator = () => {
    if (trend === 'up') {
      return (
        <div className="flex items-center gap-1 text-green-600 dark:text-green-400">
          <TrendingUp className="h-4 w-4" />
          <span className="text-sm font-semibold">{trendValue}</span>
        </div>
      );
    }

    if (trend === 'down') {
      return (
        <div className="flex items-center gap-1 text-red-600 dark:text-red-400">
          <TrendingDown className="h-4 w-4" />
          <span className="text-sm font-semibold">{trendValue}</span>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-1 text-gray-500 dark:text-gray-300">
        <Minus className="h-4 w-4" />
        <span className="text-sm font-semibold">لا يوجد تغيير</span>
      </div>
    );
  };

  return (
    <div className="card min-h-40 p-6 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg">
      <div className="mb-4 flex items-start justify-between gap-4">
        <h3 className="max-w-[72%] text-lg font-bold leading-8 text-gray-600 dark:text-gray-200">
          {title}
        </h3>
        <div className={`flex h-14 w-14 items-center justify-center rounded-lg border border-[#e8d9c6] [&_svg]:h-7 [&_svg]:w-7 ${colorClasses[color]}`}>
          {icon}
        </div>
      </div>
      <div className="flex items-end justify-between gap-4">
        <p className="text-4xl font-bold leading-none text-gray-900 dark:text-white">{value}</p>
        {renderTrendIndicator()}
      </div>
    </div>
  );
};

export default StatCard;
